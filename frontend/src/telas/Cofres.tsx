import { useCallback, useEffect, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowDataTransferHorizontalIcon, ChartIncreaseIcon, Clock01Icon, Delete02Icon, MoreHorizontalIcon, PencilEdit02Icon, PlusSignIcon, RefreshIcon, ShoppingBag01Icon, WaterfallDown01Icon } from '@hugeicons/core-free-icons'
import { GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassCard } from '@/components/liquid-glass'
import { GlassDropdownMenu, GlassDropdownMenuContent, GlassDropdownMenuItem, GlassDropdownMenuTrigger } from '@/components/liquid-glass/glass-dropdown-menu'
import type { TelaProps } from '../App'
import { Janela } from '../Janela'
import { Movimentos } from '../Operacoes'
import { api, dataCurta, nomeMes, type Categoria, type Movimentacao } from '../lib/api'
import { avisar } from '../lib/avisos'
import { daApi, forcaDoValor, reais } from '../lib/dinheiro'
import { Dialogo, Marca, Valor, NEUTRO, PRINCIPAL, SECUNDARIO, TituloTela, Vazio, Vidro, VIDRO } from '../ui'
import { AtualizarSaldo, ExcluirCategoria, FormularioCategoria, FormularioMovimento, FormularioRendimento, percentual } from './FormulariosCofre'

type Acao = 'nova' | 'editar' | 'retirar' | 'transferir' | 'zerar' | 'excluir' | 'saldo' | 'rendimento'

/** O destaque é o saldo atual: o destinado do mês não conta o que veio de transferência entre cofres. A saída é do cofre, e aparece só nele. O que a categoria não tem, o card não mostra. */
function Conteudo({ categoria: c, destinado, mes }: { categoria: Categoria; destinado: number; mes: string }) {
  const saldo = daApi(c.saldoCofre)
  const linhas: [string, string][] = []
  if (c.valorPlanejado) linhas.push([c.custoFixo ? 'Valor fixo' : 'Plano', reais(daApi(c.valorPlanejado))])
  linhas.push([`Destinado em ${nomeMes(mes).split(' ')[0].toLowerCase()}`, reais(destinado)])
  if (c.valorMeta !== null) linhas.push(['Meta', reais(daApi(c.valorMeta))])
  if (c.metaConcluidaEm) linhas.push(['Concluída em', dataCurta(c.metaConcluidaEm)])
  else if (c.metaAtingidaEm) linhas.push(['Alcançada em', dataCurta(c.metaAtingidaEm)])
  else if (c.valorMeta !== null) {
    linhas.push(['Falta', reais(Math.max(0, daApi(c.valorMeta) - saldo))])
    if (c.prazoMeta) linhas.push(['Prazo', dataCurta(c.prazoMeta)])
  }
  return (
    <>
      <h2 className="flex items-center gap-2 pr-10 font-semibold"><Marca tipo={c.tipo} fixo={c.custoFixo} /><span className="truncate">{c.nome}</span></h2>
      <p className="mt-3 text-[13px]">Saldo atual</p>
      <p className="grande truncate text-[1.75rem] leading-tight">{reais(saldo)}</p>
      <dl className="mt-3 space-y-1.5 border-t border-linha pt-3 text-[13px]">
        {linhas.map(([rotulo, valor]) => (
          <div key={rotulo} className="flex justify-between gap-3"><dt>{rotulo}</dt><dd className="numeros truncate font-semibold">{valor}</dd></div>
        ))}
      </dl>
    </>
  )
}

const item = (acao: Acao, nome: string, icone: typeof Delete02Icon, escolher: (acao: Acao) => void, disabled = false) => (
  <GlassDropdownMenuItem key={acao} disabled={disabled} onSelect={() => escolher(acao)}><HugeiconsIcon icon={icone} className="size-4.5" />{nome}</GlassDropdownMenuItem>
)

/** As ações da categoria e as do cofre ficam separadas, como no PRD. O Saldo livre só tem as do cofre: a categoria é mantida pelo servidor. São listas, e não componentes, porque o menu de vidro numera os filhos diretos para eles entrarem em sequência. */
const acoesDaCategoria = (c: Categoria, escolher: (acao: Acao) => void) => [
  item('editar', 'Editar categoria', PencilEdit02Icon, escolher, Boolean(c.metaConcluidaEm)),
  item('excluir', 'Excluir categoria', Delete02Icon, escolher),
]
const acoesDoCofre = (c: Categoria, temOutras: boolean, escolher: (acao: Acao) => void) => {
  const vazio = !daApi(c.saldoCofre)
  return [
    item('retirar', 'Registrar gasto', ShoppingBag01Icon, escolher, vazio),
    item('transferir', 'Transferir', ArrowDataTransferHorizontalIcon, escolher, vazio || !temOutras),
    // O Saldo livre é dinheiro na conta: não rende.
    ...(c.percentualCdi === null ? [] : [
      item('saldo', 'Corrigir saldo', RefreshIcon, escolher, vazio),
      item('rendimento', 'Rendimento', ChartIncreaseIcon, escolher),
    ]),
    item('zerar', 'Zerar cofre', WaterfallDown01Icon, escolher, vazio),
  ]
}

export function Cofres({ dados, recarregar }: TelaProps) {
  const { categorias } = dados
  const mes = dados.meses.at(-1)!
  const [selecionada, setSelecionada] = useState<number | null>(null)
  const [acao, setAcao] = useState<Acao | null>(null)
  const [menu, setMenu] = useState<number | null>(null)
  // O botão de vidro só existe no card selecionado e no que está sob o mouse ou em foco: um por categoria deixava a troca de aba pesada.
  const [perto, setPerto] = useState<number | null>(null)
  const [movimentos, setMovimentos] = useState<Movimentacao[]>([])
  const [erro, setErro] = useState('')
  const c = categorias.find((x) => x.id === selecionada) ?? categorias[0]
  const cofreId = c?.cofreId
  const outras = categorias.filter((x) => x.id !== c?.id && !x.metaConcluidaEm)
  const saldo = c ? daApi(c.saldoCofre) : 0

  const carregar = useCallback(async () => {
    if (cofreId === undefined) return
    try {
      setMovimentos(await api<Movimentacao[]>(`/cofres/${cofreId}/movimentacoes`))
      setErro('')
    } catch (e) {
      setErro((e as Error).message)
    }
  }, [cofreId])
  useEffect(() => {
    setMovimentos([])
    void carregar()
  }, [carregar])

  const fechar = () => setAcao(null)
  const concluir = async (mensagem: string, description?: string) => {
    avisar(mensagem, { description })
    await Promise.all([recarregar(), carregar()])
  }
  const abrirMenu = (id: number) => {
    setSelecionada(id)
    setMenu(id)
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <TituloTela>Cofres</TituloTela>
        <GlassButton size="lg" className="mb-4" iconPosition="start" icon={<HugeiconsIcon icon={PlusSignIcon} />} onClick={() => setAcao('nova')}>Nova categoria</GlassButton>
      </div>
      {!c ? (
        <section className="painel"><Janela volta />
          <Vazio titulo="Nenhuma categoria ainda.">
            <GlassButton material="tinted" className={PRINCIPAL} onClick={() => setAcao('nova')}>Criar a primeira categoria</GlassButton>
          </Vazio>
        </section>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <ul className="grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2">
            {categorias.map((x) => (
              <li key={x.id} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setPerto(x.id) }} onFocus={() => setPerto(x.id)}>
                <GlassCard tint={0.55} blur={5} optics={VIDRO} className={`h-full rounded-[28px] p-5 ${x.id === c.id ? 'outline-2 outline-tinta' : ''}`}>
                  <Janela volta />
                  <Conteudo categoria={x} mes={mes.mes} destinado={daApi(mes.categorias.find((m) => m.cofreId === x.cofreId)?.destinado ?? 0)} />
                  <button type="button" aria-label={`Ver ${x.nome}`} aria-pressed={x.id === c.id} onClick={() => setSelecionada(x.id)} className="absolute inset-0 rounded-[inherit]" />
                  {x.id === c.id || x.id === perto ? (
                    <GlassDropdownMenu over="center" open={menu === x.id} onOpenChange={(aberto) => (aberto ? abrirMenu(x.id) : setMenu(null))}>
                      <GlassDropdownMenuTrigger aria-label={`Ações de ${x.nome}`} className="absolute! top-4 right-4 h-8! w-8 px-0!"><HugeiconsIcon icon={MoreHorizontalIcon} /></GlassDropdownMenuTrigger>
                      <GlassDropdownMenuContent>
                        <GlassDropdownMenuItem className="lg:hidden" onSelect={() => setTimeout(() => document.getElementById('detalhe')?.scrollIntoView({ behavior: 'smooth' }), 300)}><HugeiconsIcon icon={Clock01Icon} className="size-4.5" />Ver cofre</GlassDropdownMenuItem>
                        {x.tipo === 'SALDO_LIVRE' ? acoesDoCofre(x, categorias.some((o) => o.id !== x.id && !o.metaConcluidaEm), setAcao) : acoesDaCategoria(x, setAcao)}
                      </GlassDropdownMenuContent>
                    </GlassDropdownMenu>
                  ) : (
                    // No celular não há mouse para trazer o botão de vidro antes do toque: os pontos já abrem o menu. Pelo teclado, o foco no card já o traz.
                    <button type="button" tabIndex={-1} aria-label={`Ações de ${x.nome}`} onFocus={(e) => e.stopPropagation()} onClick={() => abrirMenu(x.id)} className="absolute top-4 right-4 grid size-8 place-items-center [&_svg]:size-4"><HugeiconsIcon icon={MoreHorizontalIcon} /></button>
                  )}
                </GlassCard>
              </li>
            ))}
          </ul>

          <section id="detalhe" className="painel scroll-mt-4" aria-label={`Cofre ${c.nome}`}><Janela volta />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="titulo truncate">Cofre {c.nome}</h2>
                <p className="mt-1 grande text-4xl"><Vidro forca={forcaDoValor(saldo, daApi(c.maiorSaldoCofre))}>{reais(saldo)}</Vidro></p>
                {Boolean(c.percentualCdi) && <p className="mt-1 text-[13px] text-apoio">{percentual(c.percentualCdi!)}% do CDI</p>}
              </div>
              <GlassDropdownMenu>
                <GlassButtonGroup aria-label="Cofre" className={NEUTRO}>
                  <GlassDropdownMenuTrigger asChild>
                    <GlassButtonGroupItem aria-label="Mais ações"><HugeiconsIcon icon={MoreHorizontalIcon} /></GlassButtonGroupItem>
                  </GlassDropdownMenuTrigger>
                </GlassButtonGroup>
                <GlassDropdownMenuContent align="end">
                  {acoesDoCofre(c, outras.length > 0, setAcao)}
                </GlassDropdownMenuContent>
              </GlassDropdownMenu>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <GlassButton material="tinted" className={PRINCIPAL} disabled={!saldo} onClick={() => setAcao('retirar')}>Registrar gasto</GlassButton>
              <GlassButton material="tinted" className={SECUNDARIO} disabled={!saldo || !outras.length} onClick={() => setAcao('transferir')}>Transferir</GlassButton>
            </div>
            <h3 className="mt-6 mb-1 font-semibold">Movimentações</h3>
            {erro ? <p role="alert" className="text-erro">{erro}</p> : <Movimentos lista={movimentos} />}
          </section>
        </div>
      )}

      {(acao === 'nova' || (acao === 'editar' && c)) && (
        <FormularioCategoria
          categoria={acao === 'editar' ? c : undefined}
          aoFechar={fechar}
          aoSalvar={async (nova) => {
            if (nova) setSelecionada(nova.id)
            await concluir(nova ? 'Categoria criada' : 'Categoria atualizada')
          }}
        />
      )}
      {c && (acao === 'retirar' || acao === 'transferir') && (
        <FormularioMovimento acao={acao} categoria={c} outras={outras} aoFechar={fechar} aoSalvar={concluir} />
      )}
      {c && acao === 'saldo' && <AtualizarSaldo categoria={c} aoFechar={fechar} aoSalvar={concluir} aoRegistrarGasto={() => setAcao('retirar')} />}
      {c && acao === 'rendimento' && <FormularioRendimento categoria={c} aoFechar={fechar} aoSalvar={concluir} />}
      {c && acao === 'zerar' && (
        <Dialogo
          titulo={`Zerar o cofre ${c.nome}?`}
          descricao={<><Valor>{reais(saldo)}</Valor> sairão do cofre.{c.metaAtingidaEm ? ' A meta será concluída, e a categoria sai da lista em um mês.' : ''}</>}
          acao="Zerar cofre"
          deslize="Deslize para zerar"
          aoFechar={fechar}
          aoEnviar={() => api(`/cofres/${c.cofreId}/zerar`, 'POST', {})}
          aoConcluir={() => concluir('Cofre zerado', `${reais(saldo)} saíram de ${c.nome}.`)}
        />
      )}
      {c && acao === 'excluir' && (
        <ExcluirCategoria
          categoria={c}
          outras={outras}
          aoFechar={fechar}
          aoExcluir={async () => {
            avisar('Categoria excluída', {})
            setSelecionada(null)
            await recarregar()
          }}
        />
      )}
    </>
  )
}
