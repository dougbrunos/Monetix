// Lista de cenas do passo 5: texto, câmera, elenco, objetos e efeito de cada uma.
import { useEffect, useRef } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { CAMERAS, EFEITOS, TROCAS } from '../nucleo/cena.js'
import { LUGARES } from '../nucleo/mundo.js'
import { OBJETOS } from '../nucleo/objetos.js'
import { EXPRESSOES, GESTOS } from '../nucleo/personagem.js'
import { TONS, direcao, separa } from '../nucleo/roteiro.js'
import { Campos, CenaTela, Escolhe, Fila, Marca, Nota, Numero, Texto, nomes } from './campos.jsx'
import { E, confirma, muda, poe, vaiCena, virg } from './estado.js'

const EXPS = [...Object.keys(EXPRESSOES).map(k => [k, k[0].toUpperCase() + k.slice(1)]), ['*', 'Mistura do passo 4']]
const paraCampo = x => x && typeof x === 'object' ? '*' : x || '', doCampo = v => v === '*' ? { ...E.expSel } : v || null
const palavras = (c, vazio) => [['', vazio], ...separa(c.texto).map(w => [w, w])]
const Grupo = ({ titulo, children }) => <div className="grid gap-3"><h3 className="text-sm font-semibold">{titulo}</h3>{children}</div>
const Linha = p => <div className="grid grid-cols-[repeat(auto-fit,minmax(118px,1fr))] items-end gap-3 rounded-lg border p-3" {...p} />

function Edicao({ c, i }) {
  const m = fn => muda('cenas', p => { fn(p.cenas[i]) }), campo = k => v => m(q => { q[k] = v }), ator = (k, n) => v => m(q => { q.atores[k][n] = v }), objeto = (k, n) => v => m(q => { q.objetos[k][n] = v }), n = separa(c.texto).length, auto = direcao(E.P.cenas.map((q, k) => k === i ? { ...q, tom: '', pausa: q.pausa } : q))[i]
  const entra = () => m(q => {
    const ids = Object.keys(E.P.elenco), x = [0, .75, -.75, 1.5, -1.5, 2.2, -2.2, 3].find(x => q.atores.every(a => Math.abs((a.x ?? 0) - x) > .6)) ?? 0
    q.atores.push({ quem: ids.find(k => !q.atores.some(a => a.quem === k)) || ids[0], gesto: 'parado', expressao: 'neutro', depois: null, x, y: null, vira: null })
  })
  const divide = () => muda('cenas', p => {
    const w = separa(c.texto), meio = Math.ceil(w.length / 2), b = structuredClone(c)
    Object.assign(b, { texto: w.slice(meio).join(' '), camera: c.camera === 'detalhe' ? 'orbita' : 'detalhe', efeito: { tipo: 'nenhum', palavra: '', texto: '' } }); p.cenas[i].texto = w.slice(0, meio).join(' '); p.cenas.splice(i + 1, 0, b)
  })
  const junta = () => { E.aberta = i - 1; muda('cenas', p => { p.cenas[i - 1].texto += ' ' + c.texto; p.cenas.splice(i, 1) }) }
  const apaga = async () => { if (await confirma(`Apagar a cena ${i + 1}?`, 'O texto dela também sai do vídeo.', 'Apagar cena')) { E.aberta = -1; muda('cenas', p => { p.cenas.splice(i, 1) }) } }
  return (
    <div className="grid gap-6 pt-2 pb-6">
      {c.descricao && <Nota>{c.descricao}</Nota>}
      <Campos>
        <Escolhe rotulo="Lugar" valor={c.lugar} ops={nomes(LUGARES)} ao={campo('lugar')} />
        <Escolhe rotulo="Hora" valor={c.hora} ops={['dia', 'tarde', 'noite']} ao={campo('hora')} />
        <Escolhe rotulo="Câmera" valor={c.camera} ops={nomes(CAMERAS)} ao={campo('camera')} />
        <Escolhe rotulo="Chega na palavra" valor={c.chega} ops={palavras(c, 'Automático')} ao={campo('chega')} />
        <Escolhe rotulo="Passa para a próxima" valor={c.troca} ops={nomes(TROCAS)} ao={campo('troca')} />
      </Campos>
      <Campos>
        <Escolhe rotulo="Tom da fala" valor={c.tom || ''} ops={[['', `Automático (${TONS[auto.tom].nome.toLowerCase()})`], ...nomes(TONS)]} ao={campo('tom')} />
        <Numero rotulo="Pausa depois (s)" valor={c.pausa ?? auto.pausa} min={0} max={2} ao={campo('pausa')} />
      </Campos>
      <Grupo titulo="Quem está em cena">
        {c.atores.map((a, k) => <Linha key={k}>
          <Escolhe rotulo="Personagem" valor={a.quem} ops={nomes(E.P.elenco)} ao={ator(k, 'quem')} />
          <Escolhe rotulo="Gesto" valor={a.gesto} ops={nomes(GESTOS)} ao={ator(k, 'gesto')} />
          <Escolhe rotulo="Expressão" valor={paraCampo(a.expressao)} ops={EXPS} ao={v => ator(k, 'expressao')(doCampo(v))} />
          <Escolhe rotulo="Muda para" valor={paraCampo(a.depois)} ops={[['', 'Não muda'], ...EXPS]} ao={v => ator(k, 'depois')(doCampo(v))} />
          <Numero rotulo="Lado" valor={a.x} min={-8} max={8} ao={ator(k, 'x')} />
          <Numero rotulo="Fundo" valor={a.y} min={-1.5} max={8} ao={ator(k, 'y')} />
          <Marca rotulo="Fala" valor={a.fala} ao={ator(k, 'fala')} />
          <Button variant="destructive" onClick={() => m(q => { q.atores.splice(k, 1) })}>Tirar</Button>
        </Linha>)}
        <div><Button variant="outline" disabled={c.atores.length >= 8} onClick={entra}>Adicionar personagem</Button></div>
      </Grupo>
      <Grupo titulo="Objetos">
        {c.objetos.map((o, k) => <Linha key={k}>
          <Escolhe rotulo="Objeto" valor={o.tipo} ops={nomes({ ...OBJETOS, ...E.P.objetos })} ao={objeto(k, 'tipo')} />
          {[['Lado', 'x'], ['Fundo', 'y'], ['Altura', 'z'], ['Tamanho', 'esc'], ['Anda (m/s)', 'anda']].map(([n, p]) => <Numero key={p} rotulo={n} valor={o[p] ?? (p === 'esc' ? 1 : 0)} ao={objeto(k, p)} />)}
          <Button variant="destructive" onClick={() => m(q => { q.objetos.splice(k, 1) })}>Tirar</Button>
        </Linha>)}
        <div><Button variant="outline" disabled={c.objetos.length >= 12} onClick={() => m(q => { q.objetos.push({ tipo: 'caixote', x: 1.4, y: 1, z: 0, esc: 1, anda: 0 }) })}>Adicionar objeto</Button></div>
      </Grupo>
      <Campos>
        <Escolhe rotulo="Efeito" valor={c.efeito.tipo} ops={nomes(EFEITOS)} ao={v => m(q => { q.efeito.tipo = v })} />
        <Escolhe rotulo="Na palavra" valor={c.efeito.palavra} ops={palavras(c, 'Meio da cena')} ao={v => m(q => { q.efeito.palavra = v })} />
        <Texto rotulo="Texto do efeito" valor={c.efeito.texto} dica="BUM!" ao={v => m(q => { q.efeito.texto = v })} />
      </Campos>
      <Fila>
        <Button variant="outline" disabled={n < 2} onClick={divide}>Dividir em duas</Button>
        {i > 0 && <Button variant="outline" onClick={junta}>Juntar com a anterior</Button>}
        <Button variant="destructive" onClick={apaga}>Apagar cena</Button>
      </Fila>
    </div>
  )
}
function Cena({ c, i }) {
  const ref = useRef(null), T = E.tl.cenas[i] || { a: 0, b: 0 }
  useEffect(() => { if (E.rolar === i) { E.rolar = -1; ref.current.scrollIntoView({ block: 'center' }) } }, [])
  return (
    <Collapsible ref={ref} open={E.aberta === i} onOpenChange={v => { poe({ aberta: v ? i : -1 }); vaiCena(i) }} render={<li />} className={cn('border-l-3 border-l-transparent border-b pl-3', i === E.cenaSel && 'border-l-destructive')}>
      <div className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-3 py-2.5 @xl:grid-cols-[52px_84px_minmax(0,1fr)_auto]">
        <button type="button" aria-label={`Ir para a cena ${i + 1}`} className="cursor-pointer rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50" onClick={() => vaiCena(i)}><CenaTela i={i} w={104} h={162} className="block w-13 rounded-sm bg-muted" /></button>
        <div className="text-sm text-muted-foreground tabular-nums"><b className="block font-semibold text-foreground">Cena {i + 1}</b>{virg(T.a)} a {virg(T.b)} s</div>
        <Textarea aria-label={`Texto da cena ${i + 1}`} value={c.texto} onFocus={() => vaiCena(i)} onChange={e => muda('cenas', p => { p.cenas[i].texto = e.target.value })} className="min-h-14 @max-xl:col-span-full" />
        <CollapsibleTrigger render={<Button variant="outline" />} className="group @max-xl:col-span-full">{E.aberta === i ? 'Fechar' : 'Editar'}<ChevronDownIcon className="transition-transform group-aria-expanded:rotate-180" /></CollapsibleTrigger>
      </div>
      <CollapsibleContent><Edicao c={c} i={i} /></CollapsibleContent>
    </Collapsible>
  )
}
export const Cenas = () => E.P.cenas.length
  ? <ol className="grid">{E.P.cenas.map((c, i) => <Cena key={i} c={c} i={i} />)}</ol>
  : <Empty className="border"><EmptyHeader><EmptyTitle>Nenhuma cena ainda</EmptyTitle><EmptyDescription>Termine o roteiro e escolha um dos botões acima.</EmptyDescription></EmptyHeader></Empty>
