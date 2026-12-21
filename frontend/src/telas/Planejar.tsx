import { GlassAccordion, GlassAccordionContent, GlassAccordionItem, GlassAccordionTrigger } from '@/components/liquid-glass/glass-accordion'
import type { TelaProps } from '../App'
import { Janela } from '../Janela'
import { TituloTela, Vazio } from '../ui'
import { Plano } from './Plano'

/** Onde se resolve cada sugestão: a Planilha cuida do dinheiro do mês, e os Cofres, do plano e das metas. */
const NA_PLANILHA = ['CUSTO_FIXO_FALTA', 'VALOR_LIVRE', 'DESTINADO_ACIMA']

export function Planejar({ dados, recarregar, ir }: TelaProps) {
  return (
    <>
      <TituloTela>Planejar</TituloTela>
      <Plano dados={dados} recarregar={recarregar} />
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
