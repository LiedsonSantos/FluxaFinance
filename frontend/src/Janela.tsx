import { useEffect, useRef } from 'react'

const INTERATIVO = 'button, a, input, select, textarea, label, summary, [role=radio], [data-fixo]'
const MARGEM = 12
const entre = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** Onde foi o último clique: o pop-up parte dali. */
let clique = { x: 0, y: 0, em: -Infinity }
addEventListener('pointerdown', (e) => { clique = { x: e.clientX, y: e.clientY, em: performance.now() } }, { capture: true, passive: true })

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
 * Arrastada, ela segue a mão com inércia e se inclina; solta em movimento, desliza e quica na borda da tela.
 * O mouse que passa por cima a balança de leve. Parada, fica sempre reta, para o texto continuar nítido.
 * Com o dedo, arrasta-se pela alça, para o conteúdo continuar rolando.
 */
export function Janela({ doClique = false }: { doClique?: boolean }) {
  const alca = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const janela = alca.current?.parentElement
    if (!janela) return
    const calma = matchMedia('(prefers-reduced-motion: reduce)').matches
    const x = new Mola(), y = new Mola(), rx = new Mola(), ry = new Mola(), rz = new Mola()
    const casa = { x: 0, y: 0 }
    let quadro = 0
    let antes = 0
    let solta = false
    let mao: { id: number; dx: number; dy: number; altura: number } | null = null
    let ultimo = ''

    const acordar = () => { if (!quadro) { antes = performance.now(); quadro = requestAnimationFrame(passo) } }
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
    const deslizar = (m: Mola, [a, b]: [number, number], dt: number, bater: (forca: number) => void) => {
      m.vel *= Math.exp(-3.6 * dt)
      m.v += m.vel * dt
      if (m.v >= a && m.v <= b) return
      const para = m.v < a ? a : b
      if ((m.v - para) * m.vel > 0) { bater(m.vel); m.vel *= -0.42 }
      // Volta para dentro depressa, sem salto, quando foi solta além da borda.
      m.v += (para - m.v) * Math.min(1, dt * 14)
    }

    const passo = (agora: number) => {
      quadro = 0
      const total = Math.min(0.032, (agora - antes) / 1000)
      antes = agora
      const dt = total / 4
      for (let i = 0; i < 4; i++) {
        if (solta) {
          deslizar(x, borda.x, dt, (f) => { ry.vel -= entre(f * 0.05, -70, 70) })
          deslizar(y, borda.y, dt, (f) => { rx.vel += entre(f * 0.05, -70, 70) })
        } else {
          const [k, c] = mao ? [520, 38] : [190, 21]
          x.puxar(casa.x, k, c, dt)
          y.puxar(casa.y, k, c, dt)
        }
        // Inclina-se na direção em que vai, e pende do ponto em que foi pega.
        const andando = mao || solta
        ry.puxar(andando ? entre(x.vel / 170, -7, 7) : 0, 150, 13, dt)
        rx.puxar(andando ? entre(-y.vel / 170, -7, 7) : 0, 150, 13, dt)
        rz.puxar(mao ? entre((x.vel / 420) * mao.altura, -3.5, 3.5) : 0, 130, 11, dt)
      }
      if (solta && Math.hypot(x.vel, y.vel) < 12) {
        solta = false
        casa.x = entre(Math.round(x.v), ...borda.x)
        casa.y = entre(Math.round(y.v), ...borda.y)
      }
      const quieta = !solta && x.parada(casa.x, 0.1) && y.parada(casa.y, 0.1) && [rx, ry, rz].every((m) => m.parada(0, 0.03))
      if (quieta) { x.fixar(casa.x); y.fixar(casa.y); for (const m of [rx, ry, rz]) m.fixar(0) } else acordar()
      const lugar = x.v || y.v ? `${x.v.toFixed(2)}px ${y.v.toFixed(2)}px` : ''
      janela.style.translate = lugar
      janela.style.transform = quieta ? '' : `perspective(1200px) rotateX(${rx.v.toFixed(3)}deg) rotateY(${ry.v.toFixed(3)}deg) rotate(${rz.v.toFixed(3)}deg)`
      // Só quando sai do lugar o vidro lê de novo o que está atrás dele; a inclinação usa a mesma imagem.
      if (lugar !== ultimo || quieta) medir()
      ultimo = lugar
    }
    const medir = () => janela.dispatchEvent(new Event('glass-measure'))

    const mover = (e: PointerEvent) => {
      if (mao?.id === e.pointerId) {
        casa.x = elastico(e.clientX - mao.dx, borda.x)
        casa.y = elastico(e.clientY - mao.dy, borda.y)
        if (calma) { x.fixar(entre(casa.x, ...borda.x)); y.fixar(entre(casa.y, ...borda.y)) }
        acordar()
      } else if (!mao && !calma && e.pointerType === 'mouse' && !e.buttons && janela.contains(e.target as Node)) {
        // O mouse esbarra no vidro: o empurrão é proporcional à velocidade da mão.
        ry.vel = entre(ry.vel + entre(e.movementX, -40, 40) * 0.32, -28, 28)
        rx.vel = entre(rx.vel - entre(e.movementY, -40, 40) * 0.32, -28, 28)
        acordar()
      }
    }
    const pegar = (e: PointerEvent) => {
      const onde = e.target as Element
      if (!e.isPrimary || e.button !== 0 || onde.closest(INTERATIVO)) return
      if (e.pointerType !== 'mouse' && !onde.closest('[data-pega]')) return
      borda = limites()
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
      if (mao?.id !== e.pointerId) return
      mao = null
      delete janela.dataset.arrastando
      if (calma) { casa.x = x.v; casa.y = y.v } else solta = true
      acordar()
    }
    const ajustar = () => {
      borda = limites()
      casa.x = entre(casa.x, ...borda.x)
      casa.y = entre(casa.y, ...borda.y)
      acordar()
    }

    if (doClique && !calma && performance.now() - clique.em < 900) {
      const r = janela.getBoundingClientRect()
      x.v = entre((clique.x - (r.left + r.right) / 2) * 0.4, -260, 260)
      y.v = entre((clique.y - (r.top + r.bottom) / 2) * 0.4, -200, 200)
      janela.style.translate = `${x.v}px ${y.v}px`
      acordar()
    }
    janela.dataset.movel = ''
    addEventListener('pointermove', mover, { passive: true })
    addEventListener('resize', ajustar)
    janela.addEventListener('pointerdown', pegar)
    janela.addEventListener('pointerup', soltar)
    janela.addEventListener('pointercancel', soltar)
    janela.addEventListener('animationend', medir)
    return () => {
      cancelAnimationFrame(quadro)
      removeEventListener('pointermove', mover)
      removeEventListener('resize', ajustar)
      janela.removeEventListener('pointerdown', pegar)
      janela.removeEventListener('pointerup', soltar)
      janela.removeEventListener('pointercancel', soltar)
      janela.removeEventListener('animationend', medir)
    }
  }, [doClique])

  return <span ref={alca} aria-hidden data-pega="" data-glass-skip="" className="pega" />
}
