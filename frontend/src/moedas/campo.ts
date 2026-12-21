import { Monte, moedasDoSaldo } from './monte'

/**
 * As moedas desenhadas: pontos de luz amarela, quase só brilho, com uma cruz de estrela. Ficam no
 * fundo, atrás do vidro, longe: pequenas. Caem reto até o pé da tela e lá se juntam; a luz de
 * todas se soma e acende o fundo.
 */
const ALTURA_DO_MONTE = 0.1
const GRAVIDADE = 1100
/** px da tela de um ponto: a luz dele, que é bem maior que o núcleo. */
const TAMANHO = 5

type Moeda = {
  x: number; y: number; vy: number; vx: number
  coluna: number; nivel: number; folga: number
  fase: number; brilho: number
  /** 0 caindo, 1 no monte, 2 saindo (gasto), 3 explodindo */
  modo: number; espera: number; vida: number
}

const VS = `#version 300 es
in vec2 aPos; in vec2 aInfo;
uniform vec2 uTela; uniform float uTempo; uniform float uTam;
out float vBrilho; out float vRaio;
void main() {
  gl_Position = vec4(aPos.x / uTela.x * 2.0 - 1.0, 1.0 - aPos.y / uTela.y * 2.0, 0.0, 1.0);
  float pisca = 0.6 + 0.4 * sin(uTempo * (1.1 + fract(aInfo.x * 7.0) * 1.6) + aInfo.x * 6.2832);
  vBrilho = aInfo.y * pisca;
  vRaio = smoothstep(0.82, 1.0, pisca);
  gl_PointSize = uTam * (1.0 + vRaio * 0.8);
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
  float cruz = (exp(-abs(d.x) * 30.0) * exp(-d.y * d.y * 3.0) + exp(-abs(d.y) * 30.0) * exp(-d.x * d.x * 3.0)) * 0.55 * vRaio;
  vec3 c = (uCor * (halo + cruz) + uNucleo * nucleo) * vBrilho;
  cor = vec4(c, clamp(max(max(c.r, c.g), (nucleo + halo + cruz) * vBrilho), 0.0, 1.0));
}`
// O brilho do monte: um triângulo que cobre a tela, mais forte no pé, onde as moedas estão.
const VS_LUZ = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() { vUv = P[gl_VertexID] * 0.5 + 0.5; gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`
const FS_LUZ = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform float uLuz; uniform float uAlto; uniform vec3 uCor;
out vec4 cor;
void main() {
  float x = (vUv.x - 0.5) / 0.55;
  float g = uLuz * exp(-vUv.y / max(0.02, uAlto)) * exp(-x * x) * 0.26;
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
  /** As moedas paradas, pelo lugar no monte: a que sai num gasto é achada aqui. */
  private lugares = new Map<number, Moeda>()
  private monte!: Monte
  private quadro = 0
  private espera = 0
  private ultimo = 0
  private alvo = 0
  private largura = 0
  private altura = 0
  private escuro = true
  private calma = matchMedia('(prefers-reduced-motion: reduce)')
  /** Quanto o monte acende o fundo: de 0 a 1, pelo tamanho do saldo, e quanto já acendeu. */
  private luz = 0
  private luzAgora = 0
  /** A cada quadro desenhado, se algo ainda se move (para o vidro reler o fundo). */
  aoDesenhar: (movendo: boolean) => void = () => {}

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
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 16, 0)
    gl.enableVertexAttribArray(info)
    gl.vertexAttribPointer(info, 2, gl.FLOAT, false, 16, 8)
    gl.enable(gl.BLEND)
    this.medir()
  }

  private novoMonte(quantas: number) {
    this.monte = new Monte(this.largura, this.altura, this.altura * ALTURA_DO_MONTE, quantas)
    this.lugares.clear()
  }

  /** O tamanho da tela mudou: o monte é refeito ali mesmo, sem cair de novo. */
  medir() {
    const px = Math.min(2, devicePixelRatio || 1)
    this.largura = innerWidth
    this.altura = innerHeight
    this.canvas.width = Math.round(this.largura * px)
    this.canvas.height = Math.round(this.altura * px)
    const quantas = this.moedas.filter((m) => m.modo < 2).length
    this.novoMonte(Math.max(quantas, this.alvo))
    this.moedas = this.moedas.filter((m) => m.modo >= 2)
    for (let i = 0; i < quantas; i++) this.nova(false, 0)
    this.pedir()
  }

  definirTema(escuro: boolean) { this.escuro = escuro; this.pedir() }

  /** Quantas moedas o monte deve ter. Com `cair`, as que faltam caem do topo; sem, já estão lá. */
  definir(saldo: number, cair: boolean) {
    const { moedas, excesso } = moedasDoSaldo(saldo)
    this.alvo = moedas
    this.luz = moedas + excesso > 0 ? Math.min(1, 0.15 + Math.log10(moedas + excesso) / 5.5) : 0
    if (!cair || this.calma.matches) this.luzAgora = this.luz
    const tem = this.moedas.filter((m) => m.modo < 2).length
    if (tem === 0) this.novoMonte(moedas)
    // O monte cresce sem subir pela tela: cada moeda ocupa menos altura (ver `passo`).
    else this.monte.passo = this.monte.passoPara(Math.max(moedas, tem))
    if (moedas > tem) {
      const anima = cair && !this.calma.matches
      // A chuva leva mais tempo quanto mais moedas, de 1 a 3,5 s.
      const duracao = Math.min(3.5, 1 + Math.log10(moedas - tem + 1) * 0.7)
      for (let i = tem; i < moedas; i++) this.nova(anima, Math.random() * duracao)
    } else if (moedas < tem) this.gastar(tem - moedas)
    this.pedir()
  }

  /** Um gasto: as do alto do monte sobem um pouco, brilham e se apagam. As que ainda caíam saem antes. */
  private gastar(quantas: number) {
    for (let i = 0; i < quantas; i++) {
      const lugar = this.monte.tirar()
      if (!lugar) break
      const chave = lugar.coluna * 1e6 + lugar.nivel
      const m = this.lugares.get(chave)
      this.lugares.delete(chave)
      if (!m) continue
      if (m.modo === 0) { m.modo = 4; continue }
      Object.assign(m, { modo: 2, vida: 0, vy: -30 - Math.random() * 60, vx: (Math.random() - 0.5) * 20, espera: this.calma.matches ? 0 : Math.random() * 0.6 })
    }
    this.moedas = this.moedas.filter((m) => m.modo !== 4)
  }

  /** Desligar: as moedas explodem para longe de onde foi tocado e se apagam. */
  explodir(x: number, y: number) {
    this.alvo = 0
    this.novoMonte(1)
    this.luz = 0
    const calma = this.calma.matches
    const longe = Math.hypot(this.largura, this.altura)
    for (const m of this.moedas) {
      const dx = m.x - x, dy = m.y - y, d = Math.hypot(dx, dy) || 1
      const forca = calma ? 0 : 400 + Math.random() * 1100
      Object.assign(m, { modo: 3, vida: 0, espera: calma ? 0 : (d / longe) * 0.3, vx: (dx / d) * forca, vy: (dy / d) * forca - 150 })
    }
    this.pedir()
  }

  private nova(caindo: boolean, espera: number) {
    const l = this.monte.colocar()
    const m: Moeda = { x: l.x, y: caindo ? -8 - Math.random() * 30 : l.y, vy: caindo ? 40 + Math.random() * 40 : 0, vx: 0, coluna: l.coluna, nivel: l.nivel, folga: l.folga, fase: Math.random(), brilho: 0.65 + Math.random() * 0.35, modo: caindo ? 0 : 1, espera: caindo ? espera : 0, vida: 0 }
    this.moedas.push(m)
    this.lugares.set(l.coluna * 1e6 + l.nivel, m)
  }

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
        // Reto para baixo, cada vez mais rápido, até o lugar dela no monte; um quique curto e para.
        const chao = this.monte.y(m.nivel, m.folga)
        m.vy += GRAVIDADE * dt
        m.y += m.vy * dt
        if (m.y >= chao) {
          m.y = chao
          if (m.vy > 300) m.vy = -m.vy * 0.12
          else { m.modo = 1; m.vy = 0 }
        }
        movendo = true
      } else if (m.modo === 1) {
        // O passo muda com o tamanho do monte: as paradas descem ou sobem juntas.
        const chao = this.monte.y(m.nivel, m.folga)
        if (Math.abs(chao - m.y) > 0.05) { m.y += (chao - m.y) * Math.min(1, dt * 6); movendo = true }
      } else {
        m.vida += dt
        const vai = m.modo === 2 ? 0.9 : 1.1
        if (m.vida >= vai) continue
        m.vx *= 1 - dt * 2.2
        m.vy = m.modo === 2 ? m.vy * (1 - dt * 1.5) : m.vy * (1 - dt * 2.2) + 600 * dt
        m.x += m.vx * dt
        m.y += m.vy * dt
        movendo = true
      }
      fim.push(m)
    }
    this.moedas = fim
    // A luz do fundo acompanha as moedas que chegam ou saem.
    const luz = this.alvo ? this.luz * Math.min(1, this.moedas.filter((m) => m.modo === 1).length / this.alvo) : 0
    if (Math.abs(luz - this.luzAgora) > 0.002) { this.luzAgora += (luz - this.luzAgora) * Math.min(1, dt * 3); movendo = true }
    else this.luzAgora = luz
    this.desenhar(agora / 1000)
    this.aoDesenhar(movendo)
    if (movendo) this.pedir()
    // O monte parado ainda pisca, a 20 quadros por segundo; com movimento reduzido, fica quieto.
    else if (this.moedas.length && !this.calma.matches && !document.hidden) this.espera = window.setTimeout(() => this.pedir(), 50)
  }

  private desenhar(tempo: number) {
    const gl = this.gl
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const cor = this.escuro ? [1, 0.8, 0.16] : [0.95, 0.62, 0.02]
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    if (this.luzAgora > 0.002) {
      gl.useProgram(this.luzProg)
      gl.uniform1f(gl.getUniformLocation(this.luzProg, 'uLuz'), this.luzAgora * (this.escuro ? 1 : 0.7))
      gl.uniform1f(gl.getUniformLocation(this.luzProg, 'uAlto'), 0.04 + this.luzAgora * 0.07)
      gl.uniform3fv(gl.getUniformLocation(this.luzProg, 'uCor'), cor)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    const n = this.moedas.length
    if (!n) return
    if (this.dados.length < n * 4) this.dados = new Float32Array(Math.max(n * 4, 4096))
    // Muitas moedas umas sobre as outras: cada uma brilha menos, para o monte não estourar em branco.
    const juntas = Math.max(1, this.alvo / this.monte.colunas)
    const base = Math.min(1, 4 / Math.sqrt(juntas))
    for (let i = 0; i < n; i++) {
      const m = this.moedas[i]
      let a = m.brilho * (m.modo === 1 ? base : Math.max(base, 0.6))
      if (m.espera > 0 && m.modo === 0) a = 0
      else if (m.modo === 2) a = m.brilho * Math.max(base, 0.7) * Math.sin(Math.PI * Math.min(1, m.vida / 0.9)) * 1.5
      else if (m.modo === 3) a = m.brilho * Math.max(base, 0.5) * (1 - m.vida / 1.1)
      const k = i * 4
      this.dados[k] = m.x; this.dados[k + 1] = m.y; this.dados[k + 2] = m.fase; this.dados[k + 3] = Math.max(0, a)
    }
    gl.useProgram(this.prog)
    // No escuro a luz se soma; no claro, um âmbar quente por cima, que não some no branco.
    if (this.escuro) gl.blendFunc(gl.ONE, gl.ONE)
    const px = this.canvas.width / this.largura
    gl.uniform2f(gl.getUniformLocation(this.prog, 'uTela'), this.largura, this.altura)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'uTempo'), this.calma.matches ? 0 : tempo)
    gl.uniform1f(gl.getUniformLocation(this.prog, 'uTam'), TAMANHO * px)
    gl.uniform3fv(gl.getUniformLocation(this.prog, 'uCor'), cor)
    gl.uniform3fv(gl.getUniformLocation(this.prog, 'uNucleo'), this.escuro ? [1, 0.97, 0.75] : [0.8, 0.45, 0])
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    gl.bufferData(gl.ARRAY_BUFFER, this.dados.subarray(0, n * 4), gl.DYNAMIC_DRAW)
    gl.drawArrays(gl.POINTS, 0, n)
  }

  destruir() {
    cancelAnimationFrame(this.quadro)
    clearTimeout(this.espera)
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
