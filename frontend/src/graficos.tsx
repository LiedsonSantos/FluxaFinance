import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { fluxoDoMes, mesCurto, nomeMes, TIPOS, type Dia, type Mes, type Projecao } from './lib/api'
import { daApi, forcaDoValor, reais } from './lib/dinheiro'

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

/** A luz do resultado do mês atrás das barras: verde se sobrou, vermelha se faltou, mais alta e mais forte quanto maior a diferença. Sai de `pe` e vai no máximo até `topo`. */
function Sombra({ x, w, pe, topo, saldo, de }: { x: number; w: number; pe: number; topo: number; saldo: number; de: number }) {
  const id = useId()
  if (!saldo) return null
  const f = forcaDoValor(saldo, de) / 100
  const ponta = pe + (topo - pe) * f
  return (
    <g className="sombra" style={{ transformOrigin: `0 ${pe}px` }}>
      <radialGradient id={id} cx="0" cy="0" r="1" gradientTransform={`translate(0.5 ${topo < pe ? 1 : 0}) scale(0.55 1)`}>
        <stop stopColor={saldo > 0 ? 'var(--ganho)' : 'var(--perda)'} stopOpacity={0.8 * f} /><stop offset="1" stopColor={saldo > 0 ? 'var(--ganho)' : 'var(--perda)'} stopOpacity="0" />
      </radialGradient>
      <rect x={x} y={Math.min(pe, ponta)} width={w} height={Math.abs(pe - ponta)} fill={`url(#${id})`} />
    </g>
  )
}
const LegendaSombra = () => (
  <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-linear-to-r from-(--ganho) to-(--perda) opacity-50" />Luz: sobrou ou faltou no mês</li>
)

export function GraficoMeses({ meses, dias }: { meses: Mes[]; dias: Dia[] }) {
  const saldos = meses.map((m) => fluxoDoMes(dias, m.mes)).map((v) => v.entradas - v.saidas)
  const maiorSaldo = Math.max(...saldos.map(Math.abs))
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
        <LegendaSombra />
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
                aria-label={`${nomeMes(meses[i].mes)}: ${TIPOS.map((t, j) => `${t.plural} ${reais(valores[j])}`).join(', ')}, ${saldos[i] < 0 ? 'faltou' : 'sobrou'} ${reais(Math.abs(saldos[i]))}`}
              >
                <rect x={ESQUERDA + faixa * i} y={TOPO} width={faixa} height={ALTURA - TOPO} fill={ativo === i ? 'var(--campo)' : 'transparent'} />
                <Sombra x={ESQUERDA + faixa * i + 2} w={faixa - 4} pe={BASE} topo={TOPO} saldo={saldos[i]} de={maiorSaldo} />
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
          <Dica x={ESQUERDA + faixa * (ativo + 0.5)} largura={largura} titulo={nomeMes(meses[ativo].mes)} linhas={[...TIPOS.map((t, j): [ReactNode, number] => [t.plural, colunas[ativo][j]]), [saldos[ativo] < 0 ? 'Faltou' : 'Sobrou', Math.abs(saldos[ativo])]]} />
        )}
      </div>
    </figure>
  )
}

const MEIO_FIO = 4

/** Entradas sobem e saídas descem a partir do zero: a direção diz o mesmo que a cor. Barras de vidro, mais cheias quanto maior o valor. Escolher um mês o abre no calendário. */
export function GraficoFluxo({ dias, meses, mes, aoEscolher }: { dias: Dia[]; meses: string[]; mes: string; aoEscolher: (mes: string) => void }) {
  const [ref, largura] = useLargura()
  // Ao lado do calendário, acompanha a altura dele.
  const altura = largura > 480 ? 340 : ALTURA, base = altura - (ALTURA - BASE)
  const [ativo, setAtivo] = useState<number | null>(null)
  const valores = meses.map((m) => fluxoDoMes(dias, m))
  const cima = Math.max(...valores.map((v) => v.entradas)), baixo = Math.max(...valores.map((v) => v.saidas))
  const maior = Math.max(cima, baixo)
  const saldos = valores.map((v) => v.entradas - v.saidas)
  const maiorSaldo = Math.max(...saldos.map(Math.abs))
  const passo = escala(maior)[1]
  const acima = Math.max(1, Math.ceil(cima / passo)), abaixo = Math.ceil(baixo / passo)
  const marcas = Array.from({ length: acima + abaixo + 1 }, (_, i) => (i - abaixo) * passo)
  const y = (v: number) => TOPO + ((acima * passo - v) / ((acima + abaixo) * passo)) * (base - TOPO)
  const faixa = (largura - ESQUERDA) / meses.length
  const barra = Math.min(20, faixa * 0.42)
  const intervalo = Math.ceil(30 / faixa)
  const compacto = maior >= 1000000
  return (
    <figure>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-apoio">
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-(--ganho)" />Entradas, para cima</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-(--perda)" />Saídas, para baixo</li>
        <LegendaSombra />
      </ul>
      <div ref={ref} className="relative" onPointerLeave={() => setAtivo(null)}>
        <svg width={largura} height={altura} role="group" aria-label="Entradas e saídas por mês, em reais">
          <defs>
            <linearGradient id="brilho-barra"><stop offset="0" stopColor="#fff" stopOpacity="0.5" /><stop offset="0.35" stopColor="#fff" stopOpacity="0.08" /><stop offset="0.8" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity="0.28" /></linearGradient>
          </defs>
          {marcas.map((m) => (
            <g key={m}>
              <line x1={ESQUERDA} x2={largura} y1={y(m)} y2={y(m)} stroke={m ? 'var(--linha)' : 'var(--apoio)'} />
              <text x={ESQUERDA - 8} y={y(m) + 4} textAnchor="end" fontSize="12" fill="var(--apoio)" className="numeros">
                {Math.abs(m / 100).toLocaleString('pt-BR', { notation: compacto ? 'compact' : 'standard', maximumFractionDigits: 1 })}
              </text>
            </g>
          ))}
          {valores.map((v, i) => {
            const x = ESQUERDA + faixa * i + (faixa - barra) / 2
            const escolhido = meses[i] === mes
            const desenhar = (valor: number, cor: string, lado: 1 | -1) => {
              if (!valor) return null
              const zero = y(0) - lado, h = Math.max(Math.abs(y(valor * lado) - zero), 2), r = Math.min(MEIO_FIO, h)
              const d = `M${x} ${zero}v${-lado * (h - r)}q0 ${-lado * r} ${r} ${-lado * r}h${barra - 2 * r}q${r} 0 ${r} ${lado * r}V${zero}Z`
              return <g key={cor}><path d={d} fill={cor} fillOpacity={0.3 + (0.6 * forcaDoValor(valor, maior)) / 100} /><path d={d} fill="url(#brilho-barra)" /></g>
            }
            return (
              <g
                key={meses[i]} tabIndex={0} role="button" aria-pressed={escolhido} className="cursor-pointer"
                aria-label={`${nomeMes(meses[i])}: entradas ${reais(v.entradas)}, saídas ${reais(v.saidas)}`}
                onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)} onPointerEnter={() => setAtivo(i)}
                onClick={() => aoEscolher(meses[i])}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aoEscolher(meses[i]) } }}
              >
                <rect x={ESQUERDA + faixa * i} y={TOPO - 4} width={faixa} height={altura - TOPO + 4} rx="10" fill={escolhido || ativo === i ? 'var(--campo)' : 'transparent'} />
                <Sombra x={ESQUERDA + faixa * i + 2} w={faixa - 4} pe={y(0)} topo={saldos[i] > 0 ? TOPO : base} saldo={saldos[i]} de={maiorSaldo} />
                {desenhar(v.entradas, 'var(--ganho)', 1)}
                {desenhar(v.saidas, 'var(--perda)', -1)}
                {(meses.length - 1 - i) % intervalo === 0 && (
                  <text x={x + barra / 2} y={altura - 10} textAnchor="middle" fontSize="12" fontWeight={escolhido ? 700 : 400} fill={escolhido ? 'var(--tinta)' : 'var(--apoio)'}>{mesCurto(meses[i])}</text>
                )}
              </g>
            )
          })}
        </svg>
        {ativo !== null && (
          <Dica x={ESQUERDA + faixa * (ativo + 0.5)} largura={largura} titulo={nomeMes(meses[ativo])} linhas={[['Entradas', valores[ativo].entradas], ['Saídas', valores[ativo].saidas], [saldos[ativo] < 0 ? 'Faltou' : 'Sobrou', Math.abs(saldos[ativo])]]} />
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
