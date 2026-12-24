// Ponte com o motor em C++ e com o FFmpeg.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync, readdirSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FPS, FORMATOS, corpoLegenda, encolhe, montaQuadro, legendasDo } from '../nucleo/cena.js'
import { linhaDoTempo } from '../nucleo/roteiro.js'

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const FONTE = join(RAIZ, 'motor/motor.cpp'), BIN = join(RAIZ, 'motor/motor')
export const NUCLEOS = Math.max(1, availableParallelism() - 2)     // deixa dois livres para o computador continuar usável

/** Roda um programa. Devolve a saída ou explica o erro. `ctl.filhos` permite cancelar. */
export function roda(cmd, args, { entrada, ctl, aoLer, ...o } = {}) {
  return new Promise((ok, erro) => {
    const f = spawn(cmd, args, o), a = [], b = []; ctl?.filhos.add(f)
    f.stdout?.on('data', d => { a.push(d); aoLer?.(d) }); f.stderr?.on('data', d => { b.push(d); if (b.length > 400) b.shift() })
    f.on('error', e => erro(new Error(e.code === 'ENOENT' ? `Não achei o programa "${cmd}". Instale e tente de novo.` : e.message)))
    f.on('close', c => { ctl?.filhos.delete(f); ctl?.cancelado ? erro(new Error('Cancelado.')) : c ? erro(new Error(`${cmd} falhou: ${Buffer.concat(b).toString().trim().slice(-900)}`)) : ok(Buffer.concat(a)) })
    f.stdin?.on('error', () => {}); if (entrada != null) f.stdin.end(entrada)
  })
}
let compilando
export function compila(forca) {
  if (!forca && existsSync(BIN) && statSync(BIN).mtimeMs > statSync(FONTE).mtimeMs) return Promise.resolve()
  return compilando ||= (async () => {
    const novo = `${BIN}.${process.pid}`                             // nome próprio: servidor e terminal podem compilar juntos
    await roda('g++', ['-O3', '-march=native', '-ffast-math', '-std=c++17', '-pthread', FONTE, '-o', novo]); renameSync(novo, BIN)
  })().finally(() => compilando = null)
}

let F = new Float32Array(1 << 20), n = 0
const cabe = k => { if (n + k > F.length) { const g = new Float32Array(Math.max(F.length * 2, n + k)); g.set(F); F = g } }
/** Quadro → bytes que o motor lê. */
export function empacota(q) {
  n = 1; cabe(8); const c = q.cab; F[n++] = c.lx; F[n++] = c.ly; F[n++] = c.vinheta; F[n++] = c.grao; F[n++] = c.semente; F[n++] = q.camadas.length
  for (const l of q.camadas) {
    cabe(2); F[n++] = l.b; F[n++] = l.ops.length
    for (const o of l.ops) {
      const p = o.p || [], k = p.length >> 1; cabe(27 + 2 * k); F.fill(0, n, n + 27); F[n] = o.m ? 2 : o.ab ? 1 : 0; F[n + 1] = o.a ?? 1
      if (o.f) { F[n + 2] = 1; F.set(o.f, n + 3) }
      if (o.m) F.set(o.m, n + 7)
      else {
        if (o.f2) { F[n + 6] = 1; F.set(o.f2, n + 7); F[n + 10] = o.y1; F[n + 11] = o.y2 }
        if (o.s) { F[n + 12] = 1; F.set(o.s, n + 13) } if (o.h) { F[n + 16] = 1; F.set(o.h, n + 17) }
        F[n + 20] = o.k || 0; if (o.c) { F[n + 21] = 1; F.set(o.c, n + 22); F[n + 25] = o.w }
        F[n + 26] = k
      }
      n += 27; F.set(p, n); n += 2 * k
    }
  }
  const b = Buffer.from(F.slice(0, n).buffer); b.writeUInt32LE(n - 1, 0); return b
}

const ff = ['-hide_banner', '-loglevel', 'error', '-y']
/** Desenha quadros e entrega direto para o FFmpeg. */
export async function filma(quadros, total, W, H, saida, argsVideo, { ctl, nucleos = NUCLEOS, aviso, cwd } = {}) {
  await compila()
  const m = spawn(BIN, [W, H, nucleos].map(String), { stdio: ['pipe', 'pipe', 'pipe'] })
  const v = spawn('ffmpeg', [...ff, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0', ...argsVideo, saida], { stdio: [m.stdout, 'ignore', 'pipe'], cwd })
  m.stdout.destroy?.()                                               // o FFmpeg já herdou o cano; o Node não lê os pixels
  ctl?.filhos.add(m); ctl?.filhos.add(v); let log = ''; m.stderr.on('data', d => log += d); v.stderr.on('data', d => log = (log + d).slice(-2000)); m.stdin.on('error', () => {})
  const fim = p => new Promise((ok, no) => { p.on('error', no); p.on('close', ok) }), fm = fim(m), fv = fim(v)
  let k = 0
  for (const q of quadros) {
    if (ctl?.cancelado || m.exitCode != null) break
    if (!m.stdin.write(empacota(q))) await Promise.race([new Promise(r => m.stdin.once('drain', r)), fm])
    if (++k % 6 === 0) { aviso?.(k / total); await new Promise(r => setImmediate(r)) }
  }
  m.stdin.end(); const [a, b] = await Promise.all([fm, fv]); ctl?.filhos.delete(m); ctl?.filhos.delete(v)
  if (ctl?.cancelado) throw new Error('Cancelado.')
  if (a || b) throw new Error('O render falhou: ' + (log.trim() || `motor ${a}, ffmpeg ${b}`))
}

// ---------- legenda e palavras grandes, queimadas pelo FFmpeg ----------
const tt = readFileSync(join(RAIZ, 'public/fontes/LilitaOne-Regular.ttf')), tab = id => { for (let i = 0; i < tt.readUInt16BE(4); i++) if (tt.toString('latin1', 12 + i * 16, 16 + i * 16) === id) return tt.readUInt32BE(20 + i * 16) }
const ALTURA = (tt.readInt16BE(tab('hhea') + 4) - tt.readInt16BE(tab('hhea') + 6)) / tt.readUInt16BE(tab('head') + 18)   // o ASS mede a fonte pela altura, não pelo corpo
const rel = s => { s = Math.max(0, Math.floor(s * 100 + 1e-6)); return `${s / 360000 | 0}:${String(s / 6000 % 60 | 0).padStart(2, '0')}:${String(s / 100 % 60 | 0).padStart(2, '0')}.${String(s % 100).padStart(2, '0')}` }
const seguro = t => t.replace(/[{}\\\r\n]/g, ' '), bgr = c => `&H${c.slice(5, 7)}${c.slice(3, 5)}${c.slice(1, 3)}&`
function ass(p, tl, W, H, textos, desvio = 0, dura = Infinity) {
  const c = corpoLegenda(p, W, H), L = [], ev = (a, b, est, t) => b > a && L.push(`Dialogue: 0,${rel(a)},${rel(b)},${est},,0,0,0,,${t}`)
  for (const l of legendasDo(p, tl)) if (l.b > desvio && l.a < desvio + dura) ev(l.a - desvio, l.b - desvio, 'L', `{\\an5\\pos(${W / 2 | 0},${H * p.legenda.y | 0})\\fs${(c * ALTURA * encolhe(p, l.t)).toFixed(1)}${l.a < desvio ? '' : '\\fscx88\\fscy88\\t(0,90,\\fscx100\\fscy100)'}}${seguro(l.t)}`)
  for (const [q, lista] of textos) for (const t of lista) ev(q / FPS - desvio, (q + 1) / FPS - desvio, 'T', `{\\an5\\pos(${t.x.toFixed(1)},${t.y.toFixed(1)})\\fs${(t.tam * ALTURA).toFixed(1)}\\bord${(t.tam * .1).toFixed(1)}\\frz${-t.giro}\\c${bgr(t.cor)}\\alpha&H${Math.round((1 - t.a) * 255).toString(16).padStart(2, '0')}&}${seguro(t.t)}`)
  return `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n` +
    ['L', 'T'].map(s => `Style: ${s},Lilita One,${(c * ALTURA).toFixed(1)},&H00FFFFFF,&H00FFFFFF,&H00140C12,&H00000000,0,0,0,0,100,100,0,0,1,${(c * .1).toFixed(1)},0,5,20,20,20,1`).join('\n') + `\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${L.join('\n')}\n`
}
const preparaPasta = dir => { mkdirSync(join(dir, 'render'), { recursive: true }); const f = join(dir, 'render/fontes'); if (!existsSync(f)) try { symlinkSync(join(RAIZ, 'public/fontes'), f) } catch {} }
export const tamanho = (p, meio) => FORMATOS[p.formato].map(v => meio ? v / 2 : v)

/** Um ou mais instantes do filme em uma folha só, com legenda. */
export async function folha(p, dir, tempos, saida, { largura = 540, colunas = Math.min(6, tempos.length), ctl } = {}) {
  preparaPasta(dir); const tl = linhaDoTempo(p), [FW, FH] = FORMATOS[p.formato], W = largura, H = Math.round(W * FH / FW / 2) * 2, partes = []
  const lado = tempos.map((t, i) => { const q = Math.round(t * FPS), r = montaQuadro(p, tl, q / FPS, W, H); partes.push([i, r.textos]); return r })
  const leg = legendasDo(p, tl), falso = { palavras: [], cenas: tl.cenas }, linhas = ass(p, falso, W, H, partes).trimEnd() + '\n' + tempos.map((t, i) => { const l = leg.find(x => t >= x.a && t < x.b); return l ? `Dialogue: 0,${rel(i / FPS)},${rel((i + 1) / FPS)},L,,0,0,0,,{\\an5\\pos(${W / 2 | 0},${H * p.legenda.y | 0})\\fs${(corpoLegenda(p, W, H) * ALTURA * encolhe(p, l.t)).toFixed(1)}}${seguro(l.t)}\n` : '' }).join('')
  const nome = `folha-${process.pid}-${Date.now()}${Math.random().toString(36).slice(2, 6)}.ass`; writeFileSync(join(dir, 'render', nome), linhas)
  try { await filma(lado, lado.length, W, H, saida, ['-vf', `ass=render/${nome}:fontsdir=render/fontes${tempos.length > 1 ? `,tile=${colunas}x${Math.ceil(tempos.length / colunas)}` : ''}`, '-frames:v', '1', '-q:v', '3', '-update', '1'], { ctl, cwd: dir }) }
  finally { rmSync(join(dir, 'render', nome), { force: true }) }
  return saida
}

/** Rascunho (metade) ou final. Cada cena vira um arquivo; só refaz a cena que mudou. */
export async function filme(p, dir, final, { ctl, aviso, som } = {}) {
  await compila(); preparaPasta(dir)
  const tl = linhaDoTempo(p), [W, H] = tamanho(p, !final), tipo = final ? 'final' : 'rascunho', pasta = join(dir, 'render', tipo), lista = [], ini = Date.now(); mkdirSync(pasta, { recursive: true })
  if (!p.cenas.length) throw new Error('Ainda não há cenas. Volte ao passo 5 e divida o roteiro.')
  const codigo = createHash('sha1'); for (const f of ['tinta', 'curvas', 'roteiro', 'pena', 'personagem', 'objetos', 'mundo', 'cena']) codigo.update(readFileSync(join(RAIZ, `nucleo/${f}.js`))); codigo.update(readFileSync(FONTE)); const base = codigo.digest('hex')
  const total = Math.round(tl.duracao * FPS), usados = new Set(); let feitas = 0
  for (let i = 0; i < p.cenas.length; i++) {
    const q0 = Math.round(tl.cenas[i].a * FPS), q1 = i === p.cenas.length - 1 ? total : Math.round(tl.cenas[i + 1].a * FPS)
    const quadro = q => montaQuadro(p, tl, Math.min(tl.cenas[i].b - 1e-4, Math.max(tl.cenas[i].a, q / FPS)), W, H)
    const textos = []; if (p.cenas[i].efeito.tipo !== 'nenhum') for (let q = q0; q < q1; q++) { const t = quadro(q).textos; if (t.length) textos.push([q, t]) }
    const letreiros = ass(p, tl, W, H, textos, q0 / FPS, (q1 - q0) / FPS)          // a legenda já sai na cena: juntar vira só copiar
    const palavras = tl.palavras.filter(w => w.b > tl.cenas[i].a && w.a < tl.cenas[i].b), assinatura = createHash('sha1').update(JSON.stringify([base, W, H, q0, q1, i, tl.cenas[i], p.cenas[i], p.cenas[i - 1]?.troca, i < p.cenas.length - 1, palavras, p.estilo, p.expressao, p.movimento, p.elenco, p.objetos, p.voz?.boca?.slice(q0, q1), letreiros])).digest('hex').slice(0, 16)
    const nome = `cena-${String(i + 1).padStart(2, '0')}-${assinatura}.mp4`, arq = join(pasta, nome); usados.add(nome); lista.push(`file '${nome}'`)
    if (!existsSync(arq)) {
      const tmp = arq.replace('.mp4', '.parcial.mp4'); writeFileSync(join(pasta, 'legenda.ass'), letreiros)
      await filma((function* () { for (let q = q0; q < q1; q++) yield quadro(q) })(), q1 - q0, W, H, tmp, ['-vf', `ass=render/${tipo}/legenda.ass:fontsdir=render/fontes`, '-c:v', 'libx264', '-preset', final ? 'medium' : 'veryfast', '-crf', final ? '18' : '23', '-pix_fmt', 'yuv420p'], { ctl, cwd: dir, aviso: x => aviso?.((q0 + x * (q1 - q0)) / total * .85, `Desenhando a cena ${i + 1} de ${p.cenas.length}`) })
      renameSync(tmp, arq); feitas++
    }
    aviso?.(q1 / total * .85, `Cena ${i + 1} de ${p.cenas.length} pronta`)
  }
  for (const f of readdirSync(pasta)) if (f.startsWith('cena-') && !usados.has(f)) rmSync(join(pasta, f))
  aviso?.(.87, 'Criando música e efeitos'); const mix = som ? await som(p, tl, dir, ctl) : null
  aviso?.(.92, 'Juntando cenas e som'); writeFileSync(join(pasta, 'lista.txt'), lista.join('\n'))
  const saida = join(dir, `${tipo}.mp4`)
  await roda('ffmpeg', [...ff, '-f', 'concat', '-safe', '0', '-i', `render/${tipo}/lista.txt`, ...(mix ? ['-i', mix] : []), '-map', '0:v', ...(mix ? ['-map', '1:a', '-c:a', 'aac', '-b:a', '192k'] : []), '-c:v', 'copy', '-movflags', '+faststart', '-t', (total / FPS).toFixed(3), `render/${tipo}/saida.mp4`], { cwd: dir, ctl })
  renameSync(join(pasta, 'saida.mp4'), saida)
  return { arquivo: `${tipo}.mp4`, segundos: Math.round((Date.now() - ini) / 100) / 10, quadros: total, refeitas: feitas, cenas: p.cenas.length }
}
