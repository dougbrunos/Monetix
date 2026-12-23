// Pedidos para o Claude. Três caminhos com o mesmo resultado: programa `claude` no terminal, copiar e colar, ou arquivo deixado na pasta.
import { existsSync } from 'node:fs'
import { delimiter, join } from 'node:path'
import { roda } from './motor.js'
import { CAMERAS, CLIMAS, EFEITOS, montaQuadro, normaliza, revisa } from '../public/nucleo/cena.js'
import { EXPRESSOES, GESTOS, OPCOES } from '../public/nucleo/personagem.js'
import { LUGARES } from '../public/nucleo/mundo.js'
import { OBJETOS } from '../public/nucleo/objetos.js'
import { linhaDoTempo } from '../public/nucleo/roteiro.js'

const lista = o => Object.keys(o).join(', '), J = o => JSON.stringify(o)
const MOLDE = `Molde da história, em até 90 palavras de fala rápida:
1. A primeira frase já é o absurdo: uma imagem concreta e estranha, sem contexto.
2. Lugar e ano em uma frase curta.
3. O problema cresce em dois ou três passos, cada um maior que o anterior.
4. A virada, com "só que", perto da metade.
5. Uma surpresa na última frase, e o texto acaba nela.
Toda frase precisa virar imagem. Frases curtas, português do Brasil falado, sem saudação e sem pedir inscrição.`
const catalogo = p => `Valores aceitos (use exatamente estes nomes):
- lugar: ${lista(LUGARES)}
- hora: dia, tarde, noite
- camera: ${lista(CAMERAS)}
- gesto: ${lista(GESTOS)}
- expressao: ${lista(EXPRESSOES)}. Também aceita peças misturadas: {"sob":"bravo","olho":"neutro","boca":"feliz"}
- efeito.tipo: ${lista(EFEITOS)}
- troca (como a cena passa para a próxima): objeto, corte
- quem: ${Object.entries(p.elenco).map(([k, f]) => `${k} (${f.nome})`).join(', ')}
- objetos.tipo: ${lista({ ...OBJETOS, ...p.objetos })}
Posições em metros: x vai de -3 (esquerda) a 3 (direita); y vai de 0 (perto) a 8 (fundo). Uma pessoa tem 1,7 m.`

export const PEDIDOS = {
  ideias: { nome: 'Achar histórias', ferramentas: 'WebSearch,WebFetch', texto: (p, x) => `Pesquise 10 histórias reais e absurdas ${x.assunto ? `sobre: ${x.assunto}` : 'que aconteceram no Brasil'}. Boas pistas: invenção que virou piada, eleição estranha, briga por motivo bobo, lei sem sentido, roubo que ninguém notou, animal que mudou alguma coisa.
Só vale o que você confirmar em fonte confiável. Traga o link de cada fonte e descarte o que não conseguir confirmar.`, forma: '{"ideias":[{"titulo":"","resumo":"duas frases","ano":"","lugar":"","fontes":["https://..."]}]}' },
  roteiro: { nome: 'Escrever o roteiro', ferramentas: 'WebSearch,WebFetch', texto: (p, x) => `Escreva o roteiro narrado de um vídeo curto sobre esta história:
${x.assunto || p.historia.titulo || p.historia.texto}

${MOLDE}
Confira nomes, datas e números nas fontes. O que não der para confirmar fica de fora.${p.historia.referencia ? `\n\nEstude a estrutura destas transcrições (tamanho das frases, onde fica a virada, como termina) e use só a estrutura. O texto tem que ser novo:\n<transcricoes>\n${p.historia.referencia}\n</transcricoes>` : ''}${p.historia.texto ? `\n\nVersão atual, para melhorar:\n${p.historia.texto}` : ''}`, forma: '{"titulo":"","texto":"roteiro completo","fontes":["https://..."]}' },
  cenas: { nome: 'Dirigir as cenas', texto: p => `Transforme este roteiro em cenas de 2 a 3 segundos (5 a 9 palavras cada; a primeira pode ser mais curta):
"""${p.historia.texto}"""

Regras:
- O campo "texto" das cenas, em sequência, precisa repetir o roteiro inteiro, palavra por palavra.
- Uma ideia por cena. Dá para entender sem som.
- Nunca repita o movimento de câmera em duas cenas seguidas. Varie o ângulo.
- "chega" é a palavra da cena em que o movimento de câmera termina e a expressão muda para "depois".
- Exagere as expressões. Quem escuta também reage.
- Efeito só onde a imagem mostra uma ação. A virada merece o mais forte.
- No máximo 4 atores por cena.

${catalogo(p)}`, forma: '{"cenas":[{"texto":"","descricao":"o que aparece","lugar":"","hora":"dia","camera":"","chega":"palavra","troca":"objeto","atores":[{"quem":"","gesto":"","expressao":"","depois":null,"x":0,"y":0,"vira":0,"fala":false}],"objetos":[{"tipo":"","x":1.5,"y":1,"esc":1,"anda":0}],"efeito":{"tipo":"nenhum","palavra":"","texto":""}}]}' },
  personagem: { nome: 'Criar personagem', texto: (p, x) => `Crie um personagem original para uma animação 2D: ${x.assunto || 'surpreenda'}. Não copie personagem que já existe.
Opções aceitas: ${Object.entries(OPCOES).map(([k, v]) => `${k}: ${v.join(', ')}`).join(' | ')}. As cores são hexadecimais. "altura" vai de 0.7 a 1.15. Escolha uma cor de roupa forte, que se destaque do cenário.`, forma: J({ id: 'nome_curto', ficha: { nome: '', pele: '#d99c6c', cabeca: 'oval', cabelo: 'curto', corCabelo: '#3a2620', chapeu: 'nenhum', corChapeu: '#d9483b', barba: 'nenhuma', oculos: false, roupa: 'camisa', cor: '#f0b93a', cor2: '#d9483b', altura: 1 } }) },
  objeto: { nome: 'Criar objeto', texto: (p, x) => `Desenhe um objeto para uma animação 2D: ${x.assunto || 'um balão de ar quente'}.
Ele é uma lista de formas, pintadas na ordem (a última fica na frente). Medidas em metros reais, y para cima, chão em y = 0, centro em x = 0.
Formas: {"tipo":"elipse","x","y","rx","ry","cor"}, {"tipo":"caixa","x","y","l","a","raio","cor"} com x,y no canto de baixo à esquerda, {"tipo":"poligono","pontos":[x,y,x,y...],"liso":true ou false,"cor"}, {"tipo":"linha","pontos":[...],"grossura","cor"}.
Use "fino":true nos detalhes de dentro e "plano":true no que não tem volume. De 8 a 30 formas, silhueta clara, sem texto.`, forma: J({ id: 'nome_curto', objeto: { nome: '', largura: 1.2, formas: [] } }) },
  critica: { nome: 'Diretor chato', ferramentas: 'Read', texto: (p, x) => `Você é um diretor de animação exigente e impaciente. Olhe os quadros desta folha de contato, que está em ordem de cena: ${x.folha}
Critique só o que piora o vídeo no celular: personagem tapado, cortado ou sumindo no fundo, cena que não se entende sem som, expressão fraca, câmera repetida, composição vazia, legenda em cima do rosto.
Cenas atuais (a cena 1 é a primeira da lista):
${J(p.cenas)}

O revisor automático já apontou: ${J(revisa(p, linhaDoTempo(p)).map(r => `cena ${r.cena + 1}: ${r.t}`))}

Devolva no máximo 8 problemas, do pior para o menor, cada um com o ajuste pronto. "ajuste" traz só os campos da cena que mudam, completos (se mexer em um ator, mande a lista de atores inteira).

${catalogo(p)}`, forma: '{"problemas":[{"cena":1,"problema":"","ajuste":{"camera":"orbita"}}]}' },
  publicar: { nome: 'Título e descrição', texto: p => `Escreva título, descrição e hashtags para publicar este vídeo curto${p.canal.nome ? ` no canal "${p.canal.nome}"` : ''}. O título tem até 60 letras, desperta curiosidade e não mente. A descrição tem duas frases e termina com as fontes.
Roteiro: ${p.historia.texto}
Fontes: ${p.historia.fontes || 'nenhuma anotada'}`, forma: '{"titulo":"","descricao":"","hashtags":["#"]}' },
}
export function monta(p, tarefa, extra, arquivo) {
  const d = PEDIDOS[tarefa]; if (!d) throw new Error('Pedido desconhecido.')
  const regras = p.correcoes.length ? `\n\nCorreções que já pedi antes. Respeite todas:\n${p.correcoes.slice(-25).map(c => `- ${c}`).join('\n')}` : ''
  return `${d.texto(p, extra)}${regras}\n\nResponda só com um JSON neste formato, sem comentário em volta:\n${d.forma}${arquivo ? `\n\nSe você consegue gravar arquivos neste computador, em vez de responder grave o JSON em:\n${arquivo}` : ''}`
}
export function lerJSON(t) {
  const s = String(t), bloco = s.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] ?? s, a = bloco.indexOf('{'), b = bloco.lastIndexOf('}')
  try { return JSON.parse(bloco.slice(a, b + 1)) } catch { throw new Error('A resposta não é um JSON completo. Copie a resposta inteira, da primeira chave { até a última }.') }
}
export const slug = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)
const FORMAS = { elipse: ['x', 'y', 'rx', 'ry'], caixa: ['x', 'y', 'l', 'a'], poligono: [], linha: [] }
export function validaObjeto(o) {
  const formas = (Array.isArray(o?.formas) ? o.formas : []).slice(0, 80).filter(f => f && Object.hasOwn(FORMAS, f.tipo) && FORMAS[f.tipo].every(k => Number.isFinite(f[k])) && (!['poligono', 'linha'].includes(f.tipo) || Array.isArray(f.pontos) && f.pontos.length >= (f.tipo === 'linha' ? 4 : 6) && f.pontos.length % 2 === 0 && f.pontos.length < 400 && f.pontos.every(Number.isFinite)))
  if (!formas.length) throw new Error('O objeto veio sem nenhuma forma válida.')
  return { nome: String(o.nome || 'Objeto').slice(0, 40), largura: Math.min(12, Math.max(.2, +o.largura || 1)), formas }
}
export function validaFicha(f) {
  const cor = (v, p) => /^#[0-9a-f]{6}$/i.test(v) ? v : p, s = { nome: String(f?.nome || 'Personagem').slice(0, 40), oculos: !!f?.oculos, altura: Math.min(1.2, Math.max(.6, +f?.altura || 1)), pele: cor(f?.pele, '#d99c6c'), corCabelo: cor(f?.corCabelo, '#3a2620'), corChapeu: cor(f?.corChapeu, '#d9483b'), cor: cor(f?.cor, '#d9483b'), cor2: cor(f?.cor2, '#f0b93a') }
  for (const k in OPCOES) s[k] = OPCOES[k].includes(f?.[k]) ? f[k] : OPCOES[k][0]
  return s
}
/** Resposta da IA → só os pedaços do projeto que mudam, já validados. */
export function aplica(p, tarefa, r) {
  const h = p.historia, links = v => (Array.isArray(v) ? v : [v]).filter(Boolean).join('\n'), t = v => String(v ?? '')
  if (tarefa === 'ideias') { if (!Array.isArray(r.ideias) || !r.ideias.length) throw new Error('A resposta veio sem histórias.'); return { historia: { ...h, ideias: r.ideias.slice(0, 20).map(i => ({ titulo: t(i.titulo), resumo: t(i.resumo), ano: t(i.ano), lugar: t(i.lugar), fontes: links(i.fontes) })) } } }
  if (tarefa === 'roteiro') { if (!r.texto) throw new Error('A resposta veio sem o texto do roteiro.'); return { historia: { ...h, titulo: t(r.titulo) || h.titulo, texto: t(r.texto), fontes: links(r.fontes) || h.fontes } } }
  if (tarefa === 'cenas') { const n = normaliza({ ...p, cenas: r.cenas }); if (!n.cenas.length) throw new Error('A resposta veio sem cenas.'); montaQuadro(n, linhaDoTempo(n), 0, 90, 160); return { cenas: n.cenas } }
  if (tarefa === 'personagem') return { elenco: { ...p.elenco, [slug(r.id || r.ficha?.nome) || 'novo']: validaFicha(r.ficha) } }
  if (tarefa === 'objeto') return { objetos: { ...p.objetos, [slug(r.id || r.objeto?.nome) || 'novo']: validaObjeto(r.objeto) } }
  if (tarefa === 'critica') { if (!Array.isArray(r.problemas)) throw new Error('A resposta veio sem a lista de problemas.'); return { critica: { rodada: (p.critica?.rodada || 0) + 1, problemas: r.problemas.slice(0, 12).filter(q => p.cenas[q.cena - 1]).map(q => ({ cena: q.cena - 1, problema: t(q.problema), ajuste: q.ajuste && typeof q.ajuste === 'object' ? q.ajuste : null })) } } }
  if (tarefa === 'publicar') return { canal: { ...p.canal, titulo: t(r.titulo), descricao: t(r.descricao), hashtags: (Array.isArray(r.hashtags) ? r.hashtags : []).join(' ') } }
}
export const achaClaude = () => process.env.CLAUDE_BIN || (process.env.PATH || '').split(delimiter).map(d => join(d, 'claude')).find(existsSync)
export async function pergunta(texto, tarefa, cwd, ctl) {
  const bin = achaClaude(); if (!bin) throw new Error('O programa claude não está no terminal. Use copiar e colar.')
  const f = PEDIDOS[tarefa].ferramentas, s = (await roda(bin, ['-p', '--output-format', 'json', ...(f ? ['--allowedTools', f] : [])], { entrada: texto, cwd, ctl })).toString(), r = JSON.parse(s)
  if (r.is_error) throw new Error('O Claude respondeu com erro: ' + String(r.result).slice(0, 300))
  return r.result
}
export { CLIMAS }
