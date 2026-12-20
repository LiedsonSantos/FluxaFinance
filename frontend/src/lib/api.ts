import { daApi } from './dinheiro'

export type Tipo = 'DESPESA' | 'OBJETIVO' | 'RESERVA'
export const TIPOS: { valor: Tipo; nome: string; plural: string; cor: string }[] = [
  { valor: 'DESPESA', nome: 'Despesa', plural: 'Despesas', cor: 'var(--despesa)' },
  { valor: 'OBJETIVO', nome: 'Objetivo', plural: 'Objetivos', cor: 'var(--objetivo)' },
  { valor: 'RESERVA', nome: 'Reserva', plural: 'Reservas', cor: 'var(--reserva)' },
]
export const tipoDe = (t: Tipo | null) => TIPOS.find((x) => x.valor === t)

export type Categoria = {
  id: number; nome: string; tipo: Tipo; valorPlanejado: number | null; custoFixo: boolean; valorMeta: number | null; prazoMeta: string | null
  metaAtingidaEm: string | null; metaConcluidaEm: string | null; cofreId: number; saldoCofre: number; maiorSaldoCofre: number
}
export type CategoriaNoMes = {
  categoriaId: number | null; cofreId: number; nome: string; tipo: Tipo | null; destinado: number; percentual: number; retirado: number
}
export type Mes = {
  mes: string; operacoes: number; valorInformado: number; totalDistribuido: number; naoAlocado: number; totalRetirado: number
  categorias: CategoriaNoMes[]
}
/** Quanto ainda falta destinar neste mês para cada custo fixo, em centavos. */
export const faltaDosFixos = (categorias: Categoria[], mes: Mes): Record<number, number> =>
  Object.fromEntries(categorias.filter((c) => c.custoFixo && !c.metaConcluidaEm).map((c) => [
    c.id, Math.max(0, daApi(c.valorPlanejado ?? 0) - daApi(mes.categorias.find((m) => m.cofreId === c.cofreId)?.destinado ?? 0)),
  ]))
export type Acumulado = { totalDistribuido: number; entradasManuais: number; totalRetirado: number; saldoCofres: number }
/** Só vêm os dias com movimento. */
export type Dia = { dia: string; entradas: number; saidas: number }
/** Entradas e saídas de cada mês, em centavos. */
export const fluxoDoMes = (dias: Dia[], mes: string) =>
  dias.filter((d) => d.dia.startsWith(mes)).reduce((s, d) => ({ entradas: s.entradas + daApi(d.entradas), saidas: s.saidas + daApi(d.saidas) }), { entradas: 0, saidas: 0 })
export type Item = { id: number; categoriaIdHistorico: number; categoriaNome: string; valorAtribuido: number }
export type Distribuicao = {
  id: number; distribuidoEm: string; atualizadaEm: string | null; canceladaEm: string | null
  valorDisponivel: number; totalDistribuido: number; saldoRestante: number; itens: Item[]
}
export type Versao = { id: number; substituidaEm: string; motivo: 'EDICAO' | 'CANCELAMENTO'; valorDisponivel: number; itens: Omit<Item, 'id'>[] }
export type Movimentacao = {
  id: number; valor: number; tipo: 'ENTRADA' | 'RETIRADA'; origem: string; descricao: string; dataHora: string
}
export type Proposta = {
  valorDisponivel: number
  totalSugerido: number
  itens: { categoriaId: number; valorSugerido: number; justificativa: string }[]; criterios: string[]; saldoRestante: number
}
export type Recomendacao = { tipo: string; titulo: string; justificativa: string; dados: { rotulo: string; valor: string }[]; acao: string; impacto: string | null }
export type Projecao = {
  saldoAtual: number; valorMeta: number | null; contribuicaoAtual: number; contribuicaoSimulada: number
  pontos: { mes: string; saldoAtual: number; saldoSimulado: number }[]
  metaAtingidaAtual: string | null; metaAtingidaSimulada: string | null; premissas: string[]
}
export type CategoriaExcluida = {
  id: number; nome: string; valorMeta: number | null; excluidaEm: string; motivoExclusao: 'EXCLUSAO_MANUAL' | 'META_CONCLUIDA'; cofreId: number
}

const CHAVE = 'fluxa-token'
export const temSessao = () => sessionStorage.getItem(CHAVE) !== null
export const sair = () => {
  sessionStorage.removeItem(CHAVE)
  window.dispatchEvent(new Event('fluxa-sessao'))
}

async function chamar(rota: string, metodo = 'GET', corpo?: unknown, cabecalhos?: Record<string, string>): Promise<Response> {
  const token = sessionStorage.getItem(CHAVE)
  let r: Response
  try {
    r = await fetch(`/api${rota}`, {
      method: metodo,
      headers: {
        ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...cabecalhos,
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
  } catch {
    throw new Error('O FluxaFinance não respondeu. Confira se o programa está aberto e tente de novo.')
  }
  if (r.ok) return r
  if (r.status === 401 && token) {
    sair()
    throw new Error('Sua sessão terminou. Entre novamente para continuar.')
  }
  const erro = (await r.json().catch(() => null)) as { message?: string; details?: string[] } | null
  const detalhes = erro?.details?.map((d) => d.replace(/^\S+: /, '')).join(' ')
  throw new Error(detalhes || erro?.message || 'Não foi possível concluir. Tente de novo.')
}

export async function api<T = void>(...pedido: Parameters<typeof chamar>): Promise<T> {
  const r = await chamar(...pedido)
  return (r.status === 204 ? undefined : await r.json()) as T
}

/** Salva nos downloads um arquivo que só abre com a sessão. */
export async function baixar(rota: string, nome: string) {
  const endereco = URL.createObjectURL(await (await chamar(rota)).blob())
  const link = Object.assign(document.createElement('a'), { href: endereco, download: nome })
  link.click()
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000)
}

export type Estado = { contaCriada: boolean; teste: boolean }
export const consultarEstado = () => api<Estado>('/auth/status')

export async function autenticar(email: string, senha: string) {
  const { accessToken } = await api<{ accessToken: string }>('/auth/login', 'POST', { email, senha })
  return accessToken
}
export function abrirSessao(token: string) {
  sessionStorage.setItem(CHAVE, token)
  window.dispatchEvent(new Event('fluxa-sessao'))
}

const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1)
const dataDoMes = (mes: string) => new Date(`${mes}-15T12:00:00`)
export const nomeMes = (mes: string) => maiuscula(dataDoMes(mes).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))
export const mesCurto = (mes: string) => dataDoMes(mes).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
export const dataHora = (d: string) => new Date(d).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export const dataCurta = (d: string) => new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString('pt-BR')
