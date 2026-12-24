// Campos e peças pequenas usadas em todos os passos, montados com os componentes de components/ui.
import { useEffect, useId, useRef, useState } from 'react'
import { SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import * as C from '../nucleo/cena.js'
import { linhaDoTempo } from '../nucleo/roteiro.js'
import { pinta } from '../nucleo/tela.js'
import { E, meio, pede, tenta } from './estado.js'

const ACENTOS = { macacao: 'Macacão', bone: 'Boné' }
export const cap = s => ACENTOS[s] || s[0].toUpperCase() + s.slice(1).replace(/_/g, ' ')
export const nomes = o => Object.entries(o).map(([k, v]) => [k, v.nome || v])

export const Secao = ({ titulo, nota, className, children }) => (
  <section className={cn('grid gap-4 border-t pt-6', className)}>
    {titulo && <div className="grid gap-1"><h2 className="text-base font-semibold">{titulo}</h2>{nota && <Nota>{nota}</Nota>}</div>}
    {children}
  </section>
)
export const Nota = ({ className, ...p }) => <p className={cn('max-w-[68ch] text-sm text-pretty text-muted-foreground', className)} {...p} />
export const Fila = ({ className, ...p }) => <div className={cn('flex flex-wrap items-center gap-2.5', className)} {...p} />
export const Campos = ({ className, ...p }) => <div className={cn('grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-x-4 gap-y-4', className)} {...p} />

export function Desliza({ rotulo, valor, min, max, passo, mostra, ao }) {
  const id = useId()
  return (
    <Field>
      <div className="flex justify-between gap-2 text-sm"><span id={id} className="font-medium">{rotulo}</span><output className="text-muted-foreground tabular-nums">{mostra(valor)}</output></div>
      <Slider aria-labelledby={id} value={[valor]} min={min} max={max} step={passo} onValueChange={v => ao([v].flat()[0])} />
    </Field>
  )
}
/** ops: ['a', 'b'] ou [['a', 'Nome de a'], ...]. */
export function Escolhe({ rotulo, valor, ops, ao }) {
  const id = useId(), items = [...new Map(ops.map(o => Array.isArray(o) ? o : [o, cap(o)]))].map(([value, label]) => ({ value, label }))
  return (
    <Field>
      <FieldLabel htmlFor={id}>{rotulo}</FieldLabel>
      <Select items={items} value={items.some(o => o.value === valor) ? valor : items[0].value} onValueChange={ao}>
        <SelectTrigger id={id} className="w-full min-w-0 data-placeholder:text-foreground"><SelectValue /></SelectTrigger>
        <SelectContent>{items.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
      </Select>
    </Field>
  )
}
export function Marca({ rotulo, valor, ao }) {
  const id = useId()
  return <Field orientation="horizontal" className="min-h-8 w-auto"><Checkbox id={id} checked={!!valor} onCheckedChange={ao} /><FieldLabel htmlFor={id} className="font-normal">{rotulo}</FieldLabel></Field>
}
export function Cor({ rotulo, valor, ao, ...p }) {
  const id = useId(), campo = <Input id={id} type="color" className="w-12! cursor-pointer p-1" value={valor} onChange={e => ao(e.target.value)} {...p} />
  return rotulo ? <Field className="w-auto"><FieldLabel htmlFor={id}>{rotulo}</FieldLabel>{campo}</Field> : campo
}
export function Texto({ rotulo, valor, ao, linhas, dica, className }) {
  const id = useId(), p = { id, value: valor ?? '', placeholder: dica, onChange: e => ao(e.target.value) }
  return <Field className={className}><FieldLabel htmlFor={id}>{rotulo}</FieldLabel>{linhas ? <Textarea style={{ minHeight: `${linhas * 1.25 + 1}rem` }} {...p} /> : <Input {...p} />}</Field>
}
/** Guarda o que está sendo digitado, para "-" e "1," não virarem zero no meio do caminho. Vazio devolve null. */
export function Numero({ rotulo, valor, ao, ...p }) {
  const id = useId(), [rascunho, setRascunho] = useState(null)
  return (
    <Field>
      <FieldLabel htmlFor={id}>{rotulo}</FieldLabel>
      <Input id={id} type="number" step={.1} value={rascunho ?? valor ?? ''} onBlur={() => setRascunho(null)} onChange={e => { setRascunho(e.target.value); if (!e.target.validity.badInput) ao(e.target.value === '' ? null : +e.target.value) }} {...p} />
    </Field>
  )
}
export function Arquivo({ rotulo, aceita, ao, className, ...p }) {
  const id = useId(), escolheu = e => { const f = e.target.files[0]; e.target.value = ''; if (f) tenta(ao)(f) }
  return <Field className={className}>{rotulo && <FieldLabel htmlFor={id}>{rotulo}</FieldLabel>}<Input id={id} type="file" accept={aceita} disabled={!!E.tarefa} onChange={escolheu} {...p} /></Field>
}
/** Botão que fica parado enquanto há uma tarefa rodando. */
export const Pesado = ({ ao, disabled, ...p }) => <Button variant="outline" disabled={disabled || !!E.tarefa} onClick={tenta(ao)} {...p} />
export const Claude = ({ tarefa, extra, children, ...p }) => <Pesado ao={() => pede(tarefa, extra)} {...p}><SparklesIcon />{children}</Pesado>
/** Botão com desenho em cima e nome embaixo. */
export const Figura = ({ ativo, className, ...p }) => <Button variant="outline" aria-pressed={ativo} className={cn('grid h-auto min-w-0 justify-items-stretch gap-1 p-1.5 pb-2 whitespace-normal aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary', className)} {...p} />

// ---------- desenhos ----------
/** Canvas que repinta quando o projeto muda (com folga, para não travar a digitação) ou na hora, quando `chave` muda. */
export function Tela({ w, h, desenha, chave = '', ...p }) {
  const ref = useRef(null), fn = useRef(desenha), primeira = useRef(true); fn.current = desenha
  const ja = () => ref.current && E.V && fn.current(ref.current.getContext('2d'), w, h)
  useEffect(() => { ja() }, [chave, w, h])
  useEffect(() => { if (primeira.current) { primeira.current = false; return } const r = setTimeout(ja, 160); return () => clearTimeout(r) }, [E.desenho])
  return <canvas ref={ref} width={w} height={h} aria-hidden="true" {...p} />
}
export const Retrato = ({ quem, w = 200, h = 240, op, ...p }) => (
  <Tela w={w} h={h} chave={quem + JSON.stringify(op)} className="w-full" desenha={g => { const f = E.V.elenco[quem]; if (f) pinta(g, C.montaFicha(f, E.V.estilo, w, h, { cfg: E.V.expressao, ...op }), w, h) }} {...p} />
)
export const CenaTela = ({ i, w, h, ...p }) => <Tela w={w} h={h} chave={i} desenha={g => { const c = E.tl.cenas[i]; if (c) pinta(g, C.montaQuadro(E.V, E.tl, meio(c), w, h), w, h) }} {...p} />
/** Um quadro de um projeto de mentira, com as cenas dadas. */
export function quadroDe(g, w, h, projeto, t) { const p = C.normaliza(projeto), tl = linhaDoTempo(p); pinta(g, C.montaQuadro(p, tl, typeof t === 'function' ? t(tl) : t, w, h), w, h) }
