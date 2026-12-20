import { nomeMes, TIPOS, type Categoria, type Mes } from './api'
import { daApi, reais, type Centavos } from './dinheiro'

/** Valores mudados e ainda não salvos, por categoria. */
export type Rascunho = Record<number, Centavos>
/** `estimado`: a categoria não tem plano, e o valor é a média do que ela recebeu. */
export type Item = { categoria: Categoria; salvo: Centavos; plano: Centavos; mudou: boolean; estimado: boolean }

const media = (valores: Centavos[]) => (valores.length ? Math.round(valores.reduce((s, v) => s + v, 0) / valores.length) : 0)
/** Os 3 meses antes do atual, que ainda está em andamento. */
const anteriores = (meses: Mes[]) => meses.slice(-4, -1)

/** Quanto costuma entrar por mês: a média dos meses anteriores com registro. Sem nenhum, o que já entrou no mês atual. */
export const entradaMedia = (meses: Mes[]): Centavos =>
  media(anteriores(meses).map((m) => daApi(m.valorInformado)).filter(Boolean)) || daApi(meses[meses.length - 1].valorInformado)

/** Tudo o que se ajusta no gráfico, na ordem dos tipos. Custo fixo não entra: só se muda nos Cofres. A média segue a regra do servidor (PlanejamentoService). */
export const itensDoPlano = (categorias: Categoria[], meses: Mes[], rascunho: Rascunho): Item[] =>
  TIPOS.flatMap((t) => categorias.filter((c) => c.tipo === t.valor && !c.custoFixo && !c.metaConcluidaEm)).map((categoria) => {
    const semPlano = categoria.valorPlanejado === null
    const salvo = semPlano
      ? media(anteriores(meses).filter((m) => m.totalDistribuido > 0).map((m) => daApi(m.categorias.find((x) => x.cofreId === categoria.cofreId)?.destinado ?? 0)))
      : daApi(categoria.valorPlanejado!)
    const plano = rascunho[categoria.id] ?? salvo
    return { categoria, salvo, plano, mudou: plano !== salvo, estimado: semPlano && plano === salvo && salvo > 0 }
  })

export const soma = (itens: Item[], campo: 'plano' | 'salvo' = 'plano') => itens.reduce((s, i) => s + i[campo], 0)

/** O fim da régua: metade a mais que o maior plano salvo. Não segue o rascunho, senão a peça fugiria do dedo durante o arrasto. */
export const tetoDoPlano = (itens: Item[]) =>
  Math.max(50000, Math.ceil((Math.max(0, ...itens.map((i) => i.salvo)) * 1.5) / 10000) * 10000)

export const somarMeses = (mes: string, n: number) => {
  const [ano, m] = mes.split('-').map(Number)
  return new Date(Date.UTC(ano, m - 1 + n, 1)).toISOString().slice(0, 7)
}

/** O que seguir o plano traz para um objetivo ou reserva. A primeira contribuição entra no próximo mês; não considera retiradas nem rendimentos. */
export function previsao({ categoria: c, plano }: Item, hoje: string, meses: number): string {
  const saldo = daApi(c.saldoCofre)
  if (c.valorMeta === null) return `${reais(saldo + plano * meses)} em ${nomeMes(somarMeses(hoje, meses)).toLowerCase()}`
  const falta = daApi(c.valorMeta) - saldo
  if (c.metaAtingidaEm || falta <= 0) return 'Meta alcançada'
  const quantos = plano ? Math.ceil(falta / plano) : Infinity
  if (quantos > 1200) return 'Meta sem previsão'
  const quando = somarMeses(hoje, quantos)
  return `Meta em ${nomeMes(quando).toLowerCase()}${c.prazoMeta && quando > c.prazoMeta.slice(0, 7) ? ', depois do prazo' : ''}`
}
