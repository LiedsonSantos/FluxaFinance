import { expect, test } from 'vitest'
import { MAXIMO, Monte, moedasDoSaldo } from './monte'

const sempre = (v: number) => () => v
let semente = 7
const sorte = () => ((semente = (semente * 16807) % 2147483647) / 2147483647)

test('uma moeda por real inteiro, até o máximo; o resto vira brilho', () => {
  expect(moedasDoSaldo(1015.99)).toEqual({ moedas: 1015, excesso: 0 })
  expect(moedasDoSaldo(0.7)).toEqual({ moedas: 0, excesso: 0 })
  expect(moedasDoSaldo(-3)).toEqual({ moedas: 0, excesso: 0 })
  expect(moedasDoSaldo(MAXIMO + 500)).toEqual({ moedas: MAXIMO, excesso: 500 })
})

test('o monte escorrega: nenhuma coluna fica 2 moedas acima da vizinha', () => {
  const m = new Monte(300, 800, 100, 2000, sorte)
  for (let i = 0; i < 2000; i++) m.colocar()
  expect(m.total).toBe(2000)
  for (let c = 1; c < m.colunas; c++) expect(Math.abs(m.altura(c) - m.altura(c - 1))).toBeLessThanOrEqual(2)
})

test('a moeda que sai é a do alto, e o monte vazio não devolve nada', () => {
  const m = new Monte(9, 100, 50, 10, sempre(0.5))
  const lugares = Array.from({ length: 5 }, () => m.colocar())
  const alto = Math.min(...lugares.map((l) => l.y))
  const saiu = m.tirar()!
  expect(saiu.y).toBeLessThanOrEqual(alto + m.passo)
  for (let i = 0; i < 4; i++) m.tirar()
  expect(m.tirar()).toBeNull()
  expect(m.total).toBe(0)
})

test('o monte grande não sobe além da altura máxima', () => {
  const m = new Monte(390, 800, 60, 30_000, sorte)
  let topo = 800
  for (let i = 0; i < 30_000; i++) topo = Math.min(topo, m.colocar().y)
  expect(800 - topo).toBeLessThan(60 * 2.6)
})
