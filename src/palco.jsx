// Prévia ao vivo e linha do tempo. As duas pintam em canvas, fora do React.
import { useEffect, useRef } from 'react'
import { PauseIcon, PlayIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import * as C from '../nucleo/cena.js'
import { LUGARES } from '../nucleo/mundo.js'
import { letreiro, pinta } from '../nucleo/tela.js'
import { Marca, quadroDe } from './campos.jsx'
import { E, pintores, poe, repinta, toca, vai, virg } from './estado.js'

/** Registra uma função que pinta a cada quadro e quando o elemento muda de tamanho. */
export function usaPintor(ref, fn) {
  const atual = useRef(fn); atual.current = fn
  useEffect(() => {
    const f = () => ref.current && atual.current(ref.current), o = new ResizeObserver(repinta)
    pintores.add(f); o.observe(ref.current); repinta(); return () => { pintores.delete(f); o.disconnect() }
  }, [])
}

export function Palco() {
  const tela = useRef(null), relogio = useRef(null), { V, tl } = E, [fw, fh] = C.FORMATOS[V.formato]
  usaPintor(tela, c => {
    const { V, tl, t, leg } = E, g = c.getContext('2d'), W = Math.max(160, Math.min(fw / 2, Math.round(c.clientWidth * Math.min(1.5, devicePixelRatio)))), H = Math.round(W * fh / fw)
    if (c.width !== W || c.height !== H) c.width = W, c.height = H
    relogio.current.textContent = V.cenas.length ? `${virg(t)} de ${virg(tl.duracao)} s` : ''
    if (!V.cenas.length) return quadroDe(g, W, H, { ...V, legenda: { ligada: false }, cenas: [{ texto: 'Um quadro de teste do estilo', lugar: 'praca', camera: 'aproxima', atores: [{ quem: E.quemSel, gesto: 'acena', expressao: 'feliz' }] }] }, 1.6)
    const q = C.montaQuadro(V, tl, t, W, H), l = leg.find(x => t >= x.a && t < x.b); pinta(g, q, W, H)
    if (l) letreiro(g, l.t, W / 2, H * V.legenda.y, C.corpoLegenda(V, W, H) * C.encolhe(V, l.t))
    if (q.cena !== E.cenaSel) { poe({ cenaSel: q.cena }); repinta() }
  })
  return (
    <aside aria-label="Prévia" className="dark grid min-h-0 grid-rows-[minmax(0,1fr)_auto] gap-3 bg-background p-4 text-foreground max-lg:row-start-2 max-lg:h-[60dvh]">
      <div className="@container-size grid min-h-0 min-w-0 place-items-center">
        <canvas ref={tela} role="img" aria-label="Prévia do vídeo" className="block rounded-md bg-black" style={{ aspectRatio: `${fw}/${fh}`, width: `min(100cqw, calc(100cqh * ${fw / fh}))` }} />
      </div>
      <div className="flex items-center gap-3">
        <Button size="lg" className="min-w-26" onClick={() => toca()}>{E.tocando ? <PauseIcon /> : <PlayIcon />}{E.tocando ? 'Pausar' : 'Tocar'}</Button>
        <span ref={relogio} className="text-sm tabular-nums" />
        <div className="ml-auto"><Marca rotulo="Som" valor={E.comSom} ao={v => { poe({ comSom: v }); if (E.tocando) { toca(false); toca(true) } }} /></div>
      </div>
    </aside>
  )
}

const rostos = new Map(); let camera = { chave: '', v: [] }
function rostoDe(c) {
  const a = c.atores[0], { V } = E; if (!a) return null
  const expr = a.depois || a.expressao, k = JSON.stringify([a.quem, expr, V.estilo, V.elenco[a.quem], V.expressao.exagero])
  if (!rostos.has(k)) { if (rostos.size > 200) rostos.clear(); const e = document.createElement('canvas'); e.width = e.height = 64; pinta(e.getContext('2d'), C.montaFicha(V.elenco[a.quem], V.estilo, 64, 64, { rosto: 1, expr, cfg: V.expressao }), 64, 64); rostos.set(k, e) }
  return rostos.get(k)
}
const COR = { linha: '#d3dce3', texto: '#17212e', apagado: '#52616f', azul: '#2362a5', cena: '#dfeaf4', cena2: '#ebf1f6', atual: '#f5bb33', alerta: '#c4332b' }, LETRA = '"Geist Variable", system-ui'
function pintaTempo(el) {
  const { V, tl, leg, t, cenaSel } = E; if (!V.cenas.length) return
  const g = el.getContext('2d'), d = devicePixelRatio, W = el.clientWidth, H = 150, k = W / tl.duracao; if (el.width !== Math.round(W * d) || el.height !== H * d) el.width = Math.round(W * d), el.height = H * d
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.textBaseline = 'middle'; g.font = `12px ${LETRA}`; g.fillStyle = COR.linha
  for (const y of [18, 62, 92, 124]) g.fillRect(0, y - 1, W, 1)
  for (let f = 0; f <= tl.duracao * 24; f += k > 60 ? 1 : k > 24 ? 6 : 24) { const x = f / 24 * k, s = f % 24 === 0; g.fillStyle = s ? COR.apagado : COR.linha; g.fillRect(x, s ? 8 : 13, 1, s ? 10 : 5); if (s && k > 18) g.fillText(f / 24, x + 4, 9) }
  const ch = JSON.stringify([V.cenas.map(c => [c.camera, c.chega, c.atores, c.objetos]), V.movimento, tl.duracao]); if (camera.chave !== ch) camera = { chave: ch, v: V.cenas.map((_, i) => C.medeCamera(V, tl, i).velocidades) }
  V.cenas.forEach((c, i) => {
    const { a, b } = tl.cenas[i], x = a * k, w = (b - a) * k; g.save(); g.beginPath(); g.rect(x, 0, w, H); g.clip()
    g.fillStyle = i === cenaSel ? COR.atual : i % 2 ? COR.cena2 : COR.cena; g.beginPath(); g.roundRect(x + 1, 20, w - 2, 40, 5); g.fill()
    const r = rostoDe(c), cx = r && w > 40 ? 40 : 6; if (r && w > 26) g.drawImage(r, x + 3, 22, 36, 36)
    g.fillStyle = COR.texto; g.font = `600 13px ${LETRA}`; g.fillText(i + 1, x + cx, 33); g.font = `12px ${LETRA}`; if (w > 84) g.fillText(LUGARES[c.lugar].nome, x + cx, 49)
    const v = camera.v[i], m = Math.max(...v, .5); g.beginPath(); g.moveTo(x, 91); v.forEach((q, j) => g.lineTo(x + j / v.length * w, 91 - Math.min(1, q / m) * 24)); g.lineTo(x + w, 91); g.fillStyle = COR.azul + '2e'; g.fill(); g.strokeStyle = COR.azul; g.lineWidth = 1.5; g.stroke()
    if (c.efeito.tipo !== 'nenhum') { const y = 137, m = x + w / 2; g.fillStyle = COR.alerta; g.beginPath(); g.moveTo(m, y - 6); g.lineTo(m + 6, y); g.lineTo(m, y + 6); g.lineTo(m - 6, y); g.fill(); g.fillStyle = COR.texto; if (w > 80) g.fillText(C.EFEITOS[c.efeito.tipo], m + 10, y) }
    g.restore()
  })
  for (const l of leg) {
    const x = l.a * k, w = (l.b - l.a) * k; g.save(); g.beginPath(); g.rect(x, 94, w - 2, 28); g.clip(); g.fillStyle = COR.cena2; g.beginPath(); g.roundRect(x + 1, 96, w - 3, 24, 4); g.fill(); g.fillStyle = COR.texto
    let s = l.t; while (s && g.measureText(s).width > w - 9) s = s.slice(0, -1); g.fillText(s === l.t ? s : s.length > 2 ? s.slice(0, -1).trimEnd() + '…' : '', x + 5, 108); g.restore()
  }
  g.fillStyle = COR.alerta; g.fillRect(t * k - 1, 0, 2, H); g.beginPath(); g.moveTo(t * k - 6, 0); g.lineTo(t * k + 6, 0); g.lineTo(t * k, 9); g.fill()
  el.setAttribute('aria-valuenow', t.toFixed(1)); el.setAttribute('aria-valuemax', tl.duracao.toFixed(1)); el.setAttribute('aria-valuetext', `${virg(t)} segundos, cena ${cenaSel + 1}`)
}
export function Tempo() {
  const tela = useRef(null); usaPintor(tela, pintaTempo)
  const leva = e => vai((e.clientX - tela.current.getBoundingClientRect().left) / tela.current.clientWidth * E.tl.duracao)
  const tecla = e => { const d = { ArrowLeft: -1 / 24, ArrowRight: 1 / 24, PageUp: -1, PageDown: 1 }[e.key]; if (d) { e.preventDefault(); vai(E.t + d) } if (e.key === ' ') { e.preventDefault(); toca() } }
  return (
    <div className="col-span-full grid h-[151px] grid-cols-[72px_minmax(0,1fr)] border-t bg-card max-lg:sticky max-lg:bottom-0 max-lg:z-10">
      <div aria-hidden="true" className="grid grid-rows-[18px_44px_30px_32px_26px] border-r text-xs text-muted-foreground *:flex *:items-center *:border-b *:pl-3 *:last:border-b-0"><span>Tempo</span><span>Cena</span><span>Câmera</span><span>Fala</span><span>Efeito</span></div>
      <canvas ref={tela} tabIndex={0} role="slider" aria-label="Posição no vídeo" aria-valuemin={0} className="block h-[150px] w-full cursor-ew-resize touch-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset" onKeyDown={tecla}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); if (E.tocando) toca(false); leva(e) }} onPointerMove={e => e.buttons && leva(e)} />
    </div>
  )
}
