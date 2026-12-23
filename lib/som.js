// Música e efeitos criados por código. Nada de arquivo pronto.
import { existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { roda } from './motor.js'
import { GESTOS } from '../public/nucleo/personagem.js'
import { sorte } from '../public/nucleo/mundo.js'

const SR = 44100, T2 = Math.PI * 2, nota = n => 440 * 2 ** ((n - 69) / 12)
const R = sorte(2024), ruido = () => R() * 2 - 1
const cria = (d, f) => { const n = Math.ceil(d * SR), b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = f(i / SR, i); return b }
/** Filtro passa-banda com frequência que muda no tempo: é o que tira o som de "efeito genérico". */
const banda = (b, freq, q = .7) => { let l = 0, h = 0; return b.map((x, i) => { const f = 2 * Math.sin(Math.PI * Math.min(.22, (typeof freq === 'function' ? freq(i / SR) : freq) / SR)); l += f * h; const a = x - l - q * h; h += f * a; return h }) }
const grave = (b, fc) => { let y = 0; const a = 1 - Math.exp(-T2 * fc / SR); return b.map(x => y += a * (x - y)) }
const env = (t, a, d) => t < a ? t / a : Math.exp(-(t - a) / d)

// ---------- instrumentos ----------
const corda = (n, d = 1) => { const p = Math.round(SR / nota(n)), l = grave(cria(p / SR, ruido), 5200), k = .994; return cria(d, (t, i) => { const j = i % p, v = l[j]; l[j] = (l[j] + l[(j + 1) % p]) * .5 * k; return v * .9 * Math.min(1, (d - t) * 12) }) }
const baixo = (n, d = .5) => { const f = nota(n); return cria(d, t => (Math.sin(T2 * f * t) + .35 * Math.sin(T2 * 2 * f * t) + .1 * Math.sin(T2 * 3 * f * t)) * env(t, .008, .28) * Math.min(1, (d - t) * 25) * .7) }
const marimba = (n, d = .7) => { const f = nota(n); return cria(d, t => (Math.sin(T2 * f * t) * Math.exp(-t * 6) + .3 * Math.sin(T2 * f * 3.93 * t) * Math.exp(-t * 18)) * Math.min(1, t * 400) * .6) }
const arco = (n, d = 2) => { const f = nota(n); return grave(cria(d, t => { let s = 0; for (const x of [.996, 1, 1.005]) { const p = f * x * t % 1; s += p * 2 - 1 } return s / 3 * Math.min(1, t / .25, (d - t) / .3) * (1 + .1 * Math.sin(T2 * 5 * t)) }), Math.min(2600, f * 5)).map(v => v * .55) }
const bumbo = () => cria(.3, t => Math.sin(T2 * (48 * t + 5 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 11))
const caixa = () => { const a = banda(cria(.18, ruido), 2100, 1.1); return a.map((v, i) => (v * 1.1 + .25 * Math.sin(T2 * 185 * i / SR)) * Math.exp(-i / SR * 24)) }
const chocalho = () => { const a = banda(cria(.07, ruido), 7200, .8); return a.map((v, i) => v * Math.sin(Math.PI * i / a.length) * .7) }

// ---------- efeitos ----------
export const SONS = {
  passa: (d = .5) => { const a = grave(banda(cria(d, ruido), t => 260 + 900 * Math.sin(Math.PI * t / d) ** 2, .9), 2600); return a.map((v, i) => v * Math.sin(Math.PI * i / a.length) ** 2 * .9) },
  pop: () => cria(.11, t => Math.sin(T2 * (330 * t + 1900 * t * t)) * env(t, .004, .03) * .6),
  impacto: () => { const e = grave(cria(.5, ruido), 900); return cria(.5, (t, i) => Math.sin(T2 * (52 * t + 6 * (1 - Math.exp(-t * 22)))) * Math.exp(-t * 8) + e[i] * Math.exp(-t * 16) * 1.6) },
  passo: () => { const e = banda(cria(.09, ruido), 380 + R() * 260, 1); return cria(.09, (t, i) => (e[i] * 1.2 + .5 * Math.sin(T2 * 88 * t)) * env(t, .003, .02)) },
  papel: () => { const b = cria(.9, () => R() < .02 ? ruido() * 3 : ruido() * .22), a = banda(b, t => 2600 + 1500 * Math.sin(t * 23), .8); return a.map((v, i) => v * Math.sin(Math.PI * i / a.length) * .8) },
  sino: () => cria(1.3, t => [1, 2.01, 2.99, 4.2].reduce((s, h, k) => s + Math.sin(T2 * 1046 * h * t) * Math.exp(-t * (3 + k * 2.4)) / (k + 1.5), 0) * Math.min(1, t * 300) * .4),
  susto: () => cria(.5, t => (Math.sin(T2 * (220 * t + 260 * t * t)) * .5 + Math.sin(T2 * (331 * t + 390 * t * t)) * .3) * Math.sin(Math.PI * t / .5) * .7),
  poeira: () => { const a = grave(cria(.7, ruido), 700); return a.map((v, i) => v * env(i / SR, .05, .18) * 1.8) },
  chuva: d => { const a = banda(cria(d, () => R() < .01 ? ruido() * 4 : ruido() * .5), 3800, 1.2); return a.map((v, i) => v * Math.min(1, i / SR * 4, (d - i / SR) * 4) * .5) },
}
const AMBIENTE = {
  vento: d => grave(banda(cria(d, ruido), t => 260 + 120 * Math.sin(t * .9) + 70 * Math.sin(t * 2.3), .9), 900), mar: d => grave(cria(d, ruido), 700).map((v, i) => v * (.55 + .45 * Math.sin(i / SR * 1.1)) * 1.4),
  rua: d => grave(cria(d, ruido), 240).map(v => v * 2.2), sala: d => grave(cria(d, ruido), 160).map(v => v * .8),
  grilos: d => cria(d, t => Math.sin(T2 * 4300 * t) * Math.max(0, Math.sin(T2 * 22 * t)) * (t % 1.1 < .45 ? .12 : 0)), passaros: d => cria(d, t => { const k = t % 1.7; return k < .16 ? Math.sin(T2 * (2600 + 900 * Math.sin(k * 60)) * t) * Math.sin(Math.PI * k / .16) * .13 : 0 }),
}
const DO_LUGAR = { cidade: ['rua'], praca: ['rua', 'passaros'], campo: ['vento', 'passaros'], deserto: ['vento'], interior: ['sala'], palco: ['sala'], porto: ['mar'], floresta: ['vento', 'passaros'] }

// ---------- música: acordes, melodia e batida por clima ----------
const CLIMA = {
  travesso: { bpm: 122, ac: [[48, 64, 67, 72], [53, 65, 69, 72], [55, 65, 67, 71], [48, 64, 67, 72]], mel: [72, 0, 76, 79, 0, 76, 74, 0, 77, 0, 76, 74, 0, 71, 72, 0], inst: marimba, bat: [1, 3, 2, 3], arp: corda },
  tenso:    { bpm: 100, ac: [[45, 57, 60, 64], [45, 57, 60, 65], [44, 56, 59, 64], [45, 57, 60, 64]], mel: [69, 0, 0, 71, 72, 0, 0, 71, 68, 0, 0, 0, 69, 0, 0, 0], inst: corda, bat: [1, 3, 3, 3], arp: baixo, pad: 1 },
  epico:    { bpm: 108, ac: [[50, 62, 65, 69], [46, 58, 62, 65], [53, 65, 69, 72], [48, 60, 64, 67]], mel: [74, 0, 0, 74, 77, 0, 76, 0, 74, 0, 72, 0, 69, 0, 0, 0], inst: arco, bat: [1, 3, 2, 1], arp: corda, pad: 1 },
  triste:   { bpm: 76, ac: [[45, 60, 64, 69], [41, 60, 65, 69], [48, 60, 64, 67], [43, 59, 62, 67]], mel: [76, 0, 0, 74, 72, 0, 0, 0, 69, 0, 0, 71, 72, 0, 0, 0], inst: marimba, bat: [0, 0, 0, 0], arp: corda, pad: 1 },
  misterio: { bpm: 92, ac: [[40, 55, 59, 64], [41, 57, 60, 65], [40, 55, 59, 64], [39, 54, 59, 63]], mel: [76, 0, 77, 0, 76, 0, 0, 71, 0, 0, 72, 0, 71, 0, 0, 0], inst: marimba, bat: [1, 0, 3, 0], arp: corda },
}
const db = d => 10 ** (d / 20)
class Faixa {
  constructor(d) { this.n = Math.ceil(d * SR); this.l = new Float32Array(this.n); this.r = new Float32Array(this.n) }
  poe(b, t, g = 1, pan = 0) { const o = Math.round(t * SR), a = g * Math.sqrt((1 - pan) / 2) * 1.41, c = g * Math.sqrt((1 + pan) / 2) * 1.41; for (let i = Math.max(0, -o); i < b.length && o + i < this.n; i++) { this.l[o + i] += b[i] * a; this.r[o + i] += b[i] * c } }
  sala(m = .16) { for (const [c, k] of [[this.l, 0], [this.r, 1]]) { const s = c.slice(); for (const [d, g] of [[1117, .62], [1361, .55], [1693, .5]]) { const z = new Float32Array(d + k * 23); let j = 0, y = 0; for (let i = 0; i < c.length; i++) { y += .35 * (z[j] - y); z[j] = s[i] + y * g; j = (j + 1) % z.length; c[i] += y * m } } } }
  wav(arq, g = 1) { let p = 1e-6; for (const c of [this.l, this.r]) for (const v of c) p = Math.max(p, Math.abs(v)); const k = g * Math.min(1, .97 / (p * g)), b = Buffer.alloc(44 + this.n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + this.n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(this.n * 4, 40); for (let i = 0; i < this.n; i++) { b.writeInt16LE(this.l[i] * k * 32767 | 0, 44 + i * 4); b.writeInt16LE(this.r[i] * k * 32767 | 0, 46 + i * 4) } writeFileSync(arq, b) }
}
export function musica(p, tl) {
  const c = CLIMA[p.som.clima], f = new Faixa(tl.duracao), b = 60 / c.bpm, v = p.cenas.findIndex((x, i) => i && /s[óo] que|de repente|mas /i.test(x.texto)), virada = v > 0 ? tl.cenas[v].a : 1e9, fim = tl.cenas.at(-1)?.a ?? 1e9
  const cala = t => p.som.pausa && t > virada - .75 && t < virada - .02      // silêncio antes da virada
  const B = { 1: bumbo(), 2: caixa(), 3: chocalho() }
  for (let k = 0; k * b < tl.duracao; k++) {
    const t = k * b, a = c.ac[(k >> 2) % 4], cheio = t >= virada, ultimo = t > tl.duracao - b * 2; if (cala(t)) continue
    if (ultimo) { for (const n of a) f.poe(corda(n, 1.6), t, .3); break }
    f.poe(baixo(a[0] - (a[0] > 47 ? 12 : 0), b * .9), t, k % 2 ? .35 : .55)
    for (const [i, n] of a.slice(1).entries()) f.poe(c.arp(n, b * .8), t + b / 2 + i * .012, .16, .3)
    if (c.pad && k % 4 === 0) for (const n of a.slice(1)) f.poe(arco(n - 12, Math.min(b * 4.2, cala(t + b * 3) ? b * 2 : 9)), t, .13, -.25)
    for (const h of [0, 1]) { const m = c.mel[(k * 2 + h) % 16], tm = t + h * b / 2; if (m && !cala(tm) && (k >> 4) % 3 !== 2) f.poe(c.inst(m + (cheio && t < fim ? 0 : 0), b), tm + (R() - .5) * .012, .24, -.2) }
    if (c.bat[k % 4] && (cheio || t > b * 8 || c.bat[k % 4] !== 2)) f.poe(B[c.bat[k % 4]], t, c.bat[k % 4] === 1 ? .55 : .28); if (cheio) f.poe(B[3], t + b / 2, .22, .4)
  }
  f.sala(); return f
}
export function efeitos(p, tl) {
  const f = new Faixa(tl.duracao)
  p.cenas.forEach((c, i) => {
    const { a, b } = tl.cenas[i], d = b - a, limpa = s => s.toLowerCase().replace(/[^\p{L}\d]/gu, ''), k = limpa(c.efeito.palavra || ''), w = k && tl.palavras.find(q => q.a >= a - .01 && q.a < b && limpa(q.t).startsWith(k)), t = w ? w.a : a + d * .5
    for (const n of [...DO_LUGAR[c.lugar] || [], ...(c.hora === 'noite' && !['interior', 'palco'].includes(c.lugar) ? ['grilos'] : [])]) if (!(n === 'passaros' && c.hora === 'noite')) { const s = AMBIENTE[n](d + .3), m = s.length; f.poe(s.map((v, j) => v * Math.min(1, j / 6000, (m - j) / 6000)), a - .1, .11) }
    if (i && p.cenas[i - 1].troca === 'objeto') f.poe(SONS.passa(.46), a - .23, .5, i % 2 ? .3 : -.3)
    const e = { impacto: ['impacto', .9], texto: ['pop', .6], exclama: ['pop', .7], duvida: ['pop', .5], ideia: ['sino', .5], poeira: ['poeira', .6], confete: ['papel', .45], papeis: ['papel', .7], brilho: ['sino', .35], tremor: ['impacto', .6] }[c.efeito.tipo]
    if (e) f.poe(SONS[e[0]](), t, e[1]); if (c.efeito.tipo === 'chuva') f.poe(SONS.chuva(d), a, .35)
    c.atores.forEach((x, n) => { const g = GESTOS[x.gesto]; if (g.anda) for (let q = a + .1; q < b; q += 1 / (x.gesto === 'corre' ? 3.2 : 1.9)) f.poe(SONS.passo(), q, x.gesto === 'corre' ? .4 : .3, n % 2 ? .2 : -.1); if (x.gesto === 'susto') f.poe(SONS.susto(), a + .1, .22) })
  })
  return f
}
/** Mixagem: voz na frente, música abaixa sozinha quando alguém fala. Devolve o caminho relativo do wav. */
export async function mixa(p, tl, dir, ctl) {
  mkdirSync(join(dir, 'render'), { recursive: true }); musica(p, tl).wav(join(dir, 'render/musica.wav')); await new Promise(setImmediate); efeitos(p, tl).wav(join(dir, 'render/efeitos.wav'))
  const voz = p.voz?.ouvidas && existsSync(join(dir, 'voz.wav')), m = `volume=${db(p.som.musica + 12)}`, e = `volume=${db(p.som.efeitos + 8)}`, D = tl.duracao.toFixed(3)
  const g = voz ? `[0:a]${m}[m];[1:a]${e}[e];[2:a]aformat=channel_layouts=stereo,apad,asplit[v][k];[m][k]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=320[mm];[mm][e][v]amix=3:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,atrim=0:${D}[s]` : `[0:a]${m}[m];[1:a]${e}[e];[m][e]amix=2:normalize=0,alimiter=limit=0.9,atrim=0:${D}[s]`
  await roda('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'render/musica.wav', '-i', 'render/efeitos.wav', ...(voz ? ['-i', 'voz.wav'] : []), '-filter_complex', g, '-map', '[s]', '-ar', '48000', 'render/mix.wav'], { cwd: dir, ctl }); return 'render/mix.wav'
}
