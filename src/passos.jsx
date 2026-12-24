// Os nove passos. Cada um é uma função que lê E.P (salvo) ou E.V (normalizado) e muda o projeto com muda().
import { useEffect, useRef, useState } from 'react'
import { CheckIcon, ChevronDownIcon, MicIcon, SparklesIcon, SquareIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader } from '@/components/ui/empty'
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Table, TableBody, TableCell, TableHead, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import * as C from '../nucleo/cena.js'
import { CURVAS } from '../nucleo/curvas.js'
import { EXPRESSOES } from '../nucleo/personagem.js'
import { confereRoteiro, divideCenas, separa } from '../nucleo/roteiro.js'
import { pinta } from '../nucleo/tela.js'
import { Arquivo, Campos, Claude, Cor, Desliza, Escolhe, Figura, Fila, Marca, Nota, Pesado, Retrato, Secao, Tela, Texto, cap, nomes, quadroDe } from './campos.jsx'
import { Cenas } from './cenas.jsx'
import { Elenco, Objetos } from './elenco.jsx'
import { E, abrePasso, acompanha, api, arqURL, buscaVozes, chave, confirma, envia, erra, faz, fazTudo, feito, meio, muda, opsVozes, pede, poe, recarrega, salva, tenta, toca, vai, vaiCena, virg, vozPadrao } from './estado.js'
import { Curva, Onda } from './graficos.jsx'
import { usaPintor } from './palco.jsx'

const pc = v => Math.round(v * 100) + '%', vezes = v => virg(v, 2) + '×', seg = v => virg(v, 2) + ' s', solto = v => virg(v, 2), db = v => v + ' dB'
const Aviso = ({ children }) => <Alert variant="destructive"><AlertDescription>{children}</AlertDescription></Alert>
const Baixar = ({ arq, nome, children }) => <a className={cn(buttonVariants({ variant: 'outline' }))} href={arqURL(arq)} download={nome}>{children}</a>
const Video = ({ arq }) => <video key={arqURL(arq)} controls preload="metadata" src={arqURL(arq)} className="max-h-[62vh] max-w-full rounded-lg bg-black" />
const Vazio = ({ texto, acao, passo }) => <Empty className="border"><EmptyHeader><EmptyDescription>{texto}</EmptyDescription></EmptyHeader><EmptyContent><Button variant="outline" onClick={() => abrePasso(passo)}>{acao}</Button></EmptyContent></Empty>
const Lista = p => <ul className="grid divide-y border-y" {...p} />
const Item = ({ selo, children, acao }) => <li className="flex items-center gap-3 py-2 text-sm">{selo && <span className="w-18 shrink-0">{selo}</span>}<span className="min-w-0 flex-1">{children}</span>{acao}</li>
const Dados = ({ linhas }) => <Table><TableBody>{linhas.map(([a, ...b]) => <TableRow key={a}><TableHead scope="row">{a}</TableHead>{b.map((x, i) => <TableCell key={i} className="whitespace-normal">{x}</TableCell>)}</TableRow>)}</TableBody></Table>
const Figuras = ({ children }) => <div className="grid grid-cols-2 gap-4">{children}</div>
const Legendada = ({ legenda, children }) => <figure className="grid content-start gap-1.5">{children}<figcaption className="text-sm text-muted-foreground">{legenda}</figcaption></figure>

function Preparar() {
  const s = E.sis, [medida, setMedida] = useState(null), selo = v => v ? <Badge variant="secondary"><CheckIcon />Pronto</Badge> : <Badge variant="destructive">Falta</Badge>
  const testa = async () => { const x = await acompanha(await api('sistema', 'POST')); if (x) { setMedida(x); poe({ sis: await api('sistema') }); if (E.P) feito(1) } }
  const formato = k => muda(['formato', 'legenda'], p => { p.formato = k; p.legenda.y = k === 'horizontal' ? .82 : .66 })
  return <>
    <Secao titulo="O que o painel usa">
      {s ? <Dados linhas={[
        ['Compilador C++', selo(s.gpp), s.gpp ? `g++ ${s.gpp}. Faz o motor rodar.` : 'Instale com: sudo apt install g++'],
        ['FFmpeg', selo(s.ffmpeg), s.ffmpeg ? `Versão ${s.ffmpeg}. Junta imagens e som em vídeo.` : 'Instale com: sudo apt install ffmpeg'],
        ['uv', selo(s.uv), s.uv ? `Versão ${s.uv}. Roda a transcrição da voz.` : 'Instale em docs.astral.sh/uv. Sem ele, só a transcrição não funciona.'],
        ['Claude', s.claude?.entrou ? selo(true) : <Badge variant="destructive">{s.claude ? 'Sem login' : 'Falta'}</Badge>, s.claude?.entrou ? `Usa a sua assinatura${s.claude.plano ? ` ${cap(s.claude.plano)}` : ''}. Os pedidos contam no limite do plano, sem cobrança à parte.` : s.claude ? 'Rode claude no terminal e entre na sua conta.' : 'Instale com: npm install -g @anthropic-ai/claude-code. Depois rode claude e entre na sua conta.'],
        ['Voicebox', E.vozes ? selo(true) : <Badge variant="outline">Fechado</Badge>, E.vozes ? `Narra com as suas vozes: ${E.vozes.map(v => v.nome).join(', ') || 'nenhuma criada ainda'}.` : 'Abra o aplicativo para gerar a voz sozinho. Sem ele, grave no passo 6.'],
        ['Computador', `${s.nucleos} núcleos`, `${s.livre} GB livres. Dois núcleos ficam de fora para o computador não travar.`],
      ]} /> : <Nota>Conferindo...</Nota>}
      <Fila><Pesado variant="default" ao={testa}>Compilar e testar o motor</Pesado></Fila>
      <div role="status">{medida && <p className="text-sm">1 segundo de vídeo em 1080p levou {virg(medida.um / 1000)} s com um núcleo e {virg(medida.todos / 1000)} s com {medida.nucleos}.</p>}</div>
    </Secao>
    <Secao titulo="Formato do vídeo">
      <RadioGroup value={E.V.formato} onValueChange={formato} aria-label="Formato do vídeo" className="@md:grid-cols-2">
        {[['vertical', 'Em pé', '1080 × 1920, para Shorts, Reels e TikTok'], ['horizontal', 'Deitado', '1920 × 1080, para vídeo longo']].map(([k, n, d]) => <FieldLabel key={k} htmlFor={'formato-' + k}><Field orientation="horizontal"><FieldContent><FieldTitle>{n}</FieldTitle><FieldDescription>{d}</FieldDescription></FieldContent><RadioGroupItem id={'formato-' + k} value={k} /></Field></FieldLabel>)}
      </RadioGroup>
    </Secao>
  </>
}

function Referencia({ r }) {
  const m = r.medidas
  return (
    <div className="grid gap-4 rounded-lg border p-4">
      <h3 className="font-medium">{r.nome || 'Referência'}</h3><img src={arqURL(m.folha, 1)} alt="Oito quadros da referência" className="max-w-full rounded-md" />
      <Dados linhas={[
        ['Cores', <span className="flex flex-wrap gap-1.5">{m.paleta.map((c, i) => <span key={i} title={c} className="size-7 rounded-md border" style={{ background: c }} />)}</span>],
        ['Traço', m.tracoFora ? `${virg(m.tracoFora)}% da largura por fora, ${virg(m.tracoDentro)}% por dentro` : 'Sem contorno escuro'], ['Luz', `${m.luz}°${m.luzCerteza < .08 ? ', medida pouco confiável' : ''}`],
        ['Câmera', `${virg(m.camera)}% da tela por segundo`], ['Cortes', `${m.cortes}, um a cada ${virg(m.segundosPorCena)} s`], ['Cor', `Saturação ${m.saturacao}%, brilho ${m.brilho}%`],
      ]} />
      <Fila>
        <Button onClick={tenta(async () => { await salva(); await api(`projetos/${E.P.id}/medidas/${r.id}`, 'POST'); await recarrega(); toast.success('Medidas aplicadas. Confira no passo 3.') })}>Usar estas medidas</Button>
        <Button variant="destructive" onClick={() => muda('referencias', p => { p.referencias = p.referencias.filter(x => x.id !== r.id) })}>Remover</Button>
      </Fila>
    </div>
  )
}
function Estilo() {
  const usaEstilo = e => muda('estilo', p => { p.estilo = structuredClone(e) }), seus = Object.entries(E.bib.estilos)
  const amostra = e => (g, W, H) => quadroDe(g, W, H, { ...E.V, estilo: e, legenda: { ligada: false }, cenas: C.sugereCenas(['A praça da cidade'], E.V).map(c => ({ ...c, hora: 'dia' })) }, .8)
  return <>
    <Secao titulo="Estilos prontos"><div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">{Object.values(C.ESTILOS).map(e => <Figura key={e.nome} ativo={E.V.estilo.nome === e.nome} onClick={() => usaEstilo(e)}><Tela w={240} h={300} desenha={amostra(e)} className="w-full rounded-md" />{e.nome}</Figura>)}</div></Secao>
    <Secao titulo="Medir uma referência" nota="Envie até três vídeos do estilo que você quer estudar. Evite estilo realista: o motor desenha contorno e cor chapada.">
      <Arquivo rotulo="Vídeo de referência" aceita="video/*" ao={async f => { if (await envia('referencia', f)) toast.success('Referência medida.') }} />{E.V.referencias.map(r => <Referencia key={r.id} r={r} />)}
    </Secao>
    <Secao titulo="Seus estilos">{seus.length ? <Fila>{seus.map(([k, e]) => <Button key={k} variant="outline" onClick={() => usaEstilo(e)}>{e.nome || k}</Button>)}</Fila> : <Nota>Os estilos que você aprovar no passo 3 aparecem aqui.</Nota>}</Secao>
  </>
}

const Ajuste = ({ titulo, nota, children }) => <div className="grid content-start gap-4"><div className="grid gap-1"><h2 className="text-base font-semibold">{titulo}</h2><Nota>{nota}</Nota></div>{children}</div>
function Traco() {
  const e = E.V.estilo, m = k => v => muda('estilo', p => { p.estilo[k] = v }), r = E.V.referencias[0], H = E.V.formato === 'vertical' ? 640 : 203
  const quadro = (g, W, H) => quadroDe(g, W, H, { ...E.V, legenda: { ligada: false }, cenas: E.V.cenas.length ? E.V.cenas : C.sugereCenas(['Um quadro de teste'], E.V) }, tl => meio(tl.cenas[Math.min(E.cenaSel, tl.cenas.length - 1)]))
  const aprova = tenta(async () => { const n = ['Guache', 'Medido da referência'].includes(e.nome) ? E.P.nome : e.nome; poe({ bib: await api('biblioteca/estilos/' + chave(n), 'PUT', { ...e, nome: n }) }); feito(3); toast.success('Traço aprovado e guardado nos seus estilos.') })
  return <>
    <Secao titulo="Lado a lado"><Figuras>
      <Legendada legenda="Referência">{r ? <img src={arqURL(r.medidas.imagem, 1)} alt="Quadro da referência" className="w-full rounded-md" /> : <Vazio texto="Sem referência para comparar." acao="Medir uma referência" passo={2} />}</Legendada>
      <Legendada legenda="Seu quadro"><Tela w={360} h={H} chave={E.cenaSel} desenha={quadro} className="w-full rounded-md" /></Legendada>
    </Figuras></Secao>
    <Secao><div className="grid gap-x-8 gap-y-8 @xl:grid-cols-2">
      <Ajuste titulo="Traço" nota="Mais grosso por fora do que por dentro. Tudo igual deixa o desenho chapado.">
        <Desliza rotulo="Grossura por fora" valor={e.traco} min={.2} max={2.5} passo={.05} mostra={vezes} ao={m('traco')} /><Desliza rotulo="Linha de dentro" valor={e.dentro} min={.15} max={1} passo={.05} mostra={pc} ao={m('dentro')} /><Cor rotulo="Cor do contorno" valor={e.contorno} ao={m('contorno')} />
      </Ajuste>
      <Ajuste titulo="Cor" nota="Paleta fechada de oito cores, a mesma no filme inteiro.">
        <Fila className="gap-1.5">{e.paleta.map((c, i) => <Cor key={i} aria-label={`Cor ${i + 1}`} valor={c} ao={v => muda('estilo', p => { p.estilo.paleta = e.paleta.with(i, v) })} />)}</Fila><Desliza rotulo="Força da paleta no cenário" valor={e.fidelidade} min={0} max={1} passo={.05} mostra={pc} ao={m('fidelidade')} />
      </Ajuste>
      <Ajuste titulo="Luz" nota="Sempre do mesmo lado, em dois ou três tons.">
        <Desliza rotulo="Direção" valor={e.luz} min={0} max={360} passo={1} mostra={v => v + '°'} ao={m('luz')} /><Desliza rotulo="Tons" valor={e.tons} min={1} max={3} passo={1} mostra={String} ao={m('tons')} /><Fila className="gap-4"><Cor rotulo="Sombra" valor={e.sombra} ao={m('sombra')} /><Cor rotulo="Brilho" valor={e.brilho} ao={m('brilho')} /></Fila>
      </Ajuste>
      <Ajuste titulo="Sombra e ar" nota="Sem sombra no chão, o personagem parece flutuar.">
        <Marca rotulo="Sombra no chão" valor={e.sombraChao} ao={m('sombraChao')} />
        {[['Névoa ao longe', 'nevoa', 2, .05, solto], ['Desfoque de lente', 'desfoque', 2, .05, solto], ['Grão', 'grao', .15, .005, v => virg(v * 100)], ['Escurecer as bordas', 'vinheta', 2, .05, solto]].map(([n, k, max, passo, mostra]) => <Desliza key={k} rotulo={n} valor={e[k]} min={0} max={max} passo={passo} mostra={mostra} ao={m(k)} />)}
      </Ajuste>
    </div>
      <Fila><Button onClick={aprova}>Aprovar traço</Button><Pesado ao={async () => { if (await faz('quadro', '', { cena: E.cenaSel })) window.open(arqURL('quadro.jpg', Date.now())) }}>Ver no motor, em alta</Pesado></Fila>
    </Secao>
    <Secao titulo="Personagens"><Elenco /></Secao>
    <Secao titulo="Objetos"><Objetos /></Secao>
  </>
}

function Rosto({ quem }) {
  const ref = useRef(null), fim = useRef(0), pintaRosto = op => { const f = E.V?.elenco[quem], g = ref.current?.getContext('2d'); if (f && g) pinta(g, C.montaFicha(f, E.V.estilo, 320, 320, { rosto: 1, cfg: E.V.expressao, ...op }), 320, 320) }
  const parado = () => pintaRosto({ expr: E.expSel })
  useEffect(() => { cancelAnimationFrame(fim.current); parado() }, [E.desenho, quem, E.expSel]); useEffect(() => () => cancelAnimationFrame(fim.current), [])
  const troca = () => {
    cancelAnimationFrame(fim.current); const ini = performance.now()
    const quadro = n => { const s = Math.max(0, n - ini) / 1000; if (s >= 3.6) return parado(); pintaRosto({ t: s, trocas: [[-1, 'neutro'], [.4, E.expSel], [1.7, 'neutro'], [2.4, E.expSel]], vira: Math.max(0, Math.min(.5, (s - 1.7 - E.V.expressao.atraso) * 3)) }); fim.current = requestAnimationFrame(quadro) }
    fim.current = requestAnimationFrame(quadro)
  }
  return <div className="grid content-start gap-3"><canvas ref={ref} width={320} height={320} aria-hidden="true" className="w-full max-w-60 rounded-lg bg-muted" /><div><Button variant="outline" onClick={troca}>Ver a troca</Button></div></div>
}
function Expressoes() {
  const x = E.V.expressao, m = k => v => muda('expressao', p => { p.expressao[k] = v }), quem = E.V.elenco[E.quemSel] ? E.quemSel : Object.keys(E.V.elenco)[0], sel = E.expSel, todas = Object.keys(EXPRESSOES)
  return <>
    <Secao titulo="Ficha"><div className="max-w-60"><Escolhe rotulo="Personagem" valor={quem} ops={nomes(E.V.elenco)} ao={v => poe({ quemSel: v })} /></div>
      <Figuras><Legendada legenda="De frente"><Retrato quem={quem} w={360} h={420} className="w-full rounded-lg bg-muted" /></Legendada><Legendada legenda="Três quartos"><Retrato quem={quem} w={360} h={420} op={{ vira: .85 }} className="w-full rounded-lg bg-muted" /></Legendada></Figuras>
    </Secao>
    <Secao titulo="Expressões prontas"><div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2">{todas.map(k => <Figura key={k} ativo={sel.sob === k && sel.olho === k && sel.boca === k} onClick={() => poe({ expSel: { sob: k, olho: k, boca: k } })}><Retrato quem={quem} w={150} h={150} op={{ rosto: 1, expr: k }} />{cap(k)}</Figura>)}</div></Secao>
    <Secao titulo="Misturar peças" nota='Sobrancelha brava com boca feliz já dá um vilão. Nas cenas, escolha "Mistura do passo 4".'>
      <div className="grid gap-6 @xl:grid-cols-[240px_minmax(0,1fr)]"><Rosto quem={quem} /><Campos className="content-start">{[['sob', 'Sobrancelha'], ['olho', 'Olhos'], ['boca', 'Boca']].map(([k, n]) => <Escolhe key={k} rotulo={n} valor={sel[k]} ops={todas} ao={v => poe({ expSel: { ...E.expSel, [k]: v } })} />)}</Campos></div>
    </Secao>
    <Secao titulo="Vida" nota="A pessoa vê numa tela pequena. Expressão discreta não aparece."><div className="grid gap-5 @xl:grid-cols-2">
      <Desliza rotulo="Exagero" valor={x.exagero} min={.3} max={2} passo={.05} mostra={vezes} ao={m('exagero')} /><Desliza rotulo="Bounce na troca" valor={x.bounce} min={0} max={.4} passo={.01} mostra={pc} ao={m('bounce')} />
      <Desliza rotulo="Pisca a cada" valor={x.piscar} min={1.5} max={8} passo={.1} mostra={v => virg(v) + ' s'} ao={m('piscar')} /><Desliza rotulo="A cabeça vira depois do olho" valor={x.atraso} min={0} max={.6} passo={.02} mostra={seg} ao={m('atraso')} />
    </div></Secao>
  </>
}

function Historia() {
  const H = E.P.historia, m = k => v => muda('historia', p => { p.historia[k] = v }), limpo = t => separa(t).join(' ')
  const mudou = E.V.cenas.length > 0 && limpo(H.texto) !== limpo(E.V.cenas.map(c => c.texto).join(' '))
  const escreve = i => async () => { muda('historia', p => { Object.assign(p.historia, { titulo: i.titulo, fontes: i.fontes }) }); await pede('roteiro', { assunto: `${i.titulo}. ${i.resumo} (${i.lugar}, ${i.ano})\n${i.fontes}` }) }
  const monta = async () => {
    if (!limpo(H.texto)) return erra('Escreva o roteiro antes de dividir em cenas.')
    if (E.V.cenas.length && !await confirma('Trocar as cenas atuais?', 'As cenas de agora saem e entram outras, montadas a partir do roteiro.', 'Trocar cenas')) return
    E.aberta = -1; muda('cenas', p => { p.cenas = C.sugereCenas(divideCenas(p.historia.texto), E.V) })
  }
  return <>
    <Secao titulo="Deixar com o Claude" nota="Ele pesquisa, escreve, cria quem faltar no elenco, dirige as cenas, critica, corrige e entrega o rascunho. O que já estiver pronto fica como está.">
      <Texto rotulo="Assunto (opcional)" valor={H.assunto} ao={m('assunto')} linhas={2} dica="invenções, política, futebol, uma história que você já conhece..." />
      <Fila><Pesado variant="default" ao={fazTudo}><SparklesIcon />Criar tudo com o Claude</Pesado><Claude tarefa="ideias" extra={{ assunto: H.assunto }}>Achar 10 histórias para eu escolher</Claude></Fila>
      {H.ideias.length > 0 && <Lista>{H.ideias.map((i, k) => <li key={k} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3"><div className="grid min-w-55 flex-1 gap-1 text-sm"><h3 className="font-semibold">{i.titulo}</h3><p>{i.resumo}</p><Nota>{[i.lugar, i.ano].filter(Boolean).join(', ')} {i.fontes.split('\n').filter(u => /^https?:\/\//.test(u)).map((u, n) => <a key={n} href={u} target="_blank" rel="noreferrer" className="mr-2 text-primary underline underline-offset-4">fonte {n + 1}</a>)}</Nota></div><Pesado ao={escreve(i)}>Escrever esta</Pesado></li>)}</Lista>}
    </Secao>
    <Secao titulo="Roteiro">
      <Texto rotulo="Título de trabalho" valor={H.titulo} ao={m('titulo')} /><Texto rotulo="Texto narrado, de 110 a 150 palavras" valor={H.texto} ao={m('texto')} linhas={8} />
      <Fila><Claude tarefa="roteiro">Escrever ou melhorar</Claude></Fila>
      <Lista>{confereRoteiro(H.texto).map((c, i) => <Item key={i} selo={<Badge variant={c.ok ? 'secondary' : 'destructive'}>{c.ok ? 'Certo' : 'Ajustar'}</Badge>}>{c.t}{!c.ok && <span className="text-muted-foreground"> {c.dica}</span>}</Item>)}</Lista>
      <div className="grid gap-2"><h3 className="text-sm font-semibold">Onda da história</h3><Onda /><Nota>Cada ponto é uma frase; o vermelho marca a virada. A tensão é uma estimativa pelo texto, boa para comparar roteiros. A linha tracejada é a referência.</Nota></div>
      <Texto rotulo="Fontes, uma por linha" valor={H.fontes} ao={m('fontes')} linhas={2} />
      <Collapsible className="grid gap-4"><CollapsibleTrigger render={<Button variant="ghost" />} className="group -ml-2.5 justify-self-start whitespace-normal"><ChevronDownIcon className="transition-transform group-aria-expanded:rotate-180" />Estudar o roteiro de um canal que você gosta</CollapsibleTrigger>
        <CollapsibleContent className="grid gap-4"><Nota>Transcreva alguns vídeos. O Claude aprende a estrutura, e a onda da referência aparece no gráfico. O texto e a história são seus.</Nota><Arquivo rotulo="Áudio ou vídeo para transcrever" aceita="video/*,audio/*" ao={async f => { if (await envia('transcricao', f)) toast.success('Transcrição pronta.') }} /><Texto rotulo="Transcrições" valor={H.referencia} ao={m('referencia')} linhas={5} /></CollapsibleContent></Collapsible>
    </Secao>
    <Secao titulo="Cenas" nota="De 3 a 5 segundos cada. Mudar aqui é de graça, então acerte tudo antes de renderizar.">
      {mudou && <Aviso>O roteiro mudou depois das cenas. O vídeo usa o texto das cenas: divida de novo ou ajuste cada uma.</Aviso>}
      <Fila><Claude variant="default" tarefa="cenas">Dirigir com o Claude</Claude><Button variant="outline" onClick={tenta(monta)}>Montar uma primeira versão sozinho</Button></Fila><Cenas />
    </Secao>
  </>
}

function Gravador({ manda }) {
  const rec = useRef(null), envio = useRef(manda), [s, setS] = useState(null); envio.current = manda
  useEffect(() => () => rec.current?.stop(), []) // sair do passo encerra e envia: a gravação não se perde
  const grava = tenta(async () => {
    if (rec.current) return rec.current.stop()
    let som; try { som = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } }) } catch { throw new Error('O navegador não liberou o microfone. Permita o acesso ou envie um arquivo.') }
    const partes = [], ini = Date.now(), r = rec.current = new MediaRecorder(som), id = E.P.id, relogio = setInterval(() => setS((Date.now() - ini) / 1000), 100); toca(false); setS(0)
    r.ondataavailable = e => partes.push(e.data)
    r.onstop = tenta(async () => { clearInterval(relogio); som.getTracks().forEach(x => x.stop()); rec.current = null; setS(null); await envio.current(new File(partes, r.mimeType.includes('ogg') ? 'gravacao.ogg' : r.mimeType.includes('mp4') ? 'gravacao.m4a' : 'gravacao.webm'), id) }); r.start()
  })
  return <Button disabled={!!E.tarefa} variant={s == null ? 'default' : 'destructive'} onClick={grava}>{s == null ? <><MicIcon />Gravar agora</> : <><SquareIcon /><span className="tabular-nums">Parar ({virg(s)} s)</span></>}</Button>
}
function Voz() {
  const [cortar, setCortar] = useState(true), [modelo, setModelo] = useState('small'), texto = useRef(null), { P, V, tl } = E, L = V.legenda, m = k => v => muda('legenda', p => { p.legenda[k] = v }), voz = V.voz?.ouvidas && V.voz
  usaPintor(texto, el => el.querySelectorAll('[data-a]').forEach(w => w.classList.toggle('bg-atual', E.t >= +w.dataset.a && E.t < +w.dataset.b)))
  const manda = async (f, id = P.id) => { const r = await envia('voz', f, { cortar: cortar ? 1 : 0, modelo }, id); if (r) { if (E.P?.id === id) feito(6); toast.success(conta(r)) } }
  const conta = r => `${r.palavras} palavras marcadas em ${virg(r.duracao)} s.`, letras = (V.cenas.map(c => c.texto).join(' ') || V.historia.texto).length, narrador = vozPadrao(V.narrador)
  const gera = async () => { if (voz && !await confirma('Trocar a voz atual?', 'A gravação antiga continua guardada na pasta entrada deste vídeo.', 'Gerar outra voz')) return; await faz('voz', conta, { narrador, modelo }) }
  return <>
    <Secao titulo="Seu texto"><div ref={texto}>{tl.palavras.length ? <p className="max-w-[34em] text-xl/relaxed">{tl.palavras.map((w, i) => <span key={i}><span data-a={w.a} data-b={w.b} className="rounded-sm">{w.t}</span> </span>)}</p> : <Vazio texto="O roteiro ainda está vazio." acao="Escrever a história" passo={5} />}</div></Secao>
    <Secao titulo="Gerar com o Voicebox" nota="A voz lê o texto acima de uma vez. O tempo de espera é uma estimativa pelo que este computador já gerou.">
      {E.vozes?.length ? <Fila className="items-end gap-4"><div className="w-64"><Escolhe rotulo="Voz" valor={narrador} ops={opsVozes(letras)} ao={v => muda('narrador', p => { p.narrador = v })} /></div><Pesado variant="default" disabled={!narrador || !letras} ao={gera}>Gerar a voz</Pesado></Fila>
        : <Fila><Nota>{E.vozes ? 'O Voicebox ainda não tem nenhuma voz. Crie uma nele e volte aqui.' : 'O Voicebox está fechado. Abra o aplicativo e volte aqui.'}</Nota><Button variant="outline" onClick={buscaVozes}>Procurar de novo</Button></Fila>}
    </Secao>
    <Secao titulo="Gravar ou enviar">
      <Fila><Gravador manda={manda} /><span className="text-sm text-muted-foreground">ou envie um arquivo:</span><Arquivo className="w-auto max-w-72" aria-label="Arquivo de voz" aceita="audio/*,video/*" ao={f => manda(f)} /></Fila>
      <Fila className="items-end gap-5"><Marca rotulo="Cortar as pausas longas" valor={cortar} ao={setCortar} /><div className="w-60"><Escolhe rotulo="Transcrição" valor={modelo} ops={[['small', 'Rápida'], ['medium', 'Média'], ['large-v3', 'Mais precisa, bem mais lenta']]} ao={setModelo} /></div></Fila>
    </Secao>
    <Secao titulo="Voz do vídeo">
      {voz ? <>
        <audio key={arqURL('voz.wav')} controls src={arqURL('voz.wav')} className="w-full" /><p className="text-sm">{voz.nome && `${voz.nome}: `}{voz.ouvidas.length} palavras em {virg(voz.duracao)} s.</p>
        {V.cenas.length > 0 && Math.abs(voz.ouvidas.length - tl.palavras.length) > tl.palavras.length * .25 && <Aviso>A gravação e o texto das cenas têm tamanhos bem diferentes. Confira se é a gravação certa.</Aviso>}
        <div className="grid gap-5 @xl:grid-cols-2"><Desliza rotulo="Velocidade da fala" valor={V.fala.ritmo} min={.75} max={1.3} passo={.01} mostra={pc} ao={v => muda('fala', p => { p.fala = { ...V.fala, ritmo: v } })} /><Desliza rotulo="Tamanho das pausas" valor={V.fala.pausas} min={0} max={2} passo={.05} mostra={pc} ao={v => muda('fala', p => { p.fala = { ...V.fala, pausas: v } })} /></div>
        <Fila><Pesado disabled={!V.cenas.length} ao={() => faz('ritmo', conta)}>Aplicar ritmo e tom</Pesado><Nota>Refaz em segundos, sem gerar a voz de novo. O tom e a pausa de cada cena ficam no passo 5.</Nota></Fila>
        <div><Button variant="destructive" onClick={tenta(async () => { await api('projetos/' + P.id, 'PATCH', { voz: null }); await recarrega() })}>Descartar a voz</Button></div>
      </> : <Nota>Sem voz, o painel estima o tempo de cada palavra. Dá para seguir e cuidar disso depois.</Nota>}
    </Secao>
    <Secao titulo="Legenda" nota="Fique acima de 76%: embaixo ficam os botões do Shorts e do Reels."><Marca rotulo="Mostrar legenda" valor={L.ligada} ao={m('ligada')} /><div className="grid gap-5 @xl:grid-cols-3"><Desliza rotulo="Palavras por vez" valor={L.max} min={1} max={4} passo={1} mostra={String} ao={m('max')} /><Desliza rotulo="Altura na tela" valor={L.y} min={.3} max={.82} passo={.01} mostra={pc} ao={m('y')} /><Desliza rotulo="Tamanho" valor={L.tamanho} min={.5} max={1.6} passo={.05} mostra={vezes} ao={m('tamanho')} /></div></Secao>
  </>
}

const desenhadas = r => `em ${virg(r.segundos)} s. ${r.refeitas} de ${r.cenas} cenas foram desenhadas.`
function Rascunho() {
  const { P, V, tl } = E, M = V.movimento, m = k => v => muda('movimento', p => { p.movimento[k] = v }), R = C.revisa(V, tl), K = P.critica, [nota, setNota] = useState('')
  const aplica = (q, i) => muda(['cenas', 'critica', 'correcoes'], p => { const { texto: _, ...a } = q.ajuste; Object.assign(p.cenas[q.cena], a); p.critica.problemas[i].feito = true; p.correcoes.push(q.problema) })
  return <>
    <Secao titulo="Movimento da câmera"><div className="grid gap-6 @xl:grid-cols-[minmax(200px,300px)_minmax(0,1fr)]"><Curva /><div className="grid content-start gap-5">
      <ToggleGroup aria-label="Curvas prontas" variant="outline" spacing={1} className="flex-wrap" value={typeof M.curva === 'string' ? [M.curva] : []} onValueChange={v => v.length && m('curva')(v[0])}>{Object.entries(CURVAS).map(([k, c]) => <ToggleGroupItem key={k} value={k} title={c.uso} className="aria-pressed:bg-primary aria-pressed:text-primary-foreground">{c.nome}</ToggleGroupItem>)}</ToggleGroup>
      <Nota>Puxe os dois pontos. A linha azul é o caminho, a vermelha é a velocidade. A linha do tempo mostra o resultado em cada cena.</Nota>
      <Desliza rotulo="Um movimento entra antes de o outro acabar" valor={M.sobreposicao} min={0} max={1.5} passo={.05} mostra={seg} ao={m('sobreposicao')} /><Desliza rotulo="Deriva: o quanto segue andando" valor={M.deriva} min={0} max={.4} passo={.01} mostra={pc} ao={m('deriva')} /><Desliza rotulo="Câmera na mão" valor={M.mao} min={0} max={1} passo={.05} mostra={pc} ao={m('mao')} />
    </div></div></Secao>
    <Secao titulo="Rascunho em meio tamanho">
      {V.cenas.length ? <Fila><Pesado variant="default" ao={async () => { if (await faz('rascunho', r => `Rascunho pronto ${desenhadas(r)}`)) feito(7) }}>Renderizar rascunho</Pesado><Pesado ao={() => faz('folha', 'Folha pronta.')}>Gerar folha de quadros</Pesado></Fila> : <Vazio texto="Ainda não há cenas para animar." acao="Criar as cenas" passo={5} />}
      {P.arquivos['rascunho.mp4'] > 0 && <Video arq="rascunho.mp4" />}{P.arquivos['folha.jpg'] > 0 && <img src={arqURL('folha.jpg')} alt="Um quadro de cada cena" className="max-w-full rounded-lg" />}
    </Secao>
    <Secao titulo="Revisão automática">{R.length ? <Lista>{R.map((r, i) => <Item key={i} selo={<Badge variant={r.grave ? 'destructive' : 'outline'}>{r.grave ? 'Corrigir' : 'Olhar'}</Badge>} acao={r.cena >= 0 && <Button variant="ghost" size="sm" onClick={() => { poe({ aberta: r.cena, rolar: r.cena }); abrePasso(5); vaiCena(r.cena) }}>Abrir cena</Button>}>{r.cena >= 0 && `Cena ${r.cena + 1}. `}{r.t}</Item>)}</Lista> : <Nota>{V.cenas.length ? 'Nada a corrigir pelas regras do painel.' : 'A revisão começa quando houver cenas.'}</Nota>}</Secao>
    <Secao titulo="Diretor chato" nota={`O Claude olha um quadro de cada cena e aponta o que está mais feio, com o ajuste pronto.${K ? ` Rodada ${K.rodada} de 2.` : ''}`}>
      <Fila>{K?.rodada >= 2 ? <><Nota>As duas rodadas já foram. Mais que isso gasta e melhora pouco.</Nota><Button variant="ghost" onClick={() => muda('critica', p => { p.critica = null })}>Recomeçar</Button></> : <Claude tarefa="critica">{K ? 'Pedir a segunda rodada' : 'Pedir crítica'}</Claude>}</Fila>
      {K?.problemas?.length > 0 && <Lista>{K.problemas.map((q, i) => <Item key={i} selo={`Cena ${q.cena + 1}`} acao={q.feito ? <Badge variant="secondary">Aplicado</Badge> : <Button variant="outline" size="sm" disabled={!q.ajuste || !P.cenas[q.cena]} onClick={() => aplica(q, i)}>Aplicar ajuste</Button>}>{q.problema}</Item>)}</Lista>}
    </Secao>
    <Secao titulo="Suas correções" nota="O que você anotar aqui entra em todos os próximos pedidos ao Claude e no modelo do canal.">
      <form className="flex flex-wrap items-end gap-2.5" onSubmit={e => { e.preventDefault(); if (nota.trim()) { muda('correcoes', p => { p.correcoes.push(nota.trim()) }); setNota('') } }}><Texto className="min-w-55 flex-1" rotulo="Nova correção" valor={nota} ao={setNota} dica="A inventora nunca fica de costas" /><Button type="submit" variant="outline">Anotar</Button></form>
      {P.correcoes.length > 0 && <Lista>{P.correcoes.map((c, i) => <Item key={i} acao={<Button variant="destructive" size="sm" onClick={() => muda('correcoes', p => { p.correcoes.splice(i, 1) })}>Apagar</Button>}>{c}</Item>)}</Lista>}
    </Secao>
  </>
}

function Final() {
  const { P, V, tl } = E, S = V.som, m = k => v => muda('som', p => { p.som[k] = v }), pronto = P.arquivos['final.mp4'] > 0
  return <>
    <Secao titulo="Música e efeitos, criados por código" nota="A música abaixa sozinha quando você fala. Passos, vento e impactos caem no quadro da ação.">
      <div className="grid gap-5 @xl:grid-cols-3"><Escolhe rotulo="Clima da música" valor={S.clima} ops={nomes(C.CLIMAS)} ao={m('clima')} /><Desliza rotulo="Música, abaixo da voz" valor={S.musica} min={-40} max={0} passo={1} mostra={db} ao={m('musica')} /><Desliza rotulo="Efeitos" valor={S.efeitos} min={-40} max={0} passo={1} mostra={db} ao={m('efeitos')} /></div>
      <Marca rotulo="Silêncio antes da virada" valor={S.pausa} ao={m('pausa')} /><Fila><Pesado ao={async () => { if (await faz('som', 'Som pronto. Toque a prévia ao lado.') && E.P) { vai(0); toca(true) } }}>Criar som e ouvir</Pesado></Fila>
      {P.arquivos['render/mix.wav'] > 0 && <audio key={arqURL('render/mix.wav')} controls src={arqURL('render/mix.wav')} className="w-full" />}
    </Secao>
    <Secao titulo="Vídeo final" nota={`${C.FORMATOS[V.formato].join(' × ')}, 24 quadros por segundo, ${virg(tl.duracao)} s.`}>
      {!V.voz?.ouvidas && <Aviso>Este vídeo ainda não tem voz.</Aviso>}
      <Fila><Pesado variant="default" ao={async () => { if (await faz('final', r => `Vídeo pronto ${desenhadas(r)}`)) feito(8) }}>Renderizar vídeo final</Pesado>{pronto && <Baixar arq="final.mp4" nome={P.id + '.mp4'}>Baixar vídeo</Baixar>}</Fila>{pronto && <Video arq="final.mp4" />}
    </Secao>
    {V.cenas.length > 0 && <Secao titulo="Refazer uma cena" nota="Cena alterada já é refeita sozinha. Use aqui só para forçar."><Fila className="gap-1.5">{V.cenas.map((_, i) => <Button key={i} variant="outline" size="icon" aria-label={`Refazer a cena ${i + 1}`} onClick={() => { muda('cenas', p => { p.cenas[i].versao = (p.cenas[i].versao || 0) + 1 }); toast(`A cena ${i + 1} será redesenhada no próximo render.`) }}>{i + 1}</Button>)}</Fila></Secao>}
  </>
}

function Canal() {
  const { P } = E, K = P.canal, m = k => v => muda('canal', p => { p.canal[k] = v }), [quem, setQuem] = useState(E.quemSel), [pasta, setPasta] = useState(''), cor = K.cor || '#d9483b', datas = []
  for (let d = new Date(); datas.length < 6; d = new Date(+d + 864e5)) if (+d > Date.now() && [2, 5].includes(d.getDay())) datas.push(d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))
  return <>
    <Secao titulo="Modelo do canal">
      <Fila className="items-end"><Texto className="min-w-55 flex-1" rotulo="Nome do canal ou modelo" valor={K.nome} ao={m('nome')} /><Button onClick={tenta(async () => { await salva(); const r = await api(`projetos/${P.id}/modelo`, 'POST', { nome: K.nome || '' }); feito(9); setPasta(r.pasta) })}>Salvar modelo</Button></Fila>
      <div role="status">{pasta && <Alert><CheckIcon /><AlertDescription className="grid gap-3"><p>Modelo salvo. Escolha-o ao criar o próximo vídeo. A mesma pasta é uma skill do Claude: para ele produzir vídeos sozinho, copie-a para a pasta de skills.</p><pre className="overflow-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap text-foreground">{`mkdir -p ~/.claude/skills && cp -r "${pasta}" ~/.claude/skills/`}</pre></AlertDescription></Alert>}</div>
    </Secao>
    <Secao titulo="Fazer de uma vez" nota="O Claude completa o que faltar neste vídeo, da história ao rascunho. Faça uns três vídeos antes de pedir dez, e corrija o que se repetir."><Fila><Pesado ao={fazTudo}><SparklesIcon />Completar com o Claude</Pesado></Fila></Secao>
    <Secao titulo="Foto do canal">
      <Fila className="items-end gap-4"><div className="w-52"><Escolhe rotulo="Personagem" valor={quem} ops={nomes(E.V.elenco)} ao={setQuem} /></div><Cor rotulo="Fundo" valor={cor} ao={m('cor')} /><Pesado ao={() => faz('avatar', 'Foto pronta.', { quem, cor })}>Criar foto</Pesado></Fila>
      {P.arquivos['avatar.png'] > 0 && <Fila className="gap-4"><img src={arqURL('avatar.png')} alt="Foto do canal" className="size-36 rounded-full" /><Baixar arq="avatar.png" nome="foto-do-canal.png">Baixar foto</Baixar></Fila>}
    </Secao>
    <Secao titulo="Publicar">
      <Texto rotulo="Título" valor={K.titulo} ao={m('titulo')} /><Texto rotulo="Descrição" valor={K.descricao} ao={m('descricao')} linhas={3} /><Texto rotulo="Hashtags" valor={K.hashtags} ao={m('hashtags')} /><Fila><Claude tarefa="publicar">Escrever com o Claude</Claude></Fila>
      <div className="grid gap-2 text-sm"><h3 className="font-semibold">Calendário sugerido</h3><Nota>Dois vídeos por semana para começar. Use os curtos para descobrir qual história o público gosta e transforme a melhor em um vídeo longo.</Nota><ul className="list-disc pl-5">{datas.map(d => <li key={d}>{d}</li>)}</ul></div>
    </Secao>
  </>
}

/** [nome no menu, título, explicação, conteúdo] */
export const PASSOS = [
  ['Preparar', 'Prepare o computador', 'O motor desenha cada quadro aqui mesmo, sem crédito e sem internet.', Preparar],
  ['Estilo', 'Defina o estilo em números', 'Comece por um estilo pronto ou meça um vídeo de referência. O painel usa cores, traço, luz e ritmo. Personagens e cenários continuam seus.', Estilo],
  ['Traço', 'Acerte o traço em um quadro só', 'Compare com a referência e ajuste uma coisa de cada vez: traço, cor, luz e sombra. Só aprove quando gostar.', Traco],
  ['Expressões', 'Dê expressão ao personagem', 'Olho, sobrancelha e boca são peças soltas. Misture à vontade e capriche na sobrancelha: ela sozinha muda a cara.', Expressoes],
  ['História', 'Escreva a história e divida em cenas', 'Um absurdo real na primeira frase, um problema que cresce, um "só que" e uma surpresa no final.', Historia],
  ['Voz', 'Gere ou grave a voz', 'Deixe o Voicebox narrar ou grave você, contando como se fosse para um amigo. A voz decide o tempo de cada cena, da legenda e da boca.', Voz],
  ['Rascunho', 'Anime o rascunho', 'A câmera nunca para: um movimento começa antes de o outro acabar. Depois, critique em até duas rodadas.', Rascunho],
  ['Final', 'Ponha o som e renderize', 'Cada cena vira um arquivo. Ficou ruim na quatro? Só a quatro é refeita.', Final],
  ['Canal', 'Guarde o processo para o próximo vídeo', 'O modelo leva estilo, personagens, expressões, movimentos, som e as correções que você pediu.', Canal],
]
