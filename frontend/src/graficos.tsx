import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { mesCurto, nomeMes, TIPOS, type Mes, type Projecao } from './lib/api'
import { daApi, reais } from './lib/dinheiro'

function useLargura() {
  const ref = useRef<HTMLDivElement>(null)
  const [largura, setLargura] = useState(600)
  useLayoutEffect(() => {
    const o = new ResizeObserver(([e]) => setLargura(e.contentRect.width))
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [])
  return [ref, largura] as const
}

/** Marcas do eixo em números redondos (1, 2 ou 5 vezes uma potência de dez), em centavos. */
function escala(maximo: number) {
  const bruto = Math.max(maximo, 10000) / 4
  const base = 10 ** Math.floor(Math.log10(bruto))
  const passo = [1, 2, 5, 10].find((m) => m * base >= bruto)! * base
  return Array.from({ length: Math.max(1, Math.ceil(maximo / passo)) + 1 }, (_, i) => i * passo)
}

const ALTURA = 220
const TOPO = 12
const BASE = 190
const ESQUERDA = 56

function Grade({ marcas, y, largura }: { marcas: number[]; y: (v: number) => number; largura: number }) {
  const compacto = marcas.at(-1)! >= 1000000
  return marcas.map((m) => (
    <g key={m}>
      <line x1={ESQUERDA} x2={largura} y1={y(m)} y2={y(m)} stroke="var(--linha)" />
      <text x={ESQUERDA - 8} y={y(m) + 4} textAnchor="end" fontSize="12" fill="var(--apoio)" className="numeros">
        {(m / 100).toLocaleString('pt-BR', { notation: compacto ? 'compact' : 'standard', maximumFractionDigits: 1 })}
      </text>
    </g>
  ))
}

function Dica({ x, largura, titulo, linhas }: { x: number; largura: number; titulo: string; linhas: [ReactNode, number][] }) {
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 w-48 rounded-xl border border-linha bg-superficie p-3 text-[13px] shadow-lg"
      style={{ left: Math.min(Math.max(x - 96, 0), Math.max(largura - 192, 0)) }}
    >
      <p className="mb-1 font-semibold">{titulo}</p>
      {linhas.map(([rotulo, valor], i) => (
        <p key={i} className="flex justify-between gap-2">
          <span className="text-apoio">{rotulo}</span>
          <span className="numeros">{reais(valor)}</span>
        </p>
      ))}
    </div>
  )
}

export function GraficoMeses({ meses }: { meses: Mes[] }) {
  const [ref, largura] = useLargura()
  const [ativo, setAtivo] = useState<number | null>(null)
  const colunas = meses.map((m) => TIPOS.map((t) => m.categorias.filter((c) => c.tipo === t.valor).reduce((s, c) => s + daApi(c.destinado), 0)))
  const marcas = escala(Math.max(...colunas.map((c) => c.reduce((a, b) => a + b, 0))))
  const y = (v: number) => BASE - (v / marcas.at(-1)!) * (BASE - TOPO)
  const faixa = (largura - ESQUERDA) / meses.length
  const barra = Math.min(24, faixa * 0.6)
  const intervalo = Math.ceil(30 / faixa)
  return (
    <figure>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-apoio">
        {TIPOS.map((t) => (
          <li key={t.valor} className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm border border-tinta" style={{ background: t.cor }} />
            {t.plural}
          </li>
        ))}
      </ul>
      <div ref={ref} className="relative" onPointerLeave={() => setAtivo(null)}>
        <svg width={largura} height={ALTURA} role="group" aria-label="Valor destinado por mês e tipo, em reais">
          <Grade marcas={marcas} y={y} largura={largura} />
          {colunas.map((valores, i) => {
            const x = ESQUERDA + faixa * i + (faixa - barra) / 2
            const ultimo = valores.findLastIndex((v) => v > 0)
            return (
              <g
                key={meses[i].mes}
                tabIndex={0}
                role="img"
                onFocus={() => setAtivo(i)}
                onBlur={() => setAtivo(null)}
                onPointerEnter={() => setAtivo(i)}
                aria-label={`${nomeMes(meses[i].mes)}: ${TIPOS.map((t, j) => `${t.plural} ${reais(valores[j])}`).join(', ')}`}
              >
                <rect x={ESQUERDA + faixa * i} y={TOPO} width={faixa} height={ALTURA - TOPO} fill={ativo === i ? 'var(--campo)' : 'transparent'} />
                {valores.map((v, j) => {
                  if (!v) return null
                  const antes = valores.slice(0, j).reduce((a, b) => a + b, 0)
                  const pe = y(antes)
                  const h = Math.max(pe - y(antes + v) - (j === ultimo ? 0 : 2), 1)
                  const r = j === ultimo ? Math.min(4, h) : 0
                  return <path key={j} fill={TIPOS[j].cor} stroke="var(--tinta)" strokeWidth="0.75" d={`M${x} ${pe}V${pe - h + r}q0 ${-r} ${r} ${-r}H${x + barra - r}q${r} 0 ${r} ${r}V${pe}Z`} />
                })}
                {(meses.length - 1 - i) % intervalo === 0 && (
                  <text x={x + barra / 2} y={ALTURA - 10} textAnchor="middle" fontSize="12" fill="var(--apoio)">
                    {mesCurto(meses[i].mes)}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
        {ativo !== null && (
          <Dica x={ESQUERDA + faixa * (ativo + 0.5)} largura={largura} titulo={nomeMes(meses[ativo].mes)} linhas={TIPOS.map((t, j) => [t.plural, colunas[ativo][j]])} />
        )}
      </div>
    </figure>
  )
}

export function GraficoProjecao({ projecao }: { projecao: Projecao }) {
  const [ref, largura] = useLargura()
  const [ativo, setAtivo] = useState<number | null>(null)
  const pontos = projecao.pontos.map((p) => ({ mes: p.mes, atual: daApi(p.saldoAtual), simulado: daApi(p.saldoSimulado) }))
  const ultimo = pontos.length - 1
  const meta = projecao.valorMeta === null ? null : daApi(projecao.valorMeta)
  const marcas = escala(Math.max(meta ?? 0, ...pontos.map((p) => Math.max(p.atual, p.simulado))))
  const y = (v: number) => BASE - (v / marcas.at(-1)!) * (BASE - TOPO)
  const util = largura - ESQUERDA - 20
  const x = (i: number) => ESQUERDA + 8 + (util * i) / ultimo
  const linha = (serie: 'atual' | 'simulado') => pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p[serie])}`).join('')
  const mover = (i: number) => setAtivo(Math.min(ultimo, Math.max(0, i)))
  const intervalo = Math.ceil(pontos.length / Math.max(2, Math.floor(largura / 80)))
  const marcado = ativo ?? ultimo
  return (
    <figure>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-apoio">
        <li className="flex items-center gap-1.5"><span className="h-[3px] w-4 bg-tinta" />Simulado</li>
        <li className="flex items-center gap-1.5"><span className="h-0.5 w-4" style={{ background: 'var(--objetivo)' }} />Ritmo atual</li>
        {meta !== null && <li className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dotted border-tinta" />Meta de {reais(meta)}</li>}
      </ul>
      <div
        ref={ref}
        className="relative touch-pan-y rounded-lg"
        tabIndex={0}
        role="img"
        aria-label={`Estimativa para ${nomeMes(pontos[ultimo].mes)}: ${reais(pontos[ultimo].simulado)} simulado, ${reais(pontos[ultimo].atual)} no ritmo atual. Use as setas para percorrer os meses.`}
        onPointerLeave={() => setAtivo(null)}
        onBlur={() => setAtivo(null)}
        onPointerMove={(e) => mover(Math.round(((e.clientX - e.currentTarget.getBoundingClientRect().left - ESQUERDA - 8) / util) * ultimo))}
        onKeyDown={(e) => {
          const passo = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
          if (!passo) return
          e.preventDefault()
          mover(marcado + passo)
        }}
      >
        <svg width={largura} height={ALTURA} aria-hidden>
          <Grade marcas={marcas} y={y} largura={largura} />
          {meta !== null && <line x1={ESQUERDA} x2={largura} y1={y(meta)} y2={y(meta)} stroke="var(--tinta)" strokeWidth="1.5" strokeDasharray="1.5 4" />}
          <path d={linha('atual')} fill="none" stroke="var(--objetivo)" strokeWidth="2" strokeLinejoin="round" />
          <path d={linha('simulado')} fill="none" stroke="var(--tinta)" strokeWidth="3" strokeLinejoin="round" />
          {pontos.map((p, i) => i % intervalo === 0 && (
            <text key={p.mes} x={x(i)} y={ALTURA - 10} textAnchor={i === ultimo ? 'end' : 'middle'} fontSize="12" fill="var(--apoio)">
              {mesCurto(p.mes)}/{p.mes.slice(2, 4)}
            </text>
          ))}
          {ativo !== null && <line x1={x(ativo)} x2={x(ativo)} y1={TOPO} y2={BASE} stroke="var(--apoio)" />}
          <g stroke="var(--superficie)" strokeWidth="2">
            <circle cx={x(marcado)} cy={y(pontos[marcado].atual)} r="5" fill="var(--objetivo)" />
            <circle cx={x(marcado)} cy={y(pontos[marcado].simulado)} r="6" fill="var(--tinta)" />
          </g>
        </svg>
        {ativo !== null && (
          <Dica x={x(ativo)} largura={largura} titulo={nomeMes(pontos[ativo].mes)} linhas={[['Simulado', pontos[ativo].simulado], ['Ritmo atual', pontos[ativo].atual]]} />
        )}
      </div>
    </figure>
  )
}
