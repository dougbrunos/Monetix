import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CheckIcon, SparklesIcon } from 'lucide-react'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Toaster } from '@/components/ui/sonner'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'
import './estilo.css'
import { Escolhe, Fila, Nota, Pesado, Texto } from './campos.jsx'
import { E, abrePasso, api, comeca, confirma, feito, inicio, muda, opsVozes, poe, tenta, usa, vozPadrao } from './estado.js'
import { Palco, Tempo } from './palco.jsx'
import { PASSOS } from './passos.jsx'

const Topo = () => (
  <header className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b bg-card px-4 py-2">
    <a href="#" className="rounded-sm font-marca text-2xl leading-none text-primary">Monetix</a>
    {E.P && <Input aria-label="Nome do vídeo" value={E.nomeNovo ?? E.P.nome} onChange={e => { E.nomeNovo = e.target.value; e.target.value.trim() ? muda('nome', p => { p.nome = e.target.value }) : poe({}) }} onBlur={() => poe({ nomeNovo: null })} className="max-w-90 border-transparent font-medium shadow-none hover:border-input max-lg:order-last max-lg:max-w-none max-lg:basis-full" />}
    {E.tarefa && <div className="flex min-w-0 items-center gap-3 text-sm"><Spinner /><span className="truncate">{E.tarefa.texto}</span><Progress aria-label={E.tarefa.nome || 'Tarefa'} value={(E.tarefa.progresso || 0) * 100} className="w-36 max-sm:hidden" /><Button variant="outline" size="sm" onClick={tenta(() => api('tarefas/' + E.tarefa.id, 'DELETE'))}>Cancelar</Button></div>}
    {E.P && <span role="status" className={cn('ml-auto text-sm text-muted-foreground', E.salvo === 'Não salvou' && 'text-destructive')}>{E.salvo}</span>}
  </header>
)

function Inicio() {
  const [assunto, setAssunto] = useState(''), [formato, setFormato] = useState('vertical'), [modelo, setModelo] = useState(''), [voz, setVoz] = useState(() => localStorage.voz || '')
  const narrador = voz === 'eu' ? 'eu' : vozPadrao(voz), trocaVoz = v => { setVoz(v); localStorage.voz = v }, trocaModelo = id => { setModelo(id); const n = E.modelos.find(m => m.id === id)?.narrador; if (n) setVoz(n) }
  const cria = async tudo => {
    const p = await api('projetos', 'POST', { nome: assunto.trim().slice(0, 80) || 'Novo vídeo', assunto, formato, modelo: modelo || undefined, narrador: narrador || undefined })
    try { if (tudo) await api(`projetos/${p.id}/tarefa`, 'POST', { tipo: 'tudo', novo: true }) } finally { location.hash = `/${p.id}${tudo ? '/5' : ''}` }
  }
  const apaga = p => tenta(async () => { if (await confirma(`Mover "${p.nome}" para a lixeira?`, 'A pasta fica guardada em projetos/.lixeira.', 'Mover para a lixeira')) { await api('projetos/' + p.id, 'DELETE'); await inicio() } })
  return (
    <main className="overflow-auto"><div className="mx-auto grid max-w-6xl gap-8 px-6 py-10">
      <div className="grid gap-2"><h1 className="text-2xl font-semibold tracking-tight">{E.videos.length ? 'Seus vídeos' : 'Crie seu primeiro vídeo animado'}</h1>
        {!E.videos.length && <p className="max-w-[68ch] text-muted-foreground">O painel leva você em nove passos: preparar o computador, definir o estilo, acertar o traço, dar expressão, escrever a história, gravar a voz, animar, renderizar e guardar tudo para o próximo.</p>}</div>
      <Card><CardContent className="grid gap-4">
        <Texto rotulo="Sobre o que é o vídeo?" valor={assunto} ao={setAssunto} linhas={2} dica="A eleição do rinoceronte em São Paulo. Se deixar vazio, o Claude escolhe uma história real." />
        <Fila className="items-end gap-4"><div className="w-36"><Escolhe rotulo="Formato" valor={formato} ops={[['vertical', 'Em pé'], ['horizontal', 'Deitado']]} ao={setFormato} /></div><div className="w-48"><Escolhe rotulo="Começar de" valor={modelo} ops={[['', 'Do zero'], ...E.modelos.map(m => [m.id, m.nome])]} ao={trocaModelo} /></div>
          <div className="w-56"><Escolhe rotulo="Voz" valor={narrador || 'eu'} ops={[...opsVozes(780), ['eu', 'Eu gravo depois']]} ao={trocaVoz} /></div>
          <Pesado variant="default" ao={() => cria(true)}><SparklesIcon />Criar tudo com o Claude</Pesado><Button variant="outline" onClick={tenta(() => cria(false))}>Montar passo a passo</Button></Fila>
        {E.vozes === null && <Nota>Para o vídeo já sair narrado, abra o Voicebox e volte aqui.</Nota>}
      </CardContent></Card>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-5">{E.videos.map(p => <li key={p.id}><Card className="relative pt-0 hover:ring-foreground/25 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50">
        <div className="grid h-40 place-items-center overflow-hidden bg-muted text-sm text-muted-foreground">{p.capa ? <img src={`/arq/${p.id}/${p.capa}?v=${p.mudado}`} alt="" className="w-120 max-w-none self-start justify-self-start" /> : 'Ainda sem quadros'}</div>
        <CardHeader><CardTitle><a href={`#/${p.id}`} className="outline-none after:absolute after:inset-0">{p.nome}</a></CardTitle></CardHeader>
        <CardFooter className="justify-between">{p.final ? <Badge><CheckIcon />Vídeo pronto</Badge> : <span className="text-sm text-muted-foreground">{Object.keys(p.feitos).length} de 9 passos</span>}<Button variant="destructive" size="sm" className="relative" onClick={apaga(p)}>Apagar</Button></CardFooter>
      </Card></li>)}</ul>
    </div></main>
  )
}

function Trilho() {
  const atual = useRef(null)
  useEffect(() => { atual.current?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [E.passo]) // no celular a barra rola de lado
  return (
  <nav aria-label="Passos" className="overflow-auto border-r bg-card p-2 max-lg:border-r-0 max-lg:border-b"><ol className="grid gap-0.5 max-lg:flex">{PASSOS.map(([nome], i) => { const n = i + 1, aqui = E.passo === n, ok = E.P.feitos[n]; return (
    <li key={n} ref={aqui ? atual : undefined}><Button variant={aqui ? 'secondary' : 'ghost'} size="lg" aria-current={aqui ? 'step' : undefined} onClick={() => abrePasso(n)} className={cn('w-full justify-start gap-2.5 font-normal', aqui && 'font-semibold')}><span className={cn('grid size-5.5 place-items-center rounded-full border text-xs tabular-nums', ok && 'border-primary bg-primary text-primary-foreground')}>{ok ? <CheckIcon className="size-3.5" aria-label="Feito" /> : n}</span>{nome}</Button></li>
  ) })}</ol></nav>
)
}
function Mesa() {
  const { passo, P } = E, [, titulo, sub, Passo] = PASSOS[passo - 1]
  return (
    <div className="grid min-h-0 grid-cols-[176px_minmax(0,1fr)_minmax(270px,25vw)] grid-rows-[minmax(0,1fr)_auto] max-lg:block">
      <Trilho />
      <main key={P.id + passo} className="@container min-h-0 overflow-auto px-6 pt-8 pb-14 max-lg:overflow-visible max-lg:px-4 lg:px-8"><div className="mx-auto grid max-w-4xl gap-8">
        <header className="grid gap-2"><h1 className="text-2xl font-semibold tracking-tight text-balance">{titulo}</h1><p className="max-w-[68ch] text-pretty text-muted-foreground">{sub}</p></header>
        <Passo />
        <footer className="flex justify-between border-t pt-5">{passo > 1 ? <Button variant="outline" onClick={() => abrePasso(passo - 1)}>Voltar</Button> : <span />}{passo < 9 && <Button onClick={() => { feito(passo); abrePasso(passo + 1) }}>Seguir para {PASSOS[passo][0].toLowerCase()}</Button>}</footer>
      </div></main>
      <Palco />{E.V.cenas.length > 0 && <Tempo />}
    </div>
  )
}

function Pergunta() {
  const ultima = useRef({}), p = ultima.current = E.pergunta || ultima.current, responde = v => { E.pergunta?.resolve(v); poe({ pergunta: null }) }
  return <AlertDialog open={!!E.pergunta} onOpenChange={v => !v && responde(false)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{p.titulo}</AlertDialogTitle><AlertDialogDescription>{p.texto}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => responde(true)}>{p.acao}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
}

function Painel() {
  usa()
  return (
    <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] lg:h-dvh">
      <Topo />{E.tela === 'inicio' ? <Inicio /> : E.tela === 'mesa' && <Mesa />}
      <Pergunta /><Toaster position="top-center" />
    </div>
  )
}
createRoot(document.getElementById('painel')).render(<Painel />); comeca()
