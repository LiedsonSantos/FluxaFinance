import { useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons'
import { GlassButtonGroup, GlassButtonGroupItem } from '@/components/liquid-glass'
import { nomeMes, type Dia } from './lib/api'
import { daApi, reais } from './lib/dinheiro'
import { corDoFluxo, NEUTRO, SEMANA, sentido } from './ui'

const curto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const porExtenso = (dia: string) => new Date(`${dia}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })

/** Um mês por vez. Cada dia mostra a diferença entre o que entrou e o que saiu, num vidro mais forte quanto maior o valor. */
export function Calendario({ dias, meses, mes, aoMudar }: { dias: Dia[]; meses: string[]; mes: string; aoMudar: (mes: string) => void }) {
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const doMes = new Map(dias.filter((d) => d.dia.startsWith(mes)).map((d) => [d.dia, { entradas: daApi(d.entradas), saidas: daApi(d.saidas) }]))
  const maior = Math.max(0, ...[...doMes.values()].map((d) => Math.abs(d.entradas - d.saidas)))
  const [ano, numero] = mes.split('-').map(Number)
  const quantos = new Date(ano, numero, 0).getDate()
  const indice = meses.indexOf(mes)
  // Sem escolha neste mês, mostra o último dia com movimento.
  const aberto = escolhido?.startsWith(mes) ? escolhido : [...doMes.keys()].at(-1)
  const detalhe = aberto ? doMes.get(aberto) : undefined
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 aria-live="polite" className="font-semibold">{nomeMes(mes)}</h3>
        <GlassButtonGroup aria-label="Mudar o mês do calendário" className={NEUTRO}>
          <GlassButtonGroupItem aria-label="Mês anterior" disabled={indice <= 0} onClick={() => aoMudar(meses[indice - 1])}><HugeiconsIcon icon={ArrowLeft01Icon} /></GlassButtonGroupItem>
          <GlassButtonGroupItem aria-label="Próximo mês" disabled={indice === meses.length - 1} onClick={() => aoMudar(meses[indice + 1])}><HugeiconsIcon icon={ArrowRight01Icon} /></GlassButtonGroupItem>
        </GlassButtonGroup>
      </div>
      <div aria-hidden className="mb-1 grid grid-cols-7 gap-1 text-center text-[13px] text-apoio">{SEMANA.map((s) => <span key={s}>{s}</span>)}</div>
      <div role="group" aria-label="Dias do mês" className="numeros grid grid-cols-7 gap-1">
        {Array.from({ length: quantos }, (_, i) => {
          const dia = `${mes}-${String(i + 1).padStart(2, '0')}`
          const d = doMes.get(dia)
          const saldo = d ? d.entradas - d.saidas : 0
          return (
            <button
              key={dia} type="button" disabled={!d} aria-pressed={d ? dia === aberto : undefined} onClick={() => setEscolhido(dia)}
              aria-label={d ? `${porExtenso(dia)}: entrou ${reais(d.entradas)}, saiu ${reais(d.saidas)}` : `${porExtenso(dia)}: sem movimento`}
              className={`dia flex h-12 min-w-0 flex-col items-center justify-center leading-tight disabled:cursor-default ${saldo ? sentido(saldo) : ''}`}
              style={{ ...corDoFluxo({ valor: saldo, de: maior }), gridColumnStart: i ? undefined : new Date(ano, numero - 1, 1).getDay() + 1 }}
            >
              <span className={d ? 'text-[15px] font-semibold' : 'text-[15px] text-apoio'}>{i + 1}</span>
              {d && <span className="text-[11px] font-medium whitespace-nowrap">{saldo > 0 ? '+' : saldo < 0 ? '−' : '='}{saldo !== 0 && <span className="max-sm:hidden">{curto.format(Math.abs(saldo) / 100)}</span>}</span>}
            </button>
          )
        })}
      </div>
      <p aria-live="polite" className="mt-3 min-h-12 text-[15px]">
        {aberto && detalhe
          ? <><strong className="font-semibold">{porExtenso(aberto)}:</strong> entrou {reais(detalhe.entradas)}, saiu {reais(detalhe.saidas)}.</>
          : <span className="text-apoio">Nenhuma entrada ou saída neste mês.</span>}
      </p>
    </div>
  )
}
