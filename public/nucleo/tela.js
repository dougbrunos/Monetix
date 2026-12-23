// Pinta um quadro no canvas do navegador. É a prévia: sem grão, com o mesmo desenho do vídeo final.
const css = (c, a = 1) => `rgba(${c[0] * 255 | 0},${c[1] * 255 | 0},${c[2] * 255 | 0},${a})`
const risca = (g, p, fecha = true) => { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); if (fecha) g.closePath() }
export function pinta(g, q, W, H, limpa = true) {
  const { lx, ly } = q.cab
  if (limpa) g.clearRect(0, 0, W, H)
  g.lineJoin = g.lineCap = 'round'
  for (const c of q.camadas) {
    g.filter = c.b > .8 ? `blur(${(c.b * .55).toFixed(1)}px)` : 'none'
    for (const o of c.ops) {
      if (o.m) {
        const [x, y, rx, ry] = o.m; if (rx < .5 || ry < .5) continue
        g.save(); g.translate(x, y); g.scale(rx, ry); const d = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const s of [0, .35, .6, .8, 1]) d.addColorStop(s, css(o.f, o.a * (1 - s * s) ** 2)); g.fillStyle = d; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); continue
      }
      g.globalAlpha = o.a ?? 1
      if (o.ab) { g.beginPath(); risca(g, o.p, false); g.strokeStyle = css(o.c); g.lineWidth = o.w; g.stroke(); continue }
      if (o.f2) { const d = g.createLinearGradient(0, o.y1, 0, o.y2); d.addColorStop(0, css(o.f)); d.addColorStop(1, css(o.f2)); g.fillStyle = d } else g.fillStyle = css(o.f)
      if (o.k > 1 && o.s) {
        g.save(); g.beginPath(); risca(g, o.p); g.clip()
        const base = g.fillStyle; if (o.h) { g.fillStyle = css(o.h); g.fillRect(-W, -H, W * 3, H * 3); g.translate(-lx * o.k * .42, -ly * o.k * .42) }
        g.fillStyle = base; g.beginPath(); if (o.h) { risca(g, o.p); g.fill(); g.translate(lx * o.k * .42, ly * o.k * .42) } else g.fillRect(-W, -H, W * 3, H * 3)
        g.translate(lx * o.k, ly * o.k); g.fillStyle = css(o.s); g.beginPath(); g.rect(-2 * W, -2 * H, W * 5, H * 5); risca(g, o.p); g.fill('evenodd'); g.restore()
      } else { g.beginPath(); risca(g, o.p); g.fill() }
      if (o.c && o.w > .2) { g.beginPath(); risca(g, o.p); g.strokeStyle = css(o.c); g.lineWidth = o.w * .82; g.stroke() }
    }
    g.globalAlpha = 1
  }
  g.filter = 'none'
  for (const t of q.textos) letreiro(g, t.t, t.x, t.y, t.tam, t.cor, t.a, t.giro)
}
export function letreiro(g, t, x, y, tam, cor = '#fff', a = 1, giro = 0) {
  g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(giro * Math.PI / 180); g.font = `${tam}px Lilita One`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
  g.strokeStyle = '#120c14'; g.lineWidth = tam * .2; g.strokeText(t, 0, 0); g.fillStyle = cor; g.fillText(t, 0, 0); g.restore()
}
