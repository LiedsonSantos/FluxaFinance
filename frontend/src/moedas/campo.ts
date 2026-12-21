import { Monte, moedasDoSaldo } from './monte'

/**
 * As moedas: pontos de luz amarela num abismo atrás da página. O piso do abismo fica no fim da
 * página (não na janela): rolando até lá, o monte aparece. Cada moeda tem uma profundidade z
 * (1 perto, 3 longe): longe é menor, mais fraca, cai mais devagar na tela e anda menos ao rolar.
 * O piso recua em perspectiva: o fundo do monte sobe na tela. Cada moeda que chega solta um anel
 * de luz no piso (o eco), e a luz do monte acende a paisagem por baixo (a camada `.brilho-moedas`).
 *
 * Mundo: x em px da janela, `a` a altura acima do piso em px da página, z a profundidade.
 */
const ALTURA_DO_MONTE = 0.14
const GRAVIDADE = 900
const TAMANHO = 5
const PERTO = 1
const LONGE = 2.4
/** Quanto o piso mais longe sobe na tela, em parte da altura da janela. */
const HORIZONTE = 0.09
const ANEIS = 8

type Moeda = {
  x: number; a: number; z: number; va: number; vx: number
  coluna: number; nivel: number; folga: number
  fase: number; brilho: number
  /** 0 caindo, 1 no monte, 2 saindo (gasto), 3 explodindo, 4 descartada */
  modo: number; espera: number; vida: number
}
type Anel = { x: number; z: number; t: number }

const VS = `#version 300 es
in vec2 aPos; in vec3 aInfo;
uniform float uTempo; uniform float uTam; uniform vec2 uTela;
out float vBrilho; out float vRaio;
void main() {
  gl_Position = vec4(aPos.x / uTela.x * 2.0 - 1.0, 1.0 - aPos.y / uTela.y * 2.0, 0.0, 1.0);
  // Quase paradas: um respiro lento e pequeno. Só uma em cada dez mostra a cruz, de vez em quando.
  float pisca = 0.9 + 0.1 * sin(uTempo * (0.35 + fract(aInfo.x * 7.0) * 0.5) + aInfo.x * 6.2832);
  float estrela = step(0.9, fract(aInfo.x * 17.0)) * smoothstep(0.6, 1.0, sin(uTempo * 0.5 + aInfo.x * 40.0));
  vBrilho = aInfo.y * pisca;
  vRaio = estrela;
  gl_PointSize = uTam * aInfo.z * (1.0 + estrela * 1.2);
}`
const FS = `#version 300 es
precision mediump float;
in float vBrilho; in float vRaio;
uniform vec3 uCor; uniform vec3 uNucleo;
out vec4 cor;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(d, d);
  float nucleo = exp(-r2 * 90.0);
  float halo = exp(-r2 * 6.0) * 0.35;
  float cruz = (exp(-abs(d.x) * 30.0) * exp(-d.y * d.y * 3.0) + exp(-abs(d.y) * 30.0) * exp(-d.x * d.x * 3.0)) * 0.6 * vRaio;
  vec3 c = (uCor * (halo + cruz) + uNucleo * nucleo) * vBrilho;
  cor = vec4(c, clamp(max(max(c.r, c.g), (nucleo + halo + cruz) * vBrilho), 0.0, 1.0));
}`
// A névoa de luz sobre o piso e os anéis do eco, num triângulo que cobre a tela.
const VS_LUZ = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`
const FS_LUZ = `#version 300 es
precision mediump float;
uniform float uLuz; uniform vec2 uCentro; uniform vec2 uRaio; uniform vec3 uCor; uniform float uPx; uniform float uAltura;
uniform vec4 uAneis[${ANEIS}];
out vec4 cor;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uAltura - gl_FragCoord.y) / uPx;
  vec2 q = (p - uCentro) / uRaio;
  float g = uLuz * exp(-dot(q, q)) * 0.22;
  for (int i = 0; i < ${ANEIS}; i++) {
    vec4 an = uAneis[i];
    if (an.w <= 0.0) continue;
    // Elipse achatada: um círculo deitado no piso.
    vec2 e = (p - an.xy) / vec2(an.z, an.z * 0.2);
    float r = length(e);
    g += an.w * exp(-pow((r - 1.0) * an.z * 0.22, 2.0)) * smoothstep(1.6, 0.6, r);
  }
  cor = vec4(uCor * g, g);
}`

export class CampoDeMoedas {
  private gl: WebGL2RenderingContext
  private prog: WebGLProgram
  private luzProg: WebGLProgram
  private buf: WebGLBuffer
  private vao: WebGLVertexArrayObject
  private dados = new Float32Array(0)
  private moedas: Moeda[] = []
  private lugares = new Map<number, Moeda>()
  private aneis: Anel[] = []
  private ultimoAnel = 0
  private monte!: Monte
  private quadro = 0
  private espera = 0
  private ultimo = 0
  private alvo = 0
  private largura = 0
  private altura = 0
  /** Quanto falta rolar até o fim da página, em px. */
  private falta = 0
  private escuro = true
  private calma = matchMedia('(prefers-reduced-motion: reduce)')
  private luz = 0
  private luzAgora = 0
  /** Cresce a cada moeda que chega e se apaga sozinho: o piso pulsa com a chuva. */
  private pulso = 0
  /** A cada quadro: se algo se move, e onde a luz do monte está na tela (para a paisagem). */
  aoDesenhar: (movendo: boolean, luz: { x: number; y: number; raio: number; forca: number }) => void = () => {}

  static criar(canvas: HTMLCanvasElement) {
    // (preserveDrawingBuffer: o vidro copia este canvas para a foto do fundo, fora do quadro.)
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, alpha: true, preserveDrawingBuffer: true })
    return gl ? new CampoDeMoedas(canvas, gl) : null
  }

  private constructor(private canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.gl = gl
    const programa = (vs: string, fs: string) => {
      const p = gl.createProgram()!
      for (const [tipo, fonte] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(tipo)!
        gl.shaderSource(s, fonte)
        gl.compileShader(s)
        gl.attachShader(p, s)
      }
      gl.linkProgram(p)
      return p
    }
    this.prog = programa(VS, FS)
    this.luzProg = programa(VS_LUZ, FS_LUZ)
    this.buf = gl.createBuffer()!
    this.vao = gl.createVertexArray()!
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    const pos = gl.getAttribLocation(this.prog, 'aPos'), info = gl.getAttribLocation(this.prog, 'aInfo')
    gl.enableVertexAttribArray(pos)
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 20, 0)
    gl.enableVertexAttribArray(info)
    gl.vertexAttribPointer(info, 3, gl.FLOAT, false, 20, 8)
    gl.enable(gl.BLEND)
    this.medir()
  }

  // ---- A projeção: do abismo para a tela.
  private sx(x: number, z: number) { const c = this.largura / 2; return c + (x - c) / z }
  /** O piso na profundidade z, na tela, com a página rolada até o fim. */
  private piso(z: number) { return this.altura - this.altura * HORIZONTE * (1 - 1 / z) * (1 / (1 - 1 / LONGE)) }
  private sy(a: number, z: number) { return this.piso(z) + (this.falta - a) / z }
  /** A altura `a` que fica no topo da tela, um pouco acima dele. */
  private topo(z: number) { return this.falta + (this.piso(z) + 20 + Math.random() * 40) * z }

  private novoMonte(quantas: number) {
    this.monte = new Monte(this.largura, 0, this.altura * ALTURA_DO_MONTE, quantas)
    this.lugares.clear()
  }

  /** O tamanho da janela mudou: o monte é refeito ali mesmo, sem cair de novo. */
  medir() {
    const px = Math.min(2, devicePixelRatio || 1)
    this.largura = innerWidth
    this.altura = innerHeight
    this.canvas.width = Math.round(this.largura * px)
    this.canvas.height = Math.round(this.altura * px)
    this.rolar()
    const quantas = this.moedas.filter((m) => m.modo < 2).length
    this.novoMonte(Math.max(quantas, this.alvo))
    this.moedas = this.moedas.filter((m) => m.modo === 2 || m.modo === 3)
    for (let i = 0; i < quantas; i++) this.nova(false, 0)
    this.pedir()
  }

  /** A página rolou ou mudou de tamanho: o abismo é visto de outro ponto. */
  rolar() {
    const raiz = document.documentElement
    this.falta = Math.max(0, raiz.scrollHeight - innerHeight - scrollY)
    this.pedir()
  }

  definirTema(escuro: boolean) { this.escuro = escuro; this.pedir() }

  /** Quantas moedas o monte deve ter. Com `cair`, as que faltam caem do topo da tela; sem, já estão lá. */
  definir(saldo: number, cair: boolean) {
    const { moedas, excesso } = moedasDoSaldo(saldo)
    this.alvo = moedas
    this.luz = moedas + excesso > 0 ? Math.min(1, 0.15 + Math.log10(moedas + excesso) / 5.5) : 0
    if (!cair || this.calma.matches) this.luzAgora = this.luz
    const tem = this.moedas.filter((m) => m.modo < 2).length
    if (tem === 0) this.novoMonte(moedas)
    else this.monte.passo = this.monte.passoPara(Math.max(moedas, tem))
    if (moedas > tem) {
      const anima = cair && !this.calma.matches
      const duracao = Math.min(3, 0.8 + Math.log10(moedas - tem + 1) * 0.6)
      for (let i = tem; i < moedas; i++) this.nova(anima, Math.random() * duracao)
    } else if (moedas < tem) this.gastar(tem - moedas)
    this.pedir()
  }

  /** Um gasto: as do alto do monte sobem um pouco, brilham e se apagam. As que ainda caíam somem antes. */
  private gastar(quantas: number) {
    for (let i = 0; i < quantas; i++) {
      const lugar = this.monte.tirar()
      if (!lugar) break
      const chave = lugar.coluna * 1e6 + lugar.nivel
      const m = this.lugares.get(chave)
      this.lugares.delete(chave)
      if (!m) continue
      if (m.modo === 0) { m.modo = 4; continue }
      Object.assign(m, { modo: 2, vida: 0, va: 30 + Math.random() * 50, vx: (Math.random() - 0.5) * 15, espera: this.calma.matches ? 0 : Math.random() * 0.6 })
    }
    this.moedas = this.moedas.filter((m) => m.modo !== 4)
  }

  /** Desligar: o monte estoura para cima, com um clarão no piso, e as moedas se apagam no ar. */
  explodir() {
    this.alvo = 0
    this.novoMonte(1)
    this.luz = 0
    this.pulso = 1
    const calma = this.calma.matches
    const c = this.largura / 2
    for (const m of this.moedas) {
      // Do meio para fora, e mais forte perto do meio, como um sopro de baixo.
      const lado = (m.x - c) / (c * m.z)
      Object.assign(m, { modo: 3, vida: 0, espera: calma ? 0 : Math.random() * 0.12, vx: calma ? 0 : (lado * 500 + (Math.random() - 0.5) * 400) * m.z, va: calma ? 0 : (350 + Math.random() * 900) * (1.2 - Math.abs(lado) * 0.5) * m.z })
    }
    this.pedir()
  }

  private nova(caindo: boolean, espera: number) {
    const l = this.monte.colocar()
    // Mais moedas longe que perto: o piso longe é maior.
    const z = PERTO + (LONGE - PERTO) * Math.sqrt(Math.random())
    const c = this.largura / 2
    const m: Moeda = {
      x: c + (l.x - c) * z * 1.05, a: 0, z, va: caindo ? -(30 + Math.random() * 60) : 0, vx: 0,
      coluna: l.coluna, nivel: l.nivel, folga: l.folga, fase: Math.random(), brilho: 0.65 + Math.random() * 0.35,
      modo: caindo ? 0 : 1, espera: caindo ? espera : 0, vida: 0,
    }
    m.a = caindo ? this.topo(z) : this.alturaNoMonte(m)
    this.moedas.push(m)
    this.lugares.set(l.coluna * 1e6 + l.nivel, m)
  }
  private alturaNoMonte(m: Moeda) { return -this.monte.y(m.nivel, m.folga) }

  private pedir() {
    clearTimeout(this.espera)
    if (!this.quadro) this.quadro = requestAnimationFrame(this.passo)
  }

  private passo = (agora: number) => {
    this.quadro = 0
    const dt = this.ultimo && agora - this.ultimo < 200 ? (agora - this.ultimo) / 1000 : 1 / 60
    this.ultimo = agora
    let movendo = false
    const fim: Moeda[] = []
    for (const m of this.moedas) {
      if (m.espera > 0) { m.espera -= dt; movendo = true; fim.push(m); continue }
      if (m.modo === 0) {
        // Cai no abismo, cada vez mais rápido; a longe, devagar na tela. Ao chegar, para, e o piso ecoa.
        const chao = this.alturaNoMonte(m)
        m.va -= GRAVIDADE * dt
        m.a += m.va * dt
        if (m.a <= chao) {
          m.a = chao
          m.modo = 1
          m.va = 0
          this.pulso = Math.min(1, this.pulso + 0.004 / m.z)
          if (agora - this.ultimoAnel > 140 && this.aneis.length < ANEIS) {
            this.ultimoAnel = agora
            this.aneis.push({ x: m.x, z: m.z, t: 0 })
          }
        }
        movendo = true
      } else if (m.modo === 1) {
        const chao = this.alturaNoMonte(m)
        if (Math.abs(chao - m.a) > 0.05) { m.a += (chao - m.a) * Math.min(1, dt * 6); movendo = true }
      } else {
        m.vida += dt
        const vai = m.modo === 2 ? 0.9 : 1.8
        if (m.vida >= vai) continue
        m.vx *= 1 - dt * 2
        m.va = m.modo === 2 ? m.va * (1 - dt * 1.5) : m.va * (1 - dt * 1.2) - 700 * m.z * dt
        m.x += m.vx * dt
        m.a += m.va * dt
        movendo = true
      }
      fim.push(m)
    }
    this.moedas = fim
    for (const an of this.aneis) an.t += dt
    this.aneis = this.aneis.filter((an) => an.t < 1.8)
    if (this.aneis.length) movendo = true
    if (this.pulso > 0.001) { this.pulso *= 1 - Math.min(1, dt * 2.5); movendo = true } else this.pulso = 0
    let paradas = 0
    for (const m of this.moedas) if (m.modo === 1) paradas++
    const luz = this.alvo ? this.luz * Math.min(1, paradas / this.alvo) : 0
    if (Math.abs(luz - this.luzAgora) > 0.002) { this.luzAgora += (luz - this.luzAgora) * Math.min(1, dt * 2.5); movendo = true }
    else this.luzAgora = luz
    this.aoDesenhar(movendo, this.desenhar(agora / 1000))
    if (movendo) this.pedir()
    // O monte parado respira, a 15 quadros por segundo; com movimento reduzido, fica quieto.
    else if (this.moedas.length && !this.calma.matches && !document.hidden) this.espera = window.setTimeout(() => this.pedir(), 66)
  }

  private desenhar(tempo: number): { x: number; y: number; raio: number; forca: number } {
    const gl = this.gl
    const px = this.canvas.width / this.largura
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const cor = this.escuro ? [1, 0.8, 0.16] : [0.95, 0.6, 0.04]
    // A luz do monte, no meio do piso, a uma profundidade média.
    const zm = 1.7
    const luz = Math.min(1.2, this.luzAgora * (1 + this.pulso * 2))
    const centro = { x: this.largura / 2, y: this.sy(this.altura * ALTURA_DO_MONTE * 0.3, zm) }
    const raio = { x: this.largura * (0.35 + 0.3 * this.luzAgora), y: this.altura * (0.06 + 0.1 * this.luzAgora) }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    if (luz > 0.002 || this.aneis.length) {
      gl.useProgram(this.luzProg)
      const u = (n: string) => gl.getUniformLocation(this.luzProg, n)
      gl.uniform1f(u('uLuz'), luz * (this.escuro ? 1 : 0.6))
      gl.uniform2f(u('uCentro'), centro.x, centro.y)
      gl.uniform2f(u('uRaio'), raio.x, raio.y)
      gl.uniform3fv(u('uCor'), cor)
      gl.uniform1f(u('uPx'), px)
      gl.uniform1f(u('uAltura'), this.canvas.height)
      const aneis = new Float32Array(ANEIS * 4)
      this.aneis.forEach((an, i) => {
        const k = an.t / 1.8
        aneis.set([this.sx(an.x, an.z), this.sy(0, an.z), (20 + 260 * Math.sqrt(k)) / an.z, (1 - k) ** 2 * 0.16 / Math.sqrt(an.z) * (this.escuro ? 1 : 0.7)], i * 4)
      })
      gl.uniform4fv(u('uAneis'), aneis)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    const visto = { x: centro.x, y: centro.y, raio: raio.x, forca: luz }
    const n = this.moedas.length
    if (!n) return visto
    if (this.dados.length < n * 5) this.dados = new Float32Array(Math.max(n * 5, 5120))
    const juntas = Math.max(1, this.alvo / this.monte.colunas)
    const base = Math.min(1, 4 / Math.sqrt(juntas))
    let k = 0
    for (const m of this.moedas) {
      if (m.espera > 0 && m.modo === 0) continue
      const x = this.sx(m.x, m.z), y = this.sy(m.a, m.z)
      if (y < -20 || y > this.altura + 20 || x < -20 || x > this.largura + 20) continue
      // Longe é mais fraco: a luz se perde no abismo.
      const perto = 1 / m.z ** 0.3
      let a = m.brilho * perto * (m.modo === 1 ? base : Math.max(base, 0.6))
      if (m.modo === 2) a = m.brilho * perto * Math.max(base, 0.7) * Math.sin(Math.PI * Math.min(1, m.vida / 0.9)) * 1.5
      else if (m.modo === 3) a = m.brilho * perto * Math.max(base, 0.8) * (1 - m.vida / 1.8) ** 1.5 * 1.3
      this.dados[k] = x; this.dados[k + 1] = y; this.dados[k + 2] = m.fase; this.dados[k + 3] = Math.max(0, a); this.dados[k + 4] = 1 / m.z ** 0.8
      k += 5
    }
    if (!k) return visto
    gl.useProgram(this.prog)
    if (this.escuro) gl.blendFunc(gl.ONE, gl.ONE)
    gl.uniform2f(gl.getUniformLocation(this.prog, 'uTela'), this.largura, this.altura)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'uTempo'), this.calma.matches ? 0 : tempo)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'uTam'), TAMANHO * px)
    gl.uniform3fv(gl.getUniformLocation(this.prog, 'uCor'), cor)
    gl.uniform3fv(gl.getUniformLocation(this.prog, 'uNucleo'), this.escuro ? [1, 0.97, 0.75] : [0.8, 0.45, 0])
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    gl.bufferData(gl.ARRAY_BUFFER, this.dados.subarray(0, k), gl.DYNAMIC_DRAW)
    gl.drawArrays(gl.POINTS, 0, k / 5)
    return visto
  }

  destruir() {
    cancelAnimationFrame(this.quadro)
    clearTimeout(this.espera)
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
