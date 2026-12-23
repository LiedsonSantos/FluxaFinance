import { useState } from 'react'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import type { TelaProps } from '../App'
import { GraficoSobra } from '../graficos'
import { Janela } from '../Janela'
import { api, dataCurta, TIPOS } from '../lib/api'
import { avisar } from '../lib/avisos'
import { daApi, paraApi, reais } from '../lib/dinheiro'
import { useEscuro } from '../lib/tema'
import { CDI_RESERVA, entradaDoPlano, entradaMedia, guardarSuposta, itensDoPlano, lerSuposta, lucroSuposto, previsao, soma, tetoDoPlano, type Item, type Rascunho } from '../lib/plano'
import { CampoDinheiro, Marca, PRINCIPAL, ROTULOS, SECUNDARIO, Vazio } from '../ui'

const PERIODOS = [{ value: '6', label: '6 meses' }, { value: '12', label: '1 ano' }, { value: '36', label: '3 anos' }]

/** O plano inteiro num cartão: gastos e dinheiro guardado mudam o gráfico na hora; nada é gravado antes de "Salvar". */
export function Plano({ dados, recarregar }: Pick<TelaProps, 'dados' | 'recarregar'>) {
  const [rascunho, setRascunho] = useState<Rascunho>({})
  const [periodo, setPeriodo] = useState('12')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const itens = itensDoPlano(dados.categorias, dados.meses, rascunho)
  const gastos = itens.filter((i) => i.categoria.tipo === 'DESPESA'), guardados = itens.filter((i) => i.categoria.tipo !== 'DESPESA')
  const escuro = useEscuro()
  const fixos = dados.categorias.filter((c) => c.custoFixo && !c.metaConcluidaEm)
  const totalFixos = fixos.reduce((s, c) => s + daApi(c.valorPlanejado ?? 0), 0)
  const hoje = dados.meses[dados.meses.length - 1].mes, meses = Number(periodo)
  const [suposta, setSuposta] = useState<number | null>(lerSuposta)
  const supor = (valor: number | null) => {
    setSuposta(valor)
    if (valor !== null) guardarSuposta(valor)
  }
  const costume = entradaMedia(dados.meses), entra = entradaDoPlano(dados.meses, suposta ?? 0)
  const teto = tetoDoPlano(itens)
  const sai = totalFixos + soma(gastos), guardar = soma(guardados), sobra = entra - sai
  const mudados = itens.filter((i) => i.mudou)
  if (!dados.categorias.length) return <section className="painel"><Janela volta /><Vazio titulo="Crie uma categoria em Cofres para planejar." /></section>

  const salvar = async () => {
    setErro('')
    setSalvando(true)
    try {
      for (const { categoria: c, plano } of mudados)
        await api(`/categorias/${c.id}`, 'PUT', { nome: c.nome, tipo: c.tipo, valorPlanejado: paraApi(plano), custoFixo: c.custoFixo })
      await recarregar()
      setRascunho({})
      avisar('Plano salvo', { description: `Gastar ${reais(sai)} e guardar ${reais(guardar)} por mês` })
    } catch (x) {
      setErro((x as Error).message)
      // O que chegou a ser salvo deixa de ser rascunho; o resto continua na tela para tentar de novo.
      await recarregar()
    } finally {
      setSalvando(false)
    }
  }
  const controle = (i: Item) => {
    const { categoria: c, plano } = i
    // Até onde este valor pode ir sem os gastos e o que se guarda passarem do que entra no mês; um plano que já passava pode só descer.
    const limite = entra > 0 ? Math.max(plano, plano + sobra - guardar) : undefined
    // A nota de cada controle não aparece nem some enquanto se arrasta: isso empurraria a lista para baixo do dedo.
    const nota = [c.valorPlanejado === null && 'Média recente', c.tipo !== 'DESPESA' && previsao(i, hoje, meses)].filter(Boolean).join(' · ')
    return (
      <li key={c.id} className="relative max-w-md [&_label]:max-w-[55%] [&_label]:truncate [&_label]:text-base">
        <RangeSlider
          label={c.nome} min={0} max={teto / 100} limit={limite === undefined ? undefined : Math.floor(limite / 1000) * 10} step={10} size="lg" value={plano / 100} onChange={(v) => setRascunho((r) => ({ ...r, [c.id]: Math.round(v * 100) }))}
          color={escuro ? '#8e8e93' : '#000000'} showValue={false} theme={escuro ? 'dark' : 'light'}
        />
        <strong className="numeros absolute top-0 right-1 font-semibold">{reais(plano)}</strong>
        {nota && <p className="numeros px-1 text-sm">{nota}</p>}
      </li>
    )
  }

  const botoes = mudados.length > 0 && (
    <div className="flex gap-3">
      <GlassButton size="lg" material="tinted" className={PRINCIPAL} disabled={salvando} onClick={() => void salvar()}>{salvando ? 'Salvando…' : 'Salvar'}</GlassButton>
      <GlassButton size="lg" material="tinted" className={SECUNDARIO} disabled={salvando} onClick={() => { setRascunho({}); setErro('') }}>Desfazer</GlassButton>
    </div>
  )
  const nomePeriodo = PERIODOS.find((p) => p.value === periodo)!.label
  const titulo = `${sobra < 0 ? 'Pode faltar' : 'Pode sobrar'} em ${nomePeriodo}`

  // Em tela larga, o resumo e o gráfico ficam presos à esquerda enquanto a lista de categorias rola à direita: ajusta-se olhando o gráfico.
  // Em tela estreita, uma faixa presa no alto da lista mostra a sobra enquanto se rola.
  return (
    // O mesmo painel das outras abas (Histórico): fundo mais cheio, que deixa o gráfico e os números nítidos.
    <section className="painel acompanha sm:p-8!"><Janela volta firme />
      <div className="grid grid-cols-1 items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-24">
          {entra > 0 ? (
            <>
              {/* Nada aqui muda de tamanho com os controles: as abas têm linha própria e cada número, uma linha só. Assim o gráfico não pula. */}
              <div>
                <div className="flex items-center justify-between gap-3 max-sm:flex-col max-sm:items-start">
                  <h2 className="text-[15px] font-medium whitespace-nowrap">{titulo}</h2>
                  <GlassTabs aria-label="Período" size="md" className={`w-fit shrink-0 ${ROTULOS}`} value={periodo} onValueChange={setPeriodo} options={PERIODOS} />
                </div>
                {/* Texto simples: com os controles mudando o valor a cada movimento, os dígitos que rolam ficavam borrados o tempo todo. */}
                <p className="grande numeros mt-1 truncate text-4xl sm:text-5xl">{reais(Math.abs(sobra) * meses)}</p>
                <p className="numeros mt-1 truncate text-[15px]">Entram {reais(entra)} e saem {reais(sai)} por mês</p>
                <p className="numeros truncate text-[15px] font-medium" aria-live="polite">
                  {sobra < 0 ? 'Falta' : 'Sobra'} no mês <strong className="font-semibold">{reais(Math.abs(sobra))}</strong>
                  {sobra - guardar <= 0 && <span className="font-normal text-apoio"> · no limite do que entra</span>}
                </p>
              </div>
              <div data-fixo=""><GraficoSobra hoje={hoje} meses={meses} sobra={sobra} guardar={guardar} maximo={entra - totalFixos} /></div>
              {sobra >= 0 && guardar > sobra && <p className="text-[15px] font-medium">Para guardar tudo isso, faltam {reais(guardar - sobra)} por mês.</p>}
            </>
          ) : <h2 className="titulo">Distribua um valor na Planilha, ou diga abaixo quanto deve entrar por mês, para ver quanto pode sobrar.</h2>}
          <div className="max-w-md">
            <CampoDinheiro
              rotulo="Quanto deve entrar por mês?" valor={suposta} aoMudar={supor}
              dica={suposta ? 'O cálculo usa este valor em todos os meses. Nada entra nos cofres.' : costume ? `Vazio, o cálculo usa ${reais(costume)}, o que costuma entrar.` : 'O cálculo usa este valor em todos os meses.'}
            />
          </div>
          {erro && <p role="alert" className="font-medium text-erro max-lg:hidden">{erro}</p>}
          <div className="max-lg:hidden">{botoes}</div>
        </div>
        <div data-fixo="" inert={salvando} className="flex min-w-0 flex-col gap-7">
          {entra > 0 && (
            <p aria-hidden className="sticky top-3 z-10 w-fit max-w-full rounded-full border border-linha bg-(--painel) px-4 py-2 text-[15px] backdrop-blur-md lg:hidden">
              {sobra < 0 ? 'Falta' : 'Sobra'} no mês <strong className="numeros font-semibold">{reais(Math.abs(sobra))}</strong>
              <span className="text-apoio max-sm:hidden"> · {reais(Math.abs(sobra) * meses)} em {nomePeriodo}</span>
            </p>
          )}
          {fixos.length > 0 && (
            <section>
              <h3 className="titulo flex items-center gap-2"><Marca tipo="DESPESA" fixo />Custos fixos</h3>
              <p className="mt-1 text-[15px]">{fixos.map((c) => `${c.nome} ${reais(daApi(c.valorPlanejado ?? 0))}`).join(', ')}. Mudam só nos Cofres.</p>
            </section>
          )}
          {TIPOS.map((t) => {
            const doTipo = itens.filter((i) => i.categoria.tipo === t.valor)
            return doTipo.length > 0 && (
              <section key={t.valor}>
                <h3 className="titulo flex items-center gap-2"><Marca tipo={t.valor} />{t.plural}</h3>
                <ul className="mt-3 grid gap-x-14 gap-y-4 md:grid-cols-2 lg:grid-cols-1">{doTipo.map(controle)}</ul>
              </section>
            )
          })}
          {erro && <p role="alert" className="font-medium text-erro lg:hidden">{erro}</p>}
          {botoes && <div className="sticky bottom-4 z-10 lg:hidden">{botoes}</div>}
        </div>
      </div>
      <Lucro dados={dados} itens={itens} meses={meses} periodo={nomePeriodo} />
    </section>
  )
}

/** O lucro suposto de cada categoria no período escolhido. Segue os controles e o período na hora. */
function Lucro({ dados, itens, meses, periodo }: { dados: TelaProps['dados']; itens: Item[]; meses: number; periodo: string }) {
  const taxa = dados.taxaCdi.valor ?? CDI_RESERVA
  const linhas = TIPOS.flatMap((t) => dados.categorias.filter((c) => c.tipo === t.valor && !c.metaConcluidaEm))
    .map((c) => ({ c, ...lucroSuposto(c, itens.find((i) => i.categoria.id === c.id)?.plano ?? 0, taxa, meses) }))
  const guardado = linhas.reduce((s, l) => s + l.guardado, 0), lucro = linhas.reduce((s, l) => s + l.lucro, 0)
  return (
    <section className="mt-10 border-t border-linha pt-6">
      <h3 className="titulo">Lucro suposto em {periodo}</h3>
      <p className="grande numeros mt-1 text-3xl text-(--ganho)">+ {reais(lucro)}</p>
      <table className="tabela mt-4">
        <thead><tr><th>Categoria</th><th className="valor max-sm:hidden">Guardado</th><th className="valor">Lucro total</th><th className="valor max-sm:hidden">Guardado + lucro</th></tr></thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.c.id}>
              <td><span className="flex items-center gap-2"><Marca tipo={l.c.tipo} fixo={l.c.custoFixo} />{l.c.nome}</span></td>
              <td className="valor max-sm:hidden">{reais(l.guardado)}</td>
              <td className="valor font-semibold text-(--ganho)">+ {reais(l.lucro)}</td>
              <td className="valor max-sm:hidden">{reais(l.guardado + l.lucro)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr className="font-semibold"><td>Total</td><td className="valor max-sm:hidden">{reais(guardado)}</td><td className="valor text-(--ganho)">+ {reais(lucro)}</td><td className="valor max-sm:hidden">{reais(guardado + lucro)}</td></tr></tfoot>
      </table>
      <p className="mt-3 text-[13px] text-apoio">Supõe o CDI de {dataCurta(dados.taxaCdi.data ?? '2026-12-21')} em todo o período, já sem o IR, e o valor do plano guardado todo mês. Nas despesas, só rende o que já está no cofre, porque o dinheiro do mês é gasto.</p>
    </section>
  )
}
