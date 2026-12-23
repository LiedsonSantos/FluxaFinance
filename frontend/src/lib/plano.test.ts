import { expect, test } from 'vitest'
import type { Categoria, Mes } from './api'
import { entradaDoPlano, entradaMedia, itensDoPlano, lucroSuposto, previsao, somarMeses, tetoDoPlano } from './plano'

const categoria = (id: number, valorPlanejado: number | null, resto: Partial<Categoria> = {}) =>
  ({ id, cofreId: id + 10, nome: `c${id}`, tipo: 'DESPESA', custoFixo: false, metaConcluidaEm: null, metaAtingidaEm: null, valorMeta: null, prazoMeta: null, saldoCofre: 0, valorPlanejado, ...resto }) as Categoria
const mes = (valorInformado: number, ...destinados: [number, number][]) =>
  ({ valorInformado, totalDistribuido: destinados.reduce((s, [, v]) => s + v, 0), categorias: destinados.map(([id, destinado]) => ({ cofreId: id + 10, destinado })) }) as Mes

test('a entrada é a média dos 3 meses anteriores com registro; o mês atual ainda está em andamento', () => {
  expect(entradaMedia([9999, 2000, 0, 3000, 50].map((v) => mes(v)))).toBe(250000)
  expect(entradaMedia([0, 0, 0, 2500.5].map((v) => mes(v)))).toBe(250050)
  expect(entradaMedia([mes(0)])).toBe(0)
})

test('o valor suposto por mês vale no lugar da entrada de costume; vazio, volta a de costume', () => {
  expect(entradaDoPlano([mes(3000), mes(400)], 120000)).toBe(120000)
  expect(entradaDoPlano([mes(400)], 0)).toBe(40000)
})

test('o lucro suposto usa 21 dias úteis por mês, o % do CDI do cofre e desconta o IR pela idade de cada depósito', () => {
  const conta = (saldoCofre: number, plano: number, meses: number, resto: Partial<Categoria> = {}) =>
    lucroSuposto(categoria(1, null, { tipo: 'RESERVA', saldoCofre, percentualCdi: 100, ...resto }), plano * 100, 0.05, meses)
  // 1.000 × (1,0005^21 − 1) = 10,5527, menos 22,5% de IR = 8,18.
  expect(conta(1000, 0, 1)).toEqual({ guardado: 100000, lucro: 818 })
  // O que entra no fim do último mês ainda não rendeu; o do mês anterior rendeu um mês.
  expect(conta(0, 1000, 1)).toEqual({ guardado: 100000, lucro: 0 })
  expect(conta(0, 1000, 2)).toEqual({ guardado: 200000, lucro: 818 })
  // Em 36 meses o IR é 15%.
  expect(conta(1000, 0, 36).lucro).toBe(Math.round(100000 * (1.0005 ** 756 - 1) * 0.85))
  expect(conta(1000, 1000, 12, { percentualCdi: 0 }).lucro).toBe(0)
  // Numa despesa, o dinheiro do mês é gasto: só rende o que já está no cofre.
  expect(conta(1000, 800, 1, { tipo: 'DESPESA' })).toEqual({ guardado: 100000, lucro: 818 })
})

test('todas as categorias que variam entram, na ordem dos tipos; custo fixo, meta concluída e Saldo livre não', () => {
  const lista = [categoria(1, 1, { tipo: 'RESERVA' }), categoria(2, 1), categoria(3, 1200, { custoFixo: true }), categoria(4, 1, { tipo: 'OBJETIVO' }), categoria(5, 1, { metaConcluidaEm: '2026-01-01' }), categoria(6, null, { tipo: 'SALDO_LIVRE' })]
  expect(itensDoPlano(lista, [mes(0)], {}).map((i) => i.categoria.id)).toEqual([2, 4, 1])
})

test('o rascunho vale na hora, inclusive zero, e voltar ao valor salvo não conta como mudança', () => {
  const item = (r: Record<number, number>) => itensDoPlano([categoria(1, 800)], [mes(0)], r)[0]
  expect(item({ 1: 50000 })).toMatchObject({ salvo: 80000, plano: 50000, mudou: true })
  expect(item({ 1: 0 })).toMatchObject({ plano: 0, mudou: true })
  expect(item({ 1: 80000 }).mudou).toBe(false)
})

test('sem plano, vale a média dos meses anteriores com distribuição; plano zero é zero mesmo', () => {
  const meses = [mes(900, [1, 900]), mes(100, [1, 100]), mes(0), mes(100, [2, 100]), mes(999, [1, 999])]
  expect(itensDoPlano([categoria(1, null), categoria(2, 0)], meses, {})).toMatchObject([{ salvo: 5000, estimado: true, mudou: false }, { salvo: 0, estimado: false }])
  expect(itensDoPlano([categoria(1, null)], meses, { 1: 0 })[0]).toMatchObject({ plano: 0, mudou: true, estimado: false })
})

test('a régua sobra acima do maior plano salvo, e não muda com o rascunho', () => {
  expect(tetoDoPlano([])).toBe(50000)
  expect(tetoDoPlano(itensDoPlano([categoria(1, 1210)], [mes(0)], { 1: 100 }))).toBe(190000)
})

test('a previsão diz quando a meta fecha e se passa do prazo', () => {
  const diz = (plano: number, resto: Partial<Categoria>) => previsao(itensDoPlano([categoria(1, plano, { tipo: 'OBJETIVO', ...resto })], [mes(0)], {})[0], '2026-12', 12).replace(/\s/g, ' ')
  expect(diz(400, { valorMeta: 5000 })).toBe('Meta em janeiro de 2028')
  expect(diz(400, { valorMeta: 5000, prazoMeta: '2028-01-31' })).toBe('Meta em janeiro de 2028')
  expect(diz(400, { valorMeta: 5000, prazoMeta: '2027-12-31' })).toBe('Meta em janeiro de 2028, depois do prazo')
  expect(diz(0, { valorMeta: 5000 })).toBe('Meta sem previsão')
  expect(diz(400, { valorMeta: 5000, saldoCofre: 5000 })).toBe('Meta alcançada')
  expect(diz(300, { saldoCofre: 420 })).toBe('R$ 4.020,00 em dezembro de 2027')
})

test('somar meses vira o ano', () => {
  expect(somarMeses('2026-12', 1)).toBe('2027-01')
  expect(somarMeses('2026-01', 36)).toBe('2029-01')
})
