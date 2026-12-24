// Do projeto ao quadro. O navegador (prévia) e o motor (vídeo) usam exatamente esta mesma função.
import { suave, elipse, Pena } from './pena.js'
import { rgb, mistura, distancia } from './tinta.js'
import { trilha, mola, continuidade } from './curvas.js'
import { TONS, linhaDoTempo, legendas, separa } from './roteiro.js'
import { ELENCO, EXPRESSOES, GESTOS, desenhaPersonagem, rostoEm, pisca } from './personagem.js'
import { OBJETOS } from './objetos.js'
import { LUGARES, Palco, sorte } from './mundo.js'

export const FPS = 24
export const FORMATOS = { vertical: [1080, 1920], horizontal: [1920, 1080] }
// [distância, ângulo em volta, altura, lado] no começo e no fim
export const CAMERAS = {
  aproxima:    { nome: 'Aproxima',        de: [1.45, -11, 1.6, -.1], ate: [.84, 6, 1.35, 0] },
  afasta:      { nome: 'Afasta',          de: [.78, 9, 1.3, 0],      ate: [1.55, -9, 2.2, .1] },
  desliza_dir: { nome: 'Desliza à direita', de: [1.08, -25, 1.3, -.55], ate: [.98, 21, 1.5, .3] },
  desliza_esq: { nome: 'Desliza à esquerda', de: [1.08, 25, 1.3, .55], ate: [.98, -21, 1.5, -.3] },
  sobe:        { nome: 'Sobe',            de: [1.12, 12, .4, 0],     ate: [1.05, -8, 2.7, 0] },
  desce:       { nome: 'Desce',           de: [1.6, -8, 3.9, 0],     ate: [.95, 7, 1.2, 0] },
  orbita:      { nome: 'Dá a volta',      de: [1.05, -40, 1.7, 0],   ate: [1, 33, 1.3, 0] },
  rasante:     { nome: 'Voo rasante',     de: [1.75, -26, .32, -.2], ate: [.86, 9, .95, 0] },
  detalhe:     { nome: 'Fecha no rosto',  de: [.70, -9, 1.55, 0],    ate: [.50, 6, 1.6, 0] },
  geral:       { nome: 'Plano geral',     de: [2.3, -15, 2.9, -.3],  ate: [1.8, 10, 2.1, .1] },
}
export const EFEITOS = { nenhum: 'Nenhum', impacto: 'Impacto', texto: 'Palavra grande', exclama: 'Exclamação', duvida: 'Interrogação', ideia: 'Ideia', poeira: 'Poeira', confete: 'Confete', papeis: 'Papéis voando', brilho: 'Brilho', chuva: 'Chuva', tremor: 'Tremor' }
export const TROCAS = { objeto: 'Objeto passa na lente', corte: 'Corte seco' }
export const CLIMAS = { travesso: 'Travesso', tenso: 'Tenso', epico: 'Épico', triste: 'Triste', misterio: 'Mistério' }

export const ESTILOS = {
  guache:  { nome: 'Guache', paleta: ['#23202f', '#fbf1d8', '#d9483b', '#f0b93a', '#2f7f95', '#5f9e54', '#a8683f', '#8c4a7c'], fidelidade: .3, contorno: '#2b1c28', traco: 1, dentro: .55, luz: 128, tons: 3, sombra: '#3b2660', brilho: '#fff1cf', sombraChao: true, nevoa: 1, desfoque: .5, grao: .03, vinheta: .8 },
  nanquim: { nome: 'Nanquim', paleta: ['#0e0e14', '#ffffff', '#e23b34', '#ffd447', '#2b6fd6', '#2fa36b', '#f08a3c', '#8b93a4'], fidelidade: .45, contorno: '#0c0a10', traco: 1.45, dentro: .4, luz: 120, tons: 2, sombra: '#23264f', brilho: '#ffffff', sombraChao: true, nevoa: .7, desfoque: .35, grao: .015, vinheta: .5 },
  pastel:  { nome: 'Pastel', paleta: ['#5a4a6a', '#fff8ee', '#f2a29a', '#f8dc9c', '#9fcfe0', '#b4d9a8', '#d9b48c', '#c8a8d8'], fidelidade: .6, contorno: '#6a5270', traco: .8, dentro: .6, luz: 135, tons: 2, sombra: '#7a6aa8', brilho: '#ffffff', sombraChao: true, nevoa: 1.2, desfoque: .8, grao: .025, vinheta: .3 },
  noturno: { nome: 'Noturno', paleta: ['#10142c', '#e9ecff', '#f2643d', '#ffc857', '#2a6f97', '#2e8b76', '#6b4a8a', '#4a5a8a'], fidelidade: .5, contorno: '#0b0d1e', traco: 1.1, dentro: .5, luz: 60, tons: 3, sombra: '#141a4a', brilho: '#ffe2a8', sombraChao: true, nevoa: 1.3, desfoque: 1, grao: .045, vinheta: 1.4 },
}
export const novoProjeto = nome => normaliza({ nome })

const num = (v, a, b, p) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(b, Math.max(a, +v)) : p, um = (v, lista, p) => Object.hasOwn(lista, v) ? v : p, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, txt = (v, n = 4000) => typeof v === 'string' ? v.slice(0, n) : '', cor = (v, p) => /^#[0-9a-f]{6}$/i.test(v) ? v : p
export function normalizaEstilo(e) {
  e = obj(e); const b = ESTILOS.guache, pal = (Array.isArray(e.paleta) ? e.paleta : []).filter(c => cor(c)).slice(0, 8)
  return { nome: txt(e.nome, 60) || b.nome, paleta: pal.length >= 3 ? pal : b.paleta, fidelidade: num(e.fidelidade, 0, 1, b.fidelidade), contorno: cor(e.contorno, b.contorno), traco: num(e.traco, .2, 2.5, 1), dentro: num(e.dentro, .15, 1, .55), luz: num(e.luz, 0, 360, b.luz), tons: Math.round(num(e.tons, 1, 3, 3)), sombra: cor(e.sombra, b.sombra), brilho: cor(e.brilho, b.brilho), sombraChao: e.sombraChao !== false, nevoa: num(e.nevoa, 0, 2, 1), desfoque: num(e.desfoque, 0, 2, .5), grao: num(e.grao, 0, .15, .03), vinheta: num(e.vinheta, 0, 2, .8) }
}
const expressao = x => typeof x === 'object' && x ? { sob: um(x.sob, EXPRESSOES, 'neutro'), olho: um(x.olho, EXPRESSOES, 'neutro'), boca: um(x.boca, EXPRESSOES, 'neutro') } : um(x, EXPRESSOES, 'neutro')
/** Aceita qualquer coisa (arquivo antigo, resposta de IA) e devolve um projeto que sempre desenha. */
export function normaliza(p) {
  p = obj(p); const elenco = Object.keys(obj(p.elenco)).length ? p.elenco : ELENCO, objetos = obj(p.objetos), todos = { ...OBJETOS, ...objetos }, primeiro = Object.keys(elenco)[0]
  const x = obj(p.expressao), m = obj(p.movimento), l = obj(p.legenda), s = obj(p.som), h = obj(p.historia)
  return {
    ...p, nome: txt(p.nome, 80) || 'Sem nome', formato: um(p.formato, FORMATOS, 'vertical'), feitos: obj(p.feitos), elenco, objetos,
    estilo: normalizaEstilo(p.estilo), referencias: Array.isArray(p.referencias) ? p.referencias : [],
    expressao: { exagero: num(x.exagero, .3, 2, 1.25), bounce: num(x.bounce, 0, .4, .14), piscar: num(x.piscar, 1.5, 8, 3.5), atraso: num(x.atraso, 0, .6, .2) },
    movimento: { curva: Array.isArray(m.curva) && m.curva.length === 4 ? m.curva.map((v, i) => num(v, i % 2 ? -.5 : 0, i % 2 ? 1.5 : 1, .5)) : typeof m.curva === 'string' ? m.curva : 'chegada', sobreposicao: num(m.sobreposicao, 0, 1.5, .7), deriva: num(m.deriva, 0, .4, .14), mao: num(m.mao, 0, 1, .35) },
    legenda: { max: Math.round(num(l.max, 1, 4, 3)), y: num(l.y, .3, .82, p.formato === 'horizontal' ? .82 : .66), tamanho: num(l.tamanho, .5, 1.6, 1), ligada: l.ligada !== false },
    som: { clima: um(s.clima, CLIMAS, 'travesso'), musica: num(s.musica, -40, 0, -20), efeitos: num(s.efeitos, -40, 0, -10), pausa: s.pausa !== false },
    fala: { ritmo: num(obj(p.fala).ritmo, .75, 1.3, 1), pausas: num(obj(p.fala).pausas, 0, 2, 1) },
    historia: { assunto: txt(h.assunto, 2000), texto: txt(h.texto), titulo: txt(h.titulo, 160), fontes: txt(h.fontes), referencia: txt(h.referencia, 8000), ideias: Array.isArray(h.ideias) ? h.ideias.slice(0, 20) : [] },
    correcoes: Array.isArray(p.correcoes) ? p.correcoes : [], canal: obj(p.canal), narrador: txt(p.narrador, 80), // voz do Voicebox; 'eu' grava a pessoa, vazio usa a mais usada
    cenas: (Array.isArray(p.cenas) ? p.cenas : []).filter(c => c && separa(txt(c.texto)).length).slice(0, 80).map(c => {
      const e = obj(c.efeito)
      return { texto: txt(c.texto, 600), descricao: txt(c.descricao, 400), lugar: um(c.lugar, LUGARES, 'cidade'), hora: ['dia', 'tarde', 'noite'].includes(c.hora) ? c.hora : 'dia', camera: um(c.camera, CAMERAS, 'aproxima'), chega: txt(c.chega, 40), troca: um(c.troca, TROCAS, 'objeto'), tom: um(c.tom, TONS, ''), pausa: num(c.pausa, 0, 2, null), versao: num(c.versao, 0, 1e6, 0),
        efeito: { tipo: um(e.tipo, EFEITOS, 'nenhum'), palavra: txt(e.palavra, 40), texto: txt(e.texto, 24) },
        atores: (Array.isArray(c.atores) ? c.atores : []).slice(0, 8).map(a => { a = obj(a); return { quem: um(a.quem, elenco, primeiro), gesto: um(a.gesto, GESTOS, 'parado'), expressao: expressao(a.expressao), depois: a.depois ? expressao(a.depois) : null, x: num(a.x, -8, 8, null), y: num(a.y, -1.5, 8, null), vira: num(a.vira, -1, 1, null), fala: !!a.fala } }),
        objetos: (Array.isArray(c.objetos) ? c.objetos : []).slice(0, 12).map(o => { o = obj(o); return { tipo: um(o.tipo, todos, 'caixote'), x: num(o.x, -30, 30, 1.4), y: num(o.y, -1.5, 60, 1), z: num(o.z, 0, 20, 0), esc: num(o.esc, .2, 6, 1), anda: num(o.anda, -6, 6, 0), vira: !!o.vira } }) }
    }),
  }
}

// ---------- câmera ----------
const mix = (a, b, t) => a + (b - a) * t
const quando = (cena, tl, i, palavra, padrao) => { const c = tl.cenas[i], k = palavra && palavra.toLowerCase().replace(/[^\p{L}\d]/gu, ''), w = k && tl.palavras.find(q => q.a >= c.a - .01 && q.a < c.b && q.t.toLowerCase().replace(/[^\p{L}\d]/gu, '').startsWith(k)); return w ? w.a - c.a : padrao * (c.b - c.a) }
const passeio = (a, t, d) => { const g = GESTOS[a.gesto]; return g.anda ? (a.vira < 0 ? -1 : 1) * (g.nome === 'Corre' ? 2.1 : .85) * (t - d * .5) : 0 }
const lugarDoAtor = (c, k) => { const a = c.atores[k], n = c.atores.length; return [a.x ?? (k - (n - 1) / 2) * (n > 3 ? 1.05 : 1.45), a.y ?? (n > 2 ? Math.abs(k - (n - 1) / 2) * .35 : 0)] }
/** Quanto do movimento já foi feito (0 a 1), sem nunca parar. */
export function avanco(p, t, d, chega) {
  const m = p.movimento, fim = Math.min(d * .92, Math.max(.45, chega)), pre = fim * .45
  return trilha(t, 0, m.deriva / d, [{ q: -pre, d: fim + pre, v: .74 - m.deriva * .5, c: m.curva }, { q: fim - m.sobreposicao, d: Math.max(.5, d - fim + m.sobreposicao + .7), v: .26 - m.deriva * .5, c: 'empurrao' }])
}
export function camera(p, tl, i, t, W, H) {
  const c = p.cenas[i], d = tl.cenas[i].b - tl.cenas[i].a, mv = CAMERAS[c.camera], ps = c.atores.map((a, k) => { const [x, y] = lugarDoAtor(c, k); return [x + passeio(a, t, d), y] }), obs = c.objetos.filter(o => o.y < 4 && Math.abs(o.x) < 5)
  let x0 = 1e9, x1 = -1e9, y = 0; for (const [x, yy] of ps) { x0 = Math.min(x0, x - .75); x1 = Math.max(x1, x + .75); y += yy / ps.length }
  if (c.camera !== 'detalhe') for (const o of obs) { const l = ((p.objetos[o.tipo] || OBJETOS[o.tipo])?.largura || 1) * o.esc * (ps.length ? .36 : .55), x = o.x + o.anda * (t - d / 2); x0 = Math.min(x0, x - l); x1 = Math.max(x1, x + l); if (!ps.length) y += o.y / obs.length }
  if (x0 > x1) x0 = -1.2, x1 = 1.2
  const f = W < H ? W * 1.12 : H * 1.2, D = Math.min(9, Math.max(W < H ? 3.0 : 2.7, (x1 - x0 + .2) * f / (W * .94))), u = avanco(p, t, d, quando(c, tl, i, c.chega || c.efeito.palavra, .6)), v = mv.de.map((a, k) => mix(a, mv.ate[k], u)), az = v[1] * Math.PI / 180, dist = D * v[0], ta = tl.cenas[i].a + t, mao = p.movimento.mao * .022 * dist, cx = (x0 + x1) / 2 + v[3], alvoZ = c.camera === 'detalhe' ? 1.5 : 1.2
  const C = [cx + Math.sin(az) * dist + mao * Math.sin(ta * 1.9), y - Math.cos(az) * dist, v[2] * (dist > 4.5 ? dist / 4.5 : 1) + mao * Math.sin(ta * 2.6 + 1)]
  let giro = mao * 9 * Math.sin(ta * 1.3 + 2) + v[1] * .03, tre = 0
  if (['impacto', 'tremor'].includes(c.efeito.tipo)) { const q = t - quando(c, tl, i, c.efeito.palavra, .55); if (q > 0) tre = (c.efeito.tipo === 'tremor' ? .5 : 1) * Math.exp(-q * (c.efeito.tipo === 'tremor' ? 2 : 7)) }
  const A = [cx + tre * .09 * Math.sin(t * 91), y, alvoZ + tre * .11 * Math.sin(t * 77)]; giro += tre * 1.6 * Math.sin(t * 63)
  return { C, A, f, giro, foco: dist * mix(.55, 1, mola(t / .55, .04, 1)) }
}

// ---------- quadro ----------
function efeito(P, p, c, t, d, q, W, H, textos) {
  const e = c.efeito, s = t - q; if (e.tipo === 'nenhum' || s < 0 && e.tipo !== 'chuva') return
  const R = sorte(77), alvo = c.atores.length ? lugarDoAtor(c, 0) : [0, 0], topo = [alvo[0] + (c.atores[0] ? passeio(c.atores[0], t, d) : 0), alvo[1], 1.75 * (p.elenco[c.atores[0]?.quem]?.altura || 1)], some = Math.max(0, 1 - Math.max(0, s - .9) / .3)
  const grita = (txt, x, y, tam, cor) => some > 0 && textos.push({ t: txt, x, y, tam: tam * Math.max(.05, mola(s / .4, .22)), cor, a: some, giro: -5 })
  const cabeca = () => { const v = P.ve([topo[0], topo[1], topo[2] + .28]); return v[2] > .3 ? P.tela(v) : [W / 2, H * .3] }
  if (e.tipo === 'impacto' && s < .28) P.placa(topo[0], topo[1] - .1, 1, z => { const g = [], k = mola(s / .2, .1); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, r = (i % 2 ? .75 : 1.55 + R() * .5) * k; g.push(Math.cos(a) * r, Math.sin(a) * r) } z.forma(g, '#ffd447', { plano: 1, a: .9 }); z.forma(g.map(n => n * .6), '#fffdf0', { plano: 1, w: 0 }) }, 1, { recuo: .3 })
  if (e.tipo === 'impacto' || e.tipo === 'texto') { if (e.texto || e.tipo === 'texto') grita((e.texto || e.palavra || 'Opa!').toUpperCase(), W / 2, H * .24, Math.min(W * .19, W * 1.35 / Math.max(4, (e.texto || e.palavra || 'Opa!').length)), '#ffd447') }
  if (e.tipo === 'exclama' || e.tipo === 'duvida') { const [x, y] = cabeca(); grita(e.tipo === 'exclama' ? '!' : '?', x + W * .02, Math.max(Math.min(W, H) * .15, y - H * .035), Math.min(W, H) * .2, e.tipo === 'exclama' ? '#ff5a45' : '#ffd447') }
  if (e.tipo === 'ideia' && some > 0) P.placa(topo[0] + .1, topo[1] - .05, topo[2] + .5, z => { z = z.escala(Math.max(.05, mola(s / .4, .2)) * .8); z.mancha(0, .3, 1.1, 1.1, '#ffe98a', .8 * some); z.forma(suave([-.12, 0, .12, 0, .3, .38, 0, .72, -.3, .38]), '#ffe066', { a: some, fiel: 1 }); z.forma([-.12, 0, .12, 0, .1, -.16, -.1, -.16], '#8b93a4', { a: some, k: .03 }); z.linha([-.05, .04, -.07, .3, .07, .3, .05, .04], .025) })
  if (e.tipo === 'poeira' && s < 1.4) for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = (.3 + R() * .9) * (1 - Math.exp(-s * 4)), k = (.16 + R() * .22) * (1 + s), al = .8 * Math.max(0, 1 - s / 1.4); P.placa(topo[0] + Math.cos(a) * r, topo[1] + Math.sin(a) * r * .5 - .1, .1 + s * .25 * R(), z => z.forma(suave([-1, 0, -.7, .8, .1, 1.05, .85, .7, 1, 0, .2, -.35]), '#ead2ac', { a: al * .7, w: 0, k: .3 }), k) }
  if (e.tipo === 'confete' || e.tipo === 'papeis') for (let i = 0; i < 46; i++) { const x = (R() - .5) * 5, y = -.4 + R() * 3.4, v = 1 + R(), z0 = e.tipo === 'confete' ? 4.8 - s * v * 1.15 + R() * 1.5 : .3 + s * (3.4 + R() * 2) - s * s * 1.5, g = t * 200 * v + i * 40, cs = ['#d9483b', '#f0b93a', '#2f7f95', '#5f9e54', '#8c4a7c']; if (z0 > 0) P.placa(x + Math.sin(t * 3 + i) * .2, y, z0, z => z.gira(g).escala(1, .35 + .65 * Math.abs(Math.sin(t * 5 + i))).forma(e.tipo === 'confete' ? [-.05, -.08, .05, -.08, .05, .08, -.05, .08] : [-.13, -.17, .13, -.17, .13, .17, -.13, .17], e.tipo === 'confete' ? cs[i % 5] : '#fbf6e8', { plano: 1, w: e.tipo === 'confete' ? 0 : .02, fiel: 1 })) }
  if (e.tipo === 'brilho') for (let i = 0; i < 9; i++) { const f = R() * 6, x = topo[0] + (R() - .5) * 2, zz = .3 + R() * 2.1, k = Math.max(0, Math.sin(s * 5 + f)) * .2; if (k > .02) P.placa(x, topo[1] - .3, zz, z => { z.mancha(0, 0, 1.6, 1.6, '#fff0b0', .5); z.forma([0, 1, .16, .16, 1, 0, .16, -.16, 0, -1, -.16, -.16, -1, 0, -.16, .16], '#fff7d0', { plano: 1, w: 0, fiel: 1 }) }, k) }
}
/** Tudo que aparece no segundo `t` do filme. */
export function montaQuadro(p, tl, t, W, H) {
  t = Math.min(Math.max(0, t), tl.duracao - 1e-3)
  let i = tl.cenas.findIndex(c => t < c.b); if (i < 0) i = tl.cenas.length - 1
  const c = p.cenas[i], tc = tl.cenas[i], s = t - tc.a, d = tc.b - tc.a, E = p.estilo, a = E.luz * Math.PI / 180, e = { ...E, lx: Math.cos(a), ly: Math.sin(a) }, cab = { lx: e.lx, ly: -e.ly, vinheta: E.vinheta, grao: E.grao, semente: Math.round(t * FPS) }, textos = []
  const cam = camera(p, tl, i, s, W, H), P = new Palco(cam, W, H, e, c.hora, t)
  LUGARES[c.lugar].f(P)
  for (const o of c.objetos) P.objeto(p.objetos[o.tipo] || o.tipo, o.x + o.anda * (s - d / 2), o.y, o.esc, { z: o.z, vira: o.vira, semSombra: o.z > .4 })
  c.atores.forEach((at, k) => {
    const f = p.elenco[at.quem], g = GESTOS[at.gesto], [x0, y] = lugarDoAtor(c, k), x = x0 + passeio(at, s, d), q = { ...g.f(Math.max(0, s - .12)) }, n = c.atores.length, x_ = p.expressao
    const alvo = q.vira != null ? q.vira * (at.vira < 0 ? -1 : 1) : g.anda ? (at.vira < 0 ? -.85 : .85) : at.vira ?? (n > 1 ? Math.max(-.55, Math.min(.55, -(x0 - lugarDoAtor(c, n === 2 ? 1 - k : n >> 1)[0]) * .45)) : .18)
    // o olho vai primeiro, a cabeça vai depois
    const olho = mola((s - .1) / .16, .05), cabeca = mola((s - .1 - x_.atraso) / .34, .08); q.vira = alvo * (g.anda ? 1 : cabeca); q.olhar = [Math.sign(alvo) * Math.min(1, Math.abs(alvo) * 2.2) * (olho - cabeca * .45), at.gesto === 'pensa' ? .8 : 0]
    q.pisca = pisca(t, k + at.quem.length, x_.piscar); if (at.gesto === 'chora') q.lagrima = s * 1.4 + .01
    const fr = Math.round(t * FPS), voz = p.voz?.boca; q.boca = at.fala ? voz?.length ? voz[fr] || 0 : tl.palavras.some(w => t >= w.a && t < w.b) ? .35 + .5 * Math.abs(Math.sin(t * 17)) : 0 : 0
    const troca = at.depois ? [[-1, at.expressao], [quando(c, tl, i, c.chega || c.efeito.palavra, .5), at.depois]] : [[-1, 'neutro'], [.06, at.expressao]]
    const r = rostoEm(s, troca, x_), U = .66
    P.sombra(x, y, .42 * (f.altura || 1), .55); P.placa(x, y, 0, z => { z.mancha(0, .03, .46, .10, e.sombra, e.sombraChao ? .55 : 0); desenhaPersonagem(z, f, q, r) }, U)
  })
  const luz = P.e; P.e = { ...luz, banho: null }                     // efeito brilha igual de dia e de noite
  efeito(P, p, c, s, d, quando(c, tl, i, c.efeito.palavra, .5), W, H, textos); P.e = luz
  const camadas = P.camadas()
  if (c.efeito.tipo === 'chuva') { const o = [], R = sorte(fr1(t)); for (let k = 0; k < 90; k++) { const x = R() * W * 1.2, y = R() * H, l = H * (.03 + R() * .05); o.push({ ab: 1, p: [x, y, x - l * .22, y + l], c: rgb('#d5e6f5'), w: W * .003, a: .5 }) } camadas.push({ b: 0, ops: o }) }
  // troca de cena: um objeto bem perto da lente cobre a tela no instante do corte
  const J = Math.min(.17, d / 4), passa = (u, k) => { const m = k % 2 ? 1 : -1, x = W / 2 + m * u * W * 1.55, l = W * .88, o = [], Q = new Pena(o, e, [1, 0, 0, 1, 0, 0]), cores = ['#5a3a30', '#3a4560', '#6b3a3c', '#35543f'], b = cores[k % 4]; Q.forma([x - l, -90, x + l, -90, x + l * .96, H / 2, x + l, H + 90, x - l, H + 90, x - l * .96, H / 2], b, { k: W * .16, w: 0 }); for (let j = -3; j < 4; j++) Q.linha([x + j * l * .26, -90, x + j * l * .27 + 14, H + 90], W * .02, mistura(b, '#140e18', .35)); camadas.push({ b: 22 * W / 1080, ops: o }) }
  if (i < p.cenas.length - 1 && p.cenas[i].troca === 'objeto' && tc.b - t < J) passa((tc.b - t) / J, i)
  else if (i && p.cenas[i - 1].troca === 'objeto' && s < J) passa(-s / J, i - 1)
  return { cab, camadas, textos, cena: i }
}
const fr1 = t => Math.round(t * FPS) * 13 + 5
const letras = p => Math.round((p.formato === 'vertical' ? 17 : 34) / p.legenda.tamanho)
export const legendasDo = (p, tl) => p.legenda.ligada ? legendas(tl.palavras, p.legenda.max, letras(p)) : []
export const corpoLegenda = (p, W, H) => (W < H ? W * .108 : H * .085) * p.legenda.tamanho
/** Palavra comprida demais encolhe para caber na tela. */
export const encolhe = (p, t) => Math.min(1, letras(p) * 1.1 / t.length)
/** Ficha: personagem sozinho, para o editor, a biblioteca e o avatar. */
export function montaFicha(f, estilo, W, H, { expr = 'neutro', vira = 0, gesto = 'parado', t = 9, cfg = { exagero: 1.25, bounce: .14 }, rosto: perto, trocas } = {}) {
  const a = estilo.luz * Math.PI / 180, e = { ...estilo, lx: Math.cos(a), ly: Math.sin(a), sombraChao: true }, ops = [], k = perto ? Math.min(W, H) / 1.75 : H / 3.7, P = new Pena(ops, e, [k, 0, 0, -k, W / 2, perto ? H / 2 + 2.28 * k * (f.altura || 1) : H * .93])
  if (!perto) P.mancha(0, .02, .75, .13, e.sombra, .5)
  desenhaPersonagem(P, f, { ...GESTOS[gesto].f(t), vira, pisca: trocas ? pisca(t, 1, cfg.piscar) : 1 }, rostoEm(t, trocas || [[-1, expr]], cfg))
  return { cab: { lx: e.lx, ly: -e.ly, vinheta: 0, grao: 0, semente: 1 }, camadas: [{ b: 0, ops }], textos: [] }
}

// ---------- revisão automática: o diretor chato que não gasta crédito ----------
export function medeCamera(p, tl, i) {
  const c = tl.cenas[i], k = t => { const q = camera(p, tl, i, t, 1080, 1920); return [...q.C, q.A[0], q.A[2]] }
  return continuidade(k, c.b - c.a)
}
export function revisa(p, tl) {
  const s = [], diz = (cena, grave, t) => s.push({ cena, grave, t }), C = p.cenas
  C.forEach((c, i) => {
    const d = tl.cenas[i].b - tl.cenas[i].a, m = medeCamera(p, tl, i), ant = C[i - 1], x = JSON.stringify(c.atores[0]?.expressao)
    if (d > 6.5) diz(i, 1, `Dura ${d.toFixed(1).replace('.', ',')} s. Divida em duas: o ideal é de 3 a 5 s.`)
    if (d < 1.2) diz(i, 1, `Dura só ${d.toFixed(1).replace('.', ',')} s. Junte com a vizinha.`)
    if (m.parado > .6) diz(i, 1, 'A câmera fica parada. Aumente a deriva ou troque o movimento.')
    else if (m.razao < .1) diz(i, 0, 'A câmera quase para no meio. Aumente a sobreposição.')
    if (ant && ant.camera === c.camera) diz(i, 0, 'Mesmo movimento de câmera da cena anterior.')
    if (ant && ant.lugar === c.lugar && C[i - 2]?.lugar === c.lugar && C[i - 3]?.lugar === c.lugar) diz(i, 0, 'Quarta cena seguida no mesmo lugar.')
    if (c.atores.length && ant?.atores.length && x === JSON.stringify(ant.atores[0].expressao) && !c.atores[0].depois) diz(i, 0, 'O rosto principal não muda desde a cena anterior.')
    if (!c.atores.length && !c.objetos.length) diz(i, 1, 'Cenário vazio. Ponha alguém ou alguma coisa em cena.')
    if (c.atores.length > 4) diz(i, 0, 'Muita gente para uma tela de celular.')
  })
  if (C.length && tl.cenas[0].b - tl.cenas[0].a > 4.5) diz(0, 0, 'A primeira cena decide se a pessoa fica. Deixe com menos de 4,5 s.')
  if (C.length > 3 && !C.some(c => c.efeito.tipo !== 'nenhum')) diz(0, 0, 'Nenhuma cena tem efeito. Marque ao menos a virada.')
  if (p.formato === 'vertical' && p.legenda.y > .76) diz(-1, 1, 'A legenda está na área dos botões do Shorts e do Reels. Suba.')
  const pal = p.estilo.paleta; for (let a = 0; a < pal.length; a++) for (let b = a + 1; b < pal.length; b++) if (distancia(pal[a], pal[b]) < .07) diz(-1, 0, `Duas cores da paleta são quase iguais (${pal[a]} e ${pal[b]}).`)
  return s.sort((a, b) => b.grave - a.grave || a.cena - b.cena)
}

// ---------- primeira versão das cenas, sem IA ----------
const PISTAS = { lugar: [[/fazend|campo|trigo|planta|gado|boi|vaca/i, 'campo'], [/deserto|seca|areia|guerra|ex[ée]rcito/i, 'deserto'], [/mar|navio|barco|porto|praia|ilha/i, 'porto'], [/floresta|mata|selva|[áa]rvore/i, 'floresta'], [/teatro|palco|p[úu]blico|plateia|feira|show/i, 'palco'], [/casa|sala|quarto|escrit[óo]rio|museu|carta|livro/i, 'interior'], [/pra[çc]a|prefeit|elei[çc]|voto|pol[íi]tic|govern/i, 'praca'], [/cidade|rua|pr[ée]dio|s[ãa]o paulo|rio/i, 'cidade']],
  rosto: [[/riu|riram|piada|rindo|engra[çc]/i, 'rindo', 'ri'], [/medo|susto|explod|caiu|de repente|socorro/i, 'assustado', 'susto'], [/morr|trist|perdeu|chor|sozinh/i, 'triste', 'chora'], [/ganhou|venceu|consegui|festa|campe[ãa]/i, 'feliz', 'comemora'], [/ideia|invent|pens|descobr|plano/i, 'esperto', 'pensa'], [/mandou|ordem|proib|exigiu|gritou/i, 'gritando', 'ordena'], [/ningu[ée]m|duvid|ser[áa]|estranh/i, 'desconfiado', 'cruza'], [/raiva|briga|guerra|contra/i, 'bravo', 'aponta'], [/fug|corre/i, 'assustado', 'corre']],
  objeto: [[/rinoceronte|cacareco/i, 'rino', 1.25, 1.5], [/voto|elei|urna|c[ée]dula/i, 'urna', 1.2, .4], [/emu|avestruz|p[áa]ssaro|ave\b/i, 'ave', 1.5, 1], [/caminh[ãa]o/i, 'caminhao', 1.1, 2.4], [/carro/i, 'carro', 1.1, 2], [/barco|navio/i, 'barco', 1.5, 4], [/bal[ãa]o|dirig[íi]vel|voar|voo/i, 'dirigivel', 1.5, 7, 3], [/dinheiro|tesouro|ouro/i, 'bau', 1.2, .5], [/papel|carta|documento|lei/i, 'papeis', 1.2, .5], [/m[áa]quina|engrenagem|invento/i, 'engrenagem', 1.3, .8], [/c[ãa]o|cachorro/i, 'cachorro', 1.1, .3], [/pr[êe]mio|trof[ée]u|campe/i, 'trofeu', 1, .2], [/hora|tempo|rel[óo]gio/i, 'relogio', 1.4, 1.4]] }
export function sugereCenas(textos, p) {
  const nomes = Object.keys(p.elenco), voltas = ['rasante', 'aproxima', 'desliza_dir', 'orbita', 'sobe', 'desliza_esq', 'detalhe', 'afasta', 'desce'], S = textos.join(' ')
  let lugar = PISTAS.lugar.find(([r]) => r.test(S))?.[1] || 'cidade', heroi = nomes[0]
  return textos.map((texto, i) => {
    lugar = PISTAS.lugar.find(([r]) => r.test(texto))?.[1] || lugar
    const r = PISTAS.rosto.find(([x]) => x.test(texto)), o = PISTAS.objeto.find(([x]) => x.test(texto)), virada = /s[óo] que|de repente|mas /i.test(texto), fim = i === textos.length - 1, par = i % 3 === 1
    const atores = [{ quem: heroi, gesto: r?.[2] || ['explica', 'aponta', 'parado'][i % 3], expressao: r?.[1] || ['neutro', 'feliz', 'desconfiado', 'esperto'][i % 4], depois: virada ? 'assustado' : null, x: par ? -.72 : o ? -.55 : 0 }]
    if (par) atores.push({ quem: nomes[1 + i % (nomes.length - 1)], gesto: r ? 'susto' : 'cruza', expressao: r ? 'assustado' : 'desconfiado', x: .75 })
    return { texto, lugar, hora: fim || /noite/i.test(texto) ? /noite/i.test(texto) ? 'noite' : 'tarde' : 'dia', camera: voltas[i % voltas.length], troca: i % 2 ? 'corte' : 'objeto', atores, objetos: o ? [{ tipo: o[1], x: o[2] * (par ? 1.5 : 1), y: o[3], z: o[4] || 0, esc: 1 }] : [], efeito: { tipo: virada ? 'exclama' : fim ? 'confete' : /\b(caiu|explod|bateu|quebrou)/i.test(texto) ? 'impacto' : /[?]/.test(texto) ? 'duvida' : 'nenhum' } }
  })
}
