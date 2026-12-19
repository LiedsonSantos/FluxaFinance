import { expect, test } from 'vitest'
import { faltaDosFixos, fluxoDoMes, type Categoria, type Mes } from './api'

const categoria = (id: number, custoFixo: boolean, valorPlanejado: number) => ({ id, cofreId: id + 10, custoFixo, valorPlanejado, metaConcluidaEm: null }) as Categoria
const mes = { categorias: [{ cofreId: 12, destinado: 10.5 }, { cofreId: 13, destinado: 99 }] } as Mes

test('custo fixo entra só com o que falta no mês', () => {
  const lista = [categoria(1, true, 30), categoria(2, true, 30), categoria(3, true, 50), categoria(4, false, 800)]
  expect(faltaDosFixos(lista, mes)).toEqual({ 1: 3000, 2: 1950, 3: 0 })
})

test('entradas e saídas somam só os dias do mês pedido, em centavos', () => {
  const dias = [{ dia: '2026-11-30', entradas: 9, saidas: 9 }, { dia: '2026-12-01', entradas: 10.1, saidas: 0 }, { dia: '2026-12-19', entradas: 0.2, saidas: 3.35 }]
  expect(fluxoDoMes(dias, '2026-12')).toEqual({ entradas: 1030, saidas: 335 })
  expect(fluxoDoMes(dias, '2026-10')).toEqual({ entradas: 0, saidas: 0 })
})
