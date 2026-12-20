import { useState } from 'react'
import { GlassButton, GlassCard, GlassCounter } from '@/components/liquid-glass'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import type { TelaProps } from '../App'
import { GraficoSobra } from '../graficos'
import { Janela } from '../Janela'
import { api } from '../lib/api'
import { avisar } from '../lib/avisos'
import { paraApi, reais } from '../lib/dinheiro'
import { entradaMedia, gastosDoPlano, tetoDoPlano, totalDosFixos, type Rascunho } from '../lib/plano'
import { ESCURO, PRINCIPAL, SECUNDARIO, VIDRO } from '../ui'

/** Quanto pode sobrar em um ano seguindo o plano de gastos. Os controles mudam o gráfico na hora; nada é gravado antes de "Salvar". */
export function PlanoDoMes({ dados, recarregar }: Pick<TelaProps, 'dados' | 'recarregar'>) {
  const [rascunho, setRascunho] = useState<Rascunho>({})
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const gastos = gastosDoPlano(dados.categorias, rascunho)
  const entra = entradaMedia(dados.meses)
  const teto = tetoDoPlano(gastos)
  const sai = gastos.reduce((s, g) => s + g.plano, totalDosFixos(dados.categorias))
  const sobra = entra - sai
  const mudados = gastos.filter((g) => g.mudou)
  if (!entra && !gastos.length) return null

  const salvar = async () => {
    setErro('')
    setSalvando(true)
    try {
      for (const { categoria: c, plano } of mudados)
        await api(`/categorias/${c.id}`, 'PUT', { nome: c.nome, tipo: c.tipo, valorPlanejado: plano ? paraApi(plano) : null, custoFixo: c.custoFixo })
      await recarregar()
      setRascunho({})
      avisar('Plano salvo', { description: `${reais(sai)} de gastos por mês` })
    } catch (x) {
      setErro((x as Error).message)
      // O que chegou a ser salvo deixa de ser rascunho; o resto continua na tela para tentar de novo.
      await recarregar()
    } finally {
      setSalvando(false)
    }
  }

  return (
    <GlassCard tint={0.5} blur={5} optics={VIDRO} className="acompanha rounded-[40px] p-7 sm:p-10"><Janela volta />
      {entra > 0 ? (
        <>
          <h2 className="text-[15px] font-medium">{sobra < 0 ? 'Pode faltar em 1 ano' : 'Pode sobrar em 1 ano'}</h2>
          <p className="grande mt-1 text-4xl sm:text-6xl"><GlassCounter value={(Math.abs(sobra) * 12) / 100} locales="pt-BR" format={{ style: 'currency', currency: 'BRL' }} follow /></p>
          <p className="mt-1 text-[15px]">Entram {reais(entra)} e saem {reais(sai)} por mês</p>
          <div data-fixo="" className="mt-6"><GraficoSobra inicio={dados.meses[dados.meses.length - 1].mes} sobra={sobra} salva={sobra + gastos.reduce((s, g) => s + g.plano - g.salvo, 0)} /></div>
        </>
      ) : <h2 className="titulo">Distribua um valor na Planilha para ver quanto pode sobrar.</h2>}
      {gastos.length > 0 && (
        <ul data-fixo="" inert={salvando} className="mt-8 grid gap-x-14 gap-y-6 md:grid-cols-2">
          {gastos.map(({ categoria: c, plano }) => (
            <li key={c.id} className="relative max-w-md [&_label]:max-w-[55%] [&_label]:truncate [&_label]:text-base">
              <RangeSlider
                label={c.nome} min={0} max={teto / 100} step={10} size="lg" value={plano / 100} onChange={(v) => setRascunho((r) => ({ ...r, [c.id]: Math.round(v * 100) }))}
                color={ESCURO ? '#8e8e93' : '#000000'} showValue={false} theme={ESCURO ? 'dark' : 'light'}
              />
              <strong className="numeros absolute top-0 right-1 font-semibold">{reais(plano)}</strong>
            </li>
          ))}
        </ul>
      )}
      {erro && <p role="alert" className="mt-5 font-medium text-erro">{erro}</p>}
      {mudados.length > 0 && (
        <div className="mt-7 flex gap-3">
          <GlassButton size="lg" material="tinted" className={PRINCIPAL} disabled={salvando} onClick={() => void salvar()}>{salvando ? 'Salvando…' : 'Salvar'}</GlassButton>
          <GlassButton size="lg" material="tinted" className={SECUNDARIO} disabled={salvando} onClick={() => { setRascunho({}); setErro('') }}>Desfazer</GlassButton>
        </div>
      )}
    </GlassCard>
  )
}
