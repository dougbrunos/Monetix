// Estado do painel. Um objeto só, mudado direto; `usa()` redesenha a tela quando ele muda.
import { useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import * as C from '../nucleo/cena.js'
import { linhaDoTempo } from '../nucleo/roteiro.js'

export const E = {
  tela: 'abrindo', videos: [], modelos: [], sis: null, vozes: undefined, // vozes do Voicebox; null quando ele está fechado
  bib: { personagens: {}, objetos: {}, estilos: {} },
  P: null, V: null, tl: null, leg: [], passo: 1, salvo: 'Salvo', // P é o projeto salvo; V, a versão normalizada que desenha
  cenaSel: 0, aberta: -1, rolar: -1, quemSel: 'inventora', editando: null, expSel: { sob: 'bravo', olho: 'neutro', boca: 'feliz' },
  t: 0, tocando: false, comSom: true, desenho: 0,
  tarefa: null, pergunta: null, nomeNovo: null,
}
let versao = 0; const ouvintes = new Set()
const assina = f => { ouvintes.add(f); return () => ouvintes.delete(f) }
export const usa = () => { useSyncExternalStore(assina, () => versao); return E }
export const poe = o => { Object.assign(E, o); versao++; ouvintes.forEach(f => f()) }

export const virg = (n, c = 1) => n.toFixed(c).replace('.', ',')
export const chave = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'novo'
export const erra = m => toast.error(m, { duration: 9000 })
export const tenta = f => async (...a) => { try { return await f(...a) } catch (e) { erra(e.message) } }
/** Pergunta antes de algo que apaga. Resolve com true ou false. */
export const confirma = (titulo, texto, acao) => new Promise(resolve => poe({ pergunta: { titulo, texto, acao, resolve } }))

export async function api(caminho, metodo = 'GET', corpo) {
  let r; try { r = await fetch('/api/' + caminho, { method: metodo, body: corpo == null || corpo instanceof Blob ? corpo : JSON.stringify(corpo) }) } catch { throw new Error('O painel não respondeu. Veja se o programa ainda está aberto no terminal.') }
  const j = await r.json(); if (!r.ok) throw new Error(j.erro || 'Algo falhou.'); return j
}
export const arqURL = (n, v) => `/arq/${E.P.id}/${n}?v=${Math.round(v || E.P.arquivos?.[n] || 0)}`

// ---------- projeto ----------
const sujos = new Set(); let relogio, salvando = Promise.resolve()
function calcula() {
  E.V = C.normaliza(E.P); E.tl = linhaDoTempo(E.V); E.leg = C.legendasDo(E.V, E.tl); E.t = Math.min(E.t, E.tl.duracao); E.desenho++; repinta()
}
/** Muda o projeto, redesenha tudo e salva em seguida. */
export function muda(chaves, fn) {
  fn(E.P); [].concat(chaves).forEach(c => sujos.add(c)); calcula(); poe({ salvo: 'Salvando' }); clearTimeout(relogio); relogio = setTimeout(salva, 450)
}
export function salva() {
  clearTimeout(relogio)
  return salvando = salvando.then(async () => {
    if (!sujos.size || !E.P) return; const P = E.P, k = [...sujos]; sujos.clear()
    try { await api('projetos/' + P.id, 'PATCH', Object.fromEntries(k.map(c => [c, P[c]]))); if (!sujos.size) poe({ salvo: 'Salvo' }) } catch (e) { k.forEach(c => sujos.add(c)); poe({ salvo: 'Não salvou' }); erra(e.message) }
  })
}
/** Lê o projeto de novo. Quem saiu dele no meio de uma tarefa não é puxado de volta, e o que foi digitado durante a leitura fica. */
export async function recarrega(id = E.P?.id) {
  await salva(); if (!id || E.P?.id !== id) return
  const novo = await api('projetos/' + id); if (E.P?.id !== id) return
  for (const k of sujos) novo[k] = E.P[k]
  E.P = novo; if (!novo.elenco[E.quemSel]) E.quemSel = Object.keys(novo.elenco)[0]; calcula(); preparaSom(); poe({})
}
export const feito = n => muda('feitos', p => { p.feitos[n] = 1 })
addEventListener('beforeunload', e => { if (sujos.size) { salva(); e.preventDefault() } })

// ---------- tarefas demoradas ----------
export async function acompanha(j) {
  let visto = 0; poe({ tarefa: j })
  try {
    for (;;) {
      const s = await api('tarefas/' + j.id); poe({ tarefa: s })
      if (s.mudou > visto) { visto = s.mudou; await recarrega(s.chave) } // mostra cada etapa assim que fica pronta
      if (s.estado === 'erro') throw new Error(s.erro)
      if (s.estado !== 'rodando') return s.estado === 'cancelado' ? null : s.resultado ?? {}
      await new Promise(r => setTimeout(r, 500))
    }
  } finally { poe({ tarefa: null }) }
}
export async function faz(tipo, pronto, extra) {
  const id = E.P.id; await salva()
  const r = await acompanha(await api(`projetos/${id}/tarefa`, 'POST', { tipo, ...extra }))
  if (r) { await recarrega(id); if (pronto) toast.success(typeof pronto === 'function' ? pronto(r) : pronto) }
  return r
}
export async function envia(tipo, arq, extra = {}, id = E.P.id) {
  await salva()
  const r = await acompanha(await api(`projetos/${id}/arquivo?${new URLSearchParams({ tipo, nome: arq.name, ...extra })}`, 'POST', arq))
  if (r) await recarrega(id); return r
}
const PRONTO = { ideias: 'Histórias prontas. Escolha uma.', roteiro: 'Roteiro pronto.', cenas: 'Cenas prontas. Veja na prévia.', personagem: 'Personagem criado.', objeto: 'Objeto criado.', critica: 'Crítica pronta.', publicar: 'Título e descrição prontos.' }
/** O Claude faz e a resposta já entra no projeto. */
export async function pede(tarefa, extra = {}) {
  const id = E.P.id, tinha = E.P.elenco; await salva(); const r = await acompanha(await api(`projetos/${id}/ia`, 'POST', { tarefa, ...extra })); if (!r) return
  if (tarefa === 'cenas') E.aberta = -1
  await recarrega(id); toast.success(PRONTO[tarefa])
  const novo = tarefa === 'personagem' && E.P?.id === id && Object.keys(E.P.elenco).find(k => !(k in tinha)); if (novo) poe({ editando: novo, quemSel: novo })
}
const acabou = (id, r) => {
  if (!r?.tudo) return
  toast.success(`O Claude terminou ${E.P?.id === id ? 'este vídeo' : 'o outro vídeo'}. ${r.voz ? 'Confira o rascunho.' : r.semVoz ? '' : 'Confira o rascunho e grave a voz no passo 6.'}`, { duration: 9000 }); if (r.semVoz) erra(`O rascunho ficou sem voz. ${r.semVoz} Depois, gere no passo 6.`); if (E.P?.id !== id) return
  abrePasso(7); setTimeout(() => document.querySelector('main video')?.closest('section').scrollIntoView(), 300) // o vídeo pronto primeiro, os ajustes depois
}
/** Do assunto ao rascunho, no vídeo aberto. O que já existe fica como está. */
export async function fazTudo() { const id = E.P.id; acabou(id, await faz('tudo')) }

// ---------- prévia: tempo e som ----------
const audio = new Audio(); let urlSom = '', agendado = false, ultimo = 0
/** Quem desenha a cada quadro (palco, linha do tempo, texto falado) entra aqui; fica fora do React para não pesar. */
export const pintores = new Set()
export const repinta = () => { if (!agendado) { agendado = true; requestAnimationFrame(() => { agendado = false; if (E.V) pintores.forEach(f => f()) }) } }
export const redesenhaTudo = () => { E.desenho++; poe({}); repinta() }
function preparaSom() {
  const a = E.P.arquivos || {}, n = a['render/mix.wav'] > (a['voz.wav'] || 0) ? 'render/mix.wav' : a['voz.wav'] ? 'voz.wav' : '', u = n && arqURL(n); if (u === urlSom) return
  urlSom = u; if (E.tocando) toca(false); if (u) audio.src = u; else audio.removeAttribute('src')
}
export function toca(v = !E.tocando) {
  if (v && !E.V.cenas.length) return toast('Ainda não há cenas para tocar. Elas nascem no passo 5.')
  poe({ tocando: v }); if (!v) return audio.pause()
  if (E.t >= E.tl.duracao - .05) E.t = 0
  if (urlSom && E.comSom) { audio.currentTime = E.t; audio.play().catch(() => {}) }
  ultimo = performance.now(); requestAnimationFrame(anda)
}
function anda(n) {
  if (!E.tocando || !E.V) return
  E.t = urlSom && E.comSom && !audio.paused && !audio.ended ? audio.currentTime : E.t + Math.max(0, n - ultimo) / 1000; ultimo = n
  if (E.t >= E.tl.duracao) { E.t = E.tl.duracao - .01; toca(false) }
  repinta(); requestAnimationFrame(anda)
}
export function vai(s) { E.t = Math.max(0, Math.min(E.tl.duracao - .01, s)); if (urlSom) try { audio.currentTime = E.t } catch {} repinta() }
export const meio = c => c.a + (c.b - c.a) * .6
export const vaiCena = i => { const c = E.tl.cenas[i]; if (c) vai(meio(c)) }

// ---------- vozes do Voicebox ----------
export const buscaVozes = async () => poe({ vozes: (await api('vozes').catch(() => ({ vozes: null }))).vozes })
const espera = s => s < 50 ? 'menos de 1 min' : `uns ${Math.round(s / 60)} min`
/** Opções para escolher a voz. `letras` é o tamanho do texto, para estimar a espera. */
export const opsVozes = letras => (E.vozes || []).map(v => [v.id, v.nome + (!v.pronta ? ' (modelo não baixado)' : v.ritmo ? ` (${espera(v.ritmo * letras)})` : '')])
export const vozPadrao = id => (E.vozes || []).find(v => v.id === id)?.id || E.vozes?.find(v => v.pronta)?.id || ''

// ---------- navegação ----------
export function abrePasso(n) { history.replaceState(null, '', `#/${E.P.id}/${n}`); poe({ passo: n }) }
async function abreProjeto(id, n) {
  if (E.tocando) toca(false); await salva(); const P = await api('projetos/' + id); sujos.clear()
  Object.assign(E, { P, t: 0, cenaSel: 0, aberta: -1, editando: null, salvo: 'Salvo', tela: 'mesa', quemSel: P.elenco[E.quemSel] ? E.quemSel : Object.keys(P.elenco)[0], passo: n >= 1 && n <= 9 ? n : [1, 2, 3, 4, 5, 6, 7, 8, 9].find(i => !P.feitos[i]) || 9 })
  calcula(); preparaSom(); abrePasso(E.passo)
  if (P.tarefa && E.tarefa?.id !== P.tarefa) tenta(acompanha)({ id: P.tarefa, texto: 'Continuando', progresso: 0 }).then(async r => { await recarrega(id); acabou(id, r) })
}
export async function inicio() {
  if (E.tocando) toca(false); await salva()
  const [videos, modelos] = await Promise.all([api('projetos'), api('modelos')]); poe({ videos, modelos, P: null, V: null, tela: 'inicio' })
}
const rota = tenta(async () => {
  const [, id, n] = location.hash.split('/'); if (!id) return inicio()
  if (E.P?.id === id) return +n !== E.passo && +n >= 1 && +n <= 9 ? abrePasso(+n) : undefined
  try { await abreProjeto(id, +n) } catch (e) { location.hash = ''; throw e }
})
export function comeca() {
  addEventListener('hashchange', rota)
  addEventListener('keydown', e => { if (e.code === 'Space' && E.P && e.target === document.body) { e.preventDefault(); toca() } })
  document.fonts.load('40px "Lilita One"').then(() => { if (E.P) redesenhaTudo() })
  buscaVozes(); addEventListener('focus', buscaVozes) // quem foi abrir o Voicebox e voltou já encontra as vozes
  api('sistema').then(sis => poe({ sis })).catch(() => {}); api('biblioteca').then(bib => poe({ bib })).catch(() => {}); rota()
}
