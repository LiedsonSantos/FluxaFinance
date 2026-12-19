import { useCallback, useEffect, useRef, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { Logout01Icon } from '@hugeicons/core-free-icons'
import { GlassButton, GlassCard, GlassTabs } from '@/components/liquid-glass'
import { GlassToaster } from '@/components/liquid-glass/glass-toast'
import { Entrada } from './Entrada'
import { api, sair, temSessao, type Acumulado, type Categoria, type CategoriaExcluida, type Mes, type Recomendacao } from './lib/api'
import { useRevelar } from './revelar'
import { PRINCIPAL, ROTULOS, VIDRO } from './ui'
import { Cofres } from './telas/Cofres'
import { Historico } from './telas/Historico'
import { Planejar } from './telas/Planejar'
import { Planilha } from './telas/Planilha'
import { Resumo } from './telas/Resumo'

export type Dados = { categorias: Categoria[]; meses: Mes[]; acumulado: Acumulado; recomendacoes: Recomendacao[]; excluidas: CategoriaExcluida[] }
export type TelaProps = { dados: Dados; recarregar: () => Promise<void>; ir: (tela: Tela) => void }

const TELAS = [
  { value: 'resumo', label: 'Resumo' }, { value: 'planilha', label: 'Planilha' }, { value: 'cofres', label: 'Cofres' },
  { value: 'planejar', label: 'Planejar' }, { value: 'historico', label: 'Histórico' },
] as const
export type Tela = (typeof TELAS)[number]['value']
const telaDaUrl = (): Tela => TELAS.find((t) => t.value === location.hash.slice(1))?.value ?? 'resumo'

export function App() {
  const [logado, setLogado] = useState(temSessao)
  useEffect(() => {
    const mudou = () => setLogado(temSessao())
    addEventListener('fluxa-sessao', mudou)
    return () => removeEventListener('fluxa-sessao', mudou)
  }, [])
  return (
    <>
      {logado ? <Painel /> : <Entrada />}
      <GlassToaster title="Notificações" labels={{ less: 'Mostrar menos', clear: 'Limpar' }} />
    </>
  )
}

function Painel() {
  const [tela, setTela] = useState(telaDaUrl)
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')
  const ir = (t: Tela) => { location.hash = t }
  useEffect(() => {
    const mudou = () => { setTela(telaDaUrl()); scrollTo(0, 0) }
    addEventListener('hashchange', mudou)
    return () => removeEventListener('hashchange', mudou)
  }, [])
  const recarregar = useCallback(async () => {
    try {
      const [categorias, meses, acumulado, recomendacoes, excluidas] = await Promise.all([
        api<Categoria[]>('/categorias'), api<Mes[]>('/meses?quantidade=12'), api<Acumulado>('/meses/acumulado'),
        api<Recomendacao[]>('/planejamento/recomendacoes'), api<CategoriaExcluida[]>('/historico/categorias'),
      ])
      setDados({ categorias, meses, acumulado, recomendacoes, excluidas })
      setErro('')
    } catch (e) {
      setErro((e as Error).message)
    }
  }, [])
  useEffect(() => void recarregar(), [recarregar])
  // Uma peça de vidro que flutua: o conteúdo rola por baixo e aparece curvado nas bordas.
  const abas = (size: 'md' | 'lg', className = '') => (
    <GlassCard tint={0.72} blur={3} optics={VIDRO} className="rounded-full p-1">
      <GlassTabs aria-label="Seções" size={size} options={[...TELAS]} value={tela} onValueChange={ir} className={`bg-transparent! ${ROTULOS} ${className}`} highlightClassName="bg-[#d9d9d9] dark:bg-[#4a4a4a]" />
    </GlassCard>
  )
  const conteudo = useRef<HTMLElement>(null)
  useRevelar(conteudo, dados ? tela : null)
  const props = dados && { dados, recarregar, ir }
  return (
    <div>
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-5 sm:px-6">
        <span className="grande text-2xl">FluxaFinance</span>
        <GlassButton size="lg" aria-label="Sair" className="w-12 !px-0" icon={<HugeiconsIcon icon={Logout01Icon} />} onClick={sair} />
      </header>
      <nav aria-label="Principal" className="fixed inset-x-0 top-4 z-30 mx-auto hidden w-fit md:block">{abas('md')}</nav>
      <main ref={conteudo} className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pt-4 pb-32 sm:px-6 md:pb-12">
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
    </div>
  )
}
