// Cores em [r,g,b] de 0 a 1. Tudo que é desenhado passa por aqui para respeitar a paleta fechada do estilo.
const memo = new Map()
export function rgb(hex) {
  if (Array.isArray(hex)) return hex
  let c = memo.get(hex)
  if (!c) {
    const n = parseInt(/^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : '888888', 16)
    memo.set(hex, c = [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255])
  }
  return c
}
export const hex = c => '#' + c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')
export const mistura = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] }
export const luma = c => { c = rgb(c); return .3 * c[0] + .59 * c[1] + .11 * c[2] }
export const distancia = (a, b) => { a = rgb(a); b = rgb(b); return Math.hypot((a[0] - b[0]) * .9, (a[1] - b[1]) * 1.2, (a[2] - b[2]) * .8) }

/** Puxa a cor para a cor mais próxima da paleta. `forca` 0 = livre, 1 = só a paleta. */
export function naPaleta(cor, paleta, forca) {
  if (!paleta?.length || !forca) return rgb(cor)
  let melhor = paleta[0], d = 9
  for (const p of paleta) { const x = distancia(cor, p); if (x < d) d = x, melhor = p }
  return mistura(cor, melhor, forca)
}
