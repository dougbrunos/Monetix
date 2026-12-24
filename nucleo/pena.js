// A pena desenha formas 2D em unidades locais (y para cima) e grava na lista que o navegador e o motor em C++ sabem pintar.
import { rgb, mistura, naPaleta } from './tinta.js'

export const elipse = (cx, cy, rx, ry = rx, n = 30, rot = 0) => {
  const p = [], c = Math.cos(rot), s = Math.sin(rot)
  for (let i = 0; i < n; i++) { const a = i / n * 6.28319, x = Math.cos(a) * rx, y = Math.sin(a) * ry; p.push(cx + x * c - y * s, cy + x * s + y * c) }
  return p
}
export const caixa = (x, y, w, h, r = 0) => {
  if (!r) return [x, y, x + w, y, x + w, y + h, x, y + h]
  r = Math.min(r, w / 2, h / 2)
  const p = []
  for (const [cx, cy, a] of [[x + w - r, y + h - r, 0], [x + r, y + h - r, 1], [x + r, y + r, 2], [x + w - r, y + r, 3]])
    for (let i = 0; i <= 6; i++) { const t = (a + i / 6) * 1.5708; p.push(cx + Math.cos(t) * r, cy + Math.sin(t) * r) }
  return p
}
/** Passa uma curva lisa pelos pontos. */
export const suave = (p, fechada = true, k = 6) => {
  const n = p.length / 2, g = i => { i = fechada ? (i + n) % n : Math.min(n - 1, Math.max(0, i)); return [p[2 * i], p[2 * i + 1]] }, s = []
  for (let i = 0; i < (fechada ? n : n - 1); i++) {
    const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t
      for (const e of [0, 1]) s.push(.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3))
    }
  }
  if (!fechada) s.push(...g(n - 1))
  return s
}

export class Pena {
  /** m = matriz [a,b,c,d,e,f] do espaço local para a tela; nevoa = {cor, t} */
  constructor(ops, estilo, m, nevoa) { this.ops = ops; this.e = estilo; this.m = m; this.n = nevoa; this.esc = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) }
  com(a, b, c, d, e, f) { const m = this.m; return new Pena(this.ops, this.e, [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]], this.n) }
  move(x, y) { return this.com(1, 0, 0, 1, x, y) }
  escala(x, y = x) { return this.com(x, 0, 0, y, 0, 0) }
  gira(g, x = 0, y = 0) { const a = g * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return this.com(c, s, -s, c, x - x * c + y * s, y - x * s - y * c) }
  pts(p) { const m = this.m, s = new Array(p.length); for (let i = 0; i < p.length; i += 2) { s[i] = m[0] * p[i] + m[2] * p[i + 1] + m[4]; s[i + 1] = m[1] * p[i] + m[3] * p[i + 1] + m[5] } return s }
  cor(c, forca = this.e.fidelidade) {
    c = naPaleta(c, this.e.paleta, forca)
    if (this.e.banho) c = mistura(c, this.e.banho[0], this.e.banho[1])          // luz da hora do dia
    return this.n?.t ? mistura(c, this.n.cor, this.n.t) : c
  }
  /** opções: w = traço em unidades locais (0 = sem), k = largura da sombra, plano = sem sombra, a = alfa, fiel = não puxar para a paleta */
  forma(p, cor, o = {}) {
    const e = this.e, c = this.cor(cor, o.fiel ? 0 : e.fidelidade), w = (o.w ?? .05) * e.traco * this.esc, op = { p: this.pts(p), f: c, a: o.a ?? 1 }
    if (o.cor2) { op.f2 = this.cor(o.cor2, o.fiel ? 0 : e.fidelidade); op.y1 = this.m[3] * o.y1 + this.m[5]; op.y2 = this.m[3] * o.y2 + this.m[5] }
    if (!o.plano) { op.k = (o.k ?? .1) * this.esc; op.s = mistura(c, e.sombra, .42); if (e.tons > 2) op.h = mistura(c, e.brilho, .38) }
    if (w > .15) { op.c = this.contorno(); op.w = w * (o.fino ? e.dentro : 1) }
    this.ops.push(op); return this
  }
  contorno() { return this.n?.t ? mistura(this.e.contorno, this.n.cor, this.n.t * .8) : rgb(this.e.contorno) }
  linha(p, w, cor, o = {}) { this.ops.push({ ab: 1, p: this.pts(p), c: cor ? this.cor(cor, o.fiel ? 0 : this.e.fidelidade) : this.contorno(), w: w * this.esc * (cor ? 1 : this.e.traco), a: o.a ?? 1 }); return this }
  /** Membro ou cano: risco grosso com contorno. */
  tubo(p, w, cor, o = {}) {
    this.linha(p, w / this.e.traco + (o.w ?? .05) * 1.7)          // linha() já aplica o traço do estilo
    this.linha(p, w, cor, o)
    if (this.e.tons > 1 && !o.plano) this.move(this.e.lx * w * .2, this.e.ly * w * .2).linha(p, w * .4, mistura(naPaleta(cor, this.e.paleta, o.fiel ? 0 : this.e.fidelidade), this.e.brilho, .22), { fiel: 1 })
    return this
  }
  mancha(cx, cy, rx, ry, cor, a) { const [x, y] = this.pts([cx, cy]); this.ops.push({ m: [x, y, rx * Math.hypot(this.m[0], this.m[1]), ry * Math.hypot(this.m[2], this.m[3])], f: rgb(cor), a }); return this }
}
