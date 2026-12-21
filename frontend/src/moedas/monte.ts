/**
 * O monte de moedas: uma moeda por real que está no Fluxa (todos os cofres, o Saldo livre também).
 * Aqui só a conta, sem desenho: onde cada moeda para e qual sai primeiro. As colunas são faixas
 * estreitas da tela; uma moeda cai na coluna escolhida e escorrega para a vizinha mais baixa
 * enquanto o monte estiver íngreme, como areia.
 */
export const MAXIMO = 30_000
/** Largura de uma coluna, em px da tela. */
export const COLUNA = 3

/** Quantas moedas o saldo vale: só reais inteiros, até o máximo que se desenha. O resto vira brilho. */
export function moedasDoSaldo(saldo: number) {
  const reais = Math.max(0, Math.floor(saldo + 1e-9))
  return { moedas: Math.min(reais, MAXIMO), excesso: Math.max(0, reais - MAXIMO) }
}

export type Lugar = { coluna: number; nivel: number; folga: number; x: number; y: number }

export class Monte {
  readonly colunas: number
  private alturas: Int32Array
  /** px que cada moeda acrescenta à altura do monte: um monte grande não pode subir pela tela. */
  passo = 1

  constructor(readonly largura: number, readonly chao: number, private alturaMaxima: number, quantas: number, private sorte: () => number = Math.random) {
    this.colunas = Math.max(1, Math.ceil(largura / COLUNA))
    this.alturas = new Int32Array(this.colunas)
    this.passo = this.passoPara(quantas)
  }

  /** O passo para um monte de tantas moedas. Um monte em forma de duna tem o dobro da altura média no meio. */
  passoPara(quantas: number) {
    return Math.min(2.2, Math.max(0.12, (this.alturaMaxima * this.colunas) / Math.max(1, quantas) / 2))
  }

  /** A altura, em px, de uma moeda no nível dado (com `folga` de 0 a 1 dentro do passo). */
  y(nivel: number, folga: number) { return this.chao - (nivel + 0.5 + folga) * this.passo }

  get total() { let s = 0; for (const h of this.alturas) s += h; return s }
  altura(coluna: number) { return this.alturas[coluna] }

  /** Onde a próxima moeda cai: mais vezes perto do meio (duas sortes somadas), e depois escorrega. */
  colocar(): Lugar {
    let c = Math.min(this.colunas - 1, Math.floor(((this.sorte() + this.sorte()) / 2) * this.colunas))
    for (let i = 0; i < this.colunas; i++) {
      const e = c > 0 ? this.alturas[c - 1] : Infinity
      const d = c < this.colunas - 1 ? this.alturas[c + 1] : Infinity
      const h = this.alturas[c]
      const menor = Math.min(e, d)
      if (h - menor < 2) break
      c = e === d ? (this.sorte() < 0.5 ? c - 1 : c + 1) : e < d ? c - 1 : c + 1
    }
    return this.lugar(c, this.alturas[c]++)
  }

  /** A moeda do alto do monte, que é a primeira a sair num gasto. */
  tirar(): Lugar | null {
    let maior = 0
    for (const h of this.alturas) if (h > maior) maior = h
    if (maior === 0) return null
    const candidatas: number[] = []
    for (let c = 0; c < this.colunas; c++) if (this.alturas[c] === maior) candidatas.push(c)
    const c = candidatas[Math.floor(this.sorte() * candidatas.length)]
    return this.lugar(c, --this.alturas[c])
  }

  private lugar(coluna: number, nivel: number): Lugar {
    const folga = this.sorte()
    return { coluna, nivel, folga, x: (coluna + this.sorte()) * COLUNA, y: this.y(nivel, folga) }
  }
}
