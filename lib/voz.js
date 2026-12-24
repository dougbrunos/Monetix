// Trata a gravação, acha o segundo de cada palavra, dirige a fala por cena e mede a abertura da boca.
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { TONS, alinha, direcao, separa } from '../nucleo/roteiro.js'
import { RAIZ, roda } from './motor.js'

const HZ = 48000, CALMA = 15 // letras por segundo de quem conta uma história sem pressa
export async function transcreve(audio, modelo, ctl) {
  const s = await roda('uv', ['run', '--no-project', '--python', '3.12', '--with', 'faster-whisper', 'python', join(RAIZ, 'ferramentas/transcreve.py'), audio, ['small', 'medium', 'large-v3'].includes(modelo) ? modelo : 'small'], { ctl })
  return JSON.parse(s.toString().trim().split('\n').at(-1))
}
const leWav = arq => { const b = readFileSync(arq), i = b.indexOf('data') + 8, n = b.length - i >> 1, s = new Int16Array(n); for (let k = 0; k < n; k++) s[k] = b.readInt16LE(i + 2 * k); return s }
function gravaWav(arq, s) {
  const c = Buffer.alloc(44), d = Buffer.from(s.buffer, s.byteOffset, s.byteLength); c.write('RIFF', 0); c.writeUInt32LE(36 + d.length, 4); c.write('WAVEfmt ', 8); c.writeUInt32LE(16, 16); c.writeUInt16LE(1, 20); c.writeUInt16LE(1, 22); c.writeUInt32LE(HZ, 24); c.writeUInt32LE(HZ * 2, 28); c.writeUInt16LE(2, 32); c.writeUInt16LE(16, 34); c.write('data', 36); c.writeUInt32LE(d.length, 40)
  writeFileSync(arq, Buffer.concat([c, d]))
}
/** Onde dá para cortar sem ferir a fala: o meio de cada silêncio entre duas cenas ou frases, com a pausa que ele deve ter. */
export function trechos(som, cenas, ouvidas) {
  const P = 480, n = som.length / P | 0, forca = new Float32Array(n); for (let i = 0; i < n; i++) { let q = 0; for (let j = 0; j < P; j++) q += som[i * P + j] ** 2; forca[i] = Math.sqrt(q / P) }
  const limite = [...forca].sort((a, b) => a - b)[n * .95 | 0] * .03, D = direcao(cenas), donas = cenas.flatMap((c, i) => separa(c.texto).map(() => i)), palavras = alinha(separa(cenas.map(c => c.texto).join(' ')), ouvidas, som.length / HZ), saida = []; let ini = 0, k0 = 0
  for (let k = 0; k < palavras.length; k++) {
    const ultima = k === palavras.length - 1, troca = !ultima && donas[k] !== donas[k + 1], ponto = /[.!?…]$/.test(palavras[k].t); if (!ultima && !troca && !ponto) continue
    let corte = som.length, silencio = 0
    if (!ultima) { // o silêncio mais comprido perto da emenda: o tempo da transcrição erra um pouco
      const a = Math.max(ini / P + 5 | 0, (palavras[k].b - .25) * 100 | 0), b = Math.min(n, (palavras[k + 1].a + .25) * 100 | 0); let c = 0
      for (let i = a; i <= b; i++) if (i < b && forca[i] < limite) c++; else { if (c > silencio) { silencio = c; corte = (i - c / 2) * P | 0 } c = 0 }
      if (silencio < 5) continue // a fala emenda: não corta
    }
    const conta = {}; for (let q = k0; q <= k; q++) conta[donas[q]] = (conta[donas[q]] || 0) + 1
    const cena = +Object.entries(conta).sort((x, y) => y[1] - x[1])[0][0]
    saida.push({ a: ini, b: corte, tom: D[cena].tom, silencio: silencio / 100, pausa: ultima ? 0 : troca ? D[donas[k]].pausa : .45 }); ini = corte; k0 = k + 1
  }
  return saida
}
async function dirige(som, cenas, ouvidas, { ritmo = 1, pausas = 1 }, ctl) {
  const T = trechos(som, cenas, ouvidas), feitos = [], fala = som.length / HZ - T.reduce((s, t) => s + t.silencio, 0), letras = cenas.reduce((s, c) => s + c.texto.length, 0)
  const base = Math.min(1.15, Math.max(.84, CALMA * fala / letras)) // leva qualquer voz ao mesmo passo; além disso, esticar começa a soar artificial
  for (let i = 0; i < T.length; i += 4) feitos.push(...await Promise.all(T.slice(i, i + 4).map(async t => {
    const q = TONS[t.tom], b = await roda('ffmpeg', ['-loglevel', 'error', '-f', 's16le', '-ar', HZ, '-ac', '1', '-i', '-', '-af', `rubberband=tempo=${Math.max(.7, q.ritmo * ritmo * base).toFixed(3)}:pitch=${(2 ** (q.altura / 12)).toFixed(4)}:formant=preserved:pitchq=quality,volume=${q.volume}dB,alimiter=limit=.84:level=0`, '-f', 's16le', '-'].map(String), { entrada: Buffer.from(som.buffer, som.byteOffset + t.a * 2, (t.b - t.a) * 2), ctl })
    return new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~1)))
  })))
  const partes = []; let pos = 0
  T.forEach((t, i) => {
    const s = feitos[i], f = 240; for (let j = 0; j < f && j < s.length; j++) { s[j] *= j / f; s[s.length - 1 - j] *= j / f } // emenda sem estalo
    const mais = Math.max(0, Math.round((t.pausa * pausas - t.silencio) * HZ)); partes.push(s, new Int16Array(mais)); t.para = pos; t.escala = s.length / (t.b - t.a); pos += s.length + mais
  })
  const novo = new Int16Array(pos); let o = 0; for (const s of partes) { novo.set(s, o); o += s.length }
  const leva = (s, meio) => { const t = T.find(t => meio * HZ < t.b) || T.at(-1); return Math.min(pos, Math.max(0, t.para + Math.max(0, Math.min(t.b - t.a, s * HZ - t.a)) * t.escala)) / HZ }
  return { som: novo, ouvidas: ouvidas.map(w => ({ ...w, a: leva(w.a, (w.a + w.b) / 2), b: leva(w.b, (w.a + w.b) / 2) })) }
}
/** Com `cenas`, a fala ganha o tom e a pausa de cada uma. */
export async function trataVoz(entrada, dir, { cortar = true, modelo, cenas, fala = {}, ctl, aviso } = {}) {
  aviso?.(.1, 'Limpando a gravação')
  const arq = join(dir, 'voz.nova.wav'), pausa = cortar ? ',silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05:stop_periods=-1:stop_duration=0.32:stop_threshold=-40dB:stop_silence=0.16' : ''
  await roda('ffmpeg', ['-y', '-loglevel', 'error', '-i', entrada, '-vn', '-af', `highpass=f=70,afftdn=nr=10,loudnorm=I=-16:TP=-1.5:LRA=9${pausa}`, '-ar', String(HZ), '-ac', '1', '-c:a', 'pcm_s16le', arq], { cwd: dir, ctl })
  try {
    let som = leWav(arq); if (som.length < 4800) throw new Error('A gravação ficou vazia depois da limpeza. Grave mais perto do microfone ou desmarque o corte de pausas.')
    aviso?.(.35, 'Achando o segundo de cada palavra'); let ouvidas = (await transcreve(arq, modelo, ctl)).palavras
    if (!ouvidas.length) throw new Error('Não entendi nenhuma palavra na gravação. Confira o arquivo.')
    if (cenas?.length) { aviso?.(.85, 'Dando ritmo e tom à fala'); ({ som, ouvidas } = await dirige(som, cenas, ouvidas, fala, ctl)); gravaWav(arq, som) }
    const n = som.length, h = 2000, boca = []; for (let k = 0; k * h < n; k++) { let s = 0, c = 0; for (let j = k * h; j < Math.min(n, (k + 1) * h); j++, c++) s += som[j] ** 2; boca.push(Math.sqrt(s / c) / 32768) }
    const alto = [...boca].sort((a, b) => a - b)[boca.length * .92 | 0] || 1, abre = boca.map(v => Math.round(Math.min(1, Math.max(0, (v / alto - .12) / .8)) * 100) / 100)
    renameSync(arq, join(dir, 'voz.wav')); return { duracao: n / HZ, ouvidas, boca: abre, quando: Date.now() } // só troca a antiga quando tudo deu certo
  } finally { rmSync(arq, { force: true }) }
}
