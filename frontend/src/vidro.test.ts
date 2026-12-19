import { expect, test } from 'vitest'
import { contorno } from './vidro'

test('a distância até a borda é positiva dentro da forma e negativa fora', () => {
  const w = 12, h = 9, alfa = new Uint8ClampedArray(w * h * 4)
  for (let y = 2; y < 7; y++) for (let x = 3; x < 9; x++) alfa[(y * w + x) * 4 + 3] = 255
  const d = contorno(alfa, w, h, 1)
  expect(d[4 * w + 5]).toBe(3)
  expect(d[4 * w + 3]).toBe(1)
  expect(d[4 * w + 1]).toBe(-2)
  expect(contorno(alfa, w, h, 2)[4 * w + 5]).toBe(1.5)
})
