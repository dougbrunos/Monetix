// node --test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { alinha, divideCenas, legendas, linhaDoTempo, separa } from './public/nucleo/roteiro.js'
import { CAMERAS, medeCamera, montaQuadro, normaliza, revisa, sugereCenas } from './public/nucleo/cena.js'
import { LUGARES } from './public/nucleo/mundo.js'
import { aplica, lerJSON } from './lib/ia.js'
import { empacota } from './lib/motor.js'

const TEXTO = 'Um pombo virou herói de guerra. Paris, 1918. Ninguém achava os soldados perdidos na floresta. Só que o pombo voou no meio dos tiros. Chegou sem uma perna. E salvou duzentos homens.'
const video = extra => { const p = normaliza({ historia: { texto: TEXTO }, ...extra }); p.cenas = sugereCenas(divideCenas(TEXTO), p); return normaliza(p) }

test('dividir em cenas não perde nem troca palavra', () => assert.deepEqual(separa(divideCenas(TEXTO).join(' ')), separa(TEXTO)))

test('a voz marca o tempo mesmo com palavra errada, faltando ou sobrando', () => {
  const ouvidas = [['um', 0, .2], ['pomba', .2, .6], ['ahn', .6, .8], ['virou', .8, 1.1], ['de', 1.5, 1.6], ['guerra', 1.6, 2]].map(([t, a, b]) => ({ t, a, b }))
  const r = alinha(separa('Um pombo virou herói de guerra.'), ouvidas, 2)
  assert.equal(r.map(w => w.t).join(' '), 'Um pombo virou herói de guerra.')
  assert.deepEqual([r[1].a, r[2].a, r[3].a, r[3].b, r[5].b], [.2, .8, 1.1, 1.5, 2])
})

test('legenda: poucas palavras, sem sobrepor, nenhuma some', () => {
  const p = video(), l = legendas(linhaDoTempo(p).palavras, 3)
  assert.equal(l.map(x => x.t).join(' '), separa(TEXTO).join(' '))
  l.forEach((x, i) => { assert.ok(separa(x.t).length <= 3 && x.b > x.a); if (i) assert.ok(x.a >= l[i - 1].b - 1e-9) })
})

test('a câmera nunca para, em nenhum movimento', () => {
  for (const camera of Object.keys(CAMERAS)) { const p = video(); p.cenas.forEach(c => c.camera = camera); const tl = linhaDoTempo(p); p.cenas.forEach((_, i) => assert.ok(medeCamera(p, tl, i).parado <= .6, camera)) }
})

test('todo lugar desenha só números válidos, nos dois formatos', () => {
  for (const [formato, W, H] of [['vertical', 270, 480], ['horizontal', 480, 270]]) for (const lugar of Object.keys(LUGARES)) {
    const p = video({ formato }); p.cenas.forEach(c => c.lugar = lugar); const tl = linhaDoTempo(p)
    for (const t of [0, tl.duracao / 2, tl.duracao]) { const b = empacota(montaQuadro(p, tl, t, W, H)), f = new Float32Array(b.buffer.slice(b.byteOffset + 4, b.byteOffset + b.length)); assert.ok(f.length > 100 && f.every(Number.isFinite), lugar) }
  }
})

test('projeto estragado e resposta torta não derrubam o painel', () => {
  for (const lixo of [null, 3, {}, { cenas: 'x', estilo: [], elenco: 7 }, { cenas: [null, { atores: [{ quem: 'ninguém', x: 'a' }], lugar: 'constructor' }] }]) { const p = normaliza(lixo); if (p.cenas.length) montaQuadro(p, linhaDoTempo(p), 0, 270, 480); revisa(p, linhaDoTempo(p)) }
  assert.deepEqual(lerJSON('Claro!\n```json\n{"a":[1]}\n```\nPronto.'), { a: [1] })
  assert.throws(() => lerJSON('{"a":'), /JSON completo/)
  assert.throws(() => aplica(video(), 'objeto', {}))
})
