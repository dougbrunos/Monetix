// Pedidos para o Claude, pelo Claude Code instalado neste computador e com a assinatura de quem usa.
import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'
import { roda } from './motor.js'
import { CAMERAS, CLIMAS, EFEITOS, ESTILOS, montaQuadro, normaliza, revisa } from '../nucleo/cena.js'
import { EXPRESSOES, GESTOS, OPCOES } from '../nucleo/personagem.js'
import { LUGARES } from '../nucleo/mundo.js'
import { OBJETOS } from '../nucleo/objetos.js'
import { TONS, linhaDoTempo, separa } from '../nucleo/roteiro.js'

const lista = o => Object.keys(o).join(', '), J = o => JSON.stringify(o)
const MOLDE = `Molde da história, de 110 a 150 palavras, para ser contada com calma em cerca de 1 minuto:
1. A primeira frase já é o absurdo: uma imagem concreta e estranha, sem contexto, em até 14 palavras.
2. Lugar e ano, dentro de uma frase de verdade ("Era 2012, em Nova Jersey, e..."). Apresente quem está na história.
3. O problema cresce em dois ou três passos, cada um maior que o anterior. Dê tempo a cada um: diga como foi, quem viu, o que a pessoa fez ou sentiu.
4. A virada, com "só que", depois da metade.
5. Uma surpresa na última frase, e o texto acaba nela.
Toda frase precisa virar imagem. Português do Brasil falado, sem saudação e sem pedir inscrição.
Quem lê é uma voz de computador, e a entonação dela vem da escrita:
- Escreva como quem conta um caso a um amigo, com frases ligadas por "e aí", "então", "enquanto isso". Nada de manchete nem telegrama: "Nova Jersey, 2012." é ruim.
- Alterne o tamanho: uma frase longa que embala, depois uma curta que pesa. Nunca três curtas seguidas.
- Use pelo menos uma pergunta de verdade, uma exclamação onde couber e reticências antes de uma revelação.
- Um número por frase, no máximo, arredondado e do jeito que se fala. Só os que fazem falta.
- Leia em voz alta na cabeça. Se faltar fôlego ou soar como notícia, reescreva.`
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

const FICHA = `Opções aceitas: ${Object.entries(OPCOES).map(([k, v]) => `${k}: ${v.join(', ')}`).join(' | ')}. As cores são hexadecimais. "altura" vai de 0.7 a 1.15. Escolha uma cor de roupa forte, que se destaque do cenário.`
const DESENHO = `Ele é uma lista de formas, pintadas na ordem (a última fica na frente). Medidas em metros reais, y para cima, chão em y = 0, centro em x = 0.
Formas: {"tipo":"elipse","x","y","rx","ry","cor"}, {"tipo":"caixa","x","y","l","a","raio","cor"} com x,y no canto de baixo à esquerda, {"tipo":"poligono","pontos":[x,y,x,y...],"liso":true ou false,"cor"}, {"tipo":"linha","pontos":[...],"grossura","cor"}.
Use "fino":true nos detalhes de dentro e "plano":true no que não tem volume. De 8 a 30 formas, silhueta clara, sem texto.`
const MODELO_FICHA = { nome: '', pele: '#d99c6c', cabeca: 'oval', cabelo: 'curto', corCabelo: '#3a2620', chapeu: 'nenhum', corChapeu: '#d9483b', barba: 'nenhuma', oculos: false, roupa: 'camisa', cor: '#f0b93a', cor2: '#d9483b', altura: 1 }
const estiloLivre = p => !p.modelo && !p.feitos[2] && !p.feitos[3]   // quem já escolheu o estilo não quer que ele mude

export const PEDIDOS = {
  ideias: { nome: 'Achar histórias', ferramentas: 'WebSearch,WebFetch', texto: (p, x) => `Pesquise 10 histórias reais e absurdas ${x.assunto ? `sobre: ${x.assunto}` : 'que aconteceram no Brasil'}. Boas pistas: invenção que virou piada, eleição estranha, briga por motivo bobo, lei sem sentido, roubo que ninguém notou, animal que mudou alguma coisa.
Só vale o que você confirmar em fonte confiável. Traga o link de cada fonte e descarte o que não conseguir confirmar.`, forma: '{"ideias":[{"titulo":"","resumo":"duas frases","ano":"","lugar":"","fontes":["https://..."]}]}' },
  roteiro: { nome: 'Escrever o roteiro', ferramentas: 'WebSearch,WebFetch', texto: (p, x) => `${(x.assunto ||= p.historia.assunto || p.historia.titulo || p.historia.texto) ? `Escreva o roteiro narrado de um vídeo curto sobre isto:
${x.assunto}
Se for só um tema, escolha dentro dele uma história real, absurda e pouco conhecida.` : 'Escolha uma história real, absurda e pouco conhecida que aconteceu no Brasil e escreva o roteiro narrado de um vídeo curto sobre ela.'}

${MOLDE}
Confira nomes, datas e números nas fontes. O que não der para confirmar fica de fora.${p.historia.referencia ? `\n\nEstude a estrutura destas transcrições (tamanho das frases, onde fica a virada, como termina) e use só a estrutura. O texto tem que ser novo:\n<transcricoes>\n${p.historia.referencia}\n</transcricoes>` : ''}${p.historia.texto ? `\n\nVersão atual, para melhorar:\n${p.historia.texto}` : ''}`, forma: '{"titulo":"","texto":"roteiro completo","fontes":["https://..."]}' },
  cenas: { nome: 'Dirigir as cenas', texto: p => `Transforme este roteiro em cenas de 3 a 5 segundos (7 a 13 palavras cada; uma frase curta de impacto pode ser uma cena sozinha):
"""${p.historia.texto}"""

Regras:
- O campo "texto" das cenas, em sequência, precisa repetir o roteiro inteiro, palavra por palavra.
- Uma ideia por cena. Dá para entender sem som.
- Nenhuma cena passa de 14 palavras. Corte onde a fala respira: no fim da frase ou em uma vírgula; em frase comprida sem vírgula, antes de "e", "que" ou "mas". Nunca junte o fim de uma frase com o começo de outra.
- "tom" é como o narrador diz a cena: ${lista(TONS)}. Conduza a emoção como um bom contador de histórias: varie, acelere no "tenso" quando o problema cresce, baixe para "segredo" antes da revelação. "normal" no máximo em um terço das cenas.
- "pausa" é o silêncio depois da cena, em segundos: 0 se a frase continua, 0.3 na vírgula, 0.5 no fim da frase, de 0.8 a 1.2 antes da virada e antes da última frase. As pausas não podem ser todas iguais.
- Nunca repita o movimento de câmera em duas cenas seguidas. Varie o ângulo.
- "chega" é a palavra da cena em que o movimento de câmera termina e a expressão muda para "depois".
- Exagere as expressões. Quem escuta também reage.
- Efeito só onde a imagem mostra uma ação. A virada merece o mais forte.
- No máximo 4 atores por cena.
- Se a história pede alguém ou alguma coisa que não está nas listas, crie em "personagens" (até 3) e "objetos" (até 3) e use o id novo nas cenas. Se o que existe serve, deixe vazio. Personagem original, sem copiar um que já existe.
- "clima" é o da música: ${lista(CLIMAS)}.${estiloLivre(p) ? `\n- "estilo" é o do desenho: ${lista(ESTILOS)}. Escolha o que combina com a história.` : ''}

Personagem novo: ${J(MODELO_FICHA)}
${FICHA}

Objeto novo: {"nome":"","largura":1.2,"formas":[]}
${DESENHO}

${catalogo(p)}`, forma: '{"personagens":{},"objetos":{},"clima":"","estilo":"","cenas":[{"texto":"","descricao":"o que aparece","lugar":"","hora":"dia","camera":"","chega":"palavra","troca":"objeto","tom":"","pausa":0.5,"atores":[{"quem":"","gesto":"","expressao":"","depois":null,"x":0,"y":0,"vira":0,"fala":false}],"objetos":[{"tipo":"","x":1.5,"y":1,"esc":1,"anda":0}],"efeito":{"tipo":"nenhum","palavra":"","texto":""}}]}' },
  personagem: { nome: 'Criar personagem', texto: (p, x) => `Crie um personagem original para uma animação 2D: ${x.assunto || 'surpreenda'}. Não copie personagem que já existe.
${FICHA}`, forma: J({ id: 'nome_curto', ficha: MODELO_FICHA }) },
  objeto: { nome: 'Criar objeto', texto: (p, x) => `Desenhe um objeto para uma animação 2D: ${x.assunto || 'um balão de ar quente'}.
${DESENHO}`, forma: J({ id: 'nome_curto', objeto: { nome: '', largura: 1.2, formas: [] } }) },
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
export function monta(p, tarefa, extra = {}) {
  const d = PEDIDOS[tarefa]; if (!d) throw new Error('Pedido desconhecido.')
  const regras = p.correcoes.length ? `\n\nCorreções que já pedi antes. Respeite todas:\n${p.correcoes.slice(-25).map(c => `- ${c}`).join('\n')}` : ''
  return `${d.texto(p, extra)}${regras}\n\nResponda só com um JSON neste formato, sem comentário em volta:\n${d.forma}`
}
export function lerJSON(t) {
  const s = String(t), bloco = s.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] ?? s, a = bloco.indexOf('{'), b = bloco.lastIndexOf('}')
  try { return JSON.parse(bloco.slice(a, b + 1)) } catch { throw new Error('A resposta não é um JSON completo.') }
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
  if (tarefa === 'cenas') {
    const junta = (tem, novos, valida) => { const o = { ...tem }; for (const [k, v] of Object.entries(novos && typeof novos === 'object' ? novos : {}).slice(0, 5)) if (/^[a-z0-9][a-z0-9_-]{0,47}$/.test(k) && !(k in o) && !(k in OBJETOS)) try { o[k] = valida(v) } catch {} return o }
    const novo = { elenco: junta(p.elenco, r.personagens, validaFicha), objetos: junta(p.objetos, r.objetos, validaObjeto), som: Object.hasOwn(CLIMAS, r.clima) ? { ...p.som, clima: r.clima } : p.som, estilo: estiloLivre(p) && Object.hasOwn(ESTILOS, r.estilo) ? ESTILOS[r.estilo] : p.estilo }
    const n = normaliza({ ...p, ...novo, cenas: r.cenas }); if (!n.cenas.length) throw new Error('A resposta veio sem cenas.')
    montaQuadro(n, linhaDoTempo(n), 0, 90, 160); return { ...novo, cenas: n.cenas }
  }
  if (tarefa === 'personagem') return { elenco: { ...p.elenco, [slug(r.id || r.ficha?.nome) || 'novo']: validaFicha(r.ficha) } }
  if (tarefa === 'objeto') return { objetos: { ...p.objetos, [slug(r.id || r.objeto?.nome) || 'novo']: validaObjeto(r.objeto) } }
  if (tarefa === 'critica') { if (!Array.isArray(r.problemas)) throw new Error('A resposta veio sem a lista de problemas.'); return { critica: { rodada: (p.critica?.rodada || 0) + 1, problemas: r.problemas.slice(0, 12).filter(q => p.cenas[q.cena - 1]).map(q => ({ cena: q.cena - 1, problema: t(q.problema), ajuste: q.ajuste && typeof q.ajuste === 'object' ? q.ajuste : null })) } } }
  if (tarefa === 'publicar') return { canal: { ...p.canal, titulo: t(r.titulo), descricao: t(r.descricao), hashtags: (Array.isArray(r.hashtags) ? r.hashtags : []).join(' ') } }
}

// ---------- Claude Code ----------
/** O programa pode estar fora do PATH: instalado por outra versão do Node, por exemplo. */
export function achaClaude() {
  const casa = homedir(), nvm = join(casa, '.nvm/versions/node'), nodes = existsSync(nvm) ? readdirSync(nvm).sort((a, b) => b.localeCompare(a, 'en', { numeric: true })).map(v => join(nvm, v, 'bin')) : []
  return process.env.CLAUDE_BIN || [...(process.env.PATH || '').split(delimiter), join(casa, '.local/bin'), join(casa, '.claude/local'), ...nodes].map(d => join(d, 'claude')).find(existsSync)
}
/** Sem chave de API no ambiente, o Claude Code usa a assinatura em vez de cobrar por uso. */
const ambiente = () => { const { ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN, CLAUDECODE, ...e } = process.env; return e }
export async function contaClaude() {
  const bin = achaClaude(); if (!bin) return null
  try { const r = JSON.parse(await roda(bin, ['auth', 'status'], { env: ambiente() })); return { entrou: !!r.loggedIn, plano: r.subscriptionType || null } } catch { return { entrou: false, plano: null } }
}
async function pergunta(texto, tarefa, cwd, { ctl, aviso }) {
  const bin = achaClaude(); if (!bin) throw new Error('Não achei o Claude Code neste computador. Instale com: npm install -g @anthropic-ai/claude-code')
  const f = PEDIDOS[tarefa].ferramentas || ''; const letras = new TextDecoder(); let resto = '', fim, n = 0, escrito = '', prontas = 0
  const passo = t => aviso?.(1 - .85 ** ++n, t), site = u => { try { return new URL(u).hostname } catch { return 'uma página' } }
  const linha = l => {
    let e; try { e = JSON.parse(l) } catch { return }
    if (e.type === 'result') fim = e
    else if (e.type === 'stream_event') { // conta as cenas enquanto ele escreve: é a etapa mais demorada
      if (tarefa !== 'cenas') return; const antes = escrito; escrito += e.event?.delta?.text || ''; if (escrito && !antes) passo('Criando quem falta no elenco'); const k = escrito.split('"lugar"').length - 1
      if (k > prontas) { prontas = k; passo(`Dirigindo a cena ${k}`) }
    }
    else if (e.type === 'assistant') for (const c of e.message?.content || []) if (c.type === 'tool_use') passo(c.name === 'WebSearch' ? `Pesquisando: ${String(c.input?.query).slice(0, 60)}` : c.name === 'WebFetch' ? `Lendo ${site(c.input?.url)}` : 'Olhando os quadros')
  }
  aviso?.(0, PEDIDOS[tarefa].nome)
  // --safe-mode: sem os plugins, hooks e servidores de quem usa, que só gastariam o limite do plano
  const args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--safe-mode', '--no-session-persistence', '--permission-prompts', 'none', '--tools', f, ...(f ? ['--allowedTools', f] : []), ...(process.env.MONETIX_CLAUDE ? ['--model', process.env.MONETIX_CLAUDE] : [])]
  try { await roda(bin, args, { entrada: texto, cwd, ctl, env: ambiente(), aoLer: d => { const l = (resto + letras.decode(d, { stream: true })).split('\n'); resto = l.pop(); l.forEach(linha) } }) } catch (e) { linha(resto); if (ctl?.cancelado || !fim) throw e }
  linha(resto); const dito = String(fim?.result ?? '')
  if (!fim || fim.is_error) throw new Error(/log ?in|authenticat|oauth/i.test(dito) ? 'O Claude Code está sem login. Rode claude no terminal, entre na sua conta e tente de novo.' : /limit/i.test(dito) ? `O limite do seu plano acabou por agora. O que já ficou pronto está salvo. O Claude avisou: ${dito.slice(0, 160)}` : `O Claude não conseguiu responder. ${dito.slice(0, 300)}`)
  return dito
}
const palavras = t => separa(t).map(w => w.toLowerCase().replace(/[^\p{L}\d]/gu, '')).filter(Boolean).join(' ')
/** Pergunta, confere e devolve a resposta pronta para `aplica`. Se vier torta, pede de novo uma vez dizendo o que faltou. */
export async function pede(p, tarefa, extra, cwd, o) {
  const texto = monta(p, tarefa, extra); let falta = ''
  for (let vez = 1; ; vez++) {
    const dito = await pergunta(texto + falta, tarefa, cwd, o)
    try {
      const r = lerJSON(dito), a = aplica(p, tarefa, r)
      if (vez === 1 && tarefa === 'cenas' && palavras(a.cenas.map(c => c.texto).join(' ')) !== palavras(p.historia.texto)) throw new Error('O texto das cenas não repete o roteiro palavra por palavra.')
      return r
    } catch (e) { if (vez > 1) throw new Error(`O Claude respondeu fora do formato duas vezes. ${e.message} Tente de novo.`); falta = `\n\nSua resposta anterior não serviu: ${e.message} Responda de novo, completa.` }
  }
}
export { CLIMAS }
