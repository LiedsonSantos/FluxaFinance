import { daApi } from './dinheiro'

export type Tipo = 'DESPESA' | 'OBJETIVO' | 'RESERVA' | 'SALDO_LIVRE'
/** Os tipos que se escolhem ao criar uma categoria. */
export const TIPOS: { valor: Tipo; nome: string; plural: string; cor: string }[] = [
  { valor: 'DESPESA', nome: 'Despesa', plural: 'Despesas', cor: 'var(--despesa)' },
  { valor: 'OBJETIVO', nome: 'Objetivo', plural: 'Objetivos', cor: 'var(--objetivo)' },
  { valor: 'RESERVA', nome: 'Reserva', plural: 'Reservas', cor: 'var(--reserva)' },
]
/** Com o Saldo livre, que o servidor cria quando sobra dinheiro numa distribuição. */
export const TIPOS_E_LIVRE: typeof TIPOS = [...TIPOS, { valor: 'SALDO_LIVRE', nome: 'Saldo livre', plural: 'Saldo livre', cor: 'var(--livre)' }]
export const tipoDe = (t: Tipo | null) => TIPOS_E_LIVRE.find((x) => x.valor === t)

export type Categoria = {
  id: number; nome: string; tipo: Tipo; valorPlanejado: number | null; custoFixo: boolean; valorMeta: number | null; prazoMeta: string | null
  metaAtingidaEm: string | null; metaConcluidaEm: string | null; cofreId: number; saldoCofre: number; maiorSaldoCofre: number
  /** % do CDI. Nulo no Saldo livre, que não rende. */
  percentualCdi: number | null; rendimentoCofre: number
}
export type CategoriaNoMes = {
  categoriaId: number | null; cofreId: number; nome: string; tipo: Tipo | null; destinado: number; percentual: number; retirado: number
}
export type Mes = {
  mes: string; operacoes: number; valorInformado: number; totalDistribuido: number; naoAlocado: number; totalRetirado: number
  categorias: CategoriaNoMes[]
}
/** Da mais cheia para a mais vazia, pelo saldo de hoje no cofre. Cofre que não existe mais conta como vazio. */
export const maisCheiasPrimeiro = <T extends { cofreId: number }>(lista: T[], categorias: Categoria[]): T[] => {
  const saldos = new Map(categorias.map((c) => [c.cofreId, daApi(c.saldoCofre)]))
  const saldo = (x: T) => saldos.get(x.cofreId) ?? 0
  return [...lista].sort((a, b) => saldo(b) - saldo(a))
}
/** Quanto ainda falta destinar neste mês para cada custo fixo, em centavos. */
export const faltaDosFixos = (categorias: Categoria[], mes: Mes): Record<number, number> =>
  Object.fromEntries(categorias.filter((c) => c.custoFixo && !c.metaConcluidaEm).map((c) => [
    c.id, Math.max(0, daApi(c.valorPlanejado ?? 0) - daApi(mes.categorias.find((m) => m.cofreId === c.cofreId)?.destinado ?? 0)),
  ]))
/** A última taxa do CDI publicada, em % ao dia útil. Nula enquanto nenhuma foi baixada. */
export type TaxaCdi = { data: string | null; valor: number | null }
export type Acumulado = { totalDistribuido: number; entradasManuais: number; totalRetirado: number; rendimento: number; saldoCofres: number }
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
/** O rendimento entra a cada dia útil; na lista, cada mês vira uma linha só, no lugar do dia mais recente. */
export function juntarRendimentos(lista: Movimentacao[]): Movimentacao[] {
  const meses = new Map<string, Movimentacao>()
  const junta: Movimentacao[] = []
  for (const m of lista) {
    if (m.origem !== 'RENDIMENTO') { junta.push(m); continue }
    const valor = m.tipo === 'ENTRADA' ? m.valor : -m.valor
    const mes = m.dataHora.slice(0, 7)
    const linha = meses.get(mes)
    if (linha) linha.valor += valor
    else {
      const nova = { ...m, valor, descricao: 'Rendimento' }
      meses.set(mes, nova)
      junta.push(nova)
    }
  }
  for (const m of meses.values()) {
    m.tipo = m.valor < 0 ? 'RETIRADA' : 'ENTRADA'
    m.valor = Math.round(Math.abs(m.valor) * 100) / 100
  }
  return junta.filter((m) => m.valor !== 0)
}
export type Proposta = {
  valorDisponivel: number
  totalSugerido: number
  itens: { categoriaId: number; valorSugerido: number; justificativa: string }[]; criterios: string[]; saldoRestante: number
}
export type Recomendacao = { tipo: string; titulo: string; justificativa: string; dados: { rotulo: string; valor: string }[]; acao: string; impacto: string | null }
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
