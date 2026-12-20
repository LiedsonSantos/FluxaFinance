import type { Categoria, Mes } from './api'
import { daApi, type Centavos } from './dinheiro'

/** Valores mudados e ainda não salvos, por categoria. */
export type Rascunho = Record<number, Centavos>
export type Gasto = { categoria: Categoria; salvo: Centavos; plano: Centavos; mudou: boolean }

/** Quanto costuma entrar por mês: a média dos 3 meses anteriores, só dos que têm registro. Sem nenhum, o que já entrou no mês atual. */
export function entradaMedia(meses: Mes[]): Centavos {
  const valores = meses.slice(-4, -1).map((m) => daApi(m.valorInformado)).filter(Boolean)
  return valores.length ? Math.round(valores.reduce((s, v) => s + v, 0) / valores.length) : daApi(meses[meses.length - 1].valorInformado)
}

/** As despesas que se ajustam no gráfico. Custo fixo não entra: só se muda nos Cofres. */
export const gastosDoPlano = (categorias: Categoria[], rascunho: Rascunho): Gasto[] =>
  categorias.filter((c) => c.tipo === 'DESPESA' && !c.custoFixo && !c.metaConcluidaEm).map((categoria) => {
    const salvo = daApi(categoria.valorPlanejado ?? 0), plano = rascunho[categoria.id] ?? salvo
    return { categoria, salvo, plano, mudou: plano !== salvo }
  })

export const totalDosFixos = (categorias: Categoria[]): Centavos =>
  categorias.filter((c) => c.custoFixo && !c.metaConcluidaEm).reduce((s, c) => s + daApi(c.valorPlanejado ?? 0), 0)

/** O fim da régua: metade a mais que o maior plano salvo. Não segue o rascunho, senão a peça fugiria do dedo durante o arrasto. */
export const tetoDoPlano = (gastos: Gasto[]) =>
  Math.max(50000, Math.ceil((Math.max(0, ...gastos.map((g) => g.salvo)) * 1.5) / 10000) * 10000)
