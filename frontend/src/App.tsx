import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { Logout01Icon, Moon02Icon, Settings01Icon, Sun03Icon } from '@hugeicons/core-free-icons'
import { GlassButton, GlassCard, GlassTabs } from '@/components/liquid-glass'
import { GlassToaster } from '@/components/liquid-glass/glass-toast'
import { Configuracoes } from './Configuracoes'
import { Entrada } from './Entrada'
import { Janela } from './Janela'
import { api, consultarEstado, maisCheiasPrimeiro, sair, temSessao, type Acumulado, type Categoria, type CategoriaExcluida, type Dia, type Mes, type Recomendacao, type TaxaCdi } from './lib/api'
import { explodir, prepararOnda } from './lib/onda'
import { trocarTema, useEscuro } from './lib/tema'
import { Logo, PRINCIPAL, ROTULOS, useJanela, VIDRO } from './ui'
import { prepararVidro } from './vidro'
import { Cofres } from './telas/Cofres'
import { Historico } from './telas/Historico'
import { Planejar } from './telas/Planejar'
import { Planilha } from './telas/Planilha'
import { Resumo } from './telas/Resumo'

export type Dados = { categorias: Categoria[]; meses: Mes[]; acumulado: Acumulado; recomendacoes: Recomendacao[]; excluidas: CategoriaExcluida[]; dias: Dia[]; taxaCdi: TaxaCdi }
/** Tudo o que o painel mostra. Com `token`, busca antes de a sessão abrir. */
async function carregarDados(token?: string): Promise<Dados> {
  const ler = <T,>(rota: string) => api<T>(rota, 'GET', undefined, token ? { Authorization: `Bearer ${token}` } : undefined)
  const [categorias, meses, acumulado, recomendacoes, excluidas, dias, taxaCdi] = await Promise.all([
    ler<Categoria[]>('/categorias'), ler<Mes[]>('/meses?quantidade=12'), ler<Acumulado>('/meses/acumulado'),
    ler<Recomendacao[]>('/planejamento/recomendacoes'), ler<CategoriaExcluida[]>('/historico/categorias'), ler<Dia[]>('/meses/dias?quantidade=12'),
    ler<TaxaCdi>('/cofres/taxa-cdi'),
  ])
  // Todas as telas seguem esta ordem.
  return { categorias: maisCheiasPrimeiro(categorias, categorias), meses, acumulado, recomendacoes, excluidas, dias, taxaCdi }
}
export type TelaProps = { dados: Dados; recarregar: () => Promise<void>; ir: (tela: Tela) => void }

const TELAS = [
  { value: 'resumo', label: 'Resumo' }, { value: 'planilha', label: 'Planilha' }, { value: 'cofres', label: 'Cofres' },
  { value: 'planejar', label: 'Planejar' }, { value: 'historico', label: 'Histórico' },
] as const
export type Tela = (typeof TELAS)[number]['value']
const telaDaUrl = (): Tela => TELAS.find((t) => t.value === location.hash.slice(1))?.value ?? 'resumo'

const MOLA = 'linear(0, 0.12, 0.35, 0.58, 0.76, 0.88, 0.96, 1, 1.015, 1.018, 1.013, 1.007, 1.002, 1)'

/**
 * Troca o que está na tela sem piscar: a imagem anterior se funde com a tela nova, que entra deslizando do lado da aba escolhida (`sentido`).
 * A barra de abas fica fora da fusão e responde na hora (styles.css).
 * A espera de 30 ms é para o vidro se desenhar já no lugar final; depois ele só é carregado junto.
 * Na página em si só o lugar é animado, nunca a opacidade: o vidro guardaria a cor desbotada, e os painéis perderiam o desfoque.
 */
function trocar(mudar: () => void, sentido = 0) {
  if (!document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return mudar()
  // Uma troca nova interrompe a anterior, que então rejeita `ready`: é esperado.
  document.startViewTransition(() => {
    flushSync(mudar)
    if (sentido) document.querySelector('main')?.animate([{ transform: `translateX(${sentido * 44}px)` }, { transform: 'none' }], { duration: 420, delay: 30, easing: MOLA })
  }).ready.catch(() => {})
}

const posicao = (tela: Tela) => TELAS.findIndex((t) => t.value === tela)

/** O fundo, visto de um ponto diferente em cada aba (styles.css). O vidro guarda uma imagem do que está atrás: quando o fundo para, ele olha de novo. */
function Paisagem({ aba = 0 }: { aba?: number }) {
  const reler = (quais = '[data-glass-host]') => document.querySelectorAll(quais).forEach((e) => e.dispatchEvent(new Event('glass-measure')))
  const andando = useRef(0)
  // O vidro guarda uma imagem do fundo. Enquanto a paisagem anda, o cartão grande a relê a cada quadro; os demais, menores ou mais opacos, só no fim.
  const acompanhar = () => {
    cancelAnimationFrame(andando.current)
    const quadro = () => { reler('.acompanha'); andando.current = requestAnimationFrame(quadro) }
    quadro()
  }
  const parar = () => { cancelAnimationFrame(andando.current); reler() }
  useEffect(() => () => cancelAnimationFrame(andando.current), [])
  return <div aria-hidden className="paisagem" style={{ '--aba': aba } as CSSProperties} onTransitionRun={acompanhar} onTransitionEnd={parar} onTransitionCancel={parar} />
}

export function App() {
  const janela = useJanela()
  const [logado, setLogado] = useState(temSessao)
  // Os dados que a entrada já buscou: o painel nasce pronto atrás da onda. Chegando no meio dela, eles a interromperiam.
  const iniciais = useRef<Dados | null>(null)
  const antesDeAbrir = useCallback(async (token: string) => { iniciais.current = await carregarDados(token).catch(() => null) }, [])
  useEffect(() => {
    // A onda só depois da animação de entrada da página, para não travá-la.
    let cancelar = () => {}
    const espera = setTimeout(() => { cancelar = prepararOnda(); prepararVidro() }, 1200)
    return () => { clearTimeout(espera); cancelar() }
  }, [])
  useEffect(() => {
    const mudou = () => {
      if (!temSessao()) iniciais.current = null
      setLogado(temSessao())
    }
    addEventListener('fluxa-sessao', mudou)
    return () => removeEventListener('fluxa-sessao', mudou)
  }, [])
  return (
    <>
      {logado ? <Painel iniciais={iniciais.current} /> : <><Paisagem /><Entrada antesDeAbrir={antesDeAbrir} /></>}
      <GlassToaster {...janela} title="Notificações" labels={{ less: 'Mostrar menos', clear: 'Limpar' }} />
    </>
  )
}

/** Troca claro e escuro com a onda da entrada: ela sai do botão e o outro tema aparece atrás dela. */
function BotaoTema() {
  const escuro = useEscuro()
  return (
    <GlassButton size="lg" aria-label={escuro ? 'Usar modo claro' : 'Usar modo escuro'} className="w-12 !px-0" icon={<HugeiconsIcon icon={escuro ? Sun03Icon : Moon02Icon} />}
      onClick={(e) => explodir(e.currentTarget, trocarTema)} />
  )
}

function Painel({ iniciais }: { iniciais: Dados | null }) {
  const [tela, setTela] = useState(telaDaUrl)
  const [dados, setDados] = useState(iniciais)
  const [erro, setErro] = useState('')
  const [teste, setTeste] = useState(false)
  const [configurando, setConfigurando] = useState(false)
  useEffect(() => void consultarEstado().then((s) => setTeste(s.teste), () => {}), [])
  const ir = (t: Tela) => { location.hash = t }
  useEffect(() => {
    let daqui = posicao(telaDaUrl())
    const mudou = () => {
      const la = posicao(telaDaUrl())
      const sentido = Math.sign(la - daqui)
      daqui = la
      trocar(() => { setTela(telaDaUrl()); scrollTo(0, 0) }, sentido)
    }
    addEventListener('hashchange', mudou)
    return () => removeEventListener('hashchange', mudou)
  }, [])
  const carregado = useRef(iniciais !== null)
  const recarregar = useCallback(async () => {
    try {
      const novos = await carregarDados()
      const mostrar = () => { setDados(novos); setErro('') }
      if (carregado.current) mostrar()
      else trocar(mostrar)
      carregado.current = true
    } catch (e) {
      setErro((e as Error).message)
    }
  }, [])
  useEffect(() => { if (!carregado.current) void recarregar() }, [recarregar])
  // Uma peça de vidro que flutua: o conteúdo rola por baixo e aparece curvado nas bordas.
  const abas = (size: 'md' | 'lg', className = '') => (
    <GlassCard tint={0.72} blur={3} optics={VIDRO} className="rounded-full p-1">
      <Janela volta impulso={posicao(tela)} />
      <GlassTabs aria-label="Seções" size={size} options={[...TELAS]} value={tela} onValueChange={ir} className={`bg-transparent! ${ROTULOS} ${className}`} highlightClassName="bg-[#d9d9d9] dark:bg-[#4a4a4a]" />
    </GlassCard>
  )
  const props = dados && { dados, recarregar, ir }
  return (
    <div>
      <Paisagem aba={posicao(tela) - (TELAS.length - 1) / 2} />
      <header id="topo" className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-5 sm:px-6">
        <div>
          <span className="block text-lg sm:text-xl md:max-lg:text-base"><Logo /></span>
          {teste && <span className="block text-[13px] font-medium">Teste: nada é salvo</span>}
        </div>
        <div className="flex gap-2">
          <BotaoTema />
          <GlassButton size="lg" aria-label="Configurações" aria-haspopup="dialog" className="w-12 !px-0" icon={<HugeiconsIcon icon={Settings01Icon} />}
            onClick={(e) => explodir(e.currentTarget, () => flushSync(() => setConfigurando(true)), true)} />
          <GlassButton size="lg" aria-label="Sair" className="w-12 !px-0" icon={<HugeiconsIcon icon={Logout01Icon} />} onClick={sair} />
        </div>
      </header>
      <nav aria-label="Principal" className="fixed inset-x-0 top-4 z-30 mx-auto hidden w-fit md:block">{abas('md')}</nav>
      <main className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pt-4 pb-32 sm:px-6 md:pb-12">
        {erro && (
          <div role="alert" className="painel flex flex-wrap items-center justify-between gap-3">
            <p>{erro}</p>
            <GlassButton material="tinted" className={PRINCIPAL} onClick={() => void recarregar()}>Tentar de novo</GlassButton>
          </div>
        )}
        {!props && !erro && <p role="status" className="painel">Carregando seus dados…</p>}
        {props && tela === 'resumo' && <Resumo {...props} />}
        {props && tela === 'planilha' && <Planilha {...props} />}
        {props && tela === 'cofres' && <Cofres {...props} />}
        {props && tela === 'planejar' && <Planejar {...props} />}
        {props && tela === 'historico' && <Historico {...props} />}
      </main>
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 flex justify-center px-2 pb-[max(12px,env(safe-area-inset-bottom))] md:hidden">
        {abas('lg', 'gap-0! p-0! [&_[role=radio]]:h-11! [&_[role=radio]]:px-2.5! [&_[role=radio]]:text-xs! max-[374px]:[&_[role=radio]]:px-1.5! max-[374px]:[&_[role=radio]]:text-[11px]!')}
      </nav>
      {configurando && <Configuracoes aoFechar={() => setConfigurando(false)} />}
    </div>
  )
}
