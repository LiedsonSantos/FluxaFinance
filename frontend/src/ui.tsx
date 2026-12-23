import { useEffect, useId, useRef, useState, type ComponentProps, type CSSProperties, type FocusEvent, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft01Icon, ArrowLeftDoubleIcon, ArrowRight01Icon, ArrowRightDoubleIcon, ViewIcon, ViewOffSlashIcon } from '@hugeicons/core-free-icons'
import { GlassSlideToConfirm } from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import type { GlassOptics } from '@/components/liquid-glass/glass-layer'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { Janela } from './Janela'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { lerDinheiro, luzDoValor, paraCampo, type Centavos } from './lib/dinheiro'
import { api, tipoDe, type Tipo } from './lib/api'
import { vidrar } from './vidro'
import { useEscuro } from './lib/tema'

const entrada = 'h-11 w-full rounded-full bg-current/8 px-4 text-base outline-offset-2 placeholder:opacity-60 disabled:opacity-50'
// Tingido: não relê a página atrás a cada campo, o que travava a abertura das janelas.
const CAMPO = 'w-full bg-white text-black dark:bg-[#141416] dark:text-white'

type CampoProps = { rotulo: string; dica?: string; aoMudar?: (v: string) => void } & Omit<ComponentProps<typeof GlassInput>, 'size' | 'onValueChange' | 'className'>

/** Campo de vidro: o botão de limpar se desprende da ponta como uma gota enquanto há texto. */
export function Campo({ rotulo, dica, aoMudar, ...resto }: CampoProps) {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="px-1 text-sm font-medium">{rotulo}</label>
      <GlassInput id={id} size="lg" material="tinted" className={CAMPO} clearLabel="Limpar" clearable={resto.type !== 'password'} aria-describedby={dica ? `${id}-d` : undefined} onValueChange={aoMudar} {...resto} />
      {dica && <p id={`${id}-d`} className="px-1 text-[13px] opacity-80">{dica}</p>}
    </div>
  )
}

/** Campo de senha com o botão de mostrar o que foi digitado. */
export function CampoSenha(props: Omit<CampoProps, 'type' | 'end'>) {
  const [visivel, setVisivel] = useState(false)
  return (
    <Campo
      {...props} type={visivel ? 'text' : 'password'} clearable={false} autoCapitalize="none" spellCheck={false}
      end={
        <button type="button" aria-label="Mostrar senha" aria-pressed={visivel} onClick={() => setVisivel(!visivel)} className="-mr-2.5 grid size-9 place-items-center rounded-full">
          <HugeiconsIcon icon={visivel ? ViewOffSlashIcon : ViewIcon} />
        </button>
      }
    />
  )
}

type DinheiroProps = { valor: Centavos | null; aoMudar: (c: Centavos | null) => void; autoFocus?: boolean; disabled?: boolean; 'aria-label'?: string }

/** Aceita digitação livre e formata ao sair. Valor inválido vira null e bloqueia o envio. */
function useDinheiro(valor: Centavos | null, aoMudar: (c: Centavos | null) => void) {
  const [texto, setTexto] = useState(valor ? paraCampo(valor) : '')
  const [focado, setFocado] = useState(false)
  useEffect(() => {
    if (!focado && valor !== null) setTexto(valor ? paraCampo(valor) : '')
  }, [valor, focado])
  return {
    texto,
    digitar: (t: string) => { setTexto(t); aoMudar(lerDinheiro(t)) },
    campo: {
      inputMode: 'decimal', autoComplete: 'off', placeholder: '0,00', 'aria-invalid': valor === null,
      onFocus: (e: FocusEvent<HTMLInputElement>) => { setFocado(true); e.target.select() },
      onBlur: () => setFocado(false),
    } as const,
  }
}

/** Versão simples, para as linhas da planilha. */
export function EntradaDinheiro({ valor, aoMudar, ...resto }: DinheiroProps) {
  const d = useDinheiro(valor, aoMudar)
  return (
    <div className="relative w-36 max-[374px]:w-32">
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-sm opacity-70">R$</span>
      <input
        value={d.texto} onChange={(e) => d.digitar(e.target.value)} {...d.campo} {...resto}
        className={`${entrada} numeros pl-11 text-right aria-invalid:outline-2 aria-invalid:outline-dashed aria-invalid:outline-tinta`}
      />
    </div>
  )
}

/** Valor com a mesma fonte dos números dos cards de categoria. */
export const Valor = ({ children }: { children: ReactNode }) => <span className="numeros font-semibold">{children}</span>

export function CampoDinheiro({ rotulo, dica, valor, aoMudar, forte, ...resto }: DinheiroProps & { rotulo: string; dica?: string; forte?: boolean }) {
  const id = useId()
  const d = useDinheiro(valor, aoMudar)
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="px-1 text-sm font-medium">{rotulo}</label>
      <GlassInput id={id} size="lg" material="tinted" className={CAMPO} inputClassName={forte ? 'numeros font-semibold' : 'numeros'} start="R$" clearLabel="Limpar" value={d.texto} onValueChange={d.digitar} {...d.campo} {...resto} />
      {valor === null ? <p className="px-1 text-[13px] text-erro">Use o formato 1.234,56.</p> : dica && <p className="px-1 text-[13px] opacity-80">{dica}</p>}
    </div>
  )
}

/** Lista de vidro que sai de dentro do próprio botão. */
export function Escolha({ rotulo, valor, aoMudar, opcoes }: { rotulo: string; valor: string; aoMudar: (v: string) => void; opcoes: { valor: string; nome: string }[] }) {
  return (
    <div data-fixo="">
      <GlassSelect label={rotulo} className="w-full" placeholder="Escolha uma opção" options={opcoes.map((o) => ({ value: o.valor, label: o.nome }))} value={valor || null} onValueChange={(v) => v && aoMudar(v)} />
    </div>
  )
}

const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const daquiAMeses = (n: number) => { const d = new Date(); return iso(new Date(d.getFullYear(), d.getMonth() + n, d.getDate())) }

/** Parte de um formulário que aparece e some crescendo, sem a janela dar um salto. */
export function Abre({ aberto, children }: { aberto: boolean; children: ReactNode }) {
  return (
    <div
      className="abre" data-aberto={aberto || undefined} inert={!aberto}
      onTransitionEnd={(e) => { if (aberto && e.target === e.currentTarget && e.propertyName === 'grid-template-rows') e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }}
    >
      <div className="min-h-0">{children}</div>
    </div>
  )
}

export function Chave({ rotulo, ligada, aoMudar, disabled }: { rotulo: string; ligada: boolean; aoMudar: (v: boolean) => void; disabled?: boolean }) {
  const escuro = useEscuro()
  return (
    <div data-fixo="" className="px-1">
      <Switch label={rotulo} checked={ligada} disabled={disabled} theme={escuro ? 'dark' : 'light'} color={escuro ? '#8e8e93' : '#000000'} onChange={aoMudar} />
    </div>
  )
}

const dia = (texto: string) => new Date(`${texto}T12:00:00`)
export const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const SETAS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

/** Um mês por vez, sempre com seis semanas, para nada mudar de lugar. Dias que já passaram não podem ser escolhidos. */
function Calendario({ valor, aoMudar, disabled }: { valor: string; aoMudar: (v: string) => void; disabled?: boolean }) {
  const hoje = iso(new Date())
  const [mes, setMes] = useState(valor.slice(0, 7))
  const grade = useRef<HTMLDivElement>(null)
  const focar = useRef(false)
  useEffect(() => setMes(valor.slice(0, 7)), [valor])
  useEffect(() => {
    if (!focar.current) return
    focar.current = false
    grade.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus()
  }, [valor, mes])

  const primeiro = dia(`${mes}-01`)
  const outroMes = (n: number) => iso(new Date(primeiro.getFullYear(), primeiro.getMonth() + n, 1, 12)).slice(0, 7)
  const quantos = new Date(primeiro.getFullYear(), primeiro.getMonth() + 1, 0).getDate()
  const dias = Array.from({ length: quantos }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`)
  const parada = dias.includes(valor) && valor >= hoje ? valor : dias.find((d) => d >= hoje)
  const limite = `${new Date().getFullYear() + 40}-12`
  const teclar = (e: KeyboardEvent) => {
    const passo = SETAS[e.key]
    if (!passo || !parada) return
    e.preventDefault()
    const d = dia(parada)
    d.setDate(d.getDate() + passo)
    const novo = iso(d)
    if (novo < hoje || novo.slice(0, 7) > limite) return
    focar.current = true
    // Mês e dia mudam no mesmo desenho; em dois, uma tecla rápida cairia no mês errado.
    setMes(novo.slice(0, 7))
    aoMudar(novo)
  }
  const ir = (nome: string, n: number, icone: typeof ArrowLeft01Icon) => {
    const alvo = outroMes(n)
    // Um ano para trás para no mês de hoje, em vez de travar.
    const destino = alvo < hoje.slice(0, 7) ? hoje.slice(0, 7) : alvo
    return (
      <button type="button" aria-label={nome} disabled={disabled || destino === mes || mes < hoje.slice(0, 7) && n < 0 || destino > limite} onClick={() => setMes(destino)} className="grid size-9 place-items-center rounded-full hover:bg-current/8 disabled:opacity-30 [&_svg]:size-5">
        <HugeiconsIcon icon={icone} />
      </button>
    )
  }
  return (
    <div className="rounded-[24px] bg-current/5 p-3">
      <div className="flex items-center">
        {ir('Ano anterior', -12, ArrowLeftDoubleIcon)}{ir('Mês anterior', -1, ArrowLeft01Icon)}
        <p aria-live="polite" className="flex-1 text-center font-semibold first-letter:uppercase">{primeiro.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</p>
        {ir('Próximo mês', 1, ArrowRight01Icon)}{ir('Próximo ano', 12, ArrowRightDoubleIcon)}
      </div>
      <div aria-hidden className="mt-1 grid grid-cols-7 text-center text-[13px] opacity-80">{SEMANA.map((s) => <span key={s}>{s}</span>)}</div>
      <div ref={grade} role="group" aria-label="Dia" onKeyDown={teclar} className="numeros grid h-[216px] grid-cols-7 grid-rows-6 justify-items-center">
        {dias.map((d, i) => (
          <button
            key={d} type="button" disabled={disabled || d < hoje} aria-pressed={d === valor} aria-current={d === hoje ? 'date' : undefined} tabIndex={d === parada ? 0 : -1}
            aria-label={dia(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })} onClick={() => aoMudar(d)} style={i ? undefined : { gridColumnStart: primeiro.getDay() + 1 }}
            className="size-9 rounded-full text-[15px] hover:bg-current/10 disabled:opacity-35 aria-[current=date]:font-bold aria-[current=date]:underline aria-pressed:bg-destaque aria-pressed:font-semibold aria-pressed:text-sobre-destaque"
          >
            {i + 1}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Data opcional. Vazio significa sem data. */
export function CampoData({ rotulo, valor, aoMudar, disabled }: { rotulo: string; valor: string; aoMudar: (v: string) => void; disabled?: boolean }) {
  // Ao desligar, o calendário ainda mostra a data enquanto se fecha.
  const [ultima, setUltima] = useState(valor || daquiAMeses(6))
  const mudar = (v: string) => { if (v) setUltima(v); aoMudar(v) }
  return (
    <div data-fixo="" className="flex flex-col gap-4">
      <Chave rotulo={rotulo} ligada={valor !== ''} disabled={disabled} aoMudar={(liga) => mudar(liga ? ultima : '')} />
      <Abre aberto={valor !== ''}>
        <Calendario valor={ultima} aoMudar={mudar} disabled={disabled} />
        <p className="px-1 pt-1.5 text-[13px] opacity-80">Prazo: {dia(ultima).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
      </Abre>
    </div>
  )
}

/**
 * Diálogo de vidro com formulário: só fecha quando o servidor confirma; o erro aparece ali mesmo.
 * Com `deslize`, a ação pede o gesto de deslizar até o fim, para não acontecer num toque sem querer.
 * `aoConcluir` roda depois de fechar.
 */
export function Dialogo({ titulo, descricao, acao, deslize, pode = true, aoEnviar, aoConcluir, aoFechar, children }: {
  titulo: string; descricao?: ReactNode; acao: string; deslize?: string; pode?: boolean
  aoEnviar: () => Promise<unknown>; aoConcluir?: () => unknown; aoFechar: () => void; children?: ReactNode
}) {
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const janela = useJanela()
  const executar = async () => {
    setErro('')
    setEnviando(true)
    try {
      await aoEnviar()
    } catch (x) {
      setErro((x as Error).message)
      setEnviando(false)
      throw x
    }
  }
  const terminar = () => { aoFechar(); void aoConcluir?.() }
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (pode && !enviando && !deslize) void executar().then(terminar, () => {})
  }
  return (
    <GlassDialog open onOpenChange={(aberto) => { if (!aberto && !enviando) aoFechar() }}>
      <GlassDialogContent {...janela} dim={0.2}>
        <Janela />
        <GlassDialogTitle>{titulo}</GlassDialogTitle>
        {descricao && <GlassDialogDescription className="opacity-100!">{descricao}</GlassDialogDescription>}
        <form onSubmit={enviar} className="flex min-h-0 flex-col gap-4">
          {children && <div className="em-sequencia rapida -mx-4 -mb-3 flex min-h-0 flex-col gap-4 overflow-y-auto px-4 pt-1 pb-4">{children}</div>}
          {erro && <p role="alert" className="px-1 text-sm font-medium text-erro">{erro}</p>}
          {deslize ? (
            <div data-fixo="" className="-mx-2 mt-1 flex flex-col gap-2.5">
              <GlassSlideToConfirm
                size="lg" shimmer={false} className="w-full" fillClassName={PRINCIPAL} disabled={!pode} pendingLabel="Salvando" successLabel="Pronto"
                // O "Pronto" fica à vista um instante antes de a janela fechar.
                onConfirm={async () => { await executar(); setTimeout(terminar, 750) }}
              >
                {deslize}
              </GlassSlideToConfirm>
              <GlassDialogClose type="button">Cancelar</GlassDialogClose>
            </div>
          ) : (
            <GlassDialogFooter>
              <GlassDialogClose type="button">Cancelar</GlassDialogClose>
              <button type="submit" disabled={!pode || enviando} className="inline-flex h-12 items-center justify-center rounded-full bg-destaque px-5 text-[15px] font-semibold whitespace-nowrap text-sobre-destaque transition-[scale] duration-150 active:scale-[0.97] disabled:opacity-45">
                {enviando ? 'Salvando…' : acao}
              </button>
            </GlassDialogFooter>
          )}
        </form>
      </GlassDialogContent>
    </GlassDialog>
  )
}

/** O logo da marca: o símbolo é o mesmo arquivo do ícone do aplicativo, e o tamanho acompanha o do texto. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-[0.45em] font-medium tracking-[-0.021em] whitespace-nowrap">
      <img src="/icone.svg?v=6" alt="" className="size-[1.6em] shrink-0" />Fluxa Finance
    </span>
  )
}

/** A cor da categoria: a do tipo, ou laranja quando é custo fixo. */
export function Marca({ tipo, fixo = false }: { tipo: Tipo | null; fixo?: boolean }) {
  return <span aria-hidden className="inline-block size-3 shrink-0 rounded-full border border-tinta" style={{ background: fixo ? 'var(--fixo)' : tipoDe(tipo)?.cor ?? 'transparent' }} />
}

/** Positivo é dinheiro que entra, negativo é dinheiro que sai; `de` é o maior valor do mesmo quadro. */
type FluxoProps = { valor: Centavos; de: Centavos }
export const corDoFluxo = ({ valor, de }: FluxoProps) => ({ '--forca': `${luzDoValor(valor, de)}%` }) as CSSProperties
export const sentido = (valor: Centavos) => (valor < 0 ? 'sai' : 'entra')

/** Um número em vidro líquido (vidro.ts), mais claro e com mais refração quanto maior a `forca` (0 a 100). O texto continua na página, para leitores de tela e para copiar. */
export function Vidro({ forca, children }: { forca: number; children: ReactNode }) {
  const texto = useRef<HTMLSpanElement>(null), tela = useRef<HTMLCanvasElement>(null)
  const peca = useRef<ReturnType<typeof vidrar>>(null)
  useEffect(() => {
    peca.current = vidrar(texto.current!, tela.current!)
    return () => { peca.current?.desfazer(); peca.current = null }
  }, [])
  useEffect(() => peca.current?.atualizar(forca))
  return <span className="vidro"><span ref={texto} className="inline-block">{children}</span><canvas ref={tela} aria-hidden width="0" height="0" /></span>
}

/** A luz do valor no pé do cartão: verde para o que entra, vermelha para o que sai, mais forte quanto maior. O número em si não muda de cor. */
export function Luz({ valor, de }: FluxoProps) {
  return <span aria-hidden className={`luz ${sentido(valor)}`} style={corDoFluxo({ valor, de })} />
}

/** `forca` é a do vidro (0 a 100). */
export function Numero({ rotulo, valor, forca = 40, nota }: { rotulo: string; valor: string; forca?: number; nota?: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-apoio">{rotulo}</dt>
      <dd className="grande mt-0.5 text-[1.375rem] max-[374px]:text-lg"><Vidro forca={forca}>{valor}</Vidro></dd>
      {nota && <dd className="text-[13px] text-apoio">{nota}</dd>}
    </div>
  )
}

export function Vazio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 py-4">
      <p className="font-semibold">{titulo}</p>
      {children}
    </div>
  )
}

/** Cores dos botões de vidro tingido. */
export const PRINCIPAL = 'bg-black text-white dark:bg-white dark:text-black'
export const SECUNDARIO = 'bg-[#d6d6d6] text-black dark:bg-[#3d3d3d] dark:text-white'
export const NEUTRO = 'bg-[#ebebeb] text-black dark:bg-[#2b2b2b] dark:text-white'

/** O vidro do FluxaFinance: borda curva que dobra o fundo, com um fio de luz. Saturação zero mantém tudo em preto e branco. */
export const VIDRO: GlassOptics = {
  bendMode: 'bezel',
  bendDepth: 0.5,
  refraction: 2,
  dispersion: 0,
  saturation: 0,
  rimShine: 1,
  borderColor: '#000000',
  borderAlpha: 0.14,
  borderWidth: 0.75,
  dark: { borderColor: '#ffffff', borderAlpha: 0.4 },
}

/**
 * O vidro de tudo que abre sobre a página (diálogos, Configurações, notificações): o mesmo da janela de entrada.
 * A cobertura é alta e o desfoque, todo fosco, porque atrás deles há texto, e não apenas a paisagem: com menos, os números da página viravam
 * manchas atrás do formulário, e a janela parecia de baixa resolução.
 * No tema claro, o tom é o cinza 6 da Apple; no escuro, quase preto. A cor vem do tema porque, no motor do vidro, `tintColor` vale mais que
 * `dark.tintColor`: com a cor clara fixa, a janela ficava cinza e com texto preto também no escuro.
 */
const janelaDe = (tintColor: string): { tint: number; blur: number; optics: GlassOptics } => ({ tint: 0.86, blur: 24, optics: { ...VIDRO, frostMix: 1, tintColor } })
const JANELA_CLARA = janelaDe('#f2f2f7'), JANELA_ESCURA = janelaDe('#1c1c1e')
export const useJanela = () => (useEscuro() ? JANELA_ESCURA : JANELA_CLARA)

/** O cinza padrão das abas fica abaixo de 4,5:1 sobre o vidro. */
export const ROTULOS = '[&_[aria-checked=false]]:text-[#3a3a3c]! dark:[&_[aria-checked=false]]:text-[#d1d1d6]!'

export function TituloTela({ children }: { children: ReactNode }) {
  return <h1 className="grande pt-6 pb-4 text-4xl sm:text-5xl">{children}</h1>
}

/** Detalhe que só busca os dados quando é aberto. */
export function SobDemanda<T>({ titulo, rota, children }: { titulo: string; rota: string; children: (dados: T) => ReactNode }) {
  const [dados, setDados] = useState<T | null>(null)
  const [erro, setErro] = useState('')
  const abrir = () => {
    setErro('')
    api<T>(rota).then(setDados, (e: Error) => setErro(e.message))
  }
  return (
    <details className="mt-2 text-sm" onToggle={(e) => { if (e.currentTarget.open && !dados) abrir() }}>
      <summary className="cursor-pointer text-apoio">{titulo}</summary>
      {erro && <p role="alert" className="mt-1 text-erro">{erro}</p>}
      {dados && children(dados)}
    </details>
  )
}
