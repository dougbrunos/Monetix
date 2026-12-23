// Personagens 2D. Medidas em "cabeças": pés em y = 0, topo da cabeça perto de 2,6.
import { elipse, caixa, suave } from './pena.js'
import { mistura, luma } from './tinta.js'
import { mola } from './curvas.js'

// ---------- rosto: sobrancelha, olho e boca são peças separadas ----------
const S = (y, ang, cv = .25, as = 0) => ({ y, ang, cv, as }), O = (a, e = 0, p = 1, cv = 0) => ({ a, e, p, cv }), B = (l, a, c, d = 0, x = 0) => ({ l, a, c, d, x })
export const EXPRESSOES = {
  neutro:      { sob: S(0, 0),            olho: O(1),            boca: B(.12, 0, .12) },
  feliz:       { sob: S(.06, .06, .5),    olho: O(1, 0, 1.08),   boca: B(.20, .15, .75, .45) },
  bravo:       { sob: S(-.07, -.55, .1),  olho: O(.8),           boca: B(.15, .02, -.65) },
  assustado:   { sob: S(.16, .30, .4),    olho: O(1.1, 1, .55),  boca: B(.10, .26, -.10) },
  triste:      { sob: S(.03, .50, .2),    olho: O(.75, 0, .9),   boca: B(.13, 0, -.75) },
  desconfiado: { sob: S(-.03, -.12, .2, .15), olho: O(.5),       boca: B(.12, 0, -.15, 0, .06) },
  rindo:       { sob: S(.08, .08, .6),    olho: O(.08, 0, 1, 1), boca: B(.24, .26, .85, .4) },
  gritando:    { sob: S(-.02, -.4, .2),   olho: O(1, .7, .7),    boca: B(.20, .32, -.12, .3) },
  esperto:     { sob: S(.01, -.25, .3, .10), olho: O(.7),        boca: B(.16, .03, .7, .9, .05) },
  orgulhoso:   { sob: S(.08, 0, .5),      olho: O(.08, 0, 1, -1), boca: B(.15, 0, .7) },
  cansado:     { sob: S(-.02, .3, .1),    olho: O(.35),          boca: B(.10, .05, -.3) },
  confuso:     { sob: S(.04, .15, .3, .14), olho: O(1, .5, .7),  boca: B(.09, .03, -.3, 0, -.05) },
}
export const PECAS = Object.keys(EXPRESSOES)
/** 'bravo' ou {sob:'bravo', olho:'neutro', boca:'feliz'} → números, com exagero. */
export function rosto(x, exagero = 1) {
  const q = typeof x === 'object' && x ? x : { sob: x, olho: x, boca: x }, s = {}
  for (const parte of ['sob', 'olho', 'boca']) {
    const alvo = (EXPRESSOES[q[parte]] || EXPRESSOES.neutro)[parte], base = EXPRESSOES.neutro[parte]
    s[parte] = {}
    for (const k in base) s[parte][k] = base[k] + (alvo[k] - base[k]) * exagero
  }
  return s
}
const entre = (a, b, t) => { const s = {}; for (const p in a) { s[p] = {}; for (const k in a[p]) s[p][k] = a[p][k] + (b[p][k] - a[p][k]) * t } return s }
/** Troca de expressão com efeito bounce. trocas: [[segundo, expressão], ...] */
export function rostoEm(t, trocas, cfg) {
  let i = 0; while (i < trocas.length - 1 && trocas[i + 1][0] <= t) i++
  const b = rosto(trocas[i][1], cfg.exagero)
  return i && t - trocas[i][0] < .5 ? entre(rosto(trocas[i - 1][1], cfg.exagero), b, mola((t - trocas[i][0]) / .5, cfg.bounce)) : b
}
/** Pisca a cada 3 ou 4 segundos, fora de compasso entre um personagem e outro. */
export function pisca(t, semente, cada = 3.5) {
  const f = (t + semente * 1.37 % cada) % cada, d = Math.abs(f - .09)
  return d < .09 ? d / .09 : 1
}

// ---------- gestos: mãos em [para fora, altura] ----------
const osc = (t, v, f = 0) => Math.sin(t * v * 6.28319 + f), vai = (t, a = 0, d = .38, p = .14) => mola((t - a) / d, p)
const lerp = (a, b, t) => a + (b - a) * t, SOLTO = [.60, .84], mao = (alvo, k, de = SOLTO) => [lerp(de[0], alvo[0], k), lerp(de[1], alvo[1], k)]
export const GESTOS = {
  parado:   { nome: 'Parado', f: t => ({ E: SOLTO, D: SOLTO }) },
  explica:  { nome: 'Explica', f: t => ({ E: mao([.72, 1.35 + .1 * osc(t, .9)], vai(t)), D: mao([.78, 1.45 + .12 * osc(t, 1.1, 1)], vai(t, .1)), inc: 1.5 * osc(t, .5) }) },
  aponta:   { nome: 'Aponta', f: t => ({ E: mao([.45, .95], vai(t)), D: mao([1.12, 1.62], vai(t)), inc: -4 * vai(t) }) },
  comemora: { nome: 'Comemora', f: t => ({ E: mao([.62, 2.35 + .12 * osc(t, 2)], vai(t)), D: mao([.62, 2.35 + .12 * osc(t, 2, .4)], vai(t)), pula: .22 * Math.abs(osc(t, 1.1)), inc: 3 * osc(t, 1.1) }) },
  pensa:    { nome: 'Pensa', f: t => ({ E: mao([.12, 1.22], vai(t)), D: mao([.10, 1.66], vai(t, .08)), cab: 7 * vai(t), inc: 2 }) },
  susto:    { nome: 'Leva susto', f: t => ({ E: mao([.78, 1.75], vai(t, 0, .25, .25)), D: mao([.78, 1.75], vai(t, 0, .25, .25)), pula: .26 * Math.max(0, Math.sin(Math.min(1, t / .32) * Math.PI)), inc: 5 * vai(t, 0, .25) }) },
  anda:     { nome: 'Anda', anda: 1, f: t => ({ E: [.38, .9], D: [.38, .9], passo: t * 1.9 * 6.28319 / 2, inc: -2 }) },
  corre:    { nome: 'Corre', anda: 1, f: t => ({ E: [.5, 1.2], D: [.5, 1.2], passo: t * 3.2 * 6.28319 / 2, inc: -9, corre: 1 }) },
  chora:    { nome: 'Chora', f: t => ({ E: mao([.16, 1.95], vai(t)), D: mao([.16, 1.95], vai(t, .05)), inc: 0, cab: 8, ag: .12 + .03 * osc(t, 2.4) }) },
  ri:       { nome: 'Gargalha', f: t => ({ E: mao([.18, 1.1], vai(t)), D: mao([.62, 1.0], vai(t)), inc: 7 * osc(t, 1.4), ag: .07 + .07 * osc(t, 2.8) }) },
  cruza:    { nome: 'Cruza os braços', f: t => ({ E: mao([-.16, 1.22], vai(t)), D: mao([-.16, 1.16], vai(t, .06)), inc: -2 }) },
  ordena:   { nome: 'Dá ordem', f: t => ({ E: mao([.36, .98], vai(t)), D: mao([.92, 2.15 - .8 * vai(t, .35, .25)], vai(t, 0, .25)), inc: -5 * vai(t, .35, .25) }) },
  acena:    { nome: 'Acena', f: t => ({ E: SOLTO, D: mao([.8 + .14 * osc(t, 2.2), 2.05], vai(t)) }) },
  empurra:  { nome: 'Empurra', f: t => ({ E: [-.75, 1.3], D: [.95, 1.35], inc: -13 + 2 * osc(t, 1.2), passo: t * 3.4, vira: .8 }) },
}

// ---------- ficha ----------
export const OPCOES = {
  cabeca: ['oval', 'redonda', 'quadrada', 'pera'], cabelo: ['nenhum', 'curto', 'lado', 'longo', 'coque', 'crespo', 'topete'],
  chapeu: ['nenhum', 'coco', 'cartola', 'palha', 'quepe', 'bone', 'touca', 'coroa'], barba: ['nenhuma', 'bigode', 'cheia', 'cavanhaque'],
  roupa: ['terno', 'camisa', 'vestido', 'farda', 'macacao', 'avental', 'manto'],
}
export const ELENCO = {
  inventora: { nome: 'Inventora', pele: '#c98a5e', cabeca: 'redonda', cabelo: 'coque', corCabelo: '#4a2b3f', chapeu: 'nenhum', corChapeu: '#d9483b', barba: 'nenhuma', oculos: true, roupa: 'macacao', cor: '#e2553d', cor2: '#f3d9a0', altura: 1 },
  prefeito:  { nome: 'Prefeito', pele: '#f3cfae', cabeca: 'pera', cabelo: 'nenhum', corCabelo: '#6b5b52', chapeu: 'cartola', corChapeu: '#2f3550', barba: 'bigode', oculos: false, roupa: 'terno', cor: '#3c4f86', cor2: '#d9a441', altura: 1.04 },
  guarda:    { nome: 'Guarda', pele: '#8a5638', cabeca: 'quadrada', cabelo: 'curto', corCabelo: '#241a1c', chapeu: 'quepe', corChapeu: '#28566e', barba: 'nenhuma', oculos: false, roupa: 'farda', cor: '#2f7f95', cor2: '#f0b93a', altura: 1.08 },
  fazendeiro:{ nome: 'Fazendeiro', pele: '#e3a87c', cabeca: 'oval', cabelo: 'curto', corCabelo: '#8c5a34', chapeu: 'palha', corChapeu: '#e8bd62', barba: 'cheia', oculos: false, roupa: 'macacao', cor: '#4f79a8', cor2: '#c9553f', altura: 1 },
  jornalista:{ nome: 'Jornalista', pele: '#f0c7a2', cabeca: 'oval', cabelo: 'longo', corCabelo: '#b5502f', chapeu: 'nenhum', corChapeu: '#8c6a4a', barba: 'nenhuma', oculos: true, roupa: 'camisa', cor: '#f2efe6', cor2: '#3f8f74', altura: .98 },
  rainha:    { nome: 'Rainha', pele: '#a86d48', cabeca: 'redonda', cabelo: 'crespo', corCabelo: '#2c1c26', chapeu: 'coroa', corChapeu: '#f0b93a', barba: 'nenhuma', oculos: false, roupa: 'vestido', cor: '#8e3f7d', cor2: '#f0b93a', altura: 1 },
  cientista: { nome: 'Cientista', pele: '#efd3bd', cabeca: 'pera', cabelo: 'topete', corCabelo: '#d9dde3', chapeu: 'nenhum', corChapeu: '#888888', barba: 'cavanhaque', oculos: true, roupa: 'avental', cor: '#5f8f6b', cor2: '#f4f6f8', altura: .96 },
  menino:    { nome: 'Menino', pele: '#d99c6c', cabeca: 'redonda', cabelo: 'topete', corCabelo: '#3a2620', chapeu: 'bone', corChapeu: '#d9483b', barba: 'nenhuma', oculos: false, roupa: 'camisa', cor: '#f0b93a', cor2: '#d9483b', altura: .78 },
}
const CAB = { oval: [.60, .52, 0], redonda: [.55, .55, 0], quadrada: [.55, .52, .55], pera: [.54, .56, -.14] }
function formaCabeca(tipo) {
  const [rx, ry, q] = CAB[tipo] || CAB.oval, p = [], n = 2 + Math.max(0, q) * 2.2
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * 6.28319, c = Math.cos(a), s = Math.sin(a), y = Math.sign(s) * Math.abs(s) ** (2 / n)
    p.push(Math.sign(c) * Math.abs(c) ** (2 / n) * rx * (1 + (q < 0 ? q * y : 0)), 2.12 + y * ry)
  }
  return p
}
const joelho = (a, b, l, lado) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy) || .01, 2 * l * .999), h = Math.sqrt(l * l - d * d / 4), n = Math.hypot(dx, dy) || 1; return [(a[0] + b[0]) / 2 - dy / n * h * lado, (a[1] + b[1]) / 2 + dx / n * h * lado] }
const membro = (a, b, l, lado) => { const n = Math.hypot(b[0] - a[0], b[1] - a[1]), m = 2 * l * .995; if (n > m) b = [a[0] + (b[0] - a[0]) * m / n, a[1] + (b[1] - a[1]) * m / n]; const j = joelho(a, b, l, lado); return { p: suave([...a, ...j, ...b], false, 5), fim: b } }

/** Desenha a ficha `f` na pose `q` com o rosto `r` (de rostoEm). q.vira de -1 a 1 é o três quartos. */
export function desenhaPersonagem(P, f, q, r) {
  P = P.escala(f.altura || 1)
  const v = q.vira || 0, ag = q.ag || 0, y0 = (q.pula || 0), dir = v < 0 ? -1 : 1, pele = f.pele, o = { fiel: 1 }, saia = f.roupa === 'vestido' || f.roupa === 'manto', calca = f.roupa === 'macacao' ? f.cor : mistura(f.cor, '#1f2238', .62)
  P = P.move(0, y0)
  // pernas
  const quadril = .74 - ag * .9
  for (const l of [-1, 1]) {
    let pe = [l * .2, .05]
    if (q.passo != null) { const a = q.passo + (l > 0 ? Math.PI : 0), amp = q.corre ? .5 : .32; pe = [Math.sin(a) * amp * dir, .05 + Math.max(0, Math.cos(a)) * (q.corre ? .3 : .15)] }
    const m = membro([l * .15, quadril], pe, .362, q.passo != null ? dir : l * .6)
    P.tubo(m.p, .13, calca, o)
    const s = Math.abs(v) > .3 ? dir : l; P.forma(suave([pe[0] - s * .10, pe[1] - .05, pe[0] + s * .2, pe[1] - .05, pe[0] + s * .2, pe[1] + .05, pe[0] + s * .02, pe[1] + .11, pe[0] - s * .1, pe[1] + .07]), '#33262e', { k: .04, w: .04 })
  }
  const T = P.move(0, -ag * .9).gira(-(q.inc || 0), 0, .7), ombro = 1.42, larg = .34
  const braco = (l, alvo) => {
    const [px, py] = alvo, a = [l * larg + v * .04, ombro], m = membro(a, [l * px + v * .12, py], .44, py > ombro ? -l : l)
    T.tubo(m.p, .15, saia || f.roupa !== 'avental' ? f.roupa === 'macacao' ? f.cor2 : f.cor : f.cor2, o)
    T.forma(elipse(m.fim[0], m.fim[1], .105, .10, 18), pele, { ...o, k: .04, w: .04 })
    T.linha([m.fim[0] - .02 * l, m.fim[1] + .02, m.fim[0] + .05 * l, m.fim[1] + .07], .022)
  }
  const E = q.E || SOLTO, D = q.D || SOLTO, frenteE = E[0] < .3, frenteD = D[0] < .3
  if (f.roupa === 'manto') T.forma(suave([-.42, 1.55, .42, 1.55, .72, .4, .5, .1, -.5, .1, -.72, .4]), f.cor2, { k: .1 })
  if (!frenteE) braco(-1, E)
  if (!frenteD) braco(1, D)
  // cabelo que fica atrás
  const cab = q.cab || 0, H = T.gira(-cab, 0, 1.65), cc = f.corCabelo, vx = v * .17
  if (f.cabelo === 'longo') H.forma(suave([-.62 - vx * .3, 2.3, 0, 2.78, .62 - vx * .3, 2.3, .66 - vx, 1.62, .3 - vx, 1.42, -.3 - vx, 1.42, -.66 - vx, 1.62]), cc, { ...o, k: .12 })
  if (f.cabelo === 'crespo') { const p = []; for (let i = 0; i < 13; i++) { const a = -.5 + i / 12 * 4.14; p.push(...[Math.cos(a) * (i % 2 ? .80 : .70) - vx * .4, 2.16 + Math.sin(a) * (i % 2 ? .72 : .62)]) } H.forma(suave(p), cc, { ...o, k: .14 }) }
  if (f.cabelo === 'coque') H.forma(elipse(-vx, 2.76, .23, .21), cc, { ...o, k: .06 })
  // tronco
  const sx = 1 - Math.abs(v) * .12, tronco = saia ? [-.30 * sx, 1.58, .30 * sx, 1.58, .40 * sx, 1.1, .60, .34, 0, .26, -.60, .34, -.40 * sx, 1.1] : [-.30 * sx, 1.60, 0, 1.66, .29 * sx, 1.60, .37 * sx, 1.2, .37 * sx, .74, 0, .64, -.37 * sx, .74, -.37 * sx, 1.2]
  T.forma(suave(tronco), f.roupa === 'macacao' ? f.cor2 : f.cor, { ...o, k: .15 })
  const c = v * .15, fino = { ...o, fino: 1, k: .03 }
  if (f.roupa === 'terno') {
    T.forma([-.13 + c, 1.62, .13 + c, 1.62, c, 1.02], '#f6f3ea', { ...fino, plano: 1 })
    T.forma([-.05 + c, 1.57, .05 + c, 1.57, .06 + c, 1.2, c, 1.1, -.06 + c, 1.2], f.cor2, fino)
    T.linha([c, 1.02, c, .72], .03); for (const y of [.94, .82]) T.forma(elipse(c + .08, y, .025), f.cor2, { ...o, w: 0, plano: 1 })
  } else if (f.roupa === 'farda') {
    T.forma([-.37 * sx, .98, .37 * sx, .98, .37 * sx, .87, -.37 * sx, .87], '#3b2b2a', fino); T.forma(caixa(c - .07, .86, .14, .13, .02), f.cor2, fino)
    T.linha([c, 1.6, c, 1.0], .03); for (const y of [1.45, 1.3, 1.15]) T.forma(elipse(c + .07, y, .032), f.cor2, { ...fino, plano: 1 })
    for (const l of [-1, 1]) T.forma(caixa(l * .3 - .11, 1.5, .22, .08, .04), f.cor2, fino)
  } else if (f.roupa === 'macacao') {
    T.forma(suave([-.24 + c, 1.28, .24 + c, 1.28, .365 * sx, 1.0, .365 * sx, .74, 0, .65, -.365 * sx, .74, -.365 * sx, 1.0]), f.cor, { ...o, k: .1, w: .035 })
    for (const l of [-1, 1]) { T.linha([l * .19 + c, 1.25, l * .24, 1.6], .085, f.cor, o); T.forma(elipse(l * .19 + c, 1.24, .035), '#f2d27a', { ...fino, plano: 1 }) }
    T.forma(caixa(c - .11, .94, .22, .17, .03), mistura(f.cor, '#ffffff', .1), fino)
  } else if (f.roupa === 'avental') {
    T.forma(suave([-.22 + c, 1.45, .22 + c, 1.45, .36 * sx, 1.1, .38, .45, -.38, .45, -.36 * sx, 1.1]), f.cor2, { ...o, k: .1, w: .035 }); T.linha([-.38 * sx, 1.08, .38 * sx, 1.08], .03)
  } else if (f.roupa === 'vestido' || f.roupa === 'manto') {
    T.forma(suave([-.37 * sx, 1.14, c, 1.08, .37 * sx, 1.14, .38 * sx, 1.02, c, .97, -.38 * sx, 1.02]), f.cor2, fino); T.forma(elipse(c, 1.5, .06), f.cor2, fino)
  } else {
    T.forma([-.16 + c, 1.64, c, 1.5, -.12 + c, 1.42, -.24 + c, 1.56], f.cor2, fino); T.forma([.16 + c, 1.64, c, 1.5, .12 + c, 1.42, .24 + c, 1.56], f.cor2, fino)
    T.linha([c, 1.48, c, .74], .025)
  }
  // cabeça
  H.forma(formaCabeca(f.cabeca), pele, { ...o, k: .13, w: .062 })
  const [rx, ry] = CAB[f.cabeca] || CAB.oval
  for (const l of [-1, 1]) if (l * v < .5) H.forma(elipse(l * (rx + .01) - vx * .5, 2.08, .07, .1, 16), pele, { ...o, k: .03, w: .045 })
  const px = v * .19, sx2 = 1 - Math.abs(v) * .18, tinta = '#2a1c26'
  if (f.barba === 'cheia') H.forma(suave([-rx * .93, 2.06, -.3 + px, 1.95, px, 1.99, .3 + px, 1.95, rx * .93, 2.06, rx * .72, 1.66, px * .6, 1.46, -rx * .72, 1.66]), cc, { ...o, k: .1, w: .04 })
  // olhos
  const [ox, oy] = q.olhar || [0, 0], ol = r.olho, pis = q.pisca ?? 1
  for (const l of [-1, 1]) {
    const ex = l * .2 * sx2 + px, ey = 2.17, ab = Math.max(0, ol.a) * pis
    if (ol.e > .12) H.forma(elipse(ex, ey, .135 * Math.min(1.15, .6 + ol.e * .4), .155 * Math.min(1.15, .6 + ol.e * .4) * Math.max(.12, pis), 22), '#fffdf7', { ...o, plano: 1, w: .035 })
    if (ab < .2) { const cv = ol.a * 1 < .2 ? ol.cv : -.4; H.linha(suave([ex - .1, ey - cv * .025, ex, ey + cv * .055, ex + .1, ey - cv * .025], false), .042) }
    else {
      const w = .068 * ol.p, h = .098 * ol.p * Math.min(1.15, ab), cx = ex + ox * .05, cy = ey + oy * .05
      H.forma(elipse(cx, cy, w, h, 20), tinta, { ...o, plano: 1, w: 0 }); H.forma(elipse(cx - .022 * ol.p, cy + h * .42, .021, .025, 10), '#ffffff', { ...o, plano: 1, w: 0 })
      if (ab < .65) H.linha([ex - .1, ey + h + .012, ex + .1, ey + h + .012], .04)
    }
  }
  if (f.oculos) { for (const l of [-1, 1]) { const g = elipse(l * .2 * sx2 + px, 2.16, .165, .165, 26); H.linha([...g, g[0], g[1]], .036) } H.linha([-.04 + px, 2.18, .04 + px, 2.18], .034) }
  // boca
  const b = r.boca, mx = px + b.x, my = 1.86, fala = Math.max(0, q.boca || 0), ab = Math.max(0, b.a) * (1 - fala * .25) + fala * .17, L = Math.max(.05, b.l) * sx2 * (1 - fala * .15), topo = [], base = []
  for (let i = 0; i <= 10; i++) { const u = i / 5 - 1, m = 1 - u * u; topo.push([mx + u * L, my - b.c * .09 * (m - .5) + ab * .30 * Math.sqrt(m)]); base.push([mx + u * L, my - b.c * .09 * (m - .5) - ab * .70 * Math.sqrt(m)]) }
  if (ab < .025) H.linha(topo.flat(), .045)
  else {
    H.forma([...topo.flat(), ...base.reverse().flat()], '#6b1f2c', { ...o, plano: 1, w: .04 })
    if (ab > .09) H.forma(elipse(mx, my - b.c * .045 - ab * .52, L * .5, ab * .15, 16), '#e0787c', { ...o, plano: 1, w: 0 })
    if (b.d > .1) { const g = topo.slice(1, -1), d = ab * b.d * .55; H.forma([...g.flatMap(([x, y]) => [x, y - .012]), ...g.reverse().flatMap(([x, y]) => [x, y - d])], '#fffdf7', { ...o, plano: 1, w: 0 }) }
  }
  H.linha(suave([px + v * .05 - .03, 2.05, px + v * .09 + .035, 2.01, px - .02, 1.985], false, 4), .03)
  if (f.barba === 'bigode') H.forma(suave([px, 2.0, px + .13, 2.0, px + .3, 1.9, px + .16, 1.9, px, 1.935, px - .16, 1.9, px - .3, 1.9, px - .13, 2.0]), cc, { ...o, k: .03, w: .03 })
  if (f.barba === 'cavanhaque') H.forma(suave([px - .11, 1.7, px + .11, 1.7, px + .06, 1.5, px, 1.42, px - .06, 1.5]), cc, { ...o, k: .04, w: .035 })
  // cabelo da frente
  if (f.cabelo !== 'nenhum') {
    const franja = { curto: [.52, 2.36, .2, 2.48, -.2, 2.48], lado: [.5, 2.3, .1, 2.52, -.28, 2.34], longo: [.5, 2.3, .16, 2.5, -.16, 2.5], coque: [.5, 2.34, .1, 2.5, -.12, 2.5], crespo: [.46, 2.38, .16, 2.46, -.16, 2.46], topete: [.5, 2.36, .2, 2.44, -.16, 2.42] }[f.cabelo] || [.5, 2.36, .2, 2.48, -.2, 2.48]
    const alto = f.cabelo === 'topete' && f.chapeu === 'nenhum' ? [-rx * .9, 2.42, -.44, 2.72, -.12, 2.70, .1, 2.94, .34, 2.72, rx * .95, 2.44] : [-rx * 1.0, 2.32, -rx * .7, 2.6, 0, 2.72, rx * .7, 2.6, rx * 1.0, 2.32]
    H.forma(suave([...alto, ...franja.map((n, i) => i % 2 ? n + .08 : n * (rx / .56) + px * .7), -rx * .82 + px * .3, 2.3]), cc, { ...o, k: .06, w: .045 })
  }
  // chapéus
  const ch = f.corChapeu, faixa = f.cor2
  if (f.chapeu === 'coco') { H.forma(suave([-.46, 2.48, -.44, 2.86, 0, 3.04, .44, 2.86, .46, 2.48]), ch, { ...o, k: .12 }); H.forma(caixa(-.47, 2.48, .94, .11, .02), faixa, fino); H.forma(suave([-.74, 2.52, 0, 2.44, .74, 2.52, .60, 2.40, 0, 2.34, -.60, 2.40]), ch, { ...o, k: .05 }) }
  if (f.chapeu === 'cartola') { H.forma([-.40, 2.46, -.45, 3.28, .45, 3.28, .40, 2.46], ch, { ...o, k: .13 }); H.forma([-.41, 2.5, -.42, 2.66, .42, 2.66, .41, 2.5], faixa, fino); H.forma(suave([-.72, 2.52, 0, 2.45, .72, 2.52, .62, 2.40, 0, 2.35, -.62, 2.40]), ch, { ...o, k: .05 }) }
  if (f.chapeu === 'palha') { H.forma(suave([-.40, 2.5, -.36, 2.84, 0, 2.92, .36, 2.84, .40, 2.5]), ch, { ...o, k: .1 }); H.forma([-.40, 2.5, -.395, 2.62, .395, 2.62, .40, 2.5], faixa, fino); H.forma(suave([-.96, 2.50, -.4, 2.53, .4, 2.53, .96, 2.50, .5, 2.36, -.5, 2.36]), ch, { ...o, k: .06 }); for (const x of [-.6, -.3, 0, .3, .6]) H.linha([x, 2.47, x * 1.1, 2.40], .018) }
  if (f.chapeu === 'quepe') { H.forma(suave([-.50, 2.5, -.64, 2.82, 0, 2.98, .64, 2.82, .50, 2.5]), ch, { ...o, k: .1 }); H.forma(caixa(-.51, 2.44, 1.02, .14, .03), mistura(ch, '#101522', .4), fino); H.forma(elipse(px, 2.72, .085), faixa, fino); H.forma(suave([-.4 + px, 2.45, .4 + px, 2.45, .28 + px, 2.33, -.28 + px, 2.33]), '#1f1a24', { ...o, k: .03, w: .035 }) }
  if (f.chapeu === 'bone') { H.forma(suave([-.54, 2.4, -.48, 2.74, 0, 2.86, .48, 2.74, .54, 2.4]), ch, { ...o, k: .1 }); H.forma(suave([.1 * dir, 2.48, .62 * dir, 2.46, .92 * dir, 2.36, .56 * dir, 2.35, .1 * dir, 2.38]), mistura(ch, '#101522', .15), { ...o, k: .04 }) }
  if (f.chapeu === 'touca') { H.forma(suave([-.55, 2.38, -.5, 2.74, 0, 2.9, .5, 2.74, .55, 2.38]), ch, { ...o, k: .1 }); H.forma(caixa(-.58, 2.33, 1.16, .16, .08), faixa, { ...o, k: .04, w: .04 }); H.forma(elipse(0, 2.95, .13), faixa, { ...o, k: .05, w: .04 }) }
  if (f.chapeu === 'coroa') { H.forma([-.42, 2.52, -.50, 2.96, -.23, 2.74, 0, 3.04, .23, 2.74, .50, 2.96, .42, 2.52], ch, { ...o, k: .07 }); for (const [x, c1] of [[-.24, '#d9483b'], [0, '#3c7fb0'], [.24, '#d9483b']]) H.forma(elipse(x, 2.62, .05), c1, { ...fino, fiel: 0 }) }
  // sobrancelhas: a peça que mais muda a cara, por isso vai por cima até da aba do chapéu
  const s = r.sob, corS = f.cabelo === 'nenhum' && f.barba === 'nenhuma' ? tinta : mistura(cc, tinta, luma(cc) > .62 ? .5 : .55)
  for (const l of [-1, 1]) {
    const bx = l * .21 * sx2 + px, by = 2.37 + s.y * .9 + (l > 0 ? s.as : -s.as * .3), t = s.ang * .13
    H.linha(suave([bx - l * .115, by + t, bx, by + s.cv * .05, bx + l * .125, by - t], false), .072, corS, o)
  }
  if (q.suor) H.forma(suave([.5, 2.42, .56, 2.3, .5, 2.24, .44, 2.3]), '#9fd6ee', { ...fino, plano: 1 })
  if (q.lagrima) for (const l of [-1, 1]) { const y = 2.02 - (q.lagrima % 1) * .5; H.forma(suave([l * .24 + px, y + .07, l * .24 + px + .035, y - .02, l * .24 + px, y - .05, l * .24 + px - .035, y - .02]), '#7cc4ea', { ...o, plano: 1, w: .02 }) }
  if (frenteE) braco(-1, E)
  if (frenteD) braco(1, D)
}
