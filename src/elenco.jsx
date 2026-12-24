// Personagens e objetos do vídeo, e a biblioteca que vale para os próximos.
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { OBJETOS, desenhaObjeto } from '../nucleo/objetos.js'
import { Pena } from '../nucleo/pena.js'
import { OPCOES } from '../nucleo/personagem.js'
import { pinta } from '../nucleo/tela.js'
import { Campos, Claude, Cor, Desliza, Escolhe, Figura, Fila, Marca, Retrato, Tela, Texto } from './campos.jsx'
import { E, api, chave, muda, poe, tenta, virg } from './estado.js'

const GRADE = 'grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-2'
const guarda = (tipo, id, o) => tenta(async () => { poe({ bib: await api(`biblioteca/${tipo}/${chave(id)}`, 'PUT', o) }); toast.success(`${o.nome} está na biblioteca e entra nos próximos vídeos.`) })
function Descreva({ rotulo, dica, tarefa, titulo }) {
  const [ideia, setIdeia] = useState('')
  return <Fila className="items-end"><Texto className="min-w-55 flex-1" rotulo={rotulo} valor={ideia} ao={setIdeia} dica={dica} /><Claude tarefa={tarefa} titulo={titulo} extra={{ assunto: ideia }}>Criar com o Claude</Claude></Fila>
}

export function Elenco() {
  const { elenco } = E.P, id = E.editando, f = elenco[id], m = k => v => muda('elenco', p => { p.elenco[id][k] = v })
  const duplica = () => { const k = chave(f.nome) + '-' + Date.now().toString(36).slice(-3); muda('elenco', p => { p.elenco[k] = { ...f, nome: f.nome + ' 2' } }); poe({ editando: k, quemSel: k }) }
  const tira = () => { muda('elenco', p => { delete p.elenco[id] }); poe({ editando: null, quemSel: Object.keys(elenco)[0] }) }
  return <>
    <div className={GRADE}>{Object.entries(elenco).map(([k, x]) => <Figura key={k} ativo={k === id} onClick={() => poe({ editando: id === k ? null : k, quemSel: k })}><Retrato quem={k} w={150} h={180} />{x.nome}</Figura>)}</div>
    {f && <div className="grid gap-6 rounded-lg border p-4 @xl:grid-cols-[200px_minmax(0,1fr)]">
      <Retrato quem={id} w={260} h={320} op={{ vira: .3 }} className="w-full max-w-50 self-start rounded-md bg-muted" />
      <div className="grid content-start gap-4">
        <Texto rotulo="Nome" valor={f.nome} ao={m('nome')} />
        <Campos>
          {[['Cabeça', 'cabeca'], ['Cabelo', 'cabelo'], ['Chapéu', 'chapeu'], ['Barba', 'barba'], ['Roupa', 'roupa']].map(([n, k]) => <Escolhe key={k} rotulo={n} valor={f[k]} ops={OPCOES[k]} ao={m(k)} />)}
          <Desliza rotulo="Altura" valor={f.altura} min={.6} max={1.2} passo={.02} mostra={v => virg(v, 2) + '×'} ao={m('altura')} />
        </Campos>
        <Fila className="items-end gap-4">{[['Pele', 'pele'], ['Cabelo', 'corCabelo'], ['Chapéu', 'corChapeu'], ['Roupa', 'cor'], ['Detalhe', 'cor2']].map(([n, k]) => <Cor key={k} rotulo={n} valor={f[k]} ao={m(k)} />)}<Marca rotulo="Óculos" valor={f.oculos} ao={m('oculos')} /></Fila>
        <Fila><Button onClick={guarda('personagens', id, f)}>Guardar na biblioteca</Button><Button variant="outline" onClick={duplica}>Duplicar</Button><Button variant="destructive" disabled={Object.keys(elenco).length < 2} onClick={tira}>Tirar deste vídeo</Button></Fila>
      </div>
    </div>}
    <Descreva rotulo="Descreva um personagem novo" dica="um padeiro alto e desconfiado" tarefa="personagem" titulo="Criar personagem" />
  </>
}

const ObjetoTela = ({ o }) => <Tela w={180} h={216} chave={JSON.stringify(o)} className="w-full" desenha={(g, W, H) => {
  const ops = [], a = E.V.estilo.luz * Math.PI / 180, e = { ...E.V.estilo, lx: Math.cos(a), ly: Math.sin(a) }
  const alto = Math.max(1, ...(o.formas || []).map(f => f.tipo === 'elipse' ? f.y + f.ry : f.tipo === 'caixa' ? f.y + f.a : Math.max(...f.pontos.filter((_, i) => i % 2)))), k = Math.min(W * .86 / Math.max(.6, o.largura || 1), H * .84 / alto)
  desenhaObjeto(new Pena(ops, e, [k, 0, 0, -k, W / 2, H * .92]), o, 0); pinta(g, { cab: { lx: e.lx, ly: -e.ly }, camadas: [{ b: 0, ops }], textos: [] }, W, H)
}} />
export function Objetos() {
  return <>
    <div className={GRADE}>
      {Object.entries(E.P.objetos).map(([k, o]) => <Figura key={k} title="Guardar na biblioteca" onClick={guarda('objetos', k, o)}><ObjetoTela o={o} />{o.nome}</Figura>)}
      {Object.entries(OBJETOS).map(([k, o]) => <div key={k} className="grid gap-1 p-1.5 pb-2 text-center text-sm"><ObjetoTela o={o} />{o.nome}</div>)}
    </div>
    <Descreva rotulo="Descreva um objeto novo" dica="um elevador antigo de madeira" tarefa="objeto" titulo="Criar objeto" />
  </>
}
