import { useState } from 'react'
import { api, TIPOS, type Categoria, type Tipo } from '../lib/api'
import { daApi, paraApi, reais, type Centavos } from '../lib/dinheiro'
import { Abre, Campo, CampoData, CampoDinheiro, Chave, Dialogo, Escolha, Valor } from '../ui'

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
      />
      <Abre aberto={mostraMeta}>
        <div className="flex flex-col gap-4">
          <CampoDinheiro rotulo={metaObrigatoria ? 'Meta' : 'Meta (opcional)'} valor={meta} aoMudar={setMeta} disabled={metaFixa} dica={metaFixa ? 'Meta já alcançada.' : undefined} />
          <CampoData rotulo="Definir um prazo" valor={prazo} aoMudar={setPrazo} disabled={metaFixa} />
        </div>
      </Abre>
      {!c && <CampoDinheiro rotulo="Já tem guardado (opcional)" valor={guardado} aoMudar={setGuardado} />}
    </Dialogo>
  )
}

const MOVIMENTOS = {
  retirar: { titulo: 'Registrar gasto', acao: 'Registrar', feito: 'Gasto registrado' },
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
  const passou = (valor ?? 0) > saldo

  const enviar = async () => {
    const corpo = { valor: paraApi(valor!), descricao: descricao.trim() || null }
    if (acao === 'transferir') {
      const cofreDestinoId = outras.find((o) => String(o.id) === destino)!.cofreId
      await api('/cofres/transferencias', 'POST', { ...corpo, cofreOrigemId: c.cofreId, cofreDestinoId })
    } else await api(`/cofres/${c.cofreId}/retiradas`, 'POST', corpo)
  }
  const resumo = () => `${reais(valor!)} de ${c.nome}${acao === 'transferir' ? ` para ${outras.find((o) => String(o.id) === destino)!.nome}` : ''}.`

  return (
    <Dialogo
      titulo={textos.titulo}
      descricao={<>Saldo do cofre {c.nome}: <Valor>{reais(saldo)}</Valor></>}
      acao={textos.acao}
      pode={Boolean(valor) && !passou && (acao !== 'transferir' || destino !== '')}
      aoFechar={aoFechar}
      aoEnviar={enviar}
      aoConcluir={() => aoSalvar(textos.feito, resumo())}
    >
      <CampoDinheiro rotulo="Valor" valor={valor} aoMudar={setValor} forte autoFocus />
      {passou && <p role="alert" className="px-1 text-sm font-medium text-erro">O cofre não tem esse valor.</p>}
      {acao === 'transferir' && <Escolha rotulo="Para" valor={destino} aoMudar={setDestino} opcoes={opcoes(outras)} />}
      <Campo rotulo="Descrição (opcional)" value={descricao} aoMudar={setDescricao} maxLength={250} />
    </Dialogo>
  )
}

/** O saldo do banco corrige o rendimento. Se falta mais do que o cofre rendeu, falta lançar um gasto. */
export function AtualizarSaldo({ categoria: c, aoFechar, aoSalvar, aoRegistrarGasto }: {
  categoria: Categoria; aoFechar: () => void; aoSalvar: (mensagem: string, descricao: string) => Promise<void>; aoRegistrarGasto: () => void
}) {
  const saldo = daApi(c.saldoCofre)
  const [valor, setValor] = useState<Centavos | null>(saldo)
  const diferenca = (valor ?? saldo) - saldo
  const faltaGasto = -diferenca > daApi(c.rendimentoCofre)
  return (
    <Dialogo
      titulo="Corrigir saldo"
      descricao={<>No Fluxa: <Valor>{reais(saldo)}</Valor></>}
      acao="Salvar"
      pode={valor !== null && diferenca !== 0 && !faltaGasto}
      aoFechar={aoFechar}
      aoEnviar={() => api(`/cofres/${c.cofreId}/saldo-banco`, 'POST', { saldo: paraApi(valor!) })}
      aoConcluir={() => aoSalvar('Saldo corrigido', `${c.nome}: ${reais(valor!)}`)}
    >
      <CampoDinheiro rotulo="Saldo no banco" valor={valor} aoMudar={setValor} forte autoFocus />
      {diferenca !== 0 && !faltaGasto && (
        <p className="flex justify-between gap-3 px-1 text-[15px]"><span>Rendimento</span><span><Valor>{diferenca > 0 ? '+' : '−'} {reais(Math.abs(diferenca))}</Valor></span></p>
      )}
      {faltaGasto && (
        <div role="alert" className="px-1 text-sm">
          <p className="font-medium text-erro">Faltam {reais(-diferenca)}, mais do que o cofre rendeu.</p>
          <button type="button" className="mt-2 font-semibold underline underline-offset-4" onClick={aoRegistrarGasto}>Registrar gasto</button>
        </div>
      )}
    </Dialogo>
  )
}

export const percentual = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

export function FormularioRendimento({ categoria: c, aoFechar, aoSalvar }: { categoria: Categoria; aoFechar: () => void; aoSalvar: (mensagem: string, descricao: string) => Promise<void> }) {
  const [texto, setTexto] = useState(percentual(c.percentualCdi ?? 0))
  const valor = /^\d{1,3}(,\d{1,2})?$/.test(texto.trim()) ? Number(texto.trim().replace(',', '.')) : null
  const vale = valor !== null && valor <= 200
  return (
    <Dialogo
      titulo="Rendimento" acao="Salvar" pode={vale} aoFechar={aoFechar}
      aoEnviar={() => api(`/cofres/${c.cofreId}/rendimento`, 'PUT', { percentualCdi: valor })}
      aoConcluir={() => aoSalvar('Rendimento atualizado', valor ? `${c.nome}: ${percentual(valor)}% do CDI` : `${c.nome} não rende.`)}
    >
      <Campo rotulo="% do CDI" inputClassName="numeros font-semibold" value={texto} aoMudar={setTexto} inputMode="decimal" maxLength={6} autoFocus />
      {!vale && <p className="px-1 text-[13px] text-erro">Use um número de 0 a 200.</p>}
    </Dialogo>
  )
}

export function ExcluirCategoria({ categoria: c, outras, aoFechar, aoExcluir }: { categoria: Categoria; outras: Categoria[]; aoFechar: () => void; aoExcluir: () => Promise<void> }) {
  const [destino, setDestino] = useState('')
  const saldo = daApi(c.saldoCofre)
  const descricao = !saldo
    ? 'O histórico continua guardado.'
    : outras.length
      ? <>O cofre tem <Valor>{reais(saldo)}</Valor>. Escolha para onde esse valor vai.</>
      : <>O cofre tem <Valor>{reais(saldo)}</Valor>. Zere o cofre ou crie outra categoria para receber o valor.</>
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
