// Narração pelo Voicebox, o aplicativo de voz deste computador. Só usa as vozes que já existem nele.
import { writeFileSync } from 'node:fs'
const BASE = (process.env.VOICEBOX_URL || 'http://127.0.0.1:17493').replace(/\/$/, ''), FECHADO = 'O Voicebox não respondeu. Abra o aplicativo e tente de novo.'
async function chama(caminho, { corpo, sinal, espera = 30e3, metodo = corpo ? 'POST' : 'GET' } = {}) {
  let r; try { r = await fetch(BASE + caminho, { method: metodo, signal: AbortSignal.any([AbortSignal.timeout(espera), ...sinal ? [sinal] : []]), ...corpo && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) } }) } catch { throw new Error(FECHADO) }
  if (r.ok) return r
  const d = (await r.json().catch(() => ({}))).detail; throw new Error(`O Voicebox recusou: ${Array.isArray(d) ? d.map(x => x.msg).join('; ') : d?.message || d || r.status}`)
}
const json = async (...a) => (await chama(...a)).json()
/** Junta perfis, modelos baixados e histórico. A primeira é a mais usada em português. `ritmo`: segundos de espera por letra. */
export function arruma(perfis, modelos, historico) {
  return perfis.map(p => {
    const motor = p.preset_engine || p.default_engine || 'qwen', m = modelos.filter(m => m.engine === motor && m.downloaded).sort((a, b) => b.loaded - a.loaded || (b.size_mb || 0) - (a.size_mb || 0))[0]
    // ponytail: a fala mais longa do histórico estima a espera; as curtas são quase só preparo e enganam
    const g = historico.filter(g => g.profile_id === p.id && g.engine === motor && g.status === 'completed' && g.generation_seconds > 0 && g.text).sort((a, b) => b.text.length - a.text.length)[0]
    return { id: p.id, nome: p.name, lingua: p.language, motor, tamanho: m?.model_name.match(/\d(\.\d)?b/i)?.[0].toUpperCase() || null, pronta: !!m, ritmo: g ? g.generation_seconds / g.text.length : null, usos: p.generation_count || 0 }
  }).sort((a, b) => b.pronta - a.pronta || (b.lingua === 'pt') - (a.lingua === 'pt') || b.usos - a.usos)
}
/** As vozes do Voicebox, ou null se ele estiver fechado. */
export async function vozes() {
  try { const o = { espera: 4e3 }, [p, m, h] = await Promise.all([json('/profiles', o), json('/models/status', o), json('/history?limit=100', o)]); return arruma(p, m.models, h.items) } catch { return null }
}
/** Escolhe a voz do vídeo: a marcada nele, ou a mais usada. 'eu' quer dizer que a pessoa grava. */
export const escolhe = (lista, id) => id === 'eu' ? null : lista?.find(v => v.id === id) || (id ? null : lista?.find(v => v.pronta)) || null
/** Gera a fala em um pedido só e guarda em `arq`. Em blocos de poucas frases, porque em texto longo a voz clonada vai ficando plana e apressada. */
export async function fala(texto, voz, arq, { ctl, aviso } = {}) {
  if (!voz.pronta) throw new Error(`O modelo da voz ${voz.nome} não está baixado. Abra o Voicebox e baixe o modelo, ou escolha outra voz.`)
  const para = new AbortController(), filho = { kill: () => para.abort() }, ini = Date.now(), previsto = voz.ritmo && voz.ritmo * texto.length; ctl?.filhos.add(filho)
  let g; const desiste = () => g && chama(`/generate/${g.id}/cancel`, { metodo: 'POST' }).catch(() => {})
  try {
    if (ctl?.cancelado) throw new Error('Cancelado.')
    g = await json('/generate', { corpo: { profile_id: voz.id, text: texto, language: 'pt', engine: voz.motor, ...voz.tamanho && { model_size: voz.tamanho }, max_chunk_chars: 250, require_downloaded: true } }) // sem sinal: cancelar no meio do pedido deixaria a geração solta lá
    for (let falhas = 0; ;) {
      if (para.signal.aborted) throw new Error('Cancelado.')
      const s = (Date.now() - ini) / 1000, falta = previsto ? previsto - s : 0
      aviso?.(previsto ? Math.min(.95, s / previsto) : Math.min(.9, s / (s + 60)), `${voz.nome} está narrando${falta > 90 ? `, faltam uns ${Math.round(falta / 60)} min` : ''}`)
      try { g = { ...g, ...await json('/history/' + g.id, { sinal: para.signal }) }; falhas = 0 } catch (e) { if (!para.signal.aborted && ++falhas > 5) throw e } // ocupado gerando, ele às vezes demora a responder
      if (g.status === 'completed') break
      if (['failed', 'cancelled', 'canceled'].includes(g.status)) { const e = g.error; g = null; throw new Error(`O Voicebox não conseguiu narrar${e ? `: ${String(e).slice(0, 300)}` : '.'}`) }
      await new Promise(ok => { const t = setTimeout(ok, 1000); para.signal.addEventListener('abort', () => { clearTimeout(t); ok() }, { once: true }) })
    }
    writeFileSync(arq, Buffer.from(await (await chama('/audio/' + g.id, { sinal: para.signal, espera: 60e3 })).arrayBuffer()))
  } catch (e) { if (g?.status !== 'completed') await desiste(); throw e } finally { ctl?.filhos.delete(filho) }
}
