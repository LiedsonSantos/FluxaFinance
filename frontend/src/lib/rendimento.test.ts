import { expect, test } from 'vitest'
import { juntarRendimentos, type Movimentacao } from './api'

const m = (id: number, dataHora: string, valor: number, origem = 'RENDIMENTO', tipo: 'ENTRADA' | 'RETIRADA' = 'ENTRADA'): Movimentacao =>
  ({ id, dataHora, valor, origem, tipo, descricao: 'x' })

test('junta o rendimento de cada mês numa linha, sem mexer no resto', () => {
  const lista = [m(5, '2026-12-03T23:59:00', 0.1), m(4, '2026-12-02T10:00:00', 50, 'MANUAL'), m(3, '2026-12-01T23:59:00', 0.2), m(2, '2026-11-30T23:59:00', 0.4)]
  expect(juntarRendimentos(lista).map((x) => [x.id, x.valor])).toEqual([[5, 0.3], [4, 50], [2, 0.4]])
  expect(lista[0].valor).toBe(0.1)
})

test('acerto para baixo diminui o rendimento do mês, e zero não aparece', () => {
  expect(juntarRendimentos([m(2, '2026-12-02T10:00:00', 1, 'RENDIMENTO', 'RETIRADA'), m(1, '2026-12-01T23:59:00', 0.4)])[0]).toMatchObject({ valor: 0.6, tipo: 'RETIRADA' })
  expect(juntarRendimentos([m(2, '2026-12-02T10:00:00', 0.4, 'RENDIMENTO', 'RETIRADA'), m(1, '2026-12-01T23:59:00', 0.4)])).toEqual([])
})
