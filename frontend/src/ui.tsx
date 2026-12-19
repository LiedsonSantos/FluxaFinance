import { useEffect, useId, useState, type ComponentProps, type FocusEvent, type FormEvent, type ReactNode } from 'react'
import { GlassSlideToConfirm } from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { GlassDateReel } from '@/components/liquid-glass/glass-date-reel'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import type { GlassOptics } from '@/components/liquid-glass/glass-layer'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { Janela } from './Janela'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { lerDinheiro, paraCampo, type Centavos } from './lib/dinheiro'
import { api, tipoDe, type Tipo } from './lib/api'

const entrada = 'h-11 w-full rounded-full bg-current/8 px-4 text-base outline-offset-2 placeholder:opacity-60 disabled:opacity-50'
// Tingido: não relê a página atrás a cada campo, o que travava a abertura das janelas.
const CAMPO = 'w-full bg-white text-black dark:bg-[#141416] dark:text-white'
export const ESCURO = matchMedia('(prefers-color-scheme: dark)').matches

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

export function CampoDinheiro({ rotulo, dica, valor, aoMudar, ...resto }: DinheiroProps & { rotulo: string; dica?: string }) {
  const id = useId()
  const d = useDinheiro(valor, aoMudar)
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="px-1 text-sm font-medium">{rotulo}</label>
      <GlassInput id={id} size="lg" material="tinted" className={CAMPO} inputClassName="numeros" start="R$" clearLabel="Limpar" value={d.texto} onValueChange={d.digitar} {...d.campo} {...resto} />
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

/** Data opcional em rolos que giram, como no iPhone. Vazio significa sem data. */
export function CampoData({ rotulo, valor, aoMudar, disabled }: { rotulo: string; valor: string; aoMudar: (v: string) => void; disabled?: boolean }) {
  const hoje = iso(new Date())
  return (
    <div data-fixo="" className="flex flex-col gap-2 px-1">
      <Switch label={rotulo} checked={valor !== ''} disabled={disabled} theme={ESCURO ? 'dark' : 'light'} color={ESCURO ? '#8e8e93' : '#000000'} onChange={(liga) => aoMudar(liga ? daquiAMeses(6) : '')} />
      {valor !== '' && (
        <div className="flex justify-center rounded-[24px] bg-current/5 px-2">
          <GlassDateReel aria-label={rotulo} mode="date" locale="pt-BR" value={valor} min={valor < hoje ? valor : hoje} max={`${new Date().getFullYear() + 40}-12-31`} disabled={disabled} onValueChange={(v) => v && aoMudar(v)} />
        </div>
      )}
    </div>
  )
}

/**
 * Diálogo de vidro com formulário: só fecha quando o servidor confirma; o erro aparece ali mesmo.
 * Com `deslize`, a ação pede o gesto de deslizar até o fim, para não acontecer num toque sem querer.
 * `aoConcluir` roda depois de fechar.
 */
export function Dialogo({ titulo, descricao, acao, deslize, pode = true, aoEnviar, aoConcluir, aoFechar, children }: {
  titulo: string; descricao?: string; acao: string; deslize?: string; pode?: boolean
  aoEnviar: () => Promise<unknown>; aoConcluir?: () => unknown; aoFechar: () => void; children?: ReactNode
}) {
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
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
      <GlassDialogContent>
        <Janela doClique />
        <GlassDialogTitle>{titulo}</GlassDialogTitle>
        {descricao && <GlassDialogDescription>{descricao}</GlassDialogDescription>}
        <form onSubmit={enviar} className="flex min-h-0 flex-col gap-4">
          {children && <div className="em-sequencia rapida -mx-2 flex min-h-0 flex-col gap-4 overflow-y-auto px-2 py-1">{children}</div>}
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

export function Marca({ tipo }: { tipo: Tipo | null }) {
  return <span aria-hidden className="inline-block size-3 shrink-0 rounded-full border border-tinta" style={{ background: tipoDe(tipo)?.cor ?? 'transparent' }} />
}

export function Numero({ rotulo, valor, nota }: { rotulo: string; valor: string; nota?: string }) {
  return (
    <div>
      <dt className="text-sm text-apoio">{rotulo}</dt>
      <dd className="grande mt-0.5 text-[1.375rem] max-[374px]:text-lg">{valor}</dd>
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
