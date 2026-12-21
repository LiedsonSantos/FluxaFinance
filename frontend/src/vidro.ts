/**
 * Vidro líquido na forma de um texto. A biblioteca só refrata através de caixas e discos; aqui a mesma curva de refração dela
 * (o desvio 1 - sqrt((2 - x)x) perto da borda) segue o contorno das letras: o meio é plano e deixa ver a paisagem, a borda a entorta.
 * Um só contexto WebGL desenha todos os números, cada um copiado para o canvas dele.
 */
import { temaAtual } from './lib/tema'

const VERTICE = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`

const FRAGMENTO = `#version 300 es
precision highp float;
uniform sampler2D uAntes, uDepois, uArte;
uniform vec2 uTela;      // canvas, em px
uniform float uPx;       // px do canvas por px da página
uniform float uPasso;    // de uAntes (0) a uDepois (1)
uniform float uLetra;    // tamanho da letra
uniform vec2 uLugar;     // canto do canvas dentro da paisagem
uniform vec2 uImagem;    // tamanho da imagem da paisagem na página
uniform vec2 uLuz;       // inclinação do cartão
uniform vec3 uCor;
uniform float uForca;
uniform bool uEscuro;
out vec4 saida;

// Distância até a borda da letra, positiva dentro. Na troca, uma forma afina enquanto a outra engrossa, e onde se tocam elas se fundem como gotas.
float forma(vec2 q) {
  vec2 uv = q * uPx / uTela;
  float b = texture(uDepois, uv).r;
  if (uPasso >= 1.0) return b;
  float some = uLetra * 0.1, gruda = uLetra * 0.28 * uPasso * (1.0 - uPasso) + 1e-3;
  float a = texture(uAntes, uv).r - some * uPasso;
  b -= some * (1.0 - uPasso);
  float h = max(gruda - abs(a - b), 0.0) / gruda;
  return max(a, b) + h * h * gruda * 0.25;
}
float arte(vec2 q) { return dot(texture(uArte, (uLugar + q) / uImagem, 2.0).rgb, vec3(0.2126, 0.7152, 0.0722)); }

void main() {
  vec2 q = vec2(gl_FragCoord.x, uTela.y - gl_FragCoord.y) / uPx;
  float d = forma(q);
  float cobre = smoothstep(-0.5, 0.5, d * uPx);
  if (cobre <= 0.0) { saida = vec4(0.0); return; }
  float e = max(1.0, uLetra * 0.03);
  vec2 fora = -normalize(vec2(forma(q + vec2(e, 0.0)) - forma(q - vec2(e, 0.0)), forma(q + vec2(0.0, e)) - forma(q - vec2(0.0, e))) + 1e-5);

  // A lente: grande angular, para caber paisagem num traço fino, voltada para onde a paisagem tem ondas, e desvio para dentro na borda.
  vec2 centro = uTela / uPx * 0.5;
  vec2 visto = centro + vec2(uImagem.x * 0.42, 0.0) + (q - centro) * 5.0 + uLuz * uLetra * 0.2;
  float x = clamp(d / (uLetra * 0.07), 0.0, 1.0);
  float desvio = 1.0 - sqrt((2.0 - x) * x);
  float luz = arte(visto - fora * desvio * uLetra * (0.8 + 1.8 * uForca));
  // A paisagem clara é quase toda branca e a escura quase toda preta: a curva separa as ondas do resto.
  luz = uEscuro ? pow(luz, 0.6) : smoothstep(0.1, 1.0, pow(luz, 2.4));

  // O corpo: plano e claro no meio, por onde passa a paisagem, e mais denso na borda, onde a luz atravessa mais vidro.
  float abre = uForca * mix(0.25, 1.0, smoothstep(20.0, 60.0, uLetra));
  vec3 cor, borda;
  if (uEscuro) {
    cor = mix(uCor, uCor * mix(0.46, 1.5, luz), abre);
    borda = mix(uCor, vec3(1.0), 0.3 * abre);
  } else {
    cor = mix(uCor, mix(uCor * 0.55, mix(uCor, vec3(1.0), 0.42), luz), abre);
    borda = mix(uCor, uCor * 0.85, abre);
  }
  float beira = 1.0 - smoothstep(0.0, max(0.8, uLetra * 0.03), d);
  cor = mix(cor, borda, beira * 0.8);

  // O fio de luz contorna a letra inteira, um pouco mais forte de um lado e do oposto: aceso só de um lado, pareceria relevo.
  float lado = dot(fora, normalize(vec2(-0.7, -0.75) + uLuz * 0.12));
  float fio = 1.0 - smoothstep(0.0, max(0.7, uLetra * 0.016), abs(d - uLetra * 0.012));
  cor = mix(cor, vec3(1.0), fio * (0.35 + 0.5 * lado * lado) * abre);
  // O meio deixa passar um pouco do cartão.
  saida = vec4(cor, 1.0) * cobre * mix(1.0, 0.9, abre * (1.0 - beira));
}`

type Gl = { gl: WebGL2RenderingContext; em: (n: string) => WebGLUniformLocation | null; tela: HTMLCanvasElement }
let pronto: Gl | null | undefined

function abrir(): Gl | null {
  if (pronto !== undefined) return pronto
  pronto = null
  const tela = document.createElement('canvas')
  const gl = tela.getContext('webgl2', { premultipliedAlpha: true, antialias: false, depth: false })
  if (!gl) return null
  const programa = gl.createProgram()
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, FRAGMENTO]] as const) {
    const s = gl.createShader(tipo)!
    gl.shaderSource(s, fonte)
    gl.compileShader(s)
    gl.attachShader(programa, s)
  }
  gl.linkProgram(programa)
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) return null
  gl.useProgram(programa)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const p = gl.getAttribLocation(programa, 'p')
  gl.enableVertexAttribArray(p)
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
  // A placa de vídeo reiniciou: o texto comum volta a aparecer (desenhar devolve falso).
  tela.addEventListener('webglcontextlost', () => { pronto = null; artes.clear() })
  return (pronto = { gl, em: (n) => gl.getUniformLocation(programa, n), tela })
}

const artes = new Map<string, Promise<{ textura: WebGLTexture; aspecto: number } | null>>()
function carregarArte(url: string) {
  let a = artes.get(url)
  if (!a) {
    a = (async () => {
      const img = new Image()
      img.src = url
      await img.decode()
      const g = abrir()
      if (!g) return null
      const { gl } = g
      const textura = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, textura)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT)
      return { textura, aspecto: img.naturalHeight / img.naturalWidth }
    })().catch(() => null)
    artes.set(url, a)
  }
  return a
}

/** Distância ao quadrado até o zero mais próximo, numa linha (Felzenszwalb e Huttenlocher). */
function linha(f: Float64Array, n: number, v: Int32Array, z: Float64Array, saida: Float64Array) {
  let k = 0
  v[0] = 0
  z[0] = -Infinity
  z[1] = Infinity
  for (let q = 1; q < n; q++) {
    let s: number
    do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (2 * (q - r)) } while (s <= z[k] && --k > -1)
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = Infinity
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    const r = v[k]
    saida[q] = f[r] + (q - r) * (q - r)
  }
}
function distancias(g: Float64Array, w: number, h: number) {
  const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1)
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = g[y * w + x]
    linha(f, h, v, z, d)
    for (let y = 0; y < h; y++) g[y * w + x] = d[y]
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x]
    linha(f, w, v, z, d)
    for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x])
  }
  return g
}
const LONGE = 1e10
/** Para cada ponto, a distância com sinal até a borda do texto, em px da página. O cinza da borda dá a fração de px. */
export function contorno(alfa: Uint8ClampedArray, w: number, h: number, escala: number) {
  const fora = new Float64Array(w * h), dentro = new Float64Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const a = alfa[i * 4 + 3] / 255
    fora[i] = a === 1 ? 0 : a === 0 ? LONGE : Math.max(0, 0.5 - a) ** 2
    dentro[i] = a === 1 ? LONGE : a === 0 ? 0 : Math.max(0, a - 0.5) ** 2
  }
  distancias(fora, w, h)
  distancias(dentro, w, h)
  return Float32Array.from(fora, (f, i) => (dentro[i] - f) / escala)
}

const SOBRA = 4
/** Contornos já calculados: voltar a uma aba ou a um mês não calcula de novo. */
const prontos = new Map<string, Float32Array>()
/** Um número por quadro: todos de uma vez travariam a abertura da tela. */
const fila: (() => void)[] = []
function enfileirar(f: () => void) {
  if (fila.push(f) > 1) return
  const andar = () => { fila[0](); fila.shift(); if (fila.length) requestAnimationFrame(andar) }
  requestAnimationFrame(andar)
}
const caneta = () => document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
let ponto: CanvasRenderingContext2D | undefined
function lerCor(css: string) {
  ponto ??= caneta()
  ponto.clearRect(0, 0, 1, 1)
  ponto.fillStyle = css
  ponto.fillRect(0, 0, 1, 1)
  return [...ponto.getImageData(0, 0, 1, 1).data].slice(0, 3).map((c) => c / 255) as [number, number, number]
}

const arteDaPaisagem = () => /url\("?([^")]+)/.exec(getComputedStyle(document.querySelector('.paisagem')!).backgroundImage)?.[1]

/** Compila o vidro dos números e envia a paisagem à placa de vídeo antes de haver um número na tela. */
export function prepararVidro() {
  const url = arteDaPaisagem()
  if (url) void carregarArte(url)
}

/** Cobre o texto de `alvo` com vidro. Sem WebGL ou com cores forçadas, o texto comum continua à vista. */
export function vidrar(alvo: HTMLElement, canvas: HTMLCanvasElement) {
  const g = matchMedia('(forced-colors: active)').matches ? null : abrir()
  const c2 = canvas.getContext('2d')
  if (!g || !c2) return null
  const { gl, em, tela } = g
  const calma = matchMedia('(prefers-reduced-motion: reduce)'), escuro = { get matches() { return temaAtual() === 'escuro' } }
  const antes = gl.createTexture(), depois = gl.createTexture()
  const luz = { x: 0, y: 0 }
  let texto = '', chave = '', forca = 0, passo = 1, quadro = 0, vivo = true
  let medida = { w: 0, h: 0, px: 1, letra: 1 }
  let arte: Awaited<ReturnType<typeof carregarArte>> = null

  const esculpir = (textos: [string, string]) => {
    const estilo = getComputedStyle(alvo)
    const ctx = caneta()
    const px = Math.max(2, devicePixelRatio)
    const preparar = () => {
      ctx.font = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`
      ctx.letterSpacing = estilo.letterSpacing === 'normal' ? '0px' : estilo.letterSpacing
    }
    preparar()
    const m = ctx.measureText(textos[1])
    const largura = Math.ceil(Math.max(...textos.map((t) => ctx.measureText(t).width))) + SOBRA * 2
    const alturaTexto = alvo.offsetHeight
    const base = (alturaTexto - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent + SOBRA
    const w = Math.round(largura * px), h = Math.round((alturaTexto + SOBRA * 2) * px)
    ctx.canvas.width = w
    ctx.canvas.height = h
    const contornar = (t: string) => {
      const nome = `${ctx.font} ${ctx.letterSpacing} ${w} ${h} ${t}`
      let c = prontos.get(nome)
      if (!c) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, w, h)
        ctx.setTransform(px, 0, 0, px, 0, 0)
        ctx.fillText(t, SOBRA, base)
        c = contorno(ctx.getImageData(0, 0, w, h).data, w, h, px)
        if (prontos.size >= 24) prontos.delete(prontos.keys().next().value!)
        prontos.set(nome, c)
      }
      return c
    }
    preparar()
    textos.forEach((t, i) => {
      gl.bindTexture(gl.TEXTURE_2D, i ? depois : antes)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, contornar(t))
      for (const n of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, n, gl.LINEAR)
      for (const n of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, n, gl.CLAMP_TO_EDGE)
    })
    medida = { w, h, px, letra: parseFloat(estilo.fontSize) }
    canvas.width = w
    canvas.height = h
    canvas.style.width = `${w / px}px`
    canvas.style.height = `${h / px}px`
  }

  const desenhar = () => {
    const fundo = document.querySelector('.paisagem')
    if (!arte || !fundo || !texto || gl.isContextLost()) { delete alvo.dataset.vidro; return }
    const { w, h, px, letra } = medida
    if (tela.width < w) tela.width = w
    if (tela.height < h) tela.height = h
    const f = fundo.getBoundingClientRect(), r = canvas.getBoundingClientRect()
    const imagem = Math.max(innerWidth * 1.15, innerHeight * 1.65)
    gl.viewport(0, 0, w, h)
    ;[antes, depois, arte.textura].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t) })
    gl.uniform1i(em('uAntes'), 0)
    gl.uniform1i(em('uDepois'), 1)
    gl.uniform1i(em('uArte'), 2)
    gl.uniform2f(em('uTela'), w, h)
    gl.uniform1f(em('uPx'), px)
    gl.uniform1f(em('uPasso'), passo)
    gl.uniform1f(em('uLetra'), letra)
    gl.uniform2f(em('uLugar'), r.left - (f.left + f.width / 2 - imagem / 2), r.top - f.top)
    gl.uniform2f(em('uImagem'), imagem, imagem * arte.aspecto)
    gl.uniform2f(em('uLuz'), luz.x, luz.y)
    gl.uniform3f(em('uCor'), ...lerCor(getComputedStyle(alvo).color))
    gl.uniform1f(em('uForca'), forca)
    gl.uniform1i(em('uEscuro'), escuro.matches ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    c2.clearRect(0, 0, w, h)
    c2.drawImage(tela, 0, tela.height - h, w, h, 0, 0, w, h)
    alvo.dataset.vidro = ''
  }
  const pedir = () => { quadro ||= requestAnimationFrame(() => { quadro = 0; if (vivo) desenhar() }) }

  let derreter = 0
  const escorrer = (inicio: number) => {
    cancelAnimationFrame(derreter)
    const andar = (agora: number) => {
      const t = Math.min(1, Math.max(0, (agora - inicio) / 620))
      passo = t * t * (3 - 2 * t)
      desenhar()
      if (t < 1) derreter = requestAnimationFrame(andar)
    }
    derreter = requestAnimationFrame(andar)
  }
  const atualizar = (novaForca: number) => {
    const novo = alvo.textContent ?? ''
    const e = getComputedStyle(alvo)
    const novaChave = `${e.font} ${e.letterSpacing} ${devicePixelRatio} ${alvo.offsetHeight}`
    forca = novaForca / 100
    // Antes de a paisagem chegar não há o que desenhar.
    if (!arte) return
    if (novo !== texto || novaChave !== chave) {
      const troca = texto !== '' && novo !== texto && !calma.matches
      esculpir([troca ? texto : novo, novo])
      texto = novo
      chave = novaChave
      passo = troca ? 0 : 1
      if (troca) return escorrer(performance.now())
    }
    desenhar()
  }
  const trocarArte = async () => {
    const url = arteDaPaisagem()
    const [nova] = await Promise.all([url ? carregarArte(url) : null, document.fonts.ready])
    enfileirar(() => { if (vivo) { arte = nova; atualizar(forca * 100) } })
  }

  const redimensionar = () => atualizar(forca * 100)
  const inclinar = (e: Event) => { Object.assign(luz, (e as CustomEvent<{ x: number; y: number }>).detail); pedir() }
  const cartao = alvo.closest('[data-glass-host], .painel')
  addEventListener('resize', redimensionar)
  addEventListener('fluxa-tema', trocarArte)
  cartao?.addEventListener('glass-measure', pedir)
  cartao?.addEventListener('fluxa-inclina', inclinar)
  void trocarArte()
  return {
    atualizar,
    desfazer: () => {
      vivo = false
      cancelAnimationFrame(quadro)
      cancelAnimationFrame(derreter)
      removeEventListener('resize', redimensionar)
      removeEventListener('fluxa-tema', trocarArte)
      cartao?.removeEventListener('glass-measure', pedir)
      cartao?.removeEventListener('fluxa-inclina', inclinar)
      gl.deleteTexture(antes)
      gl.deleteTexture(depois)
      delete alvo.dataset.vidro
    },
  }
}
