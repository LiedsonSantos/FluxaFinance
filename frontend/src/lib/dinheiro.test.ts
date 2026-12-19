import { expect, test } from 'vitest'
import { daApi, forcaDoValor, lerDinheiro, nivelDoCofre, paraApi, paraCampo } from './dinheiro'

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

test('vai e volta da API sem perder centavos', () => {
  for (const c of [1, 10, 1999, 110, 123456789]) {
    expect(daApi(paraApi(c))).toBe(c)
    expect(lerDinheiro(paraCampo(c))).toBe(c)
  }
  expect(daApi(1.1) + daApi(2.2)).toBe(330)
})

test.each([
  ['única categoria, cheia', 1000, null, 1000, 1], ['desce ao retirar, mesmo sendo a única', 300, null, 1000, 0.3],
  ['zerado', 0, null, 0, 0], ['a caminho da meta', 500, 2000, 800, 0.25], ['retirada depois de passar da meta', 3000, 2000, 4000, 0.75],
])('nível do cofre: %s', (_, saldo, meta, maior, nivel) => expect(nivelDoCofre(saldo, meta, maior)).toBe(nivel))
