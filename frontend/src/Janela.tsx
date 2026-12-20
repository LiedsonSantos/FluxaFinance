import { useEffect, useRef } from 'react'
import { getGlassEngine } from '@/components/liquid-glass/engine'

const INTERATIVO = 'button, a, input, select, textarea, label, summary, [role=radio], [data-fixo]'
const MARGEM = 12
const entre = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** Um valor preso a uma mola: `k` é a força e `c` o amortecimento. */
class Mola {
  v = 0
  vel = 0
  puxar(alvo: number, k: number, c: number, dt: number) {
    this.vel += ((alvo - this.v) * k - this.vel * c) * dt
    this.v += this.vel * dt
  }
  parada(alvo: number, folga: number) { return Math.abs(alvo - this.v) < folga && Math.abs(this.vel) < folga * 20 }
  fixar(v: number) { this.v = v; this.vel = 0 }
}

/**
 * O peso de uma janela de vidro. Vai dentro do GlassCard ou do diálogo, que é o elemento pai.
 * Arrastada, ela fica presa à mão e se inclina com a velocidade; solta em movimento, desliza e quica na borda da tela.
 * O mouse que passa por cima a balança de leve, menos sobre um formulário: ali o texto tremeria enquanto se preenche. Parada, fica sempre reta, para o texto continuar nítido.
 * Com o dedo, arrasta-se pela alça, para o conteúdo continuar rolando.
 *
 * Com `volta`, a peça tem lugar fixo na página (um cartão, a barra de abas): puxada com o mouse, estica como presa
 * por um elástico e balança de volta. Mudar `impulso` dá nela um empurrão para o lado em que o número andou.
 *
 * Com `firme`, para peças grandes cheias de controles: o mouse que passa a balança só um pouco, e ela inclina e estica bem menos e volta mais depressa.
 */
export function Janela({ volta = false, impulso, firme = false }: { volta?: boolean; impulso?: number; firme?: boolean }) {
  const alca = useRef<HTMLSpanElement>(null)
  const empurrar = useRef((_lado: number) => {})
  const anterior = useRef(impulso)
  useEffect(() => {
    if (impulso !== undefined && anterior.current !== undefined && impulso !== anterior.current) empurrar.current(Math.sign(impulso - anterior.current))
    anterior.current = impulso
  }, [impulso])

  useEffect(() => {
    const janela = alca.current?.parentElement
    if (!janela) return
    const calma = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (volta && calma) return
    const x = new Mola(), y = new Mola(), rx = new Mola(), ry = new Mola(), rz = new Mola()
    const casa = { x: 0, y: 0 }
    const motor = getGlassEngine()
    let andando = false
    let parar = () => {}
    let solta = false
    let mao: { id: number; dx: number; dy: number; altura: number } | null = null
    let ultimo = ''
    /** Pressionada, mas ainda sem andar o bastante para ser um arrasto. */
    let talvez: PointerEvent | null = null
    /** Peça grande inclina menos: a ponta dela anda mais a cada grau. */
    let leve = 1

    /** O passo roda dentro do quadro do motor do vidro, antes de ele desenhar: fora dali, o vidro mostraria sempre o quadro anterior. */
    const acordar = () => {
      if (andando) return
      andando = true
      leve = Math.min(1, 460 / (volta ? Math.max(janela.offsetWidth, janela.offsetHeight) : janela.offsetWidth))
      janela.style.willChange = 'translate, transform'
      if (motor) { parar = motor.drive(passo); return }
      let antes = performance.now()
      const quadro = (agora: number) => {
        const segue = passo((agora - antes) / 1000)
        antes = agora
        if (segue) id = requestAnimationFrame(quadro)
      }
      let id = requestAnimationFrame(quadro)
      parar = () => cancelAnimationFrame(id)
    }
    /** Até onde a janela pode ir sem sair da tela. Medido pelo centro, que a inclinação não muda. */
    const limites = () => {
      const r = janela.getBoundingClientRect()
      const eixo = (centro: number, tamanho: number, tela: number): [number, number] => {
        const a = MARGEM + tamanho / 2 - centro
        const b = tela - MARGEM - tamanho / 2 - centro
        return a > b ? [0, 0] : [a, b]
      }
      return { x: eixo((r.left + r.right) / 2 - x.v, janela.offsetWidth, innerWidth), y: eixo((r.top + r.bottom) / 2 - y.v, janela.offsetHeight, innerHeight) }
    }
    let borda = limites()
    /** Passou da borda: estica como elástico, cada vez mais duro. */
    const elastico = (v: number, [a, b]: [number, number]) => {
      const fora = v < a ? v - a : v > b ? v - b : 0
      return v - fora + (fora * 60) / (60 + Math.abs(fora))
    }
    /** Preso por um elástico: anda quase junto no começo e nunca passa de 160 px. */
    const alcance = firme ? 70 : 160
    const estica = (v: number) => (v * alcance) / (alcance + Math.abs(v))
    const deslizar = (m: Mola, [a, b]: [number, number], dt: number, bater: (forca: number) => void) => {
      m.vel *= Math.exp(-5 * dt)
      m.v += m.vel * dt
      if (m.v >= a && m.v <= b) return
      const para = m.v < a ? a : b
      if ((m.v - para) * m.vel > 0) { bater(m.vel); m.vel *= -0.42 }
      // Volta para dentro depressa, sem salto, quando foi solta além da borda.
      m.v += (para - m.v) * Math.min(1, dt * 14)
    }

    /** Na mão, a janela está sempre onde a mão está; a velocidade, suavizada, só serve para inclinar e para o arremesso. */
    const seguir = (m: Mola, alvo: number, dt: number) => {
      m.vel += (entre((alvo - m.v) / dt, -2600, 2600) - m.vel) * (1 - Math.exp(-dt / 0.035))
      m.v = alvo
    }

    const passo = (decorrido: number) => {
      const total = entre(decorrido, 0.001, 0.032)
      const dt = total / 4
      if (mao) { seguir(x, casa.x, total); seguir(y, casa.y, total) }
      for (let i = 0; i < 4; i++) {
        if (solta) {
          deslizar(x, borda.x, dt, (f) => { ry.vel -= entre(f * 0.05, -70, 70) })
          deslizar(y, borda.y, dt, (f) => { rx.vel += entre(f * 0.05, -70, 70) })
        } else if (!mao) {
          const [k, c] = firme ? [300, 30] : volta ? [210, 15] : [260, 28]
          x.puxar(casa.x, k, c, dt)
          y.puxar(casa.y, k, c, dt)
        }
        // Inclina-se na direção em que vai, e pende do ponto em que foi pega.
        const inclina = !calma && (mao || solta)
        const [c, freio, max] = firme ? [20, 320, 2.5] : volta ? [13, 140, 6] : [18, 300, 4]
        ry.puxar(inclina ? entre(x.vel / freio, -max, max) * leve : 0, 170, c, dt)
        rx.puxar(inclina ? entre(-y.vel / freio, -max, max) * leve : 0, 170, c, dt)
        rz.puxar(inclina && mao ? entre((x.vel / 900) * mao.altura, -1.5, 1.5) * leve : 0, 170, c, dt)
      }
      if (solta && Math.hypot(x.vel, y.vel) < 12) {
        solta = false
        casa.x = entre(Math.round(x.v), ...borda.x)
        casa.y = entre(Math.round(y.v), ...borda.y)
      }
      const quieta = !mao && !solta && x.parada(casa.x, 0.1) && y.parada(casa.y, 0.1) && [rx, ry, rz].every((m) => m.parada(0, 0.03))
      if (quieta) { x.fixar(casa.x); y.fixar(casa.y); for (const m of [rx, ry, rz]) m.fixar(0) }
      const lugar = x.v || y.v ? `${x.v.toFixed(2)}px ${y.v.toFixed(2)}px` : ''
      janela.style.translate = lugar
      janela.style.transform = quieta ? '' : `perspective(1200px) rotateX(${rx.v.toFixed(3)}deg) rotateY(${ry.v.toFixed(3)}deg) rotate(${rz.v.toFixed(3)}deg)`
      janela.dispatchEvent(new CustomEvent('fluxa-inclina', { detail: { x: ry.v, y: -rx.v } }))
      // Só quando sai do lugar o vidro lê de novo o que está atrás dele; a inclinação usa a mesma imagem.
      if (lugar !== ultimo || quieta) medir()
      ultimo = lugar
      if (quieta) { andando = false; janela.style.willChange = '' }
      return !quieta
    }
    const medir = () => janela.dispatchEvent(new Event('glass-measure'))

    empurrar.current = (lado) => { ry.vel += lado * (firme ? 25 : 75) * leve; acordar() }

    /** Enquanto se digita nela ou um menu dela está aberto, a peça não balança com o mouse. */
    const ocupada = () => (document.activeElement?.matches('input, textarea') && janela.contains(document.activeElement)) || janela.querySelector('[aria-expanded=true][aria-haspopup]') !== null

    const mover = (e: PointerEvent) => {
      if (talvez?.pointerId === e.pointerId && Math.hypot(e.clientX - talvez.clientX, e.clientY - talvez.clientY) > 6) segurar(talvez)
      if (mao?.id === e.pointerId) {
        casa.x = volta ? estica(e.clientX - mao.dx) : elastico(e.clientX - mao.dx, borda.x)
        casa.y = volta ? estica(e.clientY - mao.dy) : elastico(e.clientY - mao.dy, borda.y)
        acordar()
      } else if (!mao && !calma && e.pointerType === 'mouse' && !e.buttons && janela.contains(e.target as Node) && !(e.target as Element).closest('form') && !ocupada()) {
        // O mouse esbarra no vidro: o empurrão é proporcional à velocidade da mão.
        const [forca, teto] = firme ? [0.06, 5] : [0.2, 16]
        ry.vel = entre(ry.vel + entre(e.movementX, -40, 40) * forca * leve, -teto, teto)
        rx.vel = entre(rx.vel - entre(e.movementY, -40, 40) * forca * leve, -teto, teto)
        acordar()
      }
    }
    const pegar = (e: PointerEvent) => {
      const onde = e.target as Element
      if (!e.isPrimary || e.button !== 0 || onde.closest(INTERATIVO)) return
      if (volta) { if (e.pointerType === 'mouse') talvez = e; return }
      if (e.pointerType !== 'mouse' && !onde.closest('[data-pega]')) return
      segurar(e)
    }
    const segurar = (e: PointerEvent) => {
      talvez = null
      if (!volta) borda = limites()
      solta = false
      const r = janela.getBoundingClientRect()
      // Pega por cima, pende para trás; por baixo, o contrário.
      mao = { id: e.pointerId, dx: e.clientX - x.v, dy: e.clientY - y.v, altura: entre(1 - (2 * (e.clientY - r.top)) / r.height, -1, 1) }
      casa.x = x.v
      casa.y = y.v
      janela.setPointerCapture(e.pointerId)
      janela.dataset.arrastando = ''
    }
    const soltar = (e: PointerEvent) => {
      talvez = null
      if (mao?.id !== e.pointerId) return
      mao = null
      delete janela.dataset.arrastando
      if (volta) casa.x = casa.y = 0
      else if (calma) { casa.x = entre(x.v, ...borda.x); casa.y = entre(y.v, ...borda.y) } else solta = true
      acordar()
    }
    const ajustar = () => {
      if (volta) return
      borda = limites()
      casa.x = entre(casa.x, ...borda.x)
      casa.y = entre(casa.y, ...borda.y)
      acordar()
    }

    janela.dataset.movel = volta ? 'volta' : ''
    addEventListener('pointermove', mover, { passive: true })
    addEventListener('resize', ajustar)
    // Na janela toda: antes de virar arrasto, o ponteiro ainda pode ser solto fora da peça.
    addEventListener('pointerup', soltar)
    addEventListener('pointercancel', soltar)
    janela.addEventListener('pointerdown', pegar)
    janela.addEventListener('animationend', medir)
    return () => {
      parar()
      empurrar.current = () => {}
      removeEventListener('pointerup', soltar)
      removeEventListener('pointercancel', soltar)
      removeEventListener('pointermove', mover)
      removeEventListener('resize', ajustar)
      janela.removeEventListener('pointerdown', pegar)
      janela.removeEventListener('animationend', medir)
    }
  }, [volta, firme])

  return volta ? <span ref={alca} hidden /> : <span ref={alca} aria-hidden data-pega="" data-glass-skip="" className="pega" />
}
