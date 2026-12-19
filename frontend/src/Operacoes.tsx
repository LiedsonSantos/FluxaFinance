import { useState } from 'react'
import { GlassButton } from '@/components/liquid-glass'
import { toast } from '@/components/liquid-glass/glass-toast'
import { api, dataHora, type Distribuicao, type Movimentacao, type Versao } from './lib/api'
import { daApi, reais } from './lib/dinheiro'
import { Dialogo, Fluxo, NEUTRO, SECUNDARIO, SobDemanda, Vazio } from './ui'

type Props = { operacoes: Distribuicao[]; aoEditar?: (d: Distribuicao) => void; aoMudar?: () => Promise<void> }

const situacao = (d: Distribuicao) =>
  d.canceladaEm ? `. Cancelada em ${dataHora(d.canceladaEm)}` : d.atualizadaEm ? `. Editada em ${dataHora(d.atualizadaEm)}` : ''

/** Cada distribuição continua consultável. Sem `aoEditar`, a lista é só leitura. */
export function Operacoes({ operacoes, aoEditar, aoMudar }: Props) {
  const [cancelando, setCancelando] = useState<Distribuicao | null>(null)
  const maior = Math.max(0, ...operacoes.map((d) => daApi(d.totalDistribuido)))
  if (!operacoes.length) return <Vazio titulo="Nenhuma distribuição neste mês." />
  return (
    <>
      <ul className="divide-y divide-linha">
        {operacoes.map((d) => (
          <li key={d.id} className="py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{d.canceladaEm ? reais(daApi(d.totalDistribuido)) : <Fluxo valor={daApi(d.totalDistribuido)} de={maior} />} <span className="font-normal text-apoio">de {reais(daApi(d.valorDisponivel))}</span></p>
                <p className="text-sm text-apoio">Distribuição {d.id}, {dataHora(d.distribuidoEm)}{situacao(d)}</p>
              </div>
              {aoEditar && !d.canceladaEm && (
                <div className="flex gap-2">
                  <GlassButton material="tinted" className={SECUNDARIO} onClick={() => aoEditar(d)}>Editar</GlassButton>
                  <GlassButton material="tinted" className={NEUTRO} onClick={() => setCancelando(d)}>Desfazer</GlassButton>
                </div>
              )}
            </div>
            <ul className={`mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[15px] ${d.canceladaEm ? 'text-apoio line-through' : ''}`}>
              {d.itens.map((i) => <li key={i.id}>{i.categoriaNome} <span className="numeros font-medium">{reais(daApi(i.valorAtribuido))}</span></li>)}
            </ul>
            {d.atualizadaEm && (
              <SobDemanda<Versao[]> key={d.atualizadaEm} titulo="Versões anteriores" rota={`/distribuicoes/${d.id}/versoes`}>
                {(versoes) => (
                  <ul className="mt-1 space-y-1">
                    {versoes.map((v) => (
                      <li key={v.id}>
                        <span className="text-apoio">Até {dataHora(v.substituidaEm)}, de {reais(daApi(v.valorDisponivel))}:</span>{' '}
                        {v.itens.map((i) => `${i.categoriaNome} ${reais(daApi(i.valorAtribuido))}`).join(', ')}
                      </li>
                    ))}
                  </ul>
                )}
              </SobDemanda>
            )}
          </li>
        ))}
      </ul>
      {cancelando && (
        <Dialogo
          titulo={`Desfazer a distribuição de ${reais(daApi(cancelando.totalDistribuido))}?`}
          descricao="O valor sai dos cofres e dos totais do mês. O registro continua no histórico, como cancelado."
          acao="Desfazer"
          deslize="Deslize para desfazer"
          aoFechar={() => setCancelando(null)}
          aoEnviar={() => api(`/distribuicoes/${cancelando.id}/cancelar`, 'POST')}
          aoConcluir={() => {
            toast.success('Distribuição desfeita', { description: `${reais(daApi(cancelando.totalDistribuido))} saíram dos cofres.` })
            return aoMudar?.()
          }}
        />
      )}
    </>
  )
}

export function Movimentos({ lista }: { lista: Movimentacao[] }) {
  const maior = Math.max(0, ...lista.map((m) => daApi(m.valor)))
  if (!lista.length) return <p className="py-2 text-apoio">Nenhuma movimentação ainda.</p>
  return (
    <ul className="max-h-96 divide-y divide-linha overflow-y-auto">
      {lista.map((m) => (
        <li key={m.id} className="flex items-baseline justify-between gap-3 py-2.5 text-[15px]">
          <span className="min-w-0">
            <span className="block break-words">{m.descricao || (m.tipo === 'ENTRADA' ? 'Entrada' : 'Retirada')}</span>
            <span className="text-[13px] text-apoio">{dataHora(m.dataHora)}</span>
          </span>
          <span className="numeros shrink-0 pr-1 font-medium"><Fluxo valor={m.tipo === 'ENTRADA' ? daApi(m.valor) : -daApi(m.valor)} de={maior}>{m.tipo === 'ENTRADA' ? '+' : '−'} {reais(daApi(m.valor))}</Fluxo></span>
        </li>
      ))}
    </ul>
  )
}
