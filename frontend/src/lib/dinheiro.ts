/** Na interface, dinheiro é sempre um inteiro de centavos: nada de somar decimais em ponto flutuante. */
export type Centavos = number

const formato = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const semSimbolo = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const daApi = (valor: number | string): Centavos => Math.round(Number(valor) * 100)
export const paraApi = (c: Centavos) => (c / 100).toFixed(2)
export const reais = (c: Centavos) => formato.format(c / 100)
export const paraCampo = (c: Centavos) => semSimbolo.format(c / 100)
export const porcento = (parte: number, total: number) =>
  `${(total ? (parte / total) * 100 : 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

/**
 * Quanta cor um valor que entra ou sai recebe, de 0 a 100: maior em relação à `referencia` (o maior valor do mesmo quadro), mais viva.
 * A raiz separa melhor os valores pequenos, e o mínimo de 35 deixa ver se é ganho ou perda. Zero não tem cor.
 */
export const forcaDoValor = (valor: Centavos, referencia: Centavos) =>
  valor === 0 ? 0 : Math.round(35 + 65 * Math.sqrt(Math.min(1, Math.abs(valor) / Math.max(Math.abs(referencia), 1))))

/**
 * Quanto a luz de um ganho ou gasto brilha, de 0 a 100. Cresce quase na mesma proporção do valor: um gasto pequeno mal aparece, e o maior do quadro brilha por inteiro.
 * O texto e as barras usam `forcaDoValor`, que precisa continuar legível nos valores pequenos.
 */
export const luzDoValor = (valor: Centavos, referencia: Centavos) =>
  valor === 0 ? 0 : Math.round(10 + 90 * Math.min(1, Math.abs(valor) / Math.max(Math.abs(referencia), 1)) ** 0.85)

/** Lê "1.234,56", "1234,5", "1234.56" e "R$ 10". Devolve null quando não é um valor válido. */
export function lerDinheiro(texto: string): Centavos | null {
  let t = texto.replace(/R\$|\s/g, '')
  if (t === '') return 0
  if (t.includes(',')) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+),\d{0,2}$/.test(t)) return null
    t = t.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
  if (!/^\d{1,12}(\.\d{0,2})?$/.test(t)) return null
  const [inteiro, decimal = ''] = t.split('.')
  return Number(inteiro) * 100 + Number(decimal.padEnd(2, '0'))
}
