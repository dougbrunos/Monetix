// Trata a gravação, acha o segundo de cada palavra e mede a abertura da boca.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { RAIZ, roda } from './motor.js'

export async function transcreve(audio, modelo, dica, ctl) {
  const s = await roda('uv', ['run', '--no-project', '--python', '3.12', '--with', 'faster-whisper', 'python', join(RAIZ, 'ferramentas/transcreve.py'), audio, ['small', 'medium', 'large-v3'].includes(modelo) ? modelo : 'small', (dica || '').slice(0, 600)], { ctl })
  return JSON.parse(s.toString().trim().split('\n').at(-1))
}
export async function trataVoz(entrada, dir, { cortar = true, modelo, dica, ctl, aviso } = {}) {
  aviso?.(.1, 'Limpando a gravação')
  const pausa = cortar ? ',silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05:stop_periods=-1:stop_duration=0.32:stop_threshold=-40dB:stop_silence=0.16' : ''
  await roda('ffmpeg', ['-y', '-loglevel', 'error', '-i', entrada, '-vn', '-af', `highpass=f=70,afftdn=nr=10,loudnorm=I=-16:TP=-1.5:LRA=9${pausa}`, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', 'voz.wav'], { cwd: dir, ctl })
  const b = readFileSync(join(dir, 'voz.wav')), i = b.indexOf('data') + 8, n = b.length - i >> 1, h = 2000, boca = []
  if (n < 4800) throw new Error('A gravação ficou vazia depois da limpeza. Grave mais perto do microfone ou desmarque o corte de pausas.')
  for (let k = 0; k * h < n; k++) { let s = 0, c = 0; for (let j = k * h; j < Math.min(n, (k + 1) * h); j++, c++) s += b.readInt16LE(i + 2 * j) ** 2; boca.push(Math.sqrt(s / c) / 32768) }
  const alto = [...boca].sort((a, b) => a - b)[boca.length * .92 | 0] || 1, abre = boca.map(v => Math.round(Math.min(1, Math.max(0, (v / alto - .12) / .8)) * 100) / 100)
  aviso?.(.35, 'Achando o segundo de cada palavra'); const t = await transcreve(join(dir, 'voz.wav'), modelo, dica, ctl)
  if (!t.palavras.length) throw new Error('Não entendi nenhuma palavra na gravação. Confira o arquivo.')
  return { duracao: n / 48000, ouvidas: t.palavras, boca: abre, quando: Date.now() }
}
