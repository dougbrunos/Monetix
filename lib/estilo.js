// Mede um vídeo de referência em números: cores, traço, luz, câmera e cortes.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { roda } from './motor.js'
import { hex, luma } from '../public/nucleo/tinta.js'

/** Oito cores que mais aparecem (agrupamento k-means com sementes afastadas). */
export function paleta(px, k = 8) {
  const n = px.length / 3, C = [[px[0], px[1], px[2]]], d2 = (i, c) => (px[3 * i] - c[0]) ** 2 + (px[3 * i + 1] - c[1]) ** 2 + (px[3 * i + 2] - c[2]) ** 2
  while (C.length < k) { let m = -1, q = 0; for (let i = 0; i < n; i += 3) { const d = Math.min(...C.map(c => d2(i, c))); if (d > m) m = d, q = i } C.push([px[3 * q], px[3 * q + 1], px[3 * q + 2]]) }
  let peso
  for (let v = 0; v < 12; v++) {
    const S = C.map(() => [0, 0, 0, 0]); for (let i = 0; i < n; i++) { let b = 0, m = 1e9; for (let c = 0; c < k; c++) { const d = d2(i, C[c]); if (d < m) m = d, b = c } S[b][0] += px[3 * i]; S[b][1] += px[3 * i + 1]; S[b][2] += px[3 * i + 2]; S[b][3]++ }
    S.forEach((s, c) => { if (s[3]) C[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]] }); peso = S.map(s => s[3] / n)
  }
  return C.map((c, i) => ({ cor: hex(c.map(v => v / 255)), peso: peso[i] })).filter(c => c.peso > 0).sort((a, b) => b.peso - a.peso)
}
/** Quadros em cinza g[quadro][pixel] → instantes de corte. */
export function cortes(Q, fps) {
  const D = []; for (let i = 1; i < Q.length; i++) { let s = 0; for (let j = 0; j < Q[i].length; j++) s += Math.abs(Q[i][j] - Q[i - 1][j]); D.push(s / Q[i].length) }
  const saida = []; D.forEach((d, i) => { const v = D.slice(Math.max(0, i - 8), i + 9).filter((_, k, a) => k !== Math.min(8, i)).sort((a, b) => a - b), med = v[v.length >> 1] || 0; if (d > 14 && d > med * 3.2 + 4 && (!saida.length || i + 1 - saida.at(-1) > fps * .25)) saida.push(i + 1) })
  return saida.map(i => i / fps)
}
/** Traço: faixas escuras e finas entre áreas mais claras, em % da largura. */
function traco(px, W, H) {
  const L = [], cor = [0, 0, 0]; let n = 0
  for (let y = 4; y < H; y += 3) { let ini = -1; for (let x = 1; x < W; x++) { const o = 3 * (y * W + x), l = .3 * px[o] + .59 * px[o + 1] + .11 * px[o + 2]; if (l < 62) { if (ini < 0) ini = x } else { if (ini > 1 && x - ini < W * .035) { const a = 3 * (y * W + ini - 2), la = .3 * px[a] + .59 * px[a + 1] + .11 * px[a + 2]; if (la > 100 && l > 80) { L.push(x - ini); const m = 3 * (y * W + (ini + x >> 1)); cor[0] += px[m]; cor[1] += px[m + 1]; cor[2] += px[m + 2]; n++ } } ini = -1 } } }
  return { L, cor, n }
}
const desloca = (a, b, w, h) => { let m = 1e9, r = [0, 0]; for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) { let s = 0, c = 0; for (let y = 8; y < h - 8; y += 4) for (let x = 8; x < w - 8; x += 3) { s += Math.abs(a[y * w + x] - b[(y + dy) * w + x + dx]); c++ } s = s / c + (Math.abs(dx) + Math.abs(dy)) * .02; if (s < m) m = s, r = [dx, dy] } return Math.hypot(...r) }

export async function mede(arquivo, dir, id, { ctl, aviso } = {}) {
  const info = JSON.parse((await roda('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', arquivo], { ctl })).toString()), { width: w, height: h } = info.streams?.[0] || {}, dur = +info.format?.duration
  if (!w || !(dur > .5)) throw new Error('Este arquivo não tem vídeo que dê para medir.')
  const D = Math.min(dur, 90), alto = h > w, W = alto ? 360 : 640, H = Math.round(W * h / w / 2) * 2, w2 = alto ? 90 : 160, h2 = Math.max(12, Math.round(w2 * h / w)), n = 20
  mkdirSync(join(dir, 'referencias'), { recursive: true }); aviso?.(.15, 'Extraindo os quadros')
  // uma leitura só do vídeo gera as três saídas: movimento, cores e folha de quadros
  const fps = 12, passo = D / n, base = ['-y', '-loglevel', 'error', '-t', String(D), '-i', arquivo]
  const [mov, cor] = await Promise.all([
    roda('ffmpeg', [...base, '-vf', `fps=${fps},scale=${w2}:${h2}`, '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], { ctl }),
    roda('ffmpeg', [...base, '-vf', `fps=${1 / passo},scale=${W}:${H}`, '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], { ctl }),
    roda('ffmpeg', [...base, '-vf', `fps=${8 / D},scale=270:-2,tile=8x1`, '-frames:v', '1', '-q:v', '3', '-update', '1', join(dir, 'referencias', `${id}-folha.jpg`)], { ctl }),
    roda('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(D * .3), '-i', arquivo, '-frames:v', '1', '-vf', `scale=${alto ? 540 : 960}:-2`, '-q:v', '2', '-update', '1', join(dir, 'referencias', `${id}.jpg`)], { ctl })])
  aviso?.(.6, 'Medindo cores, traço, luz e câmera'); await new Promise(setImmediate)
  const Q = []; for (let i = 0; (i + 1) * w2 * h2 <= mov.length; i++) Q.push(mov.subarray(i * w2 * h2, (i + 1) * w2 * h2))
  const C = cortes(Q, fps), F = []; for (let i = 0; (i + 1) * W * H * 3 <= cor.length; i++) F.push(cor.subarray(i * W * H * 3, (i + 1) * W * H * 3)); if (!F.length) throw new Error('Não consegui ler os quadros deste vídeo.')
  const am = []; let sat = 0, bri = 0, gx = 0, gy = 0, L = [], tc = [0, 0, 0], tn = 0
  for (const f of F) {
    for (let y = 3; y < H; y += 7) for (let x = 3; x < W; x += 7) { const o = 3 * (y * W + x), r = f[o], g = f[o + 1], b = f[o + 2], M = Math.max(r, g, b), m = Math.min(r, g, b); am.push(r, g, b); sat += M ? (M - m) / M : 0; bri += M / 255 }
    // luz: para onde a claridade cresce dentro das áreas de cor lisa (os degraus de sombra do desenho)
    for (let y = 6; y < H - 6; y += 4) for (let x = 6; x < W - 6; x += 4) { const l = (a, b) => { const o = 3 * ((y + b) * W + x + a); return .3 * f[o] + .59 * f[o + 1] + .11 * f[o + 2] }, dx = l(4, 0) - l(-4, 0), dy = l(0, -4) - l(0, 4), k = Math.hypot(dx, dy); if (k > 8 && k < 60 && l(0, 0) > 70) { gx += dx / k; gy += dy / k } }
    const t = traco(f, W, H); L.push(...t.L); t.cor.forEach((v, i) => tc[i] += v); tn += t.n
  }
  L.sort((a, b) => a - b); const pct = q => L.length ? L[Math.min(L.length - 1, L.length * q | 0)] / W * 100 : 0, fora = pct(.85), dentro = pct(.25), v = []
  for (let i = 6; i < Q.length; i += 5) { const a = (i - 6) / fps, b = i / fps; if (!C.some(c => c > a - .05 && c <= b + .05)) v.push(desloca(Q[i - 6], Q[i], w2, h2) / w2 * 100 * fps / 6) }
  v.sort((a, b) => a - b); const N = am.length / 3, pal = paleta(am), r1 = x => Math.round(x * 10) / 10, luz = Math.round((Math.atan2(gy, gx) * 180 / Math.PI + 360) % 360)
  return { duracao: r1(D), vertical: alto, paleta: pal.map(c => c.cor), pesos: pal.map(c => Math.round(c.peso * 100)), contorno: tn > 40 ? hex(tc.map(x => x / tn / 255)) : null, tracoFora: r1(fora), tracoDentro: r1(dentro), tracoRazao: dentro ? r1(fora / dentro) : 0, luz, luzCerteza: Math.min(1, Math.hypot(gx, gy) / (F.length * W * H / 16) * 20), saturacao: Math.round(sat / N * 100), brilho: Math.round(bri / N * 100), camera: r1(v[v.length >> 1] || 0), cortes: C.length, segundosPorCena: r1(D / (C.length + 1)), folha: `referencias/${id}-folha.jpg`, imagem: `referencias/${id}.jpg` }
}
/** Medidas → estilo do motor. Mantém o que não dá para medir. */
export function aplicaMedidas(e, m) {
  return { ...e, nome: 'Medido da referência', paleta: m.paleta, fidelidade: .55, ...(m.contorno && { contorno: m.contorno }), ...(m.tracoFora && { traco: Math.min(2, Math.max(.4, m.tracoFora / 1.1)), dentro: Math.min(1, Math.max(.2, 1 / (m.tracoRazao || 2))) }), ...(m.luzCerteza > .08 && { luz: m.luz }), sombra: [...m.paleta].sort((a, b) => luma(a) - luma(b))[1] || e.sombra, nevoa: m.saturacao < 35 ? 1.3 : .9 }
}
export function estiloEmTexto(p) {
  const e = p.estilo, l = [`# Estilo: ${e.nome}`, '', '| Medida | Valor |', '|---|---|', `| Paleta fechada | ${e.paleta.join(', ')} |`, `| Contorno | ${e.contorno}, ${e.traco.toFixed(2)}× por fora e ${(e.traco * e.dentro).toFixed(2)}× por dentro |`, `| Luz | ${Math.round(e.luz)}°, em ${e.tons} tons |`, `| Sombra no chão | ${e.sombraChao ? 'sim' : 'não'} |`, `| Névoa, desfoque, grão | ${e.nevoa}, ${e.desfoque}, ${e.grao} |`]
  for (const [i, r] of (p.referencias || []).entries()) if (r.medidas) { const m = r.medidas; l.push('', `## Referência ${i + 1}`, '', `- Cores: ${m.paleta.map((c, k) => `${c} (${m.pesos[k]}%)`).join(', ')}`, `- Traço: ${m.tracoFora}% da largura por fora, ${m.tracoDentro}% por dentro (${m.tracoRazao}×)`, `- Luz estimada: ${m.luz}°`, `- Câmera: ${m.camera}% da tela por segundo`, `- Cortes: ${m.cortes}, um a cada ${m.segundosPorCena} s`, `- Saturação ${m.saturacao}%, brilho ${m.brilho}%`) }
  return l.join('\n') + '\n'
}
