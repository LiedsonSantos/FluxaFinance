import { expect, test } from 'vitest'
import { daApi, forcaDoValor, lerDinheiro, luzDoValor, paraApi, paraCampo } from './dinheiro'

test.each([
  ['', 0], ['1.234,56', 123456], ['1234,5', 123450], ['1234.56', 123456], ['1.234', 123400], ['R$ 10', 1000],
  ['0,01', 1], ['10,', 1000], ['1.234.567,89', 123456789],
])('lê %s', (texto, centavos) => expect(lerDinheiro(texto)).toBe(centavos))

test.each(['abc', '-5', '1,234', '1.23.4', '1,2,3', '12.34,5'])('recusa %s', (texto) => expect(lerDinheiro(texto)).toBeNull())

test('a cor cresce com o valor, para ganho e para perda', () => {
  expect(forcaDoValor(0, 1000)).toBe(0)
  expect(forcaDoValor(0, 0)).toBe(0)
  expect(forcaDoValor(1, 100000000)).toBe(35)
  expect(forcaDoValor(250, 1000)).toBe(68)
  expect(forcaDoValor(-250, 1000)).toBe(68)
  expect(forcaDoValor(1000, 1000)).toBe(100)
  expect(forcaDoValor(5000, 1000)).toBe(100)
  expect(forcaDoValor(500, 0)).toBe(100)
})

test('a luz acompanha o tamanho do ganho ou do gasto', () => {
  expect(luzDoValor(0, 1000)).toBe(0)
  expect(luzDoValor(1, 100000000)).toBe(10)
  expect(luzDoValor(100, 1000)).toBeLessThan(25)
  expect(luzDoValor(-500, 1000)).toBe(luzDoValor(500, 1000))
  expect(luzDoValor(500, 1000)).toBe(60)
  expect(luzDoValor(5000, 1000)).toBe(100)
})

test('vai e volta da API sem perder centavos', () => {
  for (const c of [1, 10, 1999, 110, 123456789]) {
    expect(daApi(paraApi(c))).toBe(c)
    expect(lerDinheiro(paraCampo(c))).toBe(c)
  }
  expect(daApi(1.1) + daApi(2.2)).toBe(330)
})

