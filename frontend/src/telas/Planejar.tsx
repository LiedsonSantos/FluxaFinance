import { useEffect, useState } from 'react'
import { GlassTabs } from '@/components/liquid-glass'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import { GlassAccordion, GlassAccordionContent, GlassAccordionItem, GlassAccordionTrigger } from '@/components/liquid-glass/glass-accordion'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import type { TelaProps } from '../App'
import { GraficoProjecao } from '../graficos'
import { Janela } from '../Janela'
import { api, nomeMes, type Projecao } from '../lib/api'
import { daApi, paraApi, reais, type Centavos } from '../lib/dinheiro'
import { CampoDinheiro, ESCURO, Numero, ROTULOS, TituloTela, Vazio } from '../ui'
import { PlanoDoMes } from './PlanoDoMes'

const PERIODOS = [{ value: '6', label: '6 meses' }, { value: '12', label: '1 ano' }, { value: '36', label: '3 anos' }]
const quando = (mes: string | null) => (mes ? nomeMes(mes) : 'Sem previsão')

/** Onde se resolve cada sugestão: a Planilha cuida do dinheiro do mês, e os Cofres, do plano e das metas. */
const NA_PLANILHA = ['CUSTO_FIXO_FALTA', 'VALOR_LIVRE', 'DESTINADO_ACIMA']

export function Planejar({ dados, recarregar, ir }: TelaProps) {
  // Categorias com meta primeiro: é nelas que a simulação responde mais.
  const categorias = dados.categorias.filter((c) => !c.metaConcluidaEm).sort((a, b) => Number(b.valorMeta !== null) - Number(a.valorMeta !== null))
  const [id, setId] = useState<string | null>(categorias[0] ? String(categorias[0].id) : null)
  const [periodo, setPeriodo] = useState('12')
  // undefined: ainda não simulou, usa a contribuição atual. null: texto inválido.
  const [simulado, setSimulado] = useState<Centavos | null | undefined>(undefined)
  const [projecao, setProjecao] = useState<Projecao | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!id || simulado === null) return
    let vale = true
    const espera = setTimeout(() => {
      const contribuicao = simulado === undefined ? '' : `&contribuicao=${paraApi(simulado)}`
      api<Projecao>(`/planejamento/projecoes/${id}?meses=${periodo}${contribuicao}`).then(
        (p) => { if (vale) { setProjecao(p); setErro('') } },
        (e: Error) => { if (vale) setErro(e.message) },
      )
    }, 150)
    return () => {
      vale = false
      clearTimeout(espera)
    }
    // Com outro plano salvo, o ritmo atual também é outro.
  }, [id, periodo, simulado, dados])

  const atual = projecao ? daApi(projecao.contribuicaoAtual) : 0
  const valor = simulado === undefined ? atual : simulado
  const teto = Math.max(1000, Math.ceil((atual * 3) / 100000) * 1000)
  const fim = projecao?.pontos.at(-1)
  const diferenca = fim ? daApi(fim.saldoSimulado) - daApi(fim.saldoAtual) : 0

  return (
    <>
      <TituloTela>Planejar</TituloTela>
      <PlanoDoMes dados={dados} recarregar={recarregar} />
      <section className="painel"><Janela volta />
        <h2 className="titulo">E se eu guardar outro valor por mês?</h2>
        {!id ? (
          <Vazio titulo="Crie uma categoria para simular o futuro dela." />
        ) : (
          <>
            <div className="mt-4 grid grid-cols-1 items-end gap-5 sm:grid-cols-2">
              <GlassSelect
                label="Categoria" className="w-full" options={categorias.map((c) => ({ value: String(c.id), label: c.nome }))} value={id}
                onValueChange={(v) => { setId(v); setSimulado(undefined); setProjecao(null) }}
              />
              <GlassTabs aria-label="Período da estimativa" size="lg" className={`w-fit ${ROTULOS}`} value={periodo} onValueChange={setPeriodo} options={PERIODOS} />
            </div>
            <div className="mt-5 grid grid-cols-1 items-end gap-5 sm:grid-cols-[minmax(0,28rem)_200px]">
              <div data-fixo=""><RangeSlider label="Contribuição por mês, em reais" min={0} max={teto} step={10} value={Math.min(teto, Math.round((valor ?? 0) / 100))} onChange={(v) => setSimulado(v * 100)} color={ESCURO ? '#8e8e93' : '#000000'} showValue={false} theme={ESCURO ? 'dark' : 'light'} /></div>
              <CampoDinheiro rotulo="Valor exato" valor={valor} aoMudar={setSimulado} />
            </div>
            {erro && <p role="alert" className="mt-4 font-medium text-erro">{erro}</p>}
            {projecao && fim && (
              <>
                <dl className="my-6 grid gap-5 border-y border-linha py-5 sm:grid-cols-3">
                  <Numero
                    rotulo={`Estimativa para ${nomeMes(fim.mes).toLowerCase()}`}
                    valor={reais(daApi(fim.saldoSimulado))}
                    nota={diferenca ? <>{reais(Math.abs(diferenca))} a {diferenca > 0 ? 'mais' : 'menos'} que no ritmo atual</> : undefined}
                  />
                  {projecao.valorMeta !== null && <Numero rotulo="Meta com a simulação" valor={quando(projecao.metaAtingidaSimulada)} />}
                  {projecao.valorMeta !== null && <Numero rotulo="Meta no ritmo atual" valor={quando(projecao.metaAtingidaAtual)} nota={`${reais(atual)} por mês`} />}
                </dl>
                <div data-fixo=""><GraficoProjecao projecao={projecao} /></div>
                <p className="mt-3 text-sm text-apoio">Estimativa, sem rendimentos nem retiradas.</p>
                <details className="mt-3 text-[15px]">
                  <summary className="cursor-pointer font-medium">Ver em tabela</summary>
                  <table className="tabela mt-3">
                    <thead><tr><th>Mês</th><th className="valor">Ritmo atual</th><th className="valor">Simulado</th></tr></thead>
                    <tbody>
                      {projecao.pontos.map((p) => (
                        <tr key={p.mes}><td>{nomeMes(p.mes)}</td><td className="valor">{reais(daApi(p.saldoAtual))}</td><td className="valor">{reais(daApi(p.saldoSimulado))}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              </>
            )}
          </>
        )}
      </section>
      <section className="painel"><Janela volta />
        <h2 className="titulo mb-3">Sugestões para este mês</h2>
        {dados.recomendacoes.length === 0 ? (
          <Vazio titulo="Nada a sugerir agora." />
        ) : (
          <GlassAccordion variant="tiles" optics={{ saturation: 0 }} className="w-full" tint={0.8} defaultValue={[dados.recomendacoes[0].tipo + dados.recomendacoes[0].titulo]}>
            {dados.recomendacoes.map((r) => (
              <GlassAccordionItem key={r.tipo + r.titulo} value={r.tipo + r.titulo}>
                <GlassAccordionTrigger>{r.titulo}</GlassAccordionTrigger>
                <GlassAccordionContent>
                  <p>{r.justificativa}</p>
                  <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                    {r.dados.map((d) => <div key={d.rotulo} className="flex gap-1.5"><dt className="opacity-80">{d.rotulo}</dt><dd className="font-semibold">{d.valor}</dd></div>)}
                  </dl>
                  <p className="mt-2 font-semibold">{r.acao}</p>
                  {r.impacto && <p className="mt-1">Estimativa: {r.impacto}</p>}
                  <button type="button" className="mt-3 rounded-full bg-destaque px-4 py-2 text-sm font-medium text-sobre-destaque" onClick={() => ir(NA_PLANILHA.includes(r.tipo) ? 'planilha' : 'cofres')}>{NA_PLANILHA.includes(r.tipo) ? 'Abrir Planilha' : 'Abrir Cofres'}</button>
                </GlassAccordionContent>
              </GlassAccordionItem>
            ))}
          </GlassAccordion>
        )}
      </section>
    </>
  )
}
