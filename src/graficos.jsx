// Onda da história e editor da curva de movimento.
import { useRef } from 'react'
import { bezier, pontos } from '../nucleo/curvas.js'
import { onda } from '../nucleo/roteiro.js'
import { E, muda } from './estado.js'

function Linha({ O, referencia }) {
  if (O.length < 2) return null
  const p = O.map((o, i) => [24 + i / (O.length - 1) * 752, 150 - o.tensao * 130]), d = p.reduce((s, q, i) => { if (!i) return `M${q}`; const m = (q[0] + p[i - 1][0]) / 2; return `${s}C${m},${p[i - 1][1]} ${m},${q[1]} ${q}` }, '')
  return <>
    <path d={d} fill="none" vectorEffect="non-scaling-stroke" className={referencia ? 'stroke-muted-foreground' : 'stroke-primary'} strokeWidth={referencia ? 2 : 3.5} strokeDasharray={referencia ? '6 6' : undefined} />
    {!referencia && p.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx={5.5} ry={6} className={O[i].virada ? 'fill-destructive' : 'fill-primary'}><title>{O[i].frase}</title></ellipse>)}
  </>
}
export const Onda = () => (
  <svg viewBox="0 0 800 170" preserveAspectRatio="none" role="img" aria-label="Onda de tensão do roteiro, frase a frase" className="h-42 w-full rounded-lg border bg-muted/40">
    {E.P.historia.referencia && <Linha referencia O={onda(E.P.historia.referencia.slice(0, 1200))} />}<Linha O={onda(E.P.historia.texto)} />
  </svg>
)

const X = x => 30 + x * 240, Y = y => 270 - y * 240, N = 60, limita = (v, a, b) => Math.min(b, Math.max(a, Math.round(v * 100) / 100))
const traco = pts => 'M' + pts.map(([x, y]) => `${X(x)},${Y(y)}`).join('L')
export function Curva() {
  const svg = useRef(null), pega = useRef(-1), p = pontos(E.P.movimento.curva)
  const passos = Array.from({ length: N }, (_, i) => bezier((i + 1) / N, p) - bezier(i / N, p)), maior = Math.max(...passos)
  const poeAlca = (i, x, y) => { const n = [...p]; n[2 * i] = limita(x, 0, 1); n[2 * i + 1] = limita(y, -.5, 1.5); muda('movimento', q => { q.movimento.curva = n }) }
  const move = e => { if (pega.current < 0) return; const r = svg.current.getBoundingClientRect(); poeAlca(pega.current, ((e.clientX - r.left) / r.width * 300 - 30) / 240, (270 - (e.clientY - r.top) / r.height * 300) / 240) }
  const tecla = i => e => { const d = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, .02], ArrowDown: [0, -.02] }[e.key]; if (d) { e.preventDefault(); poeAlca(i, p[2 * i] + d[0], p[2 * i + 1] + d[1]) } }
  return (
    <svg ref={svg} viewBox="0 0 300 300" role="group" aria-label="Curva de movimento" className="aspect-square w-full max-w-80 touch-none rounded-lg border bg-muted/40" onPointerMove={move} onPointerUp={() => { pega.current = -1 }} onPointerCancel={() => { pega.current = -1 }}>
      <path d="M30,30V270H270" fill="none" className="stroke-border" />
      <path d={traco(passos.map((q, i) => [(i + .5) / N, q / maior * .9]))} fill="none" strokeWidth={2} className="stroke-destructive" />
      <path d={traco(Array.from({ length: N + 1 }, (_, i) => [i / N, bezier(i / N, p)]))} fill="none" strokeWidth={4} className="stroke-primary" />
      <path d={`M30,270L${X(p[0])},${Y(p[1])}M270,30L${X(p[2])},${Y(p[3])}`} strokeWidth={1.5} className="stroke-foreground" />
      {['Saída', 'Chegada'].map((n, i) => <circle key={n} cx={X(p[2 * i])} cy={Y(p[2 * i + 1])} r={10} strokeWidth={2} tabIndex={0} role="slider" aria-label={n} aria-valuemin={0} aria-valuemax={1} aria-valuenow={p[2 * i]} aria-valuetext={`${p[2 * i].toFixed(2)}, ${p[2 * i + 1].toFixed(2)}`}
        className="cursor-grab fill-background stroke-primary outline-none focus-visible:fill-primary" onKeyDown={tecla(i)} onPointerDown={e => { pega.current = i; svg.current.setPointerCapture(e.pointerId) }} />)}
    </svg>
  )
}
