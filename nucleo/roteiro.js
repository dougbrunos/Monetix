// Do texto ao tempo: palavras, cenas, legendas e a onda da história.
export const RITMO = 2.6            // palavras por segundo de quem conta um caso, usado enquanto não há voz gravada
export const separa = t => (t || '').trim().split(/\s+/).filter(Boolean)
export const frases = t => (t || '').match(/[^.!?…]+[.!?…]*/g)?.map(s => s.trim()).filter(Boolean) || []
const limpa = p => p.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')

/** Roteiro → pedaços de 3 a 5 segundos, cortando em pontuação sempre que dá. */
export function divideCenas(texto, segundos = 3.8) {
  const alvo = segundos * RITMO, saida = []
  for (const f of frases(texto)) {
    const partes = f.split(/(?<=[,;:])\s+/).flatMap(p => {
      const w = separa(p), n = Math.max(1, Math.round(w.length / alvo))
      return Array.from({ length: n }, (_, i) => w.slice(Math.round(i * w.length / n), Math.round((i + 1) * w.length / n)).join(' '))
    })
    let atual = ''
    for (const p of partes) {
      if (atual && separa(atual + ' ' + p).length > alvo * 1.2) { saida.push(atual); atual = p } else atual = (atual + ' ' + p).trim()
    }
    if (atual) saida.push(atual)
  }
  // frase curtinha gruda na anterior, a não ser que seja o final
  return saida.reduce((r, c, i) => {
    if (r.length && i < saida.length - 1 && separa(c).length < 3 && separa(r.at(-1)).length < alvo) r[r.length - 1] += ' ' + c
    else r.push(c)
    return r
  }, [])
}

/** Encaixa as palavras do roteiro nos tempos ouvidos na gravação, mesmo com diferença de transcrição. */
export function alinha(roteiro, ouvidas, duracao) {
  const A = roteiro.map(limpa), B = ouvidas.map(o => limpa(o.t)), n = A.length, m = B.length
  const D = Array.from({ length: n + 1 }, (_, i) => { const l = new Float32Array(m + 1); l[0] = i; return l })
  for (let j = 0; j <= m; j++) D[0][j] = j
  const custo = (a, b) => a === b ? 0 : a && b && (a.startsWith(b.slice(0, 3)) || b.startsWith(a.slice(0, 3))) ? .6 : 1.3
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    D[i][j] = Math.min(D[i - 1][j - 1] + custo(A[i - 1], B[j - 1]), D[i - 1][j] + 1, D[i][j - 1] + 1)
  const par = new Array(n).fill(null)
  for (let i = n, j = m; i && j;) {
    const d = D[i][j], c = custo(A[i - 1], B[j - 1])
    if (Math.abs(d - D[i - 1][j - 1] - c) < 1e-4) { if (c < 1) par[i - 1] = ouvidas[j - 1]; i--; j-- }
    else if (Math.abs(d - D[i - 1][j] - 1) < 1e-4) i--
    else j--
  }
  const saida = roteiro.map((t, i) => par[i] ? { t, a: par[i].a, b: par[i].b } : { t })
  for (let i = 0; i < n; i++) if (saida[i].a == null) {
    let k = i; while (k < n && saida[k].a == null) k++
    const ini = i ? saida[i - 1].b : 0, fim = Math.max(ini, k < n ? saida[k].a : duracao), passo = (fim - ini) / (k - i)
    for (let q = i; q < k; q++) saida[q].a = ini + (q - i) * passo, saida[q].b = ini + (q - i + 1) * passo
    i = k
  }
  return saida
}

const estimadas = lista => {
  let t = .15
  return lista.map(p => {
    const d = (.12 + .045 * p.length) * 1.12, a = t
    t += d + (/[.!?…]$/.test(p) ? .5 : /[,;:]$/.test(p) ? .12 : 0)
    return { t: p, a, b: a + d }
  })
}
/** Linha do tempo inteira do projeto: palavras com tempo, cenas com começo e fim, duração. */
export function linhaDoTempo(p) {
  const cenas = p.cenas || [], texto = cenas.length ? cenas.map(c => c.texto).join(' ') : p.historia?.texto
  const lista = separa(texto), voz = p.voz?.ouvidas?.length ? p.voz : null
  const palavras = voz ? alinha(lista, voz.ouvidas, voz.duracao) : estimadas(lista)
  const duracao = Math.max(voz?.duracao || 0, (palavras.at(-1)?.b || 1) + .5)
  let i = 0
  const inicio = cenas.map((c, k) => {
    const primeira = palavras[i]; i += separa(c.texto).length
    return k ? primeira?.a ?? duracao : 0
  })
  return { palavras, duracao, comVoz: !!voz, cenas: cenas.map((c, k) => ({ a: inicio[k], b: Math.max(inicio[k] + 1 / 24, inicio[k + 1] ?? duracao) })) }
}

const GRUDA = /^(o|a|os|as|um|uma|de|do|da|dos|das|e|em|no|na|nos|nas|que|com|por|pra|para|ao|à|se|seu|sua|não)$/i
/** Legenda: até `max` palavras por vez, quebrando em pontuação. Artigo e preposição não ficam sozinhos no fim. */
export function legendas(palavras, max = 3, letras = 17) {
  const saida = []
  let g = []
  const fecha = () => { if (g.length) saida.push({ t: g.map(p => p.t).join(' '), a: g[0].a, b: g.at(-1).b }); g = [] }
  palavras.forEach((p, i) => {
    if (g.length >= max || g.length && [...g, p].map(q => q.t).join(' ').length > letras) fecha()
    else if (g.length === max - 1 && max > 1 && GRUDA.test(p.t) && i < palavras.length - 1) fecha()
    g.push(p)
    if (/[.!?…,;:]$/.test(p.t)) fecha()
  })
  fecha()
  saida.forEach((l, i) => { l.a = Math.max(saida[i - 1]?.b ?? 0, Math.min(l.a, l.b - .3)); const prox = saida[i + 1]; l.b = prox && prox.a - l.b < .5 ? prox.a : l.b + .15 })
  return saida
}

const FORTE = /\b(nunca|ningu[eé]m|morr\w*|mort\w*|guerra|explod\w*|ca[ií]u|cortou|roub\w*|venceu|perdeu|imposs\w*|absurd\w*|louc\w*|medo|sumiu|de repente|pior|maior|milh[õo]es|mil|fogo|sozinh\w*|proibi\w*|pres[oa]|fugi\w*|matar|matou|errado)\b/gi
const VIRADA = /\b(s[óo] que|mas|por[ée]m|at[ée] que|de repente|foi a[ií])\b/i
/** Como cada trecho é dito: velocidade, altura da voz (semitons) e volume (dB). */
export const TONS = {
  normal:   { nome: 'Normal',   ritmo: 1,    altura: 0,    volume: 0 },
  calmo:    { nome: 'Calmo',    ritmo: .93,  altura: -.3,  volume: -.5 },
  animado:  { nome: 'Animado',  ritmo: 1.05, altura: .8,   volume: 1 },
  tenso:    { nome: 'Tenso',    ritmo: 1.07, altura: .4,   volume: .8 },
  segredo:  { nome: 'Segredo',  ritmo: .88,  altura: -.8,  volume: -2.5 },
  surpresa: { nome: 'Surpresa', ritmo: .94,  altura: 1.1,  volume: 1.2 },
  grave:    { nome: 'Grave',    ritmo: .9,   altura: -1,   volume: 0 },
}
/** Tom e pausa de cada cena. O que não foi marcado sai do texto: respiro antes da virada e antes do final. */
export function direcao(cenas) {
  const fim = cenas.length - 1, vira = c => VIRADA.test(c.texto)
  return cenas.map((c, i) => {
    const t = c.texto.trim(), base = /…$|\.\.\.$/.test(t) ? .8 : /[?!]$/.test(t) ? .65 : /\.$/.test(t) ? .5 : /[,;:]$/.test(t) ? .28 : 0
    const tom = c.tom || (i === fim ? 'grave' : vira(c) ? 'segredo' : /\?$/.test(t) ? 'surpresa' : (t.match(FORTE)?.length || 0) > 1 ? 'tenso' : 'normal')
    return { tom, pausa: c.pausa ?? (base && i < fim ? base + (i + 1 === fim || vira(cenas[i + 1]) ? .35 : 0) : 0) }
  })
}
/** A onda da história: tensão de 0 a 1 por frase. É uma heurística de texto, serve para comparar roteiros. */
export function onda(texto) {
  const F = frases(texto)
  return F.map((f, i) => {
    const n = separa(f).length
    let v = .22 + (f.match(FORTE)?.length || 0) * .16 + (/\d/.test(f) ? .1 : 0) + (/[!?]/.test(f) ? .15 : 0) + (n <= 5 ? .14 : n > 16 ? -.1 : 0)
    if (VIRADA.test(f)) v += .28
    if (i === 0) v += .15
    if (i === F.length - 1) v += .12
    return { frase: f, palavras: n, tensao: Math.min(1, Math.max(.05, v)), virada: VIRADA.test(f) }
  })
}
/** As partes que toda história da casa precisa ter. */
export function confereRoteiro(texto) {
  const F = frases(texto), n = separa(texto).length, v = F.findIndex((f, i) => i && VIRADA.test(f))
  return [
    { ok: n >= 100 && n <= 160, t: `${n} palavras. O ideal é de 110 a 150, cerca de 1 minuto`, dica: n > 160 ? 'Corte o que não vira imagem.' : 'Conte com mais calma: diga como foi, quem viu, o que sentiram.' },
    { ok: F.length > 0 && separa(F[0]).length <= 16, t: 'Absurdo logo na primeira frase, curta', dica: 'Comece pela imagem estranha, sem contexto. Até 16 palavras.' },
    { ok: /\b(1[0-9]{3}|20\d\d)\b/.test(F.slice(0, 4).join(' ')), t: 'Ano logo no começo', dica: 'Diga onde e quando nas primeiras frases.' },
    { ok: v > 0 && v / F.length >= .25 && v / F.length <= .85, t: 'Virada no meio: "só que..."', dica: 'A virada funciona melhor depois que o problema cresceu.' },
    { ok: F.length > 4 && separa(F.at(-1)).length <= 18, t: 'Final surpresa, em uma frase curta', dica: 'O vídeo acaba nela. Nada de pedir inscrição.' },
  ]
}
