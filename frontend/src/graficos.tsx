import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { fluxoDoMes, mesCurto, nomeMes, TIPOS_E_LIVRE, type Dia, type Mes } from './lib/api'
import { daApi, forcaDoValor, luzDoValor, reais } from './lib/dinheiro'
import { somarMeses } from './lib/plano'
import { GlassCard } from '@/components/liquid-glass'
import { VIDRO } from './ui'

function useLargura() {
  const ref = useRef<HTMLDivElement>(null)
  const [largura, setLargura] = useState(600)
  useLayoutEffect(() => {
    const o = new ResizeObserver(([e]) => setLargura((antes) => e.contentRect.width || antes))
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

/** Luz leve atrás das barras, entre as alturas `a` e `b`. Cabe na largura do mês e some aos poucos em todos os lados, então nunca aparece cortada. `forca` vai de 0 a 100. */
function Brilho({ x, w, a, b, forca, cor }: { x: number; w: number; a: number; b: number; forca: number; cor: string }) {
  const id = useId()
  if (!forca || a === b) return null
  return (
    <g className="sombra">
      <radialGradient id={id}>
        {[[0, 0.5], [0.25, 0.4], [0.5, 0.22], [0.75, 0.07], [1, 0]].map(([onde, quanto]) => <stop key={onde} offset={onde} stopColor={cor} stopOpacity={(quanto * forca) / 100} />)}
      </radialGradient>
      <rect x={x} y={Math.min(a, b)} width={w} height={Math.abs(a - b)} fill={`url(#${id})`} />
    </g>
  )
}

export function GraficoMeses({ meses, dias }: { meses: Mes[]; dias: Dia[] }) {
  const saldos = meses.map((m) => fluxoDoMes(dias, m.mes)).map((v) => v.entradas - v.saidas)
  const maiorSaldo = Math.max(...saldos.map(Math.abs))
  const [ref, largura] = useLargura()
  const [ativo, setAtivo] = useState<number | null>(null)
  const colunas = meses.map((m) => TIPOS_E_LIVRE.map((t) => m.categorias.filter((c) => c.tipo === t.valor).reduce((s, c) => s + daApi(c.destinado), 0)))
  const marcas = escala(Math.max(...colunas.map((c) => c.reduce((a, b) => a + b, 0))))
  const y = (v: number) => BASE - (v / marcas.at(-1)!) * (BASE - TOPO)
  const faixa = (largura - ESQUERDA) / meses.length
  const barra = Math.min(24, faixa * 0.6)
  const intervalo = Math.ceil(30 / faixa)
  return (
    <figure>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-apoio">
        {TIPOS_E_LIVRE.map((t) => (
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
                className="mes"
                onFocus={() => setAtivo(i)}
                onBlur={() => setAtivo(null)}
                onPointerEnter={() => setAtivo(i)}
                aria-label={`${nomeMes(meses[i].mes)}: ${TIPOS_E_LIVRE.map((t, j) => `${t.plural} ${reais(valores[j])}`).join(', ')}, ${saldos[i] < 0 ? 'faltou' : 'sobrou'} ${reais(Math.abs(saldos[i]))}`}
              >
                <rect x={ESQUERDA + faixa * i} y={TOPO} width={faixa} height={ALTURA - TOPO} fill="transparent" />
                <Brilho x={ESQUERDA + faixa * i} w={faixa} a={BASE} b={y(valores.reduce((s, v) => s + v, 0))} forca={luzDoValor(saldos[i], maiorSaldo)} cor={saldos[i] < 0 ? 'var(--perda)' : 'var(--ganho)'} />
                {valores.map((v, j) => {
                  if (!v) return null
                  const antes = valores.slice(0, j).reduce((a, b) => a + b, 0)
                  const pe = y(antes)
                  const h = Math.max(pe - y(antes + v) - (j === ultimo ? 0 : 2), 1)
                  const r = j === ultimo ? Math.min(4, h) : 0
                  return <path key={j} fill={TIPOS_E_LIVRE[j].cor} stroke="var(--tinta)" strokeWidth="0.75" d={`M${x} ${pe}V${pe - h + r}q0 ${-r} ${r} ${-r}H${x + barra - r}q${r} 0 ${r} ${r}V${pe}Z`} />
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
          <Dica x={ESQUERDA + faixa * (ativo + 0.5)} largura={largura} titulo={nomeMes(meses[ativo].mes)} linhas={[...TIPOS_E_LIVRE.map((t, j): [ReactNode, number] => [t.plural, colunas[ativo][j]]), [saldos[ativo] < 0 ? 'Faltou' : 'Sobrou', Math.abs(saldos[ativo])]]} />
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
      </ul>
      <div ref={ref} className="relative" onPointerLeave={() => setAtivo(null)}>
        <svg width={largura} height={altura} role="group" aria-label="Entradas e saídas por mês, em reais">
          <defs>
            {/* A barra é mais cheia na ponta e clareia até a linha do zero. */}
            {[['cima', 'var(--ganho)', 0, 1], ['baixo', 'var(--perda)', 1, 0]].map(([id, cor, ponta, zero]) => <linearGradient key={id} id={`barra-${id}`} x1="0" x2="0" y1={ponta} y2={zero}><stop offset="0" stopColor={`${cor}`} /><stop offset="1" stopColor={`${cor}`} stopOpacity="0.35" /></linearGradient>)}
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
              return <g key={cor}><path d={d} fill={`url(#barra-${lado > 0 ? 'cima' : 'baixo'})`} fillOpacity={0.3 + (0.6 * forcaDoValor(valor, maior)) / 100} /><path d={d} fill="url(#brilho-barra)" /></g>
            }
            return (
              <g
                key={meses[i]} tabIndex={0} role="button" aria-pressed={escolhido} className="mes cursor-pointer"
                aria-label={`${nomeMes(meses[i])}: entradas ${reais(v.entradas)}, saídas ${reais(v.saidas)}`}
                onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)} onPointerEnter={() => setAtivo(i)}
                onClick={() => aoEscolher(meses[i])}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aoEscolher(meses[i]) } }}
              >
                <rect x={ESQUERDA + faixa * i} y={TOPO - 4} width={faixa} height={altura - TOPO + 4} fill="transparent" />
                <Brilho x={ESQUERDA + faixa * i} w={faixa} a={y(0)} b={y(v.entradas)} forca={luzDoValor(v.entradas, maior)} cor="var(--ganho)" />
                <Brilho x={ESQUERDA + faixa * i} w={faixa} a={y(0)} b={y(-v.saidas)} forca={luzDoValor(v.saidas, maior)} cor="var(--perda)" />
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

/** Topo arredondado (4 px) e base reta, como pede uma coluna que nasce da linha de base. */
const coluna = (x: number, y: number, w: number, h: number, r = 4) => {
  const c = Math.min(r, w / 2, h)
  return `M${x} ${y + h}V${y + c}q0 ${-c} ${c} ${-c}H${x + w - c}q${c} 0 ${c} ${c}V${y + h}Z`
}

/** Valor curto para o eixo: R$ 800, R$ 12 mil, R$ 1,2 mi. */
const curto = (centavos: number) => {
  const v = centavos / 100
  if (v >= 1e6) return `R$ ${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  if (v >= 1e4) return `R$ ${Math.round(v / 1e3).toLocaleString('pt-BR')} mil`
  return `R$ ${Math.round(v).toLocaleString('pt-BR')}`
}

/**
 * A sobra de cada mês somada à dos anteriores: a escada. Embaixo o que será guardado, em cima o que fica livre, separados por uma fresta. Em 3 anos, cada coluna é um trimestre.
 * A escala é fixa: o topo é `maximo`, o que sobraria sem gasto nenhum além dos fixos. Assim, mexer nos controles só muda a altura das colunas, nunca a grade.
 */
export function GraficoSobra({ hoje, meses, sobra, guardar, maximo }: { hoje: string; meses: number; sobra: number; guardar: number; maximo: number }) {
  const [ref, largura] = useLargura()
  const [ativo, setAtivo] = useState<number | null>(null)
  const id = useId()
  const quantas = Math.min(meses, 12), passo = meses / quantas, ultima = quantas - 1
  const barras = Array.from({ length: quantas }, (_, i) => ({ mes: somarMeses(hoje, (i + 1) * passo), n: (i + 1) * passo }))
  const falta = sobra < 0, total = Math.abs(sobra), guardado = falta ? 0 : Math.min(guardar, sobra), livre = total - guardado
  const marcas = escala(Math.max(maximo, total, 10000) * meses)
  const topo = 22, base = 182, eixo = 64, util = Math.max(0, largura - eixo)
  const y = (v: number) => base - (v / marcas.at(-1)!) * (base - topo)
  const faixa = util / quantas, barra = Math.min(24, faixa * 0.55)
  const cor = falta ? 'var(--perda)' : 'var(--ganho)'
  const mover = (i: number) => setAtivo(Math.min(ultima, Math.max(0, i)))
  return (
    <figure>
      <div
        ref={ref} className="relative touch-pan-y rounded-lg" tabIndex={0} role="img"
        aria-label={`${falta ? 'Pode faltar' : 'Pode sobrar'} ${reais(total * meses)} até ${nomeMes(barras[ultima].mes).toLowerCase()}${falta ? '' : `: ${reais(guardado * meses)} guardados e ${reais(livre * meses)} livres`}. Use as setas para percorrer os meses.`}
        onPointerLeave={() => setAtivo(null)} onBlur={() => setAtivo(null)}
        // Com um botão apertado, o ponteiro está arrastando um controle ao lado e só passa por aqui: destacar uma coluna faria o gráfico piscar.
        onPointerMove={(e) => { if (e.buttons) { if (ativo !== null) setAtivo(null); return } mover(Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left) / faixa)) }}
        onKeyDown={(e) => {
          const lado = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
          if (!lado) return
          e.preventDefault()
          mover((ativo ?? ultima) + lado)
        }}
      >
        <svg width={largura} height={212} aria-hidden>
          <defs>
            <linearGradient id={`${id}-cor`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" style={{ stopColor: `color-mix(in oklab, ${cor} 70%, white)` }} />
              <stop offset="1" style={{ stopColor: cor }} />
            </linearGradient>
          </defs>
          {/* Grade discreta, com os valores à direita. */}
          {marcas.map((m) => (
            <g key={m}>
              <line x1={0} x2={util} y1={y(m)} y2={y(m)} stroke="var(--linha)" />
              {m > 0 && <text x={largura} y={y(m) + 4} textAnchor="end" fontSize="12" fill="var(--apoio)" className="numeros">{curto(m)}</text>}
            </g>
          ))}
          {barras.map(({ mes, n }, i) => {
            const x = faixa * i + (faixa - barra) / 2
            const hg = guardado ? Math.max(2, base - y(guardado * n)) : 0
            const ht = Math.max(3, base - y(total * n))
            // A fresta de 2 px entre o guardado e o livre, na cor do fundo: separa as duas partes sem desenhar borda.
            const temLivre = livre > 0 && ht - hg > 4
            return (
              <g key={mes} opacity={ativo === null || ativo === i ? 1 : 0.75}>
                {temLivre && <path d={coluna(x, base - ht, barra, ht - hg - (hg ? 2 : 0))} fill={`url(#${id}-cor)`} fillOpacity={0.35} />}
                {hg > 0 && <path d={coluna(x, base - hg, barra, hg)} fill={`url(#${id}-cor)`} />}
                {falta && <path d={coluna(x, base - ht, barra, ht)} fill={`url(#${id}-cor)`} />}
                {(faixa > 40 || (ultima - i) % 2 === 0) && <text x={x + barra / 2} y={204} textAnchor="middle" fontSize="12" fill="var(--apoio)">{mesCurto(mes)}{meses > 12 && `/${mes.slice(2, 4)}`}</text>}
              </g>
            )
          })}
          <line x1={0} x2={util} y1={base + 0.5} y2={base + 0.5} stroke="var(--apoio)" strokeOpacity="0.5" />
          {/* Um único valor escrito, num lugar fixo no alto: o total ao fim do período. Preso à coluna, subia e descia a cada movimento dos controles. */}
          <text x={util} y={12} textAnchor="end" fontSize="13" fontWeight="600" fill="var(--tinta)" className="numeros">
            {falta ? 'Falta' : 'Sobra'} {curto(total * barras[ultima].n)} em {mesCurto(barras[ultima].mes)}{meses > 12 && `/${barras[ultima].mes.slice(2, 4)}`}
          </text>
        </svg>
        {ativo !== null && (
          // Detalhe em vidro, com cantos redondos, preso acima da coluna.
          <GlassCard
            tint={0.5} blur={8} optics={VIDRO} aria-hidden
            className="pointer-events-none absolute top-0 z-10 w-48 rounded-[22px] px-4 py-3 text-[13px]"
            style={{ left: Math.min(Math.max(faixa * (ativo + 0.5) - 96, 0), Math.max(largura - 192, 0)) }}
          >
            <p className="mb-1 font-semibold">{nomeMes(barras[ativo].mes)}</p>
            {(falta ? [['Pode faltar', total]] as const : [['Guardado', guardado], ['Livre', livre]] as const).map(([nome, v]) => (
              <p key={nome} className="flex justify-between gap-2"><span className="opacity-75">{nome}</span><span className="numeros">{reais(v * barras[ativo].n)}</span></p>
            ))}
          </GlassCard>
        )}
      </div>
      <div className="mt-2 text-sm">
        {!falta && (
          <ul className="mb-1 flex gap-x-5">
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-(--ganho)" />Guardado</li>
            <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-(--ganho) opacity-35" />Livre</li>
          </ul>
        )}
        <details>
          <summary className="cursor-pointer text-apoio">Ver em tabela</summary>
          <table className="tabela mt-2">
            <thead><tr><th>Até</th>{!falta && <th className="valor">Guardado</th>}<th className="valor">{falta ? 'Pode faltar' : 'Livre'}</th></tr></thead>
            <tbody>
              {barras.map(({ mes, n }) => (
                <tr key={mes}><td>{nomeMes(mes)}</td>{!falta && <td className="valor">{reais(guardado * n)}</td>}<td className="valor">{reais((falta ? total : livre) * n)}</td></tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
    </figure>
  )
}
