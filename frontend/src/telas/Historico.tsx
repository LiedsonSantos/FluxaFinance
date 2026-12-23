import { useEffect, useState } from 'react'
import type { TelaProps } from '../App'
import { Calendario } from '../Calendario'
import { GraficoFluxo, GraficoMeses } from '../graficos'
import { Janela } from '../Janela'
import { api, dataCurta, maisCheiasPrimeiro, mesCurto, nomeMes, type Distribuicao, type Movimentacao, type Tipo } from '../lib/api'
import { daApi, forcaDoValor, reais } from '../lib/dinheiro'
import { Movimentos, Operacoes } from '../Operacoes'
import { Escolha, Luz, Marca, Numero, SobDemanda, TituloTela, Vazio } from '../ui'

export function Historico({ dados }: TelaProps) {
  const { categorias, meses, acumulado, excluidas, dias } = dados
  const nomes = meses.map((m) => m.mes)
  const [mes, setMes] = useState(meses.at(-1)!.mes)
  const [operacoes, setOperacoes] = useState<Distribuicao[] | null>(null)
  const [erro, setErro] = useState('')
  useEffect(() => {
    let vale = true
    setOperacoes(null)
    api<Distribuicao[]>(`/distribuicoes?mes=${mes}`).then(
      (o) => { if (vale) { setOperacoes(o); setErro('') } },
      (e: Error) => { if (vale) setErro(e.message) },
    )
    return () => { vale = false }
  }, [mes])

  // O cofre é a chave: continua o mesmo se a categoria mudar de nome ou for excluída. Vale o nome mais recente.
  const porCofre = new Map<number, { nome: string; tipo: Tipo | null }>()
  for (const m of meses) for (const c of m.categorias) if (c.destinado) porCofre.set(c.cofreId, { nome: c.nome, tipo: c.tipo })
  const linhas = maisCheiasPrimeiro([...porCofre].map(([cofreId, l]) => ({ cofreId, ...l })), categorias)
  const [distribuido, porFora, gasto] = [acumulado.totalDistribuido, acumulado.entradasManuais, acumulado.totalRetirado].map(daApi)
  const rendeu = daApi(acumulado.rendimento)
  const maiorTotal = Math.max(distribuido, porFora, gasto)

  return (
    <>
      <TituloTela>Histórico</TituloTela>
      <section className="painel"><Janela volta /><Luz valor={distribuido + porFora - gasto} de={maiorTotal} />
        <h2 className="titulo mb-4">Desde o começo</h2>
        <dl className={`grid grid-cols-2 gap-5 ${rendeu ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
          <Numero rotulo="Distribuído" valor={reais(distribuido)} forca={forcaDoValor(distribuido, maiorTotal)} />
          <Numero rotulo="Guardado por fora" valor={reais(porFora)} forca={forcaDoValor(porFora, maiorTotal)} />
          {rendeu !== 0 && <Numero rotulo="Rendimento" valor={reais(rendeu)} />}
          <Numero rotulo="Saiu dos cofres" valor={reais(gasto)} forca={forcaDoValor(gasto, maiorTotal)} />
          <Numero rotulo="Saldo nos cofres" valor={reais(daApi(acumulado.saldoCofres))} />
        </dl>
      </section>
      <section className="painel"><Janela volta />
        <h2 className="titulo mb-4">Entradas e saídas dos cofres</h2>
        <div data-fixo="" className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
          <GraficoFluxo dias={dias} meses={nomes} mes={mes} aoEscolher={setMes} />
          <Calendario dias={dias} meses={nomes} mes={mes} aoMudar={setMes} />
        </div>
      </section>
      <section className="painel"><Janela volta />
        <h2 className="titulo mb-4">Destinado nos últimos 12 meses</h2>
        {linhas.length === 0 ? (
          <Vazio titulo="O histórico começa na sua primeira distribuição." />
        ) : (
          <>
            <div data-fixo=""><GraficoMeses meses={meses} dias={dias} /></div>
            <div data-fixo="" className="mt-6 overflow-x-auto" tabIndex={0} role="region" aria-label="Comparação por categoria e mês">
              <table className="tabela">
                <thead>
                  <tr><th>Categoria</th>{meses.map((m) => <th key={m.mes} className="valor">{mesCurto(m.mes)}/{m.mes.slice(2, 4)}</th>)}</tr>
                </thead>
                <tbody>
                  {linhas.map(({ cofreId, ...l }) => (
                    <tr key={cofreId}>
                      <td className="whitespace-nowrap"><span className="flex items-center gap-2"><Marca tipo={l.tipo} />{l.nome}</span></td>
                      {meses.map((m) => {
                        const valor = daApi(m.categorias.find((c) => c.cofreId === cofreId)?.destinado ?? 0)
                        return <td key={m.mes} className={`valor ${valor ? '' : 'text-apoio'}`}>{valor ? reais(valor) : '0'}</td>
                      })}
                    </tr>
                  ))}
                  <tr className="font-semibold"><td>Total</td>{meses.map((m) => <td key={m.mes} className="valor">{m.totalDistribuido ? reais(daApi(m.totalDistribuido)) : '0'}</td>)}</tr>
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      <section className="painel"><Janela volta />
        <h2 className="titulo mb-3">Distribuições do mês</h2>
        <div className="max-w-xs"><Escolha rotulo="Mês" valor={mes} aoMudar={setMes} opcoes={[...meses].reverse().map((m) => ({ valor: m.mes, nome: nomeMes(m.mes) }))} /></div>
        {erro ? <p role="alert" className="mt-3 text-erro">{erro}</p> : operacoes && <div className="mt-2"><Operacoes operacoes={operacoes} /></div>}
      </section>
      {excluidas.length > 0 && (
        <section className="painel"><Janela volta />
          <h2 className="titulo mb-2">Categorias encerradas</h2>
          <ul className="divide-y divide-linha">
            {excluidas.map((e) => (
              <li key={e.id} className="py-3">
                <p className="font-semibold">{e.nome}</p>
                <p className="text-sm text-apoio">{e.motivoExclusao === 'META_CONCLUIDA' ? `Meta de ${reais(daApi(e.valorMeta ?? 0))} concluída` : 'Excluída por você'}, {dataCurta(e.excluidaEm)}</p>
                <SobDemanda<Movimentacao[]> titulo="Movimentações do cofre" rota={`/cofres/${e.cofreId}/movimentacoes`}>{(lista) => <Movimentos lista={lista} />}</SobDemanda>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
