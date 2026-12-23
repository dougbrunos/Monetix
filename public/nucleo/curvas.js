// Movimento. Regra da casa: nada anda em velocidade constante e um movimento começa antes de o outro acabar.
export const CURVAS = {
  chegada:  { nome: 'Chegada',  p: [.80, 0, .16, 1], uso: 'Câmera que troca de enquadramento' },
  empurrao: { nome: 'Empurrão', p: [.66, 0, .30, 1], uso: 'Aproximar aos poucos, emendar movimentos' },
  entrada:  { nome: 'Entrada',  p: [.30, 0, .04, 1], uso: 'Objeto ou palavra que entra em cena' },
  saida:    { nome: 'Saída',    p: [.94, 0, .70, 1], uso: 'O que vai embora' },
  flutua:   { nome: 'Flutua',   p: [.40, 0, .40, 1], uso: 'Deriva longa e calma' },
}
export function bezier(x, [x1, y1, x2, y2]) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  let a = 0, b = 1, u = .5
  for (let i = 0; i < 22; i++) {
    u = (a + b) / 2
    const v = 1 - u
    if (3 * x1 * u * v * v + 3 * x2 * u * u * v + u * u * u < x) a = u; else b = u
  }
  const v = 1 - u
  return 3 * y1 * u * v * v + 3 * y2 * u * u * v + u * u * u
}
/** Efeito bounce: passa do alvo em `passa` (0.12 = 12%), volta e assenta. */
export function mola(x, passa = .12, voltas = 2) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const sobe = .4
  if (x < sobe) return (1 + passa) * Math.sin(x / sobe * Math.PI / 2) ** 2
  const u = (x - sobe) / (1 - sobe)
  return 1 + passa * Math.cos(u * Math.PI * (voltas - .5)) * (1 - u) ** 2
}
export const pontos = c => Array.isArray(c) ? c : (CURVAS[c] || CURVAS.chegada).p
/** valor(t) = começo + deriva·t + soma de cada movimento·curva. movs: [{q: quando, d: dura, v: quanto, c: curva}] */
export function trilha(t, comeco, deriva, movs) {
  let v = comeco + deriva * t
  for (const m of movs) v += m.v * bezier((t - m.q) / m.d, pontos(m.c))
  return v
}
/** Mede se um movimento para no meio. `pos(t)` devolve um vetor. razao = vale mais fundo ÷ menor pico vizinho. */
export function continuidade(pos, dur, passo = 1 / 24) {
  const V = []
  for (let t = 0; t + passo <= dur; t += passo) {
    const a = pos(t), b = pos(t + passo)
    V.push(Math.hypot(...a.map((x, i) => b[i] - x)) / passo)
  }
  const max = Math.max(...V, 1e-9), picos = []
  V.forEach((v, i) => { if (v >= (V[i - 1] ?? 0) && v > (V[i + 1] ?? 0) && v > max * .08) picos.push(i) })
  let razao = 1
  for (let i = 1; i < picos.length; i++) {
    const vale = Math.min(...V.slice(picos[i - 1], picos[i] + 1))
    razao = Math.min(razao, vale / Math.min(V[picos[i - 1]], V[picos[i]]))
  }
  let parado = 0, maior = 0
  for (const v of V) { parado = v < .015 ? parado + passo : 0; maior = Math.max(maior, parado) }
  return { velocidades: V, razao, parado: maior }
}
