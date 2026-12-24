// node --test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { alinha, direcao, divideCenas, legendas, linhaDoTempo, separa } from './nucleo/roteiro.js'
import { CAMERAS, medeCamera, montaQuadro, normaliza, revisa, sugereCenas } from './nucleo/cena.js'
import { LUGARES } from './nucleo/mundo.js'
import { aplica, lerJSON } from './lib/ia.js'
import { empacota } from './lib/motor.js'
import { arruma, escolhe } from './lib/voicebox.js'
import { trechos } from './lib/voz.js'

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

test('o Claude cria quem falta no elenco, sem apagar quem já existe', () => {
  const p = video(), forma = { tipo: 'elipse', x: 0, y: 1, rx: 1, ry: 1, cor: '#ff0000' }, cena = quem => ({ texto: TEXTO, lugar: 'praca', atores: [{ quem }], objetos: [{ tipo: 'pombo' }] })
  const r = aplica(p, 'cenas', { cenas: [cena('padeira')], personagens: { padeira: { nome: 'Padeira' }, inventora: { nome: 'Outra' }, __proto__x: 1 }, objetos: { pombo: { nome: 'Pombo', formas: [forma] }, vazio: { formas: [] } }, clima: 'tenso', estilo: 'nanquim' })
  assert.equal(r.elenco.padeira.nome, 'Padeira'); assert.equal(r.elenco.inventora.nome, 'Inventora'); assert.deepEqual(Object.keys(r.objetos), ['pombo'])
  assert.equal(r.cenas[0].atores[0].quem, 'padeira'); assert.equal(r.cenas[0].objetos[0].tipo, 'pombo'); assert.equal(r.som.clima, 'tenso'); assert.equal(r.estilo.nome, 'Nanquim')
  assert.equal(aplica({ ...p, feitos: { 3: 1 } }, 'cenas', { cenas: [cena('inventora')], estilo: 'nanquim' }).estilo.nome, 'Guache') // estilo aprovado não muda
})

test('voz do Voicebox: a mais usada em português que já tem modelo', () => {
  const v = (id, o) => ({ id, name: id, language: 'pt', generation_count: 0, ...o }), m = (model_name, engine, downloaded, loaded = false) => ({ model_name, engine, downloaded, loaded })
  const lista = arruma([v('dora', { preset_engine: 'kokoro' }), v('ingles', { language: 'en', generation_count: 99 }), v('minha', { generation_count: 9 }), v('sem', { preset_engine: 'luxtts', generation_count: 50 })],
    [m('qwen-tts-1.7B', 'qwen', true, true), m('qwen-tts-0.6B', 'qwen', false), m('kokoro', 'kokoro', true), m('luxtts', 'luxtts', false)], [{ profile_id: 'minha', engine: 'qwen', status: 'completed', generation_seconds: 20, text: 'dez letras' }])
  assert.deepEqual(lista.map(x => x.id), ['minha', 'dora', 'ingles', 'sem']); assert.deepEqual([lista[0].tamanho, lista[0].ritmo, lista[1].tamanho], ['1.7B', 2, null])
  assert.equal(escolhe(lista, '').id, 'minha'); assert.equal(escolhe(lista, 'dora').id, 'dora'); assert.equal(escolhe(lista, 'eu'), null); assert.equal(escolhe(lista, 'apagada'), null); assert.equal(escolhe(null, ''), null)
})

test('a fala respira antes da virada e do final, e só corta onde há silêncio', () => {
  const C = ['Ele abriu a porta.', 'Só que não havia', 'ninguém lá.', 'Era ele mesmo.'].map(texto => ({ texto })), D = direcao(C)
  assert.deepEqual(D.map(d => d.tom), ['normal', 'segredo', 'normal', 'grave']); assert.ok(D[0].pausa > .8 && D[1].pausa === 0 && D[2].pausa > .8 && D[3].pausa === 0)
  assert.deepEqual(direcao([{ texto: 'Oi.', tom: 'tenso', pausa: 0 }, { texto: 'Fim.' }])[0], { tom: 'tenso', pausa: 0 })
  // cada palavra dura 0,3 s; há 0,2 s de silêncio só depois de "porta." e de "lá."
  const w = C.flatMap(c => c.texto.split(' ')); let t = 0; const ouvidas = w.map(p => { const o = { t: p, a: t, b: t + .3 }; t += /porta|lá/.test(p) ? .5 : .3; return o }), som = new Int16Array(t * 48000 | 0)
  for (const o of ouvidas) for (let i = o.a * 48000 | 0; i < o.b * 48000 && i < som.length; i++) som[i] = 9000 * Math.sin(i / 20)
  const T = trechos(som, C, ouvidas); assert.equal(T.length, 3); assert.ok(Math.abs(T[0].b / 48000 - 1.3) < .03); assert.equal(T.at(-1).b, som.length); T.forEach((x, i) => i && assert.equal(x.a, T[i - 1].b))
})
