import { expect, test } from 'vitest'
import type { Categoria, Mes } from './api'
import { entradaMedia, gastosDoPlano, tetoDoPlano, totalDosFixos } from './plano'

const categoria = (id: number, valorPlanejado: number | null, resto: Partial<Categoria> = {}) =>
  ({ id, nome: `c${id}`, tipo: 'DESPESA', custoFixo: false, metaConcluidaEm: null, valorPlanejado, ...resto }) as Categoria
const meses = (...valores: number[]) => valores.map((valorInformado) => ({ valorInformado }) as Mes)

test('a entrada é a média dos 3 meses anteriores com registro; o mês atual ainda está em andamento', () => {
  expect(entradaMedia(meses(9999, 2000, 0, 3000, 50))).toBe(250000)
})

test('sem meses anteriores, vale o atual; sem nada, zero', () => {
  expect(entradaMedia(meses(0, 0, 0, 2500.5))).toBe(250050)
  expect(entradaMedia(meses(0, 0))).toBe(0)
})

test('o rascunho vale na hora, inclusive zero, e voltar ao valor salvo não conta como mudança', () => {
  const lista = [categoria(1, 800)]
  expect(gastosDoPlano(lista, { 1: 50000 })[0]).toMatchObject({ salvo: 80000, plano: 50000, mudou: true })
  expect(gastosDoPlano(lista, { 1: 0 })[0]).toMatchObject({ plano: 0, mudou: true })
  expect(gastosDoPlano(lista, { 1: 80000 })[0].mudou).toBe(false)
})

test('os controles são só das despesas que variam; o custo fixo entra no total', () => {
  const lista = [categoria(1, 1, { tipo: 'RESERVA' }), categoria(2, 1), categoria(3, 1200, { custoFixo: true }), categoria(4, 1, { tipo: 'OBJETIVO' })]
  expect(gastosDoPlano(lista, {}).map((g) => g.categoria.id)).toEqual([2])
  expect(totalDosFixos(lista)).toBe(120000)
})

test('a régua sobra acima do maior plano salvo, e não muda com o rascunho', () => {
  expect(tetoDoPlano([])).toBe(50000)
  expect(tetoDoPlano(gastosDoPlano([categoria(1, 1210)], { 1: 100 }))).toBe(190000)
})
