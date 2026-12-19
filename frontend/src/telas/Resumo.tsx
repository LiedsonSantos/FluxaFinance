import { useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons'
import { GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassCard, GlassCounter } from '@/components/liquid-glass'
import type { TelaProps } from '../App'
import { GraficoMeses } from '../graficos'
import { Janela } from '../Janela'
import { faltaDosFixos, nomeMes, TIPOS } from '../lib/api'
import { daApi, porcento, reais } from '../lib/dinheiro'
import { Fluxo, Luz, Marca, NEUTRO, Numero, PRINCIPAL, Vazio, VIDRO } from '../ui'

const MOEDA = { style: 'currency', currency: 'BRL' } as const

export function Resumo({ dados, ir }: TelaProps) {
  const { meses, categorias, acumulado, recomendacoes } = dados
  const [indice, setIndice] = useState(meses.length - 1)
  const mes = meses[indice]
  const atual = indice === meses.length - 1
  const total = daApi(mes.totalDistribuido)
  // Uma régua só para o resumo: o maior valor que já entrou ou saiu num destes meses.
  const maior = Math.max(...meses.flatMap((m) => [daApi(m.valorInformado), daApi(m.totalDistribuido), daApi(m.totalRetirado)]))
  const porTipo = TIPOS.map((t) => ({ ...t, soma: mes.categorias.filter((c) => c.tipo === t.valor).reduce((s, c) => s + daApi(c.destinado), 0) }))
  const planejado = (id: number | null) => categorias.find((c) => c.id === id)?.valorPlanejado ?? null
  // No mês atual, categorias com plano aparecem mesmo antes de receber dinheiro.
  const aguardando = atual ? categorias.filter((c) => c.valorPlanejado && !mes.categorias.some((m) => m.cofreId === c.cofreId)) : []
  const fixos = categorias.filter((c) => c.custoFixo)
  const totalFixos = fixos.reduce((s, c) => s + daApi(c.valorPlanejado ?? 0), 0)
  const faltaFixos = Object.values(faltaDosFixos(categorias, mes)).reduce((s, v) => s + v, 0)
  const linhas = [
    ...mes.categorias,
    ...aguardando.map((c) => ({ categoriaId: c.id, cofreId: c.cofreId, nome: c.nome, tipo: c.tipo, destinado: 0, retirado: 0 })),
  ]
  const maiorLinha = Math.max(0, ...linhas.flatMap((c) => [daApi(c.destinado), daApi(c.retirado)]))

  return (
    <>
      <GlassCard tint={0.5} blur={5} optics={VIDRO} className="mt-4 rounded-[40px] p-7 sm:p-10"><Janela volta /><Luz valor={total} de={maior} />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[15px] font-medium">Destinado em {nomeMes(mes.mes).toLowerCase()}</h1>
            <p className="grande mt-1 text-[2.75rem] leading-tight max-[374px]:text-[2.25rem] sm:text-7xl"><Fluxo valor={total} de={maior}><GlassCounter value={total / 100} locales="pt-BR" format={MOEDA} /></Fluxo></p>
          </div>
          <GlassButtonGroup aria-label="Mudar de mês" className={NEUTRO}>
            <GlassButtonGroupItem aria-label="Mês anterior" disabled={indice === 0} onClick={() => setIndice(indice - 1)}>
              <HugeiconsIcon icon={ArrowLeft01Icon} />
            </GlassButtonGroupItem>
            <GlassButtonGroupItem aria-label="Próximo mês" disabled={atual} onClick={() => setIndice(indice + 1)}>
              <HugeiconsIcon icon={ArrowRight01Icon} />
            </GlassButtonGroupItem>
          </GlassButtonGroup>
        </div>
        {total > 0 && (
          <>
            <div aria-hidden className="mt-8 flex h-3 overflow-hidden rounded-full border border-tinta">
              {porTipo.map((t) => t.soma > 0 && <span key={t.valor} style={{ flex: `${t.soma} 0 0`, background: t.cor }} />)}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[15px]">
              {porTipo.map((t) => (
                <li key={t.valor} className="flex items-center gap-2">
                  <Marca tipo={t.valor} />
                  {t.plural} <strong className="font-semibold">{reais(t.soma)}</strong> {porcento(t.soma, total)}
                </li>
              ))}
            </ul>
          </>
        )}
      </GlassCard>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <GlassCard tint={0.55} blur={5} optics={VIDRO} className="rounded-[28px] p-5 [&_dd]:text-tinta [&_dt]:text-tinta"><Janela volta /><Luz valor={daApi(mes.valorInformado)} de={maior} /><Numero rotulo="Valor informado" valor={<Fluxo valor={daApi(mes.valorInformado)} de={maior} />} nota={mes.operacoes === 1 ? '1 distribuição' : `${mes.operacoes} distribuições`} /></GlassCard>
        <GlassCard tint={0.55} blur={5} optics={VIDRO} className="rounded-[28px] p-5 [&_dd]:text-tinta [&_dt]:text-tinta"><Janela volta /><Numero rotulo="Sem destino" valor={reais(daApi(mes.naoAlocado))} /></GlassCard>
        <GlassCard tint={0.55} blur={5} optics={VIDRO} className="rounded-[28px] p-5 [&_dd]:text-tinta [&_dt]:text-tinta"><Janela volta /><Luz valor={-daApi(mes.totalRetirado)} de={maior} /><Numero rotulo="Gasto ou retirado" valor={<Fluxo valor={-daApi(mes.totalRetirado)} de={maior} />} /></GlassCard>
        <GlassCard tint={0.55} blur={5} optics={VIDRO} className="rounded-[28px] p-5 [&_dd]:text-tinta [&_dt]:text-tinta"><Janela volta /><Numero rotulo="Saldo nos cofres hoje" valor={reais(daApi(acumulado.saldoCofres))} /></GlassCard>
      </dl>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="painel"><Janela volta />
          <h2 className="titulo mb-4">Categorias do mês</h2>
          {atual && fixos.length > 0 && (
            <p className="-mt-3 mb-4 text-[15px] text-apoio">Custos fixos: {reais(totalFixos)} por mês. {faltaFixos ? `Faltam ${reais(faltaFixos)} neste mês.` : 'Já separados neste mês.'}</p>
          )}
          {linhas.length === 0 ? (
            <Vazio titulo={categorias.length ? 'Nada foi destinado neste mês.' : 'Comece criando suas categorias.'}>
              {atual && (
                <GlassButton material="tinted" className={PRINCIPAL} onClick={() => ir(categorias.length ? 'planilha' : 'cofres')}>
                  {categorias.length ? 'Distribuir um valor' : 'Criar categorias'}
                </GlassButton>
              )}
            </Vazio>
          ) : (
            <div className="overflow-x-auto">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Categoria</th>
                    {atual && <th className="valor">Planejado</th>}
                    <th className="valor">Destinado</th>
                    <th className="valor max-sm:hidden">Parte</th>
                    <th className="valor max-sm:hidden">Retirado</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((c) => {
                    const plano = planejado(c.categoriaId)
                    return (
                      <tr key={c.cofreId}>
                        <td><span className="flex items-center gap-2"><Marca tipo={c.tipo} />{c.nome}{atual && fixos.some((f) => f.id === c.categoriaId) && <span className="text-[13px] text-apoio">Fixo</span>}</span></td>
                        {atual && <td className="valor text-apoio">{plano === null ? 'Sem plano' : reais(daApi(plano))}</td>}
                        <td className="valor font-semibold"><Fluxo valor={daApi(c.destinado)} de={maiorLinha} /></td>
                        <td className="valor max-sm:hidden">{porcento(daApi(c.destinado), total)}</td>
                        <td className="valor max-sm:hidden"><Fluxo valor={-daApi(c.retirado)} de={maiorLinha} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="painel"><Janela volta />
          <h2 className="titulo mb-4">Últimos 6 meses</h2>
          <div data-fixo=""><GraficoMeses meses={meses.slice(-6)} /></div>
        </section>
      </div>

      {recomendacoes.length > 0 && (
        <section className="painel flex flex-wrap items-center justify-between gap-3"><Janela volta />
          <div className="min-w-0 flex-1 basis-72">
            <h2 className="titulo">{recomendacoes[0].titulo}</h2>
            <p className="text-apoio">{recomendacoes[0].justificativa}</p>
          </div>
          <GlassButton material="tinted" className={PRINCIPAL} onClick={() => ir('planejar')}>
            {recomendacoes.length > 1 ? `Ver ${recomendacoes.length} sugestões` : 'Ver sugestão'}
          </GlassButton>
        </section>
      )}
    </>
  )
}
