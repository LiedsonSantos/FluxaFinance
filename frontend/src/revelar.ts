import { useEffect, type RefObject } from 'react'

/**
 * Cada bloco da tela entra em foco quando aparece, uma vez só (skill fluxa-scroll-reveal).
 * O conteúdo é visível por padrão: se algo falhar, nada some.
 */
export function useRevelar(raiz: RefObject<HTMLElement | null>, chave: unknown) {
  useEffect(() => {
    if (!raiz.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver((entradas) => {
      entradas.filter((e) => e.isIntersecting).forEach(({ target }, i) => {
        io.unobserve(target)
        const vidros = [target, ...target.querySelectorAll('[data-glass-host]')]
        // O vidro já tem o próprio desfoque; nele, só subida e opacidade.
        const foco = vidros.length === 1
        target.animate(
          [{ opacity: 0, transform: 'translateY(16px)', ...(foco && { filter: 'blur(6px)' }) }, { opacity: 1, transform: 'none', ...(foco && { filter: 'blur(0)' }) }],
          { duration: 700, delay: Math.min(i * 70, 280), easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' },
        ).onfinish = () => vidros.forEach((v) => v.dispatchEvent(new Event('glass-measure')))
      })
    }, { rootMargin: '0px 0px -40px 0px' })
    for (const bloco of raiz.current.children) io.observe(bloco)
    return () => io.disconnect()
  }, [raiz, chave])
}
