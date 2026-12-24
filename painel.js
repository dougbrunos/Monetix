#!/usr/bin/env node
// Servidor local do painel e comandos de terminal. Só atende este computador.
import http from 'node:http'
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, statfsSync, writeFileSync } from 'node:fs'
import { basename, extname, join, normalize as limpaCaminho, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { randomUUID } from 'node:crypto'
import { NUCLEOS, RAIZ, compila, filma, filme, folha, roda } from './lib/motor.js'
import { mixa } from './lib/som.js'
import { trataVoz, transcreve } from './lib/voz.js'
import { aplicaMedidas, estiloEmTexto, mede } from './lib/estilo.js'
import * as ia from './lib/ia.js'
import * as vb from './lib/voicebox.js'
import { montaFicha, montaQuadro, normaliza, normalizaEstilo, novoProjeto, revisa, sugereCenas } from './nucleo/cena.js'
import { linhaDoTempo } from './nucleo/roteiro.js'
import { ELENCO } from './nucleo/personagem.js'
import { rgb } from './nucleo/tinta.js'

const DADOS = process.env.MONETIX_DADOS || RAIZ, PROJ = join(DADOS, 'projetos'), MOD = join(DADOS, 'modelos'), BIB = join(DADOS, 'biblioteca'), PORTA = +process.env.PORTA || 4321
class Erro extends Error { constructor(m, c = 400) { super(m); this.codigo = c } }
const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/, pasta = id => { if (!ID.test(id) || !existsSync(join(PROJ, id, 'projeto.json'))) throw new Erro('Projeto não encontrado.', 404); return join(PROJ, id) }
const grava = (arq, o) => { const t = `${arq}.${process.pid}.tmp`; writeFileSync(t, typeof o === 'string' ? o : JSON.stringify(o, null, 1)); renameSync(t, arq) }
const le = arq => JSON.parse(readFileSync(arq, 'utf8')), abre = id => ({ ...normaliza(le(join(pasta(id), 'projeto.json'))), id })
const muda = (id, pedaco) => { const p = { ...normaliza({ ...abre(id), ...pedaco }), id, mudado: Date.now() }; grava(join(pasta(id), 'projeto.json'), p); if (pedaco.estilo || pedaco.referencias) grava(join(pasta(id), 'estilo.md'), estiloEmTexto(p)); return p }
const pastas = d => existsSync(d) ? readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory() && ID.test(e.name)).map(e => e.name) : []
function biblioteca() { const b = {}; for (const t of ['personagens', 'objetos', 'estilos']) { b[t] = {}; const d = join(BIB, t); if (existsSync(d)) for (const f of readdirSync(d)) if (f.endsWith('.json')) try { b[t][f.slice(0, -5)] = le(join(d, f)) } catch { console.error(`Arquivo ilegível na biblioteca: ${t}/${f}`) } } return b }
function guarda(tipo, id, o) { if (!['personagens', 'objetos', 'estilos'].includes(tipo) || !ID.test(id)) throw new Erro('Nome inválido.'); mkdirSync(join(BIB, tipo), { recursive: true }); grava(join(BIB, tipo, id + '.json'), tipo === 'personagens' ? ia.validaFicha(o) : tipo === 'objetos' ? ia.validaObjeto(o) : normalizaEstilo(o)) }
function cria({ nome, formato, modelo, assunto, narrador }) {
  if (!String(nome || '').trim()) throw new Erro('Dê um nome ao vídeo.')
  let id = ia.slug(nome) || 'video', n = 2; const base = id; while (existsSync(join(PROJ, id))) id = `${base}-${n++}`
  const b = biblioteca(), m = modelo && ID.test(modelo) && existsSync(join(MOD, modelo, 'modelo.json')) ? le(join(MOD, modelo, 'modelo.json')) : {}
  const p = { ...novoProjeto(String(nome).trim()), historia: { assunto }, ...(formato && { formato }), criado: Date.now(), modelo: modelo || null, elenco: { ...ELENCO, ...b.personagens }, objetos: b.objetos, ...m, ...(narrador && { narrador }), feitos: modelo ? { 1: 1, 2: 1, 3: 1, 4: 1 } : { 1: 1 } }
  if (formato) { if (formato !== (m.formato || 'vertical')) p.legenda = { ...p.legenda, y: null }; p.formato = formato } // cada formato tem a sua altura de legenda
  p.nome = String(nome).trim(); mkdirSync(join(PROJ, id), { recursive: true }); grava(join(PROJ, id, 'projeto.json'), normaliza(p)); return abre(id)
}

// ---------- tarefas demoradas ----------
const tarefas = new Map(), ocupado = new Map()
function comeca(chave, nome, fn) {
  if (ocupado.has(chave)) throw new Erro(`Já estou fazendo isto neste vídeo: ${tarefas.get(ocupado.get(chave)).nome}. Espere terminar ou cancele.`, 409)
  const id = randomUUID().slice(0, 8), t = { id, nome, chave, progresso: 0, texto: 'Começando', estado: 'rodando', mudou: 0, ctl: { filhos: new Set(), cancelado: false } }; tarefas.set(id, t); ocupado.set(chave, id)
  const aviso = (p, x) => { t.progresso = p; if (x) t.texto = x }
  Promise.resolve().then(() => fn({ ctl: t.ctl, aviso, mudou: () => { t.mudou++ } })).then(r => Object.assign(t, { estado: 'pronto', progresso: 1, resultado: r ?? null }), e => { if (!t.ctl.cancelado) console.error(e); Object.assign(t, { estado: t.ctl.cancelado ? 'cancelado' : 'erro', erro: e.message }) }).finally(() => { ocupado.delete(chave); setTimeout(() => tarefas.delete(id), 3600e3).unref() })
  return t
}
const cancela = t => { t.ctl.cancelado = true; for (const f of t.ctl.filhos) f.kill('SIGKILL') }
const mostra = ({ ctl, ...t }) => t
const tempoDasCenas = p => { const tl = linhaDoTempo(p); return tl.cenas.map(c => c.a + (c.b - c.a) * .6) }
async function folhaDasCenas(p, id, o) { const T = tempoDasCenas(p); if (!T.length) throw new Erro('Ainda não há cenas para mostrar.'); await folha(p, pasta(id), T, join(pasta(id), 'folha.jpg'), { largura: 360, ...o }); return { arquivo: 'folha.jpg' } }
async function pedeIA(id, tarefa, x, o) {
  const p = abre(id); if (!p.historia.texto && ['cenas', 'publicar'].includes(tarefa)) throw new Erro('Escreva o roteiro antes, ou deixe o Claude criar tudo.')
  if (tarefa === 'critica') await folhaDasCenas(p, id, { ctl: o.ctl })
  const r = await ia.pede(p, tarefa, { assunto: String(x.assunto || ''), folha: join(pasta(id), 'folha.jpg') }, pasta(id), o), q = muda(id, ia.aplica(abre(id), tarefa, r)); o.mudou?.(); return q
}
const falado = p => p.cenas.map(c => c.texto).join(' ') || p.historia.texto
const trata = async (id, arq, nome, o) => { const p = abre(id), v = await trataVoz(arq, pasta(id), { ...o, ...o.dirigir && { cenas: p.cenas, fala: p.fala } }); return muda(id, { voz: { ...v, nome, arq: basename(arq) } }).voz }
/** Refaz ritmo, tom e pausas a partir do áudio original, sem gerar nem gravar de novo. */
async function ritmo(id, x, o) {
  const p = abre(id), d = join(pasta(id), 'entrada'), guardadas = existsSync(d) ? readdirSync(d).filter(f => f.startsWith('voz-')).sort() : [], arq = guardadas.includes(p.voz?.arq) ? p.voz.arq : guardadas.at(-1)
  if (!p.voz || !arq) throw new Erro('Não achei o áudio original deste vídeo. Gere ou envie a voz de novo.')
  if (!p.cenas.length) throw new Erro('Crie as cenas antes: o tom e as pausas são de cada cena.')
  const v = await trata(id, join(d, arq), p.voz.nome, { ...o, dirigir: true, cortar: false }); return { palavras: v.ouvidas.length, duracao: v.duracao }
}
/** O Voicebox lê o texto das cenas e a fala segue o mesmo caminho de uma gravação. */
async function narra(id, x, o) {
  const p = abre(id), texto = falado(p).trim(), lista = await vb.vozes(); if (!texto) throw new Erro('Escreva o roteiro antes de gerar a voz.')
  if (!lista) throw new Erro('O Voicebox está fechado. Abra o aplicativo e tente de novo.')
  const voz = vb.escolhe(lista, x.narrador || (p.narrador === 'eu' ? '' : p.narrador)); if (!voz) throw new Erro('Não achei essa voz no Voicebox. Escolha outra no passo 6.')
  const d = join(pasta(id), 'entrada'), arq = join(d, `voz-${Date.now().toString(36)}.wav`); mkdirSync(d, { recursive: true })
  await vb.fala(texto, voz, arq, { ...o, aviso: (a, t) => o.aviso(a * .85, t) })
  const v = await trata(id, arq, `${voz.nome}, do Voicebox`, { ctl: o.ctl, aviso: (a, t) => o.aviso(.85 + a * .15, t), cortar: false, dirigir: true, modelo: x.modelo }); muda(id, { feitos: { ...abre(id).feitos, 6: 1 } })
  return { palavras: v.ouvidas.length, duracao: v.duracao }
}
/** Do assunto ao rascunho. Cada etapa é salva e só roda se ainda faltar, então dá para cancelar e continuar depois. */
async function tudo(id, x, o) {
  const parte = (a, b) => ({ ...o, aviso: (p, t) => o.aviso(a + (b - a) * p, t) }), feitos = (...n) => muda(id, { feitos: { ...abre(id).feitos, ...Object.fromEntries(n.map(k => [k, 1])) } })
  let p = abre(id)
  if (!p.historia.texto) { p = await pedeIA(id, 'roteiro', {}, parte(0, .3)); if (x.novo && p.historia.titulo) p = muda(id, { nome: p.historia.titulo }) }
  if (!p.cenas.length) { await pedeIA(id, 'cenas', {}, parte(.3, .45)); p = feitos(1, 2, 3, 4, 5) }
  // a voz só depende do texto das cenas, que não muda mais: ela é gerada enquanto o Claude revisa
  let mostraVoz = false, semVoz = null; const voz = p.voz || p.narrador === 'eu' ? null : narra(id, {}, { ...o, aviso: (a, t) => mostraVoz && o.aviso(.55 + a * .2, t) }).catch(e => { semVoz = e.message })
  try { p = await revisaComClaude(id, p, parte) } finally { mostraVoz = true; await voz } // se o Claude falhar, a voz já começada ainda é salva
  if (o.ctl.cancelado) throw new Error('Cancelado.')
  o.mudou?.(); p = abre(id); const r = await filme(p, pasta(id), false, { ...parte(.75, .97), som: mixa }); await folhaDasCenas(p, id, { ctl: o.ctl }); feitos(7)
  return { ...r, tudo: true, voz: !!p.voz, semVoz, revisao: revisa(p, linhaDoTempo(p)).length }
}
async function revisaComClaude(id, p, parte) {
  if (!p.critica) {
    p = await pedeIA(id, 'critica', {}, parte(.45, .52)); const cenas = p.cenas, problemas = p.critica.problemas
    for (const q of problemas) if (q.ajuste) { const { texto: _, ...a } = q.ajuste; Object.assign(cenas[q.cena], a); q.feito = true }
    p = muda(id, { cenas, critica: { ...p.critica, problemas } })
  }
  return p.canal.titulo ? p : pedeIA(id, 'publicar', {}, parte(.52, .55))
}
const TAREFAS = {
  rascunho: ['Rascunho', (id, _, o) => filme(abre(id), pasta(id), false, { ...o, som: mixa })],
  final: ['Vídeo final', (id, _, o) => filme(abre(id), pasta(id), true, { ...o, som: mixa })],
  folha: ['Folha de quadros', (id, _, o) => folhaDasCenas(abre(id), id, o)],
  som: ['Som', async (id, _, o) => { const p = abre(id); if (!p.cenas.length) throw new Erro('Crie as cenas antes do som.'); o.aviso(.3, 'Criando música e efeitos'); return { arquivo: await mixa(p, linhaDoTempo(p), pasta(id), o.ctl) } }],
  quadro: ['Quadro de prova', async (id, x, o) => { const p = abre(id), i = Math.min(p.cenas.length - 1, Math.max(0, x.cena | 0)); await folha(p.cenas.length ? p : normaliza({ ...p, legenda: { ligada: false }, cenas: sugereCenas(['Um quadro de teste do traço'], p) }), pasta(id), [p.cenas.length ? tempoDasCenas(p)[i] : 1], join(pasta(id), 'quadro.jpg'), { ...o, largura: 720 }); return { arquivo: 'quadro.jpg' } }],
  avatar: ['Foto do canal', async (id, x, o) => { const p = abre(id), f = p.elenco[x.quem] || Object.values(p.elenco)[0], q = montaFicha(f, p.estilo, 800, 800, { rosto: 1, expr: x.expr || 'feliz', vira: .25 }); q.camadas[0].ops.unshift({ p: [0, 0, 800, 0, 800, 800, 0, 800], f: rgb(/^#[0-9a-f]{6}$/i.test(x.cor) ? x.cor : '#d9483b') }); await filma([q], 1, 800, 800, join(pasta(id), 'avatar.png'), ['-frames:v', '1', '-update', '1'], o); return { arquivo: 'avatar.png' } }],
  voz: ['Voz com o Voicebox', narra],
  ritmo: ['Ritmo da voz', ritmo],
  tudo: ['Vídeo com o Claude', tudo],
}
async function recebe(req, id, tipo, nome) {
  const ext = extname(nome || '').toLowerCase().replace(/[^.a-z0-9]/g, ''), ok = { referencia: ['.mp4', '.mov', '.webm', '.mkv', '.m4v'], transcricao: ['.mp4', '.mov', '.webm', '.mkv', '.m4v', '.mp3', '.m4a', '.wav', '.ogg'], voz: ['.wav', '.mp3', '.m4a', '.ogg', '.opus', '.webm', '.flac', '.aac', '.mp4'] }[tipo]
  if (!ok?.includes(ext)) throw new Erro(`Formato não aceito. Envie ${ok?.join(', ') || 'outro tipo de arquivo'}.`)
  const d = join(pasta(id), tipo === 'referencia' ? 'referencias' : 'entrada'); mkdirSync(d, { recursive: true }); const chave = `${tipo}-${Date.now().toString(36)}`, arq = join(d, chave + ext)
  try { await pipeline(req, createWriteStream(arq)) } catch (e) { rmSync(arq, { force: true }); throw e }
  return { arq, chave }
}
const URLs = { modelo: q => q.get('modelo') || 'small' }
async function envia(req, id, q) {
  const tipo = q.get('tipo'), nome = q.get('nome') || ''; if (ocupado.has(id)) throw new Erro('Espere a tarefa atual terminar antes de enviar outro arquivo.', 409)
  const { arq, chave } = await recebe(req, id, tipo, nome)
  if (tipo === 'referencia') return comeca(id, 'Medir o estilo', async o => { const m = await mede(arq, pasta(id), chave, o), p = abre(id), r = [...p.referencias, { id: chave, nome: basename(nome).slice(0, 80), video: `referencias/${basename(arq)}`, medidas: m }].slice(-3); muda(id, { referencias: r }); return m })
  if (tipo === 'transcricao') return comeca(id, 'Transcrever', async o => { o.aviso(.2, 'Transcrevendo'); const t = await transcreve(arq, URLs.modelo(q), o.ctl), p = abre(id); rmSync(arq, { force: true }); muda(id, { historia: { ...p.historia, referencia: (p.historia.referencia + '\n\n' + t.palavras.map(w => w.t).join(' ')).trim().slice(-8000) } }) })
  return comeca(id, 'Tratar a voz', async o => { const v = await trata(id, arq, basename(nome).slice(0, 80), { ...o, cortar: q.get('cortar') !== '0', modelo: URLs.modelo(q) }), p = abre(id); if (!falado(p)) muda(id, { historia: { ...p.historia, texto: v.ouvidas.map(w => w.t).join(' ') } }); return { palavras: v.ouvidas.length, duracao: v.duracao } })
}

// ---------- modelo do canal: vira ponto de partida no painel e skill para o Claude ----------
function salvaModelo(id, nome) {
  const p = abre(id), s = ia.slug(nome); if (!s) throw new Erro('Dê um nome ao modelo.'); const d = join(MOD, s); mkdirSync(join(d, 'personagens'), { recursive: true }); mkdirSync(join(d, 'objetos'), { recursive: true })
  const { estilo, expressao, movimento, legenda, som, fala, elenco, objetos, correcoes, formato, canal, narrador } = p; grava(join(d, 'modelo.json'), { estilo, expressao, movimento, legenda, som, fala, elenco, objetos, correcoes, formato, narrador, canal: { nome: canal.nome, cor: canal.cor } })
  for (const [k, f] of Object.entries(elenco)) if (ID.test(k)) grava(join(d, 'personagens', k + '.json'), f); for (const [k, f] of Object.entries(objetos)) if (ID.test(k)) grava(join(d, 'objetos', k + '.json'), f)
  grava(join(d, 'estilo.md'), estiloEmTexto(p))
  const pp = (t, x) => ia.monta(normaliza({ ...p, historia: { texto: '(o roteiro aprovado)' }, correcoes: [] }), t, x)
  grava(join(d, 'SKILL.md'), `---
name: ${s}
description: Produz vídeos curtos animados no estilo do canal "${(canal.nome || nome).replace(/["\n]/g, '')}", do roteiro ao arquivo final, usando o painel local. Use quando a pessoa pedir um vídeo novo deste canal ou mandar uma história e uma voz.
---

# ${nome}

Todos os comandos rodam em \`${RAIZ}\`. O vídeo inteiro é um arquivo: \`projetos/ID/projeto.json\`.

1. \`node painel.js nova "Nome do vídeo" --modelo ${s}\` cria o projeto e mostra o ID.
2. Escreva \`historia.texto\` no projeto. Mostre o roteiro e espere a pessoa aprovar.
3. \`node painel.js voz ID gravacao.m4a\` trata a voz e marca o segundo de cada palavra. Sem o arquivo, o Voicebox narra.
4. Preencha \`cenas\` no projeto, no formato abaixo.
5. \`node painel.js folha ID\` gera \`folha.jpg\`. Abra a imagem, critique como um diretor chato e corrija. No máximo duas rodadas.
6. \`node painel.js revisa ID\` aponta câmera parada, cena longa e rosto repetido.
7. \`node painel.js rascunho ID\`. Espere aprovação e rode \`node painel.js final ID\`. Só a cena alterada é refeita.

O estilo está em \`estilo.md\` e não muda sem a pessoa pedir. Personagens e objetos têm um arquivo cada, nas pastas ao lado.

## Correções que a pessoa já pediu

${correcoes.map(c => `- ${c}`).join('\n') || '- Nenhuma até agora.'}

## Como escrever

${pp('roteiro', { assunto: '(a história escolhida)' })}

## Como dirigir as cenas

${pp('cenas', {})}
`)
  return { id: s, pasta: d }
}

// ---------- rotas ----------
const versao = async (c, a, r) => { try { return (await roda(c, a)).toString().match(r)?.[1] || 'instalado' } catch { return null } }
async function sistema() {
  const [gpp, ff, uv, claude] = await Promise.all([versao('g++', ['--version'], /(\d+\.\d+\.\d+)/), versao('ffmpeg', ['-version'], /version (\S+)/), versao('uv', ['--version'], /(\d+\.\d+\.\d+)/), ia.contaClaude()]), s = statfsSync(DADOS)
  return { gpp, ffmpeg: ff, uv, claude, nucleos: NUCLEOS, livre: Math.round(s.bavail * s.bsize / 1e9), motor: existsSync(join(RAIZ, 'motor/motor')) }
}
async function teste({ ctl, aviso }) {
  aviso(.1, 'Compilando no modo otimizado'); await compila(true); const p = normaliza({ ...novoProjeto('teste'), cenas: sugereCenas(['O motor desenhou esta cena', 'só que ninguém acreditou nela'], novoProjeto('t')) }), tl = linhaDoTempo(p), mede = async n => { const t = Date.now(); await filma(Array.from({ length: 24 }, (_, i) => montaQuadro(p, tl, i / 24, 1080, 1920)), 24, 1080, 1920, '-', ['-f', 'null'], { nucleos: n, ctl }); return Date.now() - t }
  aviso(.4, 'Desenhando 1 segundo de vídeo com um núcleo'); const um = await mede(1); aviso(.8, `E agora com ${NUCLEOS}`); return { um, todos: await mede(NUCLEOS), nucleos: NUCLEOS }
}
const corpo = async (req, max = 8e6) => { const b = []; let n = 0; for await (const c of req) { if ((n += c.length) > max) throw new Erro('Mensagem grande demais.', 413); b.push(c) } try { return JSON.parse(Buffer.concat(b).toString() || '{}') } catch { throw new Erro('Não entendi os dados enviados.') } }
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.wav': 'audio/wav', '.md': 'text/markdown; charset=utf-8' }
function serve(req, res, raiz, rel) {
  const arq = limpaCaminho(join(raiz, rel)); if (!arq.startsWith(raiz + sep) || !existsSync(arq) || !statSync(arq).isFile()) throw new Erro('Arquivo não encontrado.', 404)
  const n = statSync(arq).size, h = { 'content-type': TIPOS[extname(arq)] || 'application/octet-stream', 'cache-control': 'no-cache', 'accept-ranges': 'bytes' }, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
  if (m && (m[1] || m[2])) { const a = m[1] ? +m[1] : Math.max(0, n - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1; if (a > b || a >= n) { res.writeHead(416, { 'content-range': `bytes */${n}` }); return res.end() } res.writeHead(206, { ...h, 'content-range': `bytes ${a}-${b}/${n}`, 'content-length': b - a + 1 }); return pipeline(createReadStream(arq, { start: a, end: b }), res).catch(() => {}) }
  res.writeHead(200, { ...h, 'content-length': n }); return pipeline(createReadStream(arq), res).catch(() => {})
}
const resumo = id => { const p = le(join(PROJ, id, 'projeto.json')), tem = a => existsSync(join(PROJ, id, a)); return { id, nome: p.nome, formato: p.formato, feitos: p.feitos || {}, mudado: p.mudado || p.criado, capa: tem('folha.jpg') ? 'folha.jpg' : null, final: tem('final.mp4') } }
async function rota(req, res, u) {
  const M = req.method, [a, b, c, d, e] = u.pathname.split('/').filter(Boolean).map(decodeURIComponent)
  if (a === 'arq' && M === 'GET') return serve(req, res, pasta(b), u.pathname.split('/').slice(3).map(decodeURIComponent).join('/'))
  if (a !== 'api') { if (M !== 'GET') throw new Erro('Não encontrado.', 404); if (!existsSync(join(RAIZ, 'dist/index.html'))) throw new Erro('A interface ainda não foi montada. Abra o painel com: npm start', 503); return serve(req, res, join(RAIZ, 'dist'), a ? decodeURIComponent(u.pathname) : 'index.html') }
  if (b === 'sistema') return M === 'POST' ? mostra(comeca('sistema', 'Teste do motor', teste)) : sistema()
  if (b === 'tarefas') { const t = tarefas.get(c); if (!t) throw new Erro('Tarefa não encontrada.', 404); if (M === 'DELETE') cancela(t); return mostra(t) }
  if (b === 'vozes') return { vozes: await vb.vozes() }
  if (b === 'biblioteca') { if (M === 'PUT') guarda(c, d, await corpo(req)); else if (M === 'DELETE') { if (!['personagens', 'objetos', 'estilos'].includes(c) || !ID.test(d)) throw new Erro('Nome inválido.'); rmSync(join(BIB, c, d + '.json'), { force: true }) } return biblioteca() }
  if (b === 'modelos') return pastas(MOD).filter(m => existsSync(join(MOD, m, 'modelo.json'))).map(m => ({ id: m, nome: le(join(MOD, m, 'modelo.json')).canal?.nome || m, narrador: le(join(MOD, m, 'modelo.json')).narrador || '', pasta: join(MOD, m) }))
  if (b !== 'projetos') throw new Erro('Não encontrado.', 404)
  if (!c) return M === 'POST' ? cria(await corpo(req)) : pastas(PROJ).filter(i => existsSync(join(PROJ, i, 'projeto.json'))).map(resumo).sort((x, y) => (y.mudado || 0) - (x.mudado || 0))
  const dir = pasta(c)
  if (!d) {
    if (M === 'PATCH') { const x = await corpo(req); for (const k of ['id', 'criado', 'voz']) if (x[k] !== null || k !== 'voz') delete x[k]; return muda(c, x) }
    if (M === 'DELETE') { if (ocupado.has(c)) throw new Erro('Cancele a tarefa em andamento antes de apagar.', 409); mkdirSync(join(PROJ, '.lixeira'), { recursive: true }); renameSync(dir, join(PROJ, '.lixeira', `${c}-${Date.now()}`)); return {} }
    const tem = n => existsSync(join(dir, n)) ? statSync(join(dir, n)).mtimeMs : 0; return { ...abre(c), arquivos: Object.fromEntries(['rascunho.mp4', 'final.mp4', 'folha.jpg', 'quadro.jpg', 'avatar.png', 'voz.wav', 'render/mix.wav'].map(n => [n, tem(n)])), tarefa: ocupado.get(c) || null }
  }
  if (d === 'arquivo' && M === 'POST') return mostra(await envia(req, c, u.searchParams))
  if (d === 'tarefa' && M === 'POST') { const x = await corpo(req), t = Object.hasOwn(TAREFAS, x.tipo) && TAREFAS[x.tipo]; if (!t) throw new Erro('Tarefa desconhecida.'); return mostra(comeca(c, t[0], o => t[1](c, x, o))) }
  if (d === 'modelo' && M === 'POST') return salvaModelo(c, (await corpo(req)).nome)
  if (d === 'medidas' && M === 'POST') { const p = abre(c), r = p.referencias.find(q => q.id === e); if (!r) throw new Erro('Referência não encontrada.', 404); return muda(c, { estilo: aplicaMedidas(p.estilo, r.medidas) }) }
  if (d === 'ia' && M === 'POST') {
    const x = await corpo(req); if (!Object.hasOwn(ia.PEDIDOS, x.tarefa)) throw new Erro('Pedido desconhecido.')
    return mostra(comeca(c, ia.PEDIDOS[x.tarefa].nome, o => pedeIA(c, x.tarefa, x, o)))
  }
  throw new Erro('Não encontrado.', 404)
}
export const servidor = http.createServer(async (req, res) => {
  try {
    // só este computador: barra outros sites (Origin) e nomes que apontem para cá (Host)
    const host = (req.headers.host || '').replace(/:\d+$/, ''), o = req.headers.origin; if (!['localhost', '127.0.0.1', '[::1]'].includes(host) || o && new URL(o).host !== req.headers.host) throw new Erro('Acesso negado.', 403)
    const r = await rota(req, res, new URL(req.url, 'http://localhost')); if (!res.headersSent && !res.writableEnded) { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(r ?? {})) }
  } catch (e) { if (!e.codigo) console.error(e); if (!res.headersSent) { res.writeHead(e.codigo || 500, { 'content-type': 'application/json' }); res.end(JSON.stringify({ erro: e.message })) } else res.destroy() }
})

// ---------- terminal ----------
const AJUDA = `node painel.js                       abre o painel em http://localhost:${PORTA}
node painel.js nova "Nome" [--modelo M]  cria um vídeo
node painel.js voz ID [gravacao.m4a]     trata a voz e marca cada palavra; sem arquivo, o Voicebox narra
node painel.js ritmo ID                  refaz o tom e as pausas da voz, sem gerar de novo
node painel.js folha|som|rascunho|final ID
node painel.js tudo ID ["assunto"]        o Claude faz o que faltar, da história ao rascunho
node painel.js revisa ID                 aponta problemas sem gastar crédito`
if (process.argv[1] && limpaCaminho(process.argv[1]) === join(RAIZ, 'painel.js')) {
  const [cmd, id, arq] = process.argv.slice(2), o = { ctl: { filhos: new Set() }, aviso: (p, t) => process.stderr.isTTY && process.stderr.write(`\r${Math.round(p * 100)}%  ${t || ''}      `) }
  try {
    if (!cmd) { servidor.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `A porta ${PORTA} já está em uso. O painel já deve estar aberto. Para usar outra: PORTA=4400 npm start` : e.message); process.exit(1) }); servidor.listen(PORTA, '127.0.0.1', () => console.log(`Painel aberto em http://localhost:${PORTA}`)) }
    else if (cmd === 'nova') { const k = process.argv.indexOf('--modelo'), p = cria({ nome: id, modelo: k > 0 ? process.argv[k + 1] : null }); console.log(p.id) }
    else if (cmd === 'voz' && arq) { const v = await trata(id, resolve(arq), basename(arq), o); console.log(`\n${v.ouvidas.length} palavras, ${v.duracao.toFixed(1)} s`) }
    else if (cmd === 'revisa') { const p = abre(id); for (const r of revisa(p, linhaDoTempo(p))) console.log(`${r.grave ? 'corrigir' : 'olhar   '}  ${r.cena < 0 ? 'geral' : 'cena ' + (r.cena + 1)}: ${r.t}`) }
    else if (Object.hasOwn(TAREFAS, cmd) && id) { if (cmd === 'tudo' && arq) muda(id, { historia: { ...abre(id).historia, assunto: arq } }); console.log('\n' + JSON.stringify(await TAREFAS[cmd][1](id, {}, o))) }
    else console.log(AJUDA)
  } catch (e) { console.error('\n' + e.message); process.exit(1) }
}
