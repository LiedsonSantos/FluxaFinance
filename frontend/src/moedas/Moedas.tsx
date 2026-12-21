import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from 'react'
import { Coins01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { GlassButton } from '../components/liquid-glass/glass-button'
import { useEscuro } from '../lib/tema'
import { CampoDeMoedas } from './campo'

/** Se o monte está à vista (guardado no navegador), e de onde veio o toque que o desligou. */
const CHAVE = 'fluxa-moedas'
let origem: { x: number; y: number } | null = null
const ouvir = (avisar: () => void) => { addEventListener('fluxa-moedas', avisar); return () => removeEventListener('fluxa-moedas', avisar) }
const ligadas = () => localStorage.getItem(CHAVE) !== 'nao'
const useLigadas = () => useSyncExternalStore(ouvir, ligadas)

function alternar(botao: HTMLElement) {
  const r = botao.getBoundingClientRect()
  origem = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  localStorage.setItem(CHAVE, ligadas() ? 'nao' : 'sim')
  dispatchEvent(new Event('fluxa-moedas'))
}

export function BotaoMoedas() {
  const ligado = useLigadas()
  return <GlassButton size="lg" aria-label={ligado ? 'Esconder moedas' : 'Mostrar moedas'} aria-pressed={ligado} className="w-12 !px-0" icon={<HugeiconsIcon icon={Coins01Icon} />} onClick={(e) => alternar(e.currentTarget)} />
}

/**
 * O dinheiro no Fluxa, uma moeda por real, no fundo da tela, atrás do vidro (campo.ts). Uma
 * distribuição faz cair as que entraram; um gasto apaga as que saíram. O vidro tira foto do
 * fundo: enquanto elas se movem, ele a tira de novo, poucas vezes por segundo.
 */
export function Moedas({ saldo, aba = 0 }: { saldo: number; aba?: number }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const campo = useRef<CampoDeMoedas | null>(null)
  const primeira = useRef(true)
  const escuro = useEscuro()
  const ligado = useLigadas()

  useEffect(() => {
    const c = CampoDeMoedas.criar(tela.current!)
    if (!c) return
    campo.current = c
    let ultima = 0
    let andava = false
    const reler = () => document.querySelectorAll('[data-glass-host]').forEach((e) => e.dispatchEvent(new Event('glass-measure')))
    c.aoDesenhar = (movendo) => {
      const agora = performance.now()
      if (movendo && agora - ultima > 90) { ultima = agora; reler() }
      else if (!movendo && andava) reler()
      andava = movendo
    }
    const medir = () => c.medir()
    addEventListener('resize', medir)
    return () => { removeEventListener('resize', medir); c.destruir(); campo.current = null }
  }, [])

  useEffect(() => { campo.current?.definirTema(escuro) }, [escuro])

  useEffect(() => {
    const c = campo.current
    if (!c) return
    if (!ligado) {
      if (!primeira.current) { const o = origem ?? { x: innerWidth / 2, y: innerHeight }; c.explodir(o.x, o.y) }
    } else c.definir(saldo, !primeira.current)
    primeira.current = false
  }, [saldo, ligado])

  return <canvas ref={tela} aria-hidden className="moedas" style={{ '--aba': aba } as CSSProperties} />
}
