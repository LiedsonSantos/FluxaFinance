import { useCallback, useEffect, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowDataTransferHorizontalIcon, Clock01Icon, Delete02Icon, MoreHorizontalIcon, PencilEdit02Icon, PiggyBankIcon, PlusSignIcon, ShoppingBag01Icon, WaterfallDown01Icon } from '@hugeicons/core-free-icons'
import { GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassCard } from '@/components/liquid-glass'
import { GlassDropdownMenu, GlassDropdownMenuContent, GlassDropdownMenuItem, GlassDropdownMenuSeparator, GlassDropdownMenuTrigger } from '@/components/liquid-glass/glass-dropdown-menu'
import { toast } from '@/components/liquid-glass/glass-toast'
import type { TelaProps } from '../App'
import { Janela } from '../Janela'
import { Movimentos } from '../Operacoes'
import { api, dataCurta, tipoDe, type Categoria, type Movimentacao } from '../lib/api'
import { daApi, forcaDoValor, nivelDoCofre, porcento, reais } from '../lib/dinheiro'
import { Dialogo, Marca, NEUTRO, PRINCIPAL, SECUNDARIO, TituloTela, Vazio, Vidro, VIDRO } from '../ui'
import { ExcluirCategoria, FormularioCategoria, FormularioMovimento } from './FormulariosCofre'

const LENTE = { ...VIDRO, bendDepth: 0.4, refraction: 1, dark: { ...VIDRO.dark, tint: 0.04 } }

type Acao = 'nova' | 'editar' | 'retirar' | 'guardar' | 'transferir' | 'zerar' | 'excluir'

/** Vaso de vidro com o nível do dinheiro: a assinatura visual do FluxaFinance. O líquido fica atrás, e o vidro o curva de verdade. */
function Vaso({ nivel, cor }: { nivel: number; cor: string }) {
  // Enquanto o líquido sobe ou desce, o vidro relê o que está atrás dele a cada quadro.
  const [anterior, setAnterior] = useState(nivel)
  const mudando = anterior !== nivel
  useEffect(() => {
    if (!mudando) return
    const t = setTimeout(() => setAnterior(nivel), 1300)
    return () => clearTimeout(t)
  }, [mudando, nivel])
  return (
    <span aria-hidden className="relative isolate block h-36 w-full overflow-hidden rounded-[26px] bg-superficie">
      <span className="liquido absolute inset-x-px bottom-px -z-20" style={{ height: nivel ? `${10 + nivel * 78}%` : 0, visibility: nivel || mudando ? 'visible' : 'hidden' }}>
        <span className="absolute inset-x-0 top-0 bottom-0 rounded-t-[50%_14px]" style={{ background: cor }} />
        <span className="absolute inset-x-0 top-0 h-[14px] rounded-[50%] border border-tinta/40" style={{ background: cor }} />
      </span>
      <GlassCard live={mudando} tint={0.04} blur={0} optics={LENTE} className="absolute! inset-0 rounded-[26px]" />
    </span>
  )
}

/** Tudo o que se faz com uma categoria. É uma lista, e não um componente, porque o menu de vidro numera os filhos diretos para eles entrarem em sequência. */
function acoesDe(c: Categoria, temOutras: boolean, escolher: (acao: Acao) => void) {
  const saldo = daApi(c.saldoCofre)
  const concluida = Boolean(c.metaConcluidaEm)
  const item = (acao: Acao, nome: string, icone: typeof Delete02Icon, disabled = false) => (
    <GlassDropdownMenuItem key={acao} disabled={disabled} onSelect={() => escolher(acao)}><HugeiconsIcon icon={icone} className="size-4.5" />{nome}</GlassDropdownMenuItem>
  )
  return [
    item('editar', 'Editar categoria', PencilEdit02Icon, concluida),
    <GlassDropdownMenuSeparator key="dinheiro" />,
    item('retirar', 'Registrar gasto', ShoppingBag01Icon, !saldo),
    item('guardar', 'Guardar', PiggyBankIcon, concluida),
    item('transferir', 'Transferir', ArrowDataTransferHorizontalIcon, !saldo || !temOutras),
    item('zerar', 'Zerar cofre', WaterfallDown01Icon, !saldo),
    <GlassDropdownMenuSeparator key="fim" />,
    item('excluir', 'Excluir categoria', Delete02Icon),
  ]
}

function situacao(c: Categoria) {
  if (c.metaConcluidaEm) return `Meta concluída em ${dataCurta(c.metaConcluidaEm)}`
  if (c.metaAtingidaEm) return 'Meta alcançada'
  if (c.valorMeta !== null) return `${porcento(daApi(c.saldoCofre), daApi(c.valorMeta))} de ${reais(daApi(c.valorMeta))}`
  return c.custoFixo ? 'Custo fixo' : tipoDe(c.tipo)!.nome
}

function detalhes(c: Categoria) {
  const frases = [`${situacao(c)}.`]
  if (c.valorMeta !== null && !c.metaAtingidaEm) frases.push(`Faltam ${reais(Math.max(0, daApi(c.valorMeta) - daApi(c.saldoCofre)))}.`)
  if (c.prazoMeta && !c.metaConcluidaEm) frases.push(`Prazo: ${dataCurta(c.prazoMeta)}.`)
  if (c.valorPlanejado) frases.push(`${c.custoFixo ? 'Valor' : 'Plano'} de ${reais(daApi(c.valorPlanejado))} por mês.`)
  if (c.metaConcluidaEm) frases.push('A categoria sai da lista um mês depois da conclusão; o histórico fica.')
  else if (c.metaAtingidaEm) frases.push('Ao zerar o cofre, a meta é concluída.')
  return frases.join(' ')
}

export function Cofres({ dados, recarregar }: TelaProps) {
  const { categorias } = dados
  const [selecionada, setSelecionada] = useState<number | null>(null)
  const [acao, setAcao] = useState<Acao | null>(null)
  const [menu, setMenu] = useState<number | null>(null)
  // O botão de vidro só existe no bloco selecionado e no que está sob o mouse ou em foco: um por categoria deixava a troca de aba pesada.
  const [perto, setPerto] = useState<number | null>(null)
  const [movimentos, setMovimentos] = useState<Movimentacao[]>([])
  const [erro, setErro] = useState('')
  const c = categorias.find((x) => x.id === selecionada) ?? categorias[0]
  const cofreId = c?.cofreId
  const outras = categorias.filter((x) => x.id !== c?.id && !x.metaConcluidaEm)
  const saldo = c ? daApi(c.saldoCofre) : 0
  const concluida = Boolean(c?.metaConcluidaEm)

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
    toast.success(mensagem, { description })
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
          <Vazio titulo="Cada categoria ganha um cofre.">
            <p className="text-apoio">Crie categorias para suas despesas, objetivos e reservas. O dinheiro que você destinar fica no cofre até ser gasto.</p>
            <GlassButton material="tinted" className={PRINCIPAL} onClick={() => setAcao('nova')}>Criar a primeira categoria</GlassButton>
          </Vazio>
        </section>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <ul className="painel grid grid-cols-2 gap-2 sm:grid-cols-3">
            {categorias.map((x) => {
              const valor = daApi(x.saldoCofre)
              const meta = x.valorMeta === null ? null : daApi(x.valorMeta)
              const maior = daApi(x.maiorSaldoCofre)
              const nivel = nivelDoCofre(valor, meta, maior)
              return (
                <li key={x.id} className="relative rounded-[24px]" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setPerto(x.id) }} onFocus={() => setPerto(x.id)}>
                  <Janela volta />
                  <button
                    type="button" aria-pressed={x.id === c.id} onClick={() => setSelecionada(x.id)}
                    className="w-full rounded-[24px] p-2 pb-3 text-left aria-pressed:bg-campo aria-pressed:shadow-[inset_0_0_0_2px_var(--destaque)]"
                  >
                    <Vaso nivel={nivel} cor={tipoDe(x.tipo)!.cor} />
                    <span className="mt-2 block truncate pr-10 pl-1 font-semibold">{x.nome}</span>
                    <span className="block px-1">{reais(valor)}</span>
                    <span className="block px-1 text-[13px] text-apoio">{meta !== null ? situacao(x) : !valor ? 'Vazio' : valor < maior ? `${porcento(valor, maior)} de ${reais(maior)}` : 'Cheio'}</span>
                  </button>
                  {x.id === c.id || x.id === perto ? (
                    <GlassDropdownMenu over="center" open={menu === x.id} onOpenChange={(aberto) => (aberto ? abrirMenu(x.id) : setMenu(null))}>
                      <GlassDropdownMenuTrigger aria-label={`Ações de ${x.nome}`} className="absolute! top-[158px] right-2 h-8! w-8 px-0!"><HugeiconsIcon icon={MoreHorizontalIcon} /></GlassDropdownMenuTrigger>
                      <GlassDropdownMenuContent>
                        <GlassDropdownMenuItem className="lg:hidden" onSelect={() => setTimeout(() => document.getElementById('detalhe')?.scrollIntoView({ behavior: 'smooth' }), 300)}><HugeiconsIcon icon={Clock01Icon} className="size-4.5" />Ver movimentações</GlassDropdownMenuItem>
                        {acoesDe(x, categorias.some((o) => o.id !== x.id && !o.metaConcluidaEm), setAcao)}
                      </GlassDropdownMenuContent>
                    </GlassDropdownMenu>
                  ) : (
                    // No celular não há mouse para trazer o botão de vidro antes do toque: os pontos já abrem o menu. Pelo teclado, o foco no bloco já o traz.
                    <button type="button" tabIndex={-1} aria-label={`Ações de ${x.nome}`} onFocus={(e) => e.stopPropagation()} onClick={() => abrirMenu(x.id)} className="absolute top-[158px] right-2 grid size-8 place-items-center [&_svg]:size-4"><HugeiconsIcon icon={MoreHorizontalIcon} /></button>
                  )}
                </li>
              )
            })}
          </ul>

          <section id="detalhe" className="painel scroll-mt-4" aria-label={`Cofre ${c.nome}`}><Janela volta />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="titulo flex items-center gap-2"><Marca tipo={c.tipo} /><span className="truncate">{c.nome}</span></h2>
                <p className="mt-1 grande text-4xl"><Vidro forca={forcaDoValor(saldo, daApi(c.maiorSaldoCofre))}>{reais(saldo)}</Vidro></p>
              </div>
              <GlassDropdownMenu>
                <GlassButtonGroup aria-label="Categoria" className={NEUTRO}>
                  <GlassDropdownMenuTrigger asChild>
                    <GlassButtonGroupItem aria-label="Mais ações"><HugeiconsIcon icon={MoreHorizontalIcon} /></GlassButtonGroupItem>
                  </GlassDropdownMenuTrigger>
                </GlassButtonGroup>
                <GlassDropdownMenuContent align="end">
                  {acoesDe(c, outras.length > 0, setAcao)}
                </GlassDropdownMenuContent>
              </GlassDropdownMenu>
            </div>
            <p className="mt-2 text-[15px] text-apoio">{detalhes(c)}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <GlassButton material="tinted" className={PRINCIPAL} disabled={!saldo} onClick={() => setAcao('retirar')}>Registrar gasto</GlassButton>
              <GlassButton material="tinted" className={SECUNDARIO} disabled={concluida} onClick={() => setAcao('guardar')}>Guardar</GlassButton>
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
      {c && (acao === 'retirar' || acao === 'guardar' || acao === 'transferir') && (
        <FormularioMovimento acao={acao} categoria={c} outras={outras} aoFechar={fechar} aoSalvar={concluir} />
      )}
      {c && acao === 'zerar' && (
        <Dialogo
          titulo={`Zerar o cofre ${c.nome}?`}
          descricao={`${reais(saldo)} serão registrados como retirada.${c.metaAtingidaEm ? ' A meta será concluída e a categoria sairá da lista em um mês.' : ''}`}
          acao="Zerar cofre"
          deslize="Deslize para zerar"
          aoFechar={fechar}
          aoEnviar={() => api(`/cofres/${c.cofreId}/zerar`, 'POST', {})}
          aoConcluir={() => concluir('Cofre zerado', `${reais(saldo)} registrados como retirada de ${c.nome}.`)}
        />
      )}
      {c && acao === 'excluir' && (
        <ExcluirCategoria
          categoria={c}
          outras={outras}
          aoFechar={fechar}
          aoExcluir={async () => {
            toast.success('Categoria excluída', { description: 'As movimentações continuam no histórico.' })
            setSelecionada(null)
            await recarregar()
          }}
        />
      )}
    </>
  )
}
