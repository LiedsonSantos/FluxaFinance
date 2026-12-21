import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { Coins01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { GlassButton } from '../components/liquid-glass/glass-button'
import { useEscuro } from '../lib/tema'
import { CampoDeMoedas } from './campo'

/** Se o monte está à vista (guardado no navegador). */
const CHAVE = 'fluxa-moedas'
const ouvir = (avisar: () => void) => { addEventListener('fluxa-moedas', avisar); return () => removeEventListener('fluxa-moedas', avisar) }
const ligadas = () => localStorage.getItem(CHAVE) !== 'nao'
export const useLigadas = () => useSyncExternalStore(ouvir, ligadas)

function alternar() {
  localStorage.setItem(CHAVE, ligadas() ? 'nao' : 'sim')
  dispatchEvent(new Event('fluxa-moedas'))
}

/** O fundo do abismo: um vão no fim da página, onde o monte fica à vista. */
export function PisoMoedas() {
  const ligado = useLigadas()
  // Ao desligar, o vão espera a explosão acabar: a página não encolhe debaixo dela.
  const [aberto, setAberto] = useState(ligado)
  useEffect(() => {
    if (ligado) return setAberto(true)
    const t = setTimeout(() => setAberto(false), 1400)
    return () => clearTimeout(t)
  }, [ligado])
  return aberto ? <div aria-hidden className="h-[34vh]" /> : null
}

export function BotaoMoedas() {
  const ligado = useLigadas()
  return <GlassButton size="lg" aria-label={ligado ? 'Esconder moedas' : 'Mostrar moedas'} aria-pressed={ligado} className="w-12 !px-0" icon={<HugeiconsIcon icon={Coins01Icon} />} onClick={alternar} />
}

/**
 * O dinheiro no Fluxa, uma moeda por real, no fundo da tela, atrás do vidro (campo.ts). Uma
 * distribuição faz cair as que entraram; um gasto apaga as que saíram. O vidro tira foto do
 * fundo: enquanto elas se movem, ele a tira de novo, poucas vezes por segundo. A luz do monte
 * acende a paisagem pela camada `.brilho-moedas`, que se mistura com ela.
 */
export function Moedas({ saldo, aba = 0 }: { saldo: number; aba?: number }) {
  const tela = useRef<HTMLCanvasElement>(null)
  const brilho = useRef<HTMLDivElement>(null)
  const campo = useRef<CampoDeMoedas | null>(null)
  const primeira = useRef(true)
  const estava = useRef(true)
  const escuro = useEscuro()
  const ligado = useLigadas()

  useEffect(() => {
    const c = CampoDeMoedas.criar(tela.current!)
    if (!c) return
    campo.current = c
    let ultima = 0
    let andava = false
    const reler = () => document.querySelectorAll('[data-glass-host]').forEach((e) => e.dispatchEvent(new Event('glass-measure')))
    c.aoDesenhar = (movendo, l) => {
      // A luz do monte na paisagem: a mesma posição e força da névoa do canvas.
      const b = brilho.current
      if (b) {
        b.style.setProperty('--x', `${l.x}px`)
        b.style.setProperty('--y', `${l.y}px`)
        b.style.setProperty('--raio', `${l.raio}px`)
        b.style.opacity = String(Math.min(1, l.forca))
      }
      const agora = performance.now()
      if (movendo && agora - ultima > 90) { ultima = agora; reler() }
      else if (!movendo && andava) reler()
      andava = movendo
    }
    const medir = () => c.medir()
    let rolou = 0
    const rolar = () => {
      c.rolar()
      // O vidro relê o fundo pouco ao rolar, e uma vez quando a rolagem para.
      clearTimeout(rolou)
      rolou = window.setTimeout(reler, 120)
    }
    // A página muda de tamanho com a aba: o fim dela, onde está o piso, muda junto.
    const tamanho = new ResizeObserver(() => c.rolar())
    tamanho.observe(document.body)
    addEventListener('resize', medir)
    addEventListener('scroll', rolar, { passive: true })
    return () => { removeEventListener('resize', medir); removeEventListener('scroll', rolar); tamanho.disconnect(); clearTimeout(rolou); c.destruir(); campo.current = null }
  }, [])

  useEffect(() => { campo.current?.definirTema(escuro) }, [escuro])

  useEffect(() => {
    const c = campo.current
    if (!c) return
    if (!ligado) {
      if (!primeira.current) c.explodir()
    // Ligar de novo só mostra o monte: chuva, só quando entra dinheiro.
    } else c.definir(saldo, !primeira.current && estava.current)
    primeira.current = false
    estava.current = ligado
  }, [saldo, ligado])

  return (
    <>
      <div ref={brilho} aria-hidden className="brilho-moedas" style={{ opacity: 0 }} />
      <canvas ref={tela} aria-hidden className="moedas" style={{ '--aba': aba } as CSSProperties} />
    </>
  )
}
