import { useState } from 'react'
import { api, TIPOS, type Categoria, type Tipo } from '../lib/api'
import { daApi, paraApi, reais, type Centavos } from '../lib/dinheiro'
import { Abre, Campo, CampoData, CampoDinheiro, Chave, Dialogo, Escolha } from '../ui'

const opcoes = (categorias: Categoria[]) => categorias.map((c) => ({ valor: String(c.id), nome: c.nome }))
const centavos = (v: number | null | undefined) => (v ? daApi(v) : 0)

export function FormularioCategoria({ categoria: c, aoFechar, aoSalvar }: { categoria?: Categoria; aoFechar: () => void; aoSalvar: (nova?: Categoria) => Promise<void> }) {
  const [nome, setNome] = useState(c?.nome ?? '')
  const [tipo, setTipo] = useState<Tipo>(c?.tipo ?? 'DESPESA')
  const [plano, setPlano] = useState<Centavos | null>(centavos(c?.valorPlanejado))
  const [fixo, setFixo] = useState(c?.custoFixo ?? false)
  const [meta, setMeta] = useState<Centavos | null>(centavos(c?.valorMeta))
  const [prazo, setPrazo] = useState(c?.prazoMeta ?? '')
  const [guardado, setGuardado] = useState<Centavos | null>(0)
  const custoFixo = fixo && tipo === 'DESPESA'
  const metaFixa = Boolean(c?.metaAtingidaEm)
  const mostraMeta = tipo !== 'DESPESA' || Boolean(c?.valorMeta)
  const metaObrigatoria = tipo === 'OBJETIVO' || Boolean(c?.valorMeta) || prazo !== ''
  const metaValida = !mostraMeta || (meta !== null && (!metaObrigatoria || meta > 0))

  const enviar = async () => {
    const base = { nome, tipo, valorPlanejado: plano ? paraApi(plano) : null, custoFixo }
    const novaMeta = mostraMeta && meta ? { valorMeta: paraApi(meta), prazoMeta: prazo || null } : null
    if (!c) return aoSalvar(await api<Categoria>('/categorias', 'POST', { ...base, ...novaMeta, valorJaAcumulado: guardado ? paraApi(guardado) : null }))
    const metaMudou = meta !== centavos(c.valorMeta) || prazo !== (c.prazoMeta ?? '')
    if (novaMeta && metaMudou && !metaFixa) await api(`/categorias/${c.id}/meta`, 'PUT', novaMeta)
    await api(`/categorias/${c.id}`, 'PUT', base)
    await aoSalvar()
  }

  return (
    <Dialogo titulo={c ? 'Editar categoria' : 'Nova categoria'} acao={c ? 'Salvar' : 'Criar'} pode={nome.trim() !== '' && plano !== null && (!custoFixo || plano > 0) && guardado !== null && metaValida} aoFechar={aoFechar} aoEnviar={enviar}>
      <Campo rotulo="Nome" value={nome} aoMudar={setNome} maxLength={80} required autoFocus />
      <Escolha rotulo="Tipo" valor={tipo} aoMudar={(v) => setTipo(v as Tipo)} opcoes={TIPOS} />
      <Abre aberto={tipo === 'DESPESA'}><Chave rotulo="Custo fixo" ligada={fixo} aoMudar={setFixo} /></Abre>
      <CampoDinheiro
        rotulo={custoFixo ? 'Valor por mês' : 'Plano por mês (opcional)'} valor={plano} aoMudar={setPlano}
        dica={custoFixo ? 'Já entra em cada nova distribuição. Se o valor mudar, é só editar aqui.' : 'Usado nas sugestões e para comparar com o que foi destinado.'}
      />
      <Abre aberto={mostraMeta}>
        <div className="flex flex-col gap-4">
          <CampoDinheiro rotulo={metaObrigatoria ? 'Meta' : 'Meta (opcional)'} valor={meta} aoMudar={setMeta} disabled={metaFixa} dica={metaFixa ? 'A meta já foi alcançada e não muda mais.' : undefined} />
          <CampoData rotulo="Definir um prazo" valor={prazo} aoMudar={setPrazo} disabled={metaFixa} />
        </div>
      </Abre>
      {!c && <CampoDinheiro rotulo="Já tem guardado (opcional)" valor={guardado} aoMudar={setGuardado} />}
    </Dialogo>
  )
}

const MOVIMENTOS = {
  retirar: { titulo: 'Registrar gasto', acao: 'Registrar', feito: 'Gasto registrado' },
  guardar: { titulo: 'Guardar no cofre', acao: 'Guardar', feito: 'Valor guardado' },
  transferir: { titulo: 'Transferir para outro cofre', acao: 'Transferir', feito: 'Transferência concluída' },
}

export function FormularioMovimento({ acao, categoria: c, outras, aoFechar, aoSalvar }: {
  acao: keyof typeof MOVIMENTOS; categoria: Categoria; outras: Categoria[]; aoFechar: () => void; aoSalvar: (mensagem: string, descricao: string) => Promise<void>
}) {
  const textos = MOVIMENTOS[acao]
  // O gasto de um custo fixo costuma ser o próprio valor dele.
  const [valor, setValor] = useState<Centavos | null>(acao === 'retirar' && c.custoFixo ? Math.min(centavos(c.valorPlanejado), daApi(c.saldoCofre)) : 0)
  const [descricao, setDescricao] = useState('')
  const [destino, setDestino] = useState('')
  const saldo = daApi(c.saldoCofre)
  const passou = acao !== 'guardar' && (valor ?? 0) > saldo

  const enviar = async () => {
    const corpo = { valor: paraApi(valor!), descricao: descricao.trim() || null }
    if (acao === 'transferir') {
      const cofreDestinoId = outras.find((o) => String(o.id) === destino)!.cofreId
      await api('/cofres/transferencias', 'POST', { ...corpo, cofreOrigemId: c.cofreId, cofreDestinoId })
    } else await api(`/cofres/${c.cofreId}/${acao === 'retirar' ? 'retiradas' : 'entradas'}`, 'POST', corpo)
  }
  const resumo = () => `${reais(valor!)} ${acao === 'guardar' ? 'em' : 'de'} ${c.nome}${acao === 'transferir' ? ` para ${outras.find((o) => String(o.id) === destino)!.nome}` : ''}.`

  return (
    <Dialogo
      titulo={textos.titulo}
      descricao={`${c.nome} tem ${reais(saldo)}.${acao === 'guardar' ? ' Use para dinheiro que não veio de uma distribuição.' : ''}`}
      acao={textos.acao}
      pode={Boolean(valor) && !passou && (acao !== 'transferir' || destino !== '')}
      aoFechar={aoFechar}
      aoEnviar={enviar}
      aoConcluir={() => aoSalvar(textos.feito, resumo())}
    >
      <CampoDinheiro rotulo="Valor" valor={valor} aoMudar={setValor} autoFocus />
      {passou && <p role="alert" className="px-1 text-sm font-medium text-erro">O cofre não tem esse valor.</p>}
      {acao === 'transferir' && <Escolha rotulo="Para" valor={destino} aoMudar={setDestino} opcoes={opcoes(outras)} />}
      <Campo rotulo="Descrição (opcional)" value={descricao} aoMudar={setDescricao} maxLength={250} />
    </Dialogo>
  )
}

export function ExcluirCategoria({ categoria: c, outras, aoFechar, aoExcluir }: { categoria: Categoria; outras: Categoria[]; aoFechar: () => void; aoExcluir: () => Promise<void> }) {
  const [destino, setDestino] = useState('')
  const saldo = daApi(c.saldoCofre)
  const descricao = !saldo
    ? 'Ela sai da lista, e o histórico é preservado.'
    : outras.length
      ? `O cofre tem ${reais(saldo)}. Escolha para onde esse valor vai.`
      : `O cofre tem ${reais(saldo)} e não há outra categoria para receber o valor. Crie uma ou zere o cofre antes.`
  return (
    <Dialogo
      titulo={`Excluir ${c.nome}?`}
      descricao={descricao}
      acao="Excluir"
      deslize="Deslize para excluir"
      pode={!saldo || destino !== ''}
      aoFechar={aoFechar}
      aoEnviar={() => api(`/categorias/${c.id}`, 'DELETE', saldo ? { categoriaDestinoId: Number(destino) } : {})}
      aoConcluir={aoExcluir}
    >
      {saldo > 0 && outras.length > 0 && <Escolha rotulo="Transferir o saldo para" valor={destino} aoMudar={setDestino} opcoes={opcoes(outras)} />}
    </Dialogo>
  )
}
