// O mundo em 3D: câmera, chão, blocos e placas. Tudo em metros. x = direita, y = fundo, z = altura.
import { Pena, elipse, suave, caixa } from './pena.js'
import { mistura, naPaleta, rgb } from './tinta.js'
import { OBJETOS, desenhaObjeto } from './objetos.js'

export const sorte = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], pto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], uni = a => { const n = Math.hypot(...a) || 1; return a.map(v => v / n) }, vet = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const PERTO = .25, NIVEIS = [0, 2.5, 5, 9, 15, 24]
const CEUS = {
  dia:   { alto: '#3f8fd0', baixo: '#cfeaf2', nevoa: '#cfe4ea', nuvem: '#ffffff', banho: null },
  tarde: { alto: '#6b4f96', baixo: '#ffb066', nevoa: '#f3b48a', nuvem: '#ffd9b8', banho: ['#ff8a4a', .13] },
  noite: { alto: '#141a40', baixo: '#3c4f8c', nevoa: '#34437a', nuvem: '#55659c', banho: ['#1c2658', .42] },
}

export class Palco {
  constructor(cam, W, H, estilo, hora, t) {
    this.cam = cam; this.W = W; this.H = H; this.t = t; this.ceu = CEUS[hora] || CEUS.dia; this.hora = hora
    this.F = uni(sub(cam.A, cam.C)); const R = uni(vet(this.F, [0, 0, 1])), U = vet(R, this.F), g = (cam.giro || 0) * Math.PI / 180, c = Math.cos(g), s = Math.sin(g)
    this.R = R.map((v, i) => v * c + U[i] * s); this.U = U.map((v, i) => v * c - R[i] * s)
    this.e = { ...estilo, banho: this.ceu.banho }
    this.L = uni([estilo.lx, -.55, estilo.ly]); this.fundo = []; this.itens = []
  }
  ve(p) { const d = sub(p, this.cam.C); return [pto(d, this.R), pto(d, this.U), pto(d, this.F)] }
  tela([x, y, d]) { const k = this.cam.f / d; return [this.W / 2 + x * k, this.H / 2 - y * k] }
  nevoa(d) { return { cor: rgb(this.nev || this.ceu.nevoa), t: this.semNevoa ? 0 : Math.min(.86, (1 - Math.exp(-Math.max(0, d - 6) / 42)) * this.e.nevoa) } }
  /** Polígono em 3D, cortado no plano perto da lente. */
  poli(ops, pts, cor, o = {}) {
    let v = pts.map(p => this.ve(p)); const s = []
    for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length], da = a[2] > PERTO, db = b[2] > PERTO; if (da) s.push(a); if (da !== db) { const k = (PERTO - a[2]) / (b[2] - a[2]); s.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, PERTO]) } }
    if (s.length < 3) return
    const p = s.flatMap(q => this.tela(q)), d = s.reduce((m, q) => m + q[2], 0) / s.length
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]) }
    if (x1 < -40 || x0 > this.W + 40 || y1 < -40 || y0 > this.H + 40) return
    const P = new Pena(ops, this.e, [1, 0, 0, 1, 0, 0], this.nevoa(o.dist ?? d))
    P.forma(p, cor, { plano: 1, ...o, w: (o.w ?? 0) * this.cam.f / Math.max(1.2, d) })
  }
  /** Placa 2D de pé, virada para a lente. `fn(pena)` desenha em metros, y para cima. */
  placa(x, y, z, fn, esc = 1, o = {}) {
    const v = this.ve([x, y, z]); if (v[2] < .45) return
    const e = this.e, k = this.cam.f / v[2] * esc, [sx, sy] = this.tela(v); if (sx < -k * 4 - 200 || sx > this.W + k * 4 + 200) return
    this.itens.push({ d: v[2] + (o.recuo || 0), fn: ops => fn(new Pena(ops, e, [k, 0, 0, -k, sx, sy], this.nevoa(v[2]))) })
  }
  objeto(tipo, x, y, esc = 1, extra = {}) {
    const ob = typeof tipo === 'object' ? tipo : OBJETOS[tipo]; if (!ob) return
    if (!extra.semSombra) this.sombra(x, y, (ob.largura || 1) * .55 * esc)
    this.placa(x, y, extra.z || 0, P => desenhaObjeto(P.escala(extra.vira ? -1 : 1, 1), ob, this.t), esc)
  }
  sombra(x, y, r, a = .42) { this.fundo.push(ops => { const v = this.ve([x, y, .01]); if (v[2] < .4) return; const [sx, sy] = this.tela(v), k = this.cam.f / v[2], [, y2] = this.tela(this.ve([x, y + .5, .01])), alt = Math.max(.16, Math.abs(y2 - sy) / (k * .5)); ops.push({ m: [sx - this.e.lx * r * k * .28, sy, r * k * 1.25, r * k * 1.25 * alt], f: rgb(this.e.sombra), a: this.e.sombraChao ? a * 1.5 : 0 }) }) }
  luzFace(n, cor) { const l = pto(n, this.L); return l > .35 ? mistura(cor, this.e.brilho, .16) : l < -.1 ? mistura(cor, this.e.sombra, .42) : this.e.tons > 2 ? mistura(cor, this.e.sombra, .16) : cor }
  /** Bloco 3D: prédio, caixa, parede. `det(ops, ponto(u,v), largura, face)` desenha em cima de cada lado. */
  bloco(x, y, z, l, p, a, cor, o = {}) {
    const g = (o.giro || 0) * Math.PI / 180, c = Math.cos(g), s = Math.sin(g), pt = (u, v, h) => [x + u * c - v * s, y + u * s + v * c, z + h], meio = this.ve(pt(0, 0, a / 2))
    this.itens.push({ d: (o.dist ?? meio[2]), fn: ops => {
      const lados = [[-l / 2, -p / 2, l, 0, [s, -c, 0], 0], [l / 2, -p / 2, p, 1, [c, s, 0], 1], [l / 2, p / 2, l, 2, [-s, c, 0], 2], [-l / 2, p / 2, p, 3, [-c, -s, 0], 3]]
      for (const [u, v, larg, k, n, face] of lados) {
        const em = (q, h) => k === 0 ? pt(u + q, v, h) : k === 1 ? pt(u, v + q, h) : k === 2 ? pt(u - q, v, h) : pt(u, v - q, h)
        if (pto(n, sub(this.cam.C, em(larg / 2, a / 2))) <= 0) continue
        this.poli(ops, [em(0, 0), em(larg, 0), em(larg, a), em(0, a)], this.luzFace(n, this.pal(cor)), { w: o.w ?? .05, fiel: 1 }); o.det?.(ops, em, larg, face, n)
      }
      if (this.cam.C[2] > z + a) this.poli(ops, [pt(-l / 2, -p / 2, a), pt(l / 2, -p / 2, a), pt(l / 2, p / 2, a), pt(-l / 2, p / 2, a)], this.luzFace([0, 0, 1], this.pal(o.topo || cor)), { w: o.w ?? .05, fiel: 1 })
      o.depois?.(ops, pt)
    } })
  }
  pal(c) { return naPaleta(c, this.e.paleta, this.e.fidelidade) }
  horizonte() { const v = this.ve([this.cam.C[0] + this.F[0] * 4000, this.cam.C[1] + this.F[1] * 4000, 0]); return v[2] > 0 ? this.tela(v)[1] : this.H / 2 }
  pinturaDoCeu(nuvens = 6) {
    const h = this.horizonte(), W = this.W, P = ops => new Pena(ops, this.e, [1, 0, 0, 1, 0, 0])
    this.fundo.push(ops => {
      P(ops).forma([-60, -60, W + 60, -60, W + 60, h + 60, -60, h + 60], this.ceu.alto, { plano: 1, w: 0, cor2: this.ceu.baixo, y1: h - this.H * .55, y2: h })
      const s = this.tela(this.ve([this.cam.C[0] + this.e.lx * 520, 1000, 330])), r = W * .055
      if (this.hora === 'noite') { const R = sorte(5); for (let i = 0; i < 70; i++) { const q = this.ve([(R() - .5) * 2600, 1000, 60 + R() * 900]); if (q[2] > 0) { const [x, y] = this.tela(q); ops.push({ m: [x, y, 4 + R() * 4, 4 + R() * 4], f: [1, 1, .9], a: .5 + .4 * Math.sin(this.t * 2 + i) }) } } }
      ops.push({ m: [...s, r * 4.5, r * 4.5], f: rgb(this.hora === 'noite' ? '#9fb0ff' : '#fff0c0'), a: .5 }); P(ops).forma(elipse(s[0], s[1], r, r), this.hora === 'noite' ? '#f2f0dc' : '#fff3c4', { plano: 1, w: 0, fiel: 1 })
    })
    const R = sorte(11)
    for (let i = 0; i < nuvens; i++) {
      const x = -330 + i / Math.max(1, nuvens - 1) * 660 + R() * 60 + this.t * 2.2, z = 95 + R() * 170, e = 26 + R() * 26, f = R()
      this.fundo.push(ops => { const v = this.ve([x, 600, z]); if (v[2] < 1) return; const k = this.cam.f / v[2] * e, [sx, sy] = this.tela(v); if (sx < -k * 2 || sx > W + k * 2) return; new Pena(ops, { ...this.e, traco: this.e.traco * .5 }, [k, 0, 0, -k, sx, sy]).forma(suave([-1.25, 0, -1.05, .34, -.6, .36 + f * .15, -.35, .72, .2, .66 + f * .2, .5, .4, .95, .38, 1.2, .02, 0, -.12]), this.ceu.nuvem, { k: .16, w: .04 }) })
    }
  }
  chao(cor, longe) {
    const h = Math.max(-50, this.horizonte()), W = this.W, H = this.H
    this.fundo.push(ops => { if (h < H + 40) new Pena(ops, this.e, [1, 0, 0, 1, 0, 0]).forma([-60, h, W + 60, h, W + 60, H + 60, -60, H + 60], mistura(this.pal(longe || cor), this.ceu.nevoa, this.semNevoa ? 0 : .6), { plano: 1, w: 0, cor2: this.pal(cor), y1: h, y2: h + H * .22, fiel: 1 }) })
  }
  noChao(pts, cor, o) { this.fundo.push(ops => this.poli(ops, pts.map(([x, y]) => [x, y, o?.z || 0]), cor, o)) }
  serra(dist, alto, cor, semente, pontas = 26) {
    const R = sorte(semente), P = []; for (let i = 0; i <= pontas; i++) P.push([(i / pontas - .5) * dist * 3.4, dist, alto * (.35 + .65 * R())])
    this.fundo.push(ops => this.poli(ops, [...P, [dist * 1.7, dist, -8], [-dist * 1.7, dist, -8]], cor, { dist: dist * .35 }))
  }
  /** Junta tudo em camadas: do mais longe para o mais perto, com desfoque pela distância do foco. */
  camadas() {
    const C = [{ b: 0, ops: [] }]; for (const f of this.fundo) f(C[0].ops)
    for (const i of this.itens.sort((a, b) => b.d - a.d)) {
      const q = Math.abs(1 - this.cam.foco / Math.max(.3, i.d)) * 9 * this.e.desfoque, n = NIVEIS.reduce((m, v) => Math.abs(v - q) < Math.abs(m - q) ? v : m, 0), b = q < 1.6 ? 0 : n * this.W / 1080 * (this.W > this.H ? .56 : 1)
      if (C.at(-1).b !== b) C.push({ b, ops: [] }); i.fn(C.at(-1).ops)
    }
    return C
  }
}

// ---------- lugares ----------
const janelas = (W, cor, luz, passo = 1.5, alt = 1.9) => (ops, em, l, face, n) => {
  const nx = Math.max(1, Math.round((l - .6) / passo)), a = em(0, 0)[2], H = W.alto, ny = Math.floor((H - 2.4) / alt), R = sorte(face * 7 + Math.round(l * 10) + ny)
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const u = (i + .5) * l / nx, v = 2.7 + j * alt, acesa = R() < luz
    W.P.poli(ops, [em(u - .36, v), em(u + .36, v), em(u + .36, v + 1.1), em(u - .36, v + 1.1)], acesa ? '#ffd56a' : cor, { w: .035, fino: 1 })
    if (!acesa) W.P.poli(ops, [em(u - .30, v + .5), em(u + .02, v + .06), em(u + .2, v + .06), em(u - .30, v + .75)], mistura(cor, '#ffffff', .35))
    W.P.poli(ops, [em(u - .46, v - .12), em(u + .46, v - .12), em(u + .46, v), em(u - .46, v)], '#efe3cb')
  }
}
const predio = (P, x, y, l, p, a, cor, giro = 0) => P.bloco(x, y, 0, l, p, a, cor, { giro, det: (ops, em, larg, face, n) => {
  janelas({ P, alto: a }, '#4a6d8c', P.hora === 'dia' ? .04 : .5)(ops, em, larg, face, n)
  P.poli(ops, [em(-.0, a - .45), em(larg, a - .45), em(larg, a), em(0, a)], P.luzFace(n, P.pal('#e9d9bb')), { w: .04, fiel: 1 }); P.poli(ops, [em(0, 0), em(larg, 0), em(larg, 2.1), em(0, 2.1)], P.luzFace(n, P.pal(mistura(cor, '#3a2c3c', .35))), { w: .04, fiel: 1 })
  for (let u = 1; u < larg - .8; u += 2.3) P.poli(ops, [em(u, .1), em(u + 1.3, .1), em(u + 1.3, 1.7), em(u, 1.7)], P.hora === 'dia' ? '#f0d9a2' : '#ffd56a', { w: .04, fino: 1 })
} })
const tufos = (P, cor, area, n, semente, alt = .5) => { const R = sorte(semente); for (let i = 0; i < n; i++) { const x = area[0] + R() * (area[1] - area[0]), y = area[2] + R() * (area[3] - area[2]), e = alt * (.6 + R() * .8), f = R() * 6; P.placa(x, y, 0, q => { const v = Math.sin(P.t * 1.9 + f) * .1; q.forma([-.28, 0, -.36 + v, .55, -.13, .16, -.04 + v, .95, .1, .18, .3 + v, .66, .26, 0], cor, { k: .06, w: .035 }) }, e) } }
const pedras = (P, cor, area, n, semente, tam = .5) => { const R = sorte(semente); for (let i = 0; i < n; i++) { const x = area[0] + R() * (area[1] - area[0]), y = area[2] + R() * (area[3] - area[2]), e = tam * (.5 + R()); P.sombra(x, y, .5 * e, .25); P.placa(x, y, 0, q => q.forma(suave([-.6, 0, -.5, .38, -.1, .6, .35, .45, .62, .05]), cor, { k: .16 }), e) } }
const casa = (P, x, y, l, p, a, cor, telha, giro) => P.bloco(x, y, 0, l, p, a, cor, { giro, det: (ops, em, larg, f, n) => { P.poli(ops, [em(larg * .4, 0), em(larg * .6, 0), em(larg * .6, 1.7), em(larg * .4, 1.7)], '#7d4a34', { w: .04 }); for (const u of [.18, .8]) P.poli(ops, [em(larg * u - .4, 1), em(larg * u + .4, 1), em(larg * u + .4, 1.8), em(larg * u - .4, 1.8)], P.hora === 'dia' ? '#a9d6e4' : '#ffd56a', { w: .04 }) },
  depois: (ops, pt) => { const L = l / 2 + .35, D = p / 2 + .35, z = a, H = a + p * .5, A = [pt(-L, -D, z), pt(L, -D, z), pt(L, 0, H), pt(-L, 0, H)], B = [pt(-L, D, z), pt(L, D, z), pt(L, 0, H), pt(-L, 0, H)]; P.poli(ops, B, mistura(telha, P.e.sombra, .35), { w: .05 }); P.poli(ops, [pt(-L, -D, z), pt(-L, D, z), pt(-L, 0, H)], cor, { w: .05 }); P.poli(ops, [pt(L, -D, z), pt(L, D, z), pt(L, 0, H)], cor, { w: .05 }); P.poli(ops, A, telha, { w: .05 }) } })
const poste = (P, x, y) => { P.sombra(x, y, .25); P.placa(x, y, 0, q => { q.tubo([0, 0, 0, 3.3], .11, '#3b4a55'); q.mancha(0, 3.6, 1.1, 1.1, '#ffd98a', P.hora === 'dia' ? 0 : .6); q.forma(suave([-.2, 3.3, .2, 3.3, .28, 3.75, 0, 3.95, -.28, 3.75]), P.hora === 'dia' ? '#f4ecd0' : '#ffe08a'); q.forma(caixa(-.2, 0, .4, .25, .05), '#3b4a55') }) }

export const LUGARES = {
  cidade: { nome: 'Cidade', f(P) {
    P.pinturaDoCeu(5); P.chao('#7f8391', '#a4a7b3')
    P.noChao([[-60, -8], [60, -8], [60, 4.2], [-60, 4.2]], '#6e7282'); P.noChao([[-60, 4.2], [60, 4.2], [60, 7], [-60, 7]], '#c9c2b6', { w: .05 }); for (let x = -30; x < 30; x += 1.4) P.noChao([[x, 4.2], [x + .03, 4.2], [x + .03, 7], [x, 7]], '#9b9489')
    for (let x = -31; x < 30; x += 3) P.noChao([[x, 1.5], [x + 1.5, 1.5], [x + 1.5, 1.72], [x, 1.72]], '#f0e2b4')
    const R = sorte(21), C = ['#c96a4a', '#d9a45a', '#b8574c', '#7f97a8', '#cf8a66', '#a8706a']
    for (let i = 0; i < 11; i++) predio(P, -33 + i * 6.4, 11 + (i % 2) * .8, 6, 7, 8 + R() * 9, C[i % 6]); for (let i = 0; i < 9; i++) predio(P, -46 + i * 11, 27, 9, 8, 17 + R() * 16, C[(i + 3) % 6])
    for (const x of [-7.5, -2.6, 3, 8]) poste(P, x, 4.7); P.objeto('arvore', 5.6, 6, 1); P.objeto('arvore', -5.2, 6, 1.05); P.objeto('caixote', -2.3, -1.4, .75); P.objeto('barril', 2.6, -1.1, .8)
  } },
  praca: { nome: 'Praça', f(P) {
    P.pinturaDoCeu(6); P.chao('#d3b795', '#d9c6a8')
    for (let y = -7; y < 14; y += 1.2) for (let x = -10; x < 10; x += 1.2) if ((Math.round(x / 1.2) + Math.round(y / 1.2)) % 2) P.noChao([[x, y], [x + 1.2, y], [x + 1.2, y + 1.2], [x, y + 1.2]], '#c4a37e')
    P.bloco(0, 19, 0, 24, 6, 8.5, '#eed9ae', { det: (ops, em, l, f, n) => { if (f) return; for (let u = 1; u < l; u += 2.75) { P.poli(ops, [em(u, .8), em(u + .55, .8), em(u + .55, 6.6), em(u, 6.6)], '#fbf1d8', { w: .04 }); P.poli(ops, [em(u + .95, 1), em(u + 2.2, 1), em(u + 2.2, 5.4), em(u + .95, 5.4)], P.hora === 'dia' ? '#5b7f96' : '#ffd56a', { w: .04 }) } P.poli(ops, [em(-.3, 6.7), em(l + .3, 6.7), em(l + .3, 7.4), em(-.3, 7.4)], '#fbf1d8', { w: .05 }) }, depois: (ops, pt) => P.poli(ops, [pt(-5, -3.2, 8.5), pt(5, -3.2, 8.5), pt(0, -3.2, 11.6)], '#fbf1d8', { w: .05 }) })
    for (const [x, c] of [[-21, '#c97a58'], [21, '#a8b08a']]) predio(P, x, 16, 9, 9, 11, c)
    for (const [x, y, e] of [[-6.4, 8, 1.2], [6.2, 8.5, 1.25], [-9.5, 4, 1.15], [9.6, 4.5, 1.1]]) P.objeto('arvore', x, y, e); poste(P, -3.7, 5); poste(P, 3.9, 5.2)
    P.itens.push({ d: P.ve([0, 6, 5])[2], fn: ops => { for (let i = 0; i < 16; i++) { const h = u => 5.3 - Math.sin(u / 16 * Math.PI) * 1.1 + Math.sin(P.t * 2 + u) * .04, a = [-6.4 + i * .8, 6, h(i)], b = [-6.4 + (i + 1) * .8, 6, h(i + 1)], m = [(a[0] + b[0]) / 2, 6 + Math.sin(P.t * 3 + i) * .1, a[2] - .7]; P.poli(ops, [a, b, m], ['#d9483b', '#f0b93a', '#2f7f95', '#fbf1d8'][i % 4], { w: .03 }) } } })
    P.objeto('caixote', 2.2, -1.5, .7); tufos(P, '#6ba357', [-3, -2, -1.7, -1.2], 3, 4, .6)
  } },
  campo: { nome: 'Campo', f(P) {
    P.pinturaDoCeu(7); P.serra(260, 34, '#7fa7a0', 4); P.serra(150, 17, '#8cba74', 9, 18); P.chao('#7fb257', '#a5c777')
    P.noChao([[-1.6, -9], [1.8, -9], [.5, 34], [-.4, 34]], '#d2a871'); const R = sorte(3); for (let i = 0; i < 26; i++) { const x = (i % 2 ? 1 : -1) * (2.6 + R() * 11), y = -4 + R() * 24; P.noChao([[x, y], [x + 1.2, y + .1], [x + 1, y + .5], [x - .2, y + .4]], '#94c266') }
    casa(P, -6.8, 16, 5, 4.4, 2.7, '#f1e2c2', '#c9553f', 14); for (let i = 0; i < 14; i++) P.bloco(-13 + i * 2, 6.8, 0, .16, .12, 1.05, '#a8703e', { w: .035, dist: P.ve([-13 + i * 2, 6.8, .5])[2] - .1 })
    for (const z of [.4, .8]) P.bloco(0, 6.8, z, 27, .07, .13, '#c18a52', { w: .035 }); for (const [x, y, e] of [[5.6, 11, 1.4], [9, 17, 1.6], [-13, 14, 1.5], [3.4, 25, 1.7]]) P.objeto('arvore', x, y, e)
    tufos(P, '#e2bd5a', [-9, 9, 7.5, 10], 30, 5, .9); tufos(P, '#5f9e4c', [-4.5, 4.5, 2.4, 5.4], 9, 6, .45); tufos(P, '#4f8c46', [-2.7, -1.5, -2, -1], 3, 8, .75); tufos(P, '#4f8c46', [1.8, 3, -2, -1.1], 3, 12, .7)
  } },
  deserto: { nome: 'Deserto', f(P) {
    P.pinturaDoCeu(3); P.serra(280, 26, '#b9785f', 14); P.chao('#dfa066', '#efc08a')
    const R = sorte(8); for (const [x, y, l, a] of [[-52, 95, 34, 24], [46, 110, 44, 31], [4, 150, 30, 20]]) P.bloco(x, y, 0, l, 18, a, '#c96a45', { giro: 12, w: .3, det: (ops, em, w) => { for (let h = 4; h < a; h += 5) P.poli(ops, [em(0, h), em(w, h + .8), em(w, h + 1.9), em(0, h + 1.1)], '#e08c5c', { dist: 60 }) } })
    for (let i = 0; i < 24; i++) { const x = (R() - .5) * 24, y = -4 + R() * 20, a = R() * 3, q = .5 + R(); P.noChao([[x, y], [x + Math.cos(a) * q, y + Math.sin(a) * q], [x + Math.cos(a) * q + .05, y + Math.sin(a) * q + .04]], '#b5714a') }
    for (const [x, y, e] of [[-3.7, 5, 1.25], [4.4, 7, 1.5], [-8, 14, 1.7], [9, 16, 1.5]]) P.objeto('cacto', x, y, e); pedras(P, '#c4835c', [-8, 8, 4, 12], 9, 5, .7); pedras(P, '#b57450', [-2.8, -1.7, -1.8, -1.2], 2, 9, .55); tufos(P, '#c9a052', [1.8, 2.9, -1.8, -1], 3, 7, .6)
  } },
  interior: { nome: 'Sala', f(P) {
    P.semNevoa = true; P.chao('#a8683f'); for (let y = -7; y < 6; y += .55) P.noChao([[-9, y], [9, y], [9, y + .03], [-9, y + .03]], '#7d4a2e')
    const P2 = P, parede = '#b9c9a8', F = 5
    P.noChao([[-8, F], [8, F], [8, F]], parede); P.fundo.push(ops => { P2.poli(ops, [[-8, F, 0], [8, F, 0], [8, F, 7], [-8, F, 7]], parede); for (let x = -7.6; x < 8; x += .8) P2.poli(ops, [[x, F, 1.1], [x + .28, F, 1.1], [x + .28, F, 7], [x, F, 7]], '#a9bb98'); P2.poli(ops, [[-8, F, 0], [8, F, 0], [8, F, 1.05], [-8, F, 1.05]], '#7d4d38', { w: .05 }); for (let x = -7.8; x < 8; x += 1.3) P2.poli(ops, [[x, F, .2], [x + 1, F, .2], [x + 1, F, .85], [x, F, .85]], '#93603f', { w: .03 })
      for (const [x, l] of [[-6.5, -1], [6.5, 1]]) { P2.poli(ops, [[x, F, 0], [x, -9, 0], [x, -9, 7], [x, F, 7]], l * P2.e.lx > 0 ? '#93a585' : '#c6d4b4'); P2.poli(ops, [[x, F, 0], [x, -9, 0], [x, -9, 1.05], [x, F, 1.05]], '#6d4230', { w: .05 }) }
      const jan = [-3.9, -1.7]; P2.poli(ops, [[jan[0] - .15, F, 1.45], [jan[1] + .15, F, 1.45], [jan[1] + .15, F, 4.35], [jan[0] - .15, F, 4.35]], '#f3e3bf', { w: .05 }); P2.poli(ops, [[jan[0], F, 1.6], [jan[1], F, 1.6], [jan[1], F, 4.2], [jan[0], F, 4.2]], P2.ceu.baixo, { w: .04, fiel: 1 }); P2.poli(ops, [[-2.85, F, 1.6], [-2.75, F, 1.6], [-2.75, F, 4.2], [-2.85, F, 4.2]], '#f3e3bf'); P2.poli(ops, [[jan[0], F, 2.9], [jan[1], F, 2.9], [jan[1], F, 3], [jan[0], F, 3]], '#f3e3bf')
      for (const [x, z, l, a, c] of [[.4, 2.3, 1.3, 1.6, '#3f7f8c'], [2.4, 2.9, 1, 1, '#d98a4a'], [2.35, 1.6, 1.1, .9, '#8c4a5c']]) { P2.poli(ops, [[x - .12, F, z - .12], [x + l + .12, F, z - .12], [x + l + .12, F, z + a + .12], [x - .12, F, z + a + .12]], '#e0b04a', { w: .045 }); P2.poli(ops, [[x, F, z], [x + l, F, z], [x + l, F, z + a], [x, F, z + a]], c, { w: .03 }); P2.poli(ops, [[x, F, z], [x + l, F, z], [x + l, F, z + a * .3], [x + l * .55, F, z + a * .62], [x, F, z + a * .25]], '#f0d9a2') } })
    P.noChao(Array.from({ length: 28 }, (_, i) => [Math.cos(i / 28 * 6.283) * 2.6, .5 + Math.sin(i / 28 * 6.283) * 1.7]), '#a83f3c', { w: .05 }); P.noChao(Array.from({ length: 28 }, (_, i) => [Math.cos(i / 28 * 6.283) * 2.1, .5 + Math.sin(i / 28 * 6.283) * 1.3]), '#e0b04a'); P.noChao(Array.from({ length: 28 }, (_, i) => [Math.cos(i / 28 * 6.283) * 1.9, .5 + Math.sin(i / 28 * 6.283) * 1.15]), '#b84a42')
    P.objeto('relogio', 4.4, 4.5, 1.3); P.objeto('mesa', -3.4, 3.9, 1.1); P.objeto('lampiao', -3.4, 3.88, .9, { z: .88, semSombra: 1 }); P.objeto('caixote', 2.1, -1.5, .7)
  } },
  palco: { nome: 'Palco', f(P) {
    P.semNevoa = true; P.chao('#9c5c3a'); P.fundo.push(ops => { P.poli(ops, [[-14, 6, -1], [14, 6, -1], [14, 6, 11], [-14, 6, 11]], '#3d2440'); for (let i = 0; i < 22; i++) { const x = -9 + i * .82, o = Math.sin(P.t * .8 + i) * .04; P.poli(ops, [[x + o, 5.6, 0], [x + .82 + o, 5.6, 0], [x + .82, 5.6, 9], [x, 5.6, 9]], i % 2 ? '#b8333c' : '#94252f', { w: .03 }) } P.poli(ops, [[-9, 5.6, 0], [9, 5.6, 0], [9, 5.6, .25], [-9, 5.6, .25]], '#e0b04a', { w: .03 }) })
    for (let y = -6; y < 5.6; y += .6) P.noChao([[-9, y], [9, y], [9, y + .035], [-9, y + .035]], '#74402a'); P.noChao(Array.from({ length: 28 }, (_, i) => [Math.cos(i / 28 * 6.283) * 2.3, .2 + Math.sin(i / 28 * 6.283) * 1.4]), '#e6b478')
    P.itens.push({ d: 9, fn: ops => { for (const [x, l] of [[-4, 1], [4, -1]]) { const a = P.ve([x, 3, 8]), b = P.ve([-1.5 * l * -.2 - 1.3, .2, 0]), c = P.ve([1.3, .2, 0]); if (Math.min(a[2], b[2], c[2]) > .4) ops.push({ p: [...P.tela(a), ...P.tela(b), ...P.tela(c)], f: rgb('#fff0c0'), a: .13 }) } } })
    for (const x of [-5.4, 5.4]) P.placa(x, 3.4, 0, q => q.forma(suave([-.9, 0, .9, 0, .7, 3, 1.3, 7, -1.3, 7, -.7, 3]), '#a82c36', { k: .25 }))
    const R = sorte(6); for (let i = 0; i < 9; i++) { const x = -3.6 + i * .9, b = Math.sin(P.t * 3 + i * 2) * .04, c = ['#3a2a44', '#43304a', '#33283f'][i % 3]; P.placa(x, -2.05 - (i % 2) * .3, .02 + b, q => { q.forma(suave([-.42, -.4, .42, -.4, .34, .12, 0, .22, -.34, .12]), c, { plano: 1 }); q.forma(elipse(0, .36, .25, .25), c, { plano: 1 }) }, .8 + R() * .2) }
  } },
  porto: { nome: 'Porto', f(P) {
    P.pinturaDoCeu(6); P.serra(300, 20, '#6f9aa6', 17); P.chao('#2f86a6', '#7fc0cc'); const R = sorte(13)
    for (let i = 0; i < 46; i++) { const x = (R() - .5) * 60, y = 6 + R() * R() * 60, l = 1 + R() * 2, m = Math.sin(P.t * 1.2 + i) * .4; P.noChao([[x + m, y], [x + l + m, y], [x + l * .7 + m, y + .16], [x + l * .3 + m, y + .16]], '#a5dbe0') }
    P.noChao([[-9, -9], [9, -9], [9, 5], [-9, 5]], '#b98250', { w: .06 }); for (let y = -8; y < 5; y += .65) P.noChao([[-9, y], [9, y], [9, y + .05], [-9, y + .05]], '#7d5236'); P.bloco(0, 5.05, -.5, 18, .1, .5, '#8a5a38', { dist: 99 })
    for (const x of [-6, -2.6, 2.8, 6]) { P.sombra(x, 4.4, .3); P.placa(x, 4.4, 0, q => { q.forma(suave([-.2, 0, .2, 0, .18, .8, 0, .9, -.18, .8]), '#6b4a3a'); q.tubo([-.19, .5, .19, .5], .1, '#e6d3a4') }) }
    P.objeto('barco', -4.6 + Math.sin(P.t * .5) * .1, 13, 1.5, { z: Math.sin(P.t * 1.1) * .08 - .2, semSombra: 1 }); P.objeto('barco', 7, 24, 1.8, { z: -.2, semSombra: 1, vira: 1 }); P.objeto('caixote', 3.5, 2.6, 1); P.objeto('barril', 4.3, 2.2, 1); P.objeto('barril', -2.1, -1.4, .8)
    for (let i = 0; i < 4; i++) P.placa(-6 + i * 3.4 + P.t * .5, 12, 5.4 + i % 2 * 1.2, q => { const a = Math.sin(P.t * 5 + i * 2) * .2; q.linha(suave([-.5, .1 + a, -.2, .16, 0, 0, .2, .16, .5, .1 + a], false), .07) })
  } },
  floresta: { nome: 'Floresta', f(P) {
    P.nev = P.hora === 'noite' ? '#25406a' : P.hora === 'tarde' ? '#e8a878' : '#b9dcb0'; P.pinturaDoCeu(2); P.serra(110, 26, '#6fa877', 5, 44); P.chao('#5c8f4e', '#8fbf7a')
    P.noChao([[-1.3, -8], [1.7, -8], [2.2, 6], [.2, 22], [-.4, 22], [.4, 6]], '#c49a68'); const R = sorte(31)
    for (let i = 0; i < 30; i++) { const l = i % 2 ? 1 : -1, y = 3 + i * .95, x = l * (2.3 + R() * 6 + y * .16), e = 1 + R() * .5, c = ['#4f8c50', '#6aa354', '#3f7a55'][i % 3]; P.sombra(x, y, .8 * e, .3); P.placa(x, y, 0, q => { const v = Math.sin(P.t * 1.3 + i) * .03; q.forma(suave([-.26, 0, .26, 0, .17, 1.4, .15, 4.4, -.15, 4.4, -.17, 1.4]), '#7a5040', { k: .14 }); q.linha([-.05, .5, -.04, 1.3], .025); for (const [z, w] of [[2.8, 1.6], [4, 1.3], [5.1, .9]]) q.forma(suave([-w + v * z, z - .3, -w * .6 + v * z, z + .7, v * z, z + 1.35, w * .6 + v * z, z + .7, w + v * z, z - .3, 0, z - .1]), c, { k: .26 }) }, e) }
    tufos(P, '#4a8a48', [-5, 5, 2, 6], 14, 6, .55); pedras(P, '#8f9a92', [-4, 4, 2.6, 5], 4, 3, .5); tufos(P, '#3f7a44', [-2.8, -1.6, -2, -1.2], 3, 9, .8); tufos(P, '#3f7a44', [1.8, 3, -2, -1.2], 3, 19, .75)
    for (const [x, y] of [[-1.9, 1.6], [2.2, 2.1]]) P.placa(x, y, 0, q => { q.forma(caixa(-.06, 0, .12, .2, .03), '#f2ead6', { w: .03 }); q.forma(suave([-.2, .18, .2, .18, .12, .36, -.12, .36]), '#d9483b', { w: .03, k: .05 }) })
  } },
}
