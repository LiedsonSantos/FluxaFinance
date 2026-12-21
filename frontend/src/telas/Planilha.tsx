import { useCallback, useEffect, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { MagicWand01Icon } from '@hugeicons/core-free-icons'
import { GlassActionButton, GlassButton } from '@/components/liquid-glass'
import { toast } from '@/components/liquid-glass/glass-toast'
import type { TelaProps } from '../App'
import { Janela } from '../Janela'
import { Operacoes } from '../Operacoes'
import { api, faltaDosFixos, nomeMes, type Distribuicao, type Proposta } from '../lib/api'
import { avisar } from '../lib/avisos'
import { daApi, paraApi, porcento, reais, type Centavos } from '../lib/dinheiro'
import { CampoDinheiro, EntradaDinheiro, Marca, NEUTRO, PRINCIPAL, SECUNDARIO, TituloTela, Vazio } from '../ui'

/** Quanto tempo o botão fica em "Salvo" antes de voltar ao normal. */
const SALVO = 1800

/** Centavos por categoria; null marca um texto que não é um valor válido. */
type Valores = Record<number, Centavos | null>

export function Planilha({ dados, recarregar, ir }: TelaProps) {
  const mes = dados.meses.at(-1)!.mes
  const [operacoes, setOperacoes] = useState<Distribuicao[]>([])
  const [editando, setEditando] = useState<Distribuicao | null>(null)
  const [disponivel, setDisponivel] = useState<Centavos | null>(0)
  const [valores, setValores] = useState<Valores>({})
  const [sugestao, setSugestao] = useState<{ proposta: Proposta; antes: Valores } | null>(null)
  const [erro, setErro] = useState('')
  // Salvar esvazia a planilha, e um botão desabilitado não mostra o efeito de sucesso: ele só desabilita depois.
  const [salvando, setSalvando] = useState(false)

  const carregarOperacoes = useCallback(
    () => api<Distribuicao[]>(`/distribuicoes?mes=${mes}`).then(setOperacoes, (e: Error) => setErro(e.message)),
    [mes],
  )
  useEffect(() => void carregarOperacoes(), [carregarOperacoes])

  // O Saldo livre não se preenche: o servidor põe nele o que sobrar.
  const livre = dados.categorias.find((c) => c.tipo === 'SALDO_LIVRE')
  const ativas = dados.categorias.filter((c) => !c.metaConcluidaEm && c !== livre)
  // Itens cuja categoria já foi encerrada continuam na distribuição, com o valor travado.
  const encerradas = (editando?.itens ?? []).filter((i) => i.categoriaIdHistorico !== livre?.id && !ativas.some((c) => c.id === i.categoriaIdHistorico))
  const linhas = [
    ...ativas.map((c) => ({ id: c.id, nome: c.nome, tipo: c.tipo, fixo: c.custoFixo, travada: false })),
    ...encerradas.map((i) => ({ id: i.categoriaIdHistorico, nome: i.categoriaNome, tipo: null, fixo: false, travada: true })),
  ]
  // A planilha começa zerada: os valores vêm de quem digita ou do botão de sugestão. O que falta nos custos fixos só vira nota.
  const fixos = editando ? {} : faltaDosFixos(ativas, dados.meses.at(-1)!)
  const valorDe = (id: number) => (valores[id] === undefined ? 0 : valores[id])
  const total = linhas.reduce((s, l) => s + (valorDe(l.id) ?? 0), 0)
  const invalido = disponivel === null || linhas.some((l) => valorDe(l.id) === null)
  const resto = (disponivel ?? 0) - total

  // A explicação só vale para o que foi sugerido: some de uma linha alterada à mão, e de todas quando muda o valor a distribuir.
  const proposta = sugestao && daApi(sugestao.proposta.valorDisponivel) === disponivel ? sugestao.proposta : null
  const motivoDe = (id: number) => {
    const item = proposta?.itens.find((i) => i.categoriaId === id)
    return item && daApi(item.valorSugerido) === valorDe(id) ? item.justificativa : undefined
  }

  const limpar = () => {
    setEditando(null)
    setDisponivel(0)
    setValores({})
    setSugestao(null)
    setErro('')
  }
  const editar = (d: Distribuicao) => {
    const atuais: Record<number, Centavos> = {}
    for (const i of d.itens) atuais[i.categoriaIdHistorico] = (atuais[i.categoriaIdHistorico] ?? 0) + daApi(i.valorAtribuido)
    limpar()
    setEditando(d)
    setDisponivel(daApi(d.valorDisponivel))
    setValores(atuais)
    scrollTo({ top: 0, behavior: 'smooth' })
  }
  const sugerir = async () => {
    setErro('')
    try {
      const proposta = await api<Proposta>('/planejamento/proposta', 'POST', { valorDisponivel: paraApi(disponivel!) })
      setSugestao({ proposta, antes: sugestao?.antes ?? valores })
      setValores(Object.fromEntries(proposta.itens.map((i) => [i.categoriaId, daApi(i.valorSugerido)])))
    } catch (e) {
      setErro((e as Error).message)
    }
  }
  const atualizarTudo = () => Promise.all([recarregar(), carregarOperacoes()])
  const desfazer = async (id: number) => {
    try {
      await api(`/distribuicoes/${id}/cancelar`, 'POST')
      avisar('Distribuição desfeita', { description: 'O valor saiu dos cofres.' })
      await atualizarTudo()
    } catch (e) {
      toast.error('Não foi possível desfazer', { description: (e as Error).message })
    }
  }
  const confirmar = async () => {
    setErro('')
    setSalvando(true)
    try {
      await salvar()
      setTimeout(() => setSalvando(false), SALVO)
    } catch (e) {
      setSalvando(false)
      throw e
    }
  }
  const salvar = async () => {
    const corpo = {
      valorDisponivel: paraApi(disponivel!),
      itens: linhas.filter((l) => valorDe(l.id)).map((l) => ({ categoriaId: l.id, valorAtribuido: paraApi(valorDe(l.id)!) })),
    }
    const description = `${reais(total)} destinados às categorias.${resto ? ` ${reais(resto)} no Saldo livre.` : ''}`
    const nova = editando ? null : await api<Distribuicao>('/distribuicoes', 'POST', corpo)
    if (editando) await api(`/distribuicoes/${editando.id}`, 'PUT', corpo)
    // Primeiro a lista em dia, depois o aviso: ninguém clica em "Desfazer" numa linha que ainda vai mudar de lugar.
    await atualizarTudo()
    limpar()
    if (nova) avisar('Distribuição confirmada', { description, action: { label: 'Desfazer', onAction: () => desfazer(nova.id) } })
    else avisar('Distribuição atualizada', { description })
  }

  return (
    <>
      <TituloTela>{editando ? `Editar distribuição ${editando.id}` : 'Distribuir um valor'}</TituloTela>
      <section className="painel"><Janela volta />
        {linhas.length === 0 ? (
          <Vazio titulo="Você ainda não tem categorias para receber o dinheiro.">
            <GlassButton material="tinted" className={PRINCIPAL} onClick={() => ir('cofres')}>Criar categorias</GlassButton>
          </Vazio>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-full sm:w-64">
                <CampoDinheiro rotulo="Quanto você quer distribuir?" valor={disponivel} aoMudar={setDisponivel} />
              </div>
              {!editando && (
                <GlassButton size="lg" material="tinted" className={SECUNDARIO} disabled={!disponivel} iconPosition="start" icon={<HugeiconsIcon icon={MagicWand01Icon} />} onClick={() => void sugerir()}>
                  Sugerir divisão
                </GlassButton>
              )}
              {sugestao && (
                <GlassButton size="lg" material="tinted" className={NEUTRO} onClick={() => { setValores(sugestao.antes); setSugestao(null) }}>
                  Ignorar sugestão
                </GlassButton>
              )}
            </div>
            {sugestao && (!proposta || !daApi(proposta.totalSugerido)) && (
              <p role="status" className="mt-4 text-[15px]">{proposta ? 'Os planos do mês já estão completos.' : 'O valor mudou. Sugira de novo.'}</p>
            )}
            {proposta && (
              <details className="mt-2 text-[15px]">
                <summary className="cursor-pointer font-medium">Como a sugestão foi feita</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-apoio">{proposta.criterios.map((c) => <li key={c}>{c}</li>)}</ul>
              </details>
            )}
            <table className="tabela mt-6">
              <thead><tr><th>Categoria</th><th className="valor max-sm:hidden">Parte</th><th className="valor">Valor</th></tr></thead>
              <tbody>
                {linhas.map((l) => {
                  const nota = l.travada ? 'Categoria encerrada: este valor não muda.' : motivoDe(l.id)
                    ?? (fixos[l.id] === undefined ? undefined : fixos[l.id] ? 'Custo fixo' : 'Custo fixo, já destinado')
                  const valor = valorDe(l.id)
                  return (
                    <tr key={l.id}>
                      <td>
                        <span className="flex items-center gap-2"><Marca tipo={l.tipo} fixo={l.fixo} />{l.nome}</span>
                        {nota && <p className="mt-0.5 pl-[18px] text-[13px] text-apoio">{nota}</p>}
                      </td>
                      <td className="valor max-sm:hidden">{porcento(valor ?? 0, disponivel ?? 0)}</td>
                      <td className="valor">
                        <div className="flex justify-end">
                          <EntradaDinheiro disabled={l.travada} aria-label={`Valor para ${l.nome}`} valor={valor} aoMudar={(c) => setValores((v) => ({ ...v, [l.id]: c }))} />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-linha pt-4">
              <div aria-live="polite">
                <p className="text-lg font-semibold">{reais(total)} destinados</p>
                <p className={(resto < 0 && disponivel !== 0) || invalido ? 'font-medium text-erro' : 'text-apoio'}>
                  {invalido ? 'Corrija os valores marcados.' : resto < 0 && disponivel === 0 ? 'Informe quanto você quer distribuir.' : resto < 0 ? `Passou ${reais(-resto)} do valor disponível.` : `${reais(resto)} vão para o Saldo livre`}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {editando && <GlassButton size="lg" material="tinted" className={NEUTRO} onClick={limpar}>Descartar edição</GlassButton>}
                <GlassActionButton
                  size="lg" material="tinted" className={PRINCIPAL} disabled={!salvando && (invalido || total === 0 || resto < 0)} resetAfter={SALVO}
                  pendingLabel="Salvando" successLabel="Salvo" onAction={confirmar} onActionError={(e) => setErro((e as Error).message)}
                >
                  {editando ? 'Salvar alterações' : 'Confirmar'}
                </GlassActionButton>
              </div>
            </div>
          </>
        )}
        {erro && <p role="alert" className="mt-3 font-medium text-erro">{erro}</p>}
      </section>
      <section className="painel"><Janela volta />
        <h2 className="titulo mb-2">Distribuições de {nomeMes(mes).toLowerCase()}</h2>
        <Operacoes operacoes={operacoes} aoEditar={editar} aoMudar={async () => { limpar(); await atualizarTudo() }} />
      </section>
    </>
  )
}
