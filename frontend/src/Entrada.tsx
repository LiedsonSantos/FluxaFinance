import { useEffect, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { GlassButton, GlassCard } from '@/components/liquid-glass'
import { sweepFrom, sweepPage } from '@/components/liquid-glass/glass-sweep'
import { abrirSessao, api, autenticar } from './lib/api'
import { Janela } from './Janela'
import { Campo, CampoSenha, PRINCIPAL, VIDRO } from './ui'

/** A onda que atravessa a tela ao entrar, em preto e branco. */
const ONDA = ['#000000', '#48484a', '#aeaeb2', '#ffffff']

export function Entrada() {
  const [contaCriada, setContaCriada] = useState<boolean | null>(null)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const cartao = useRef<HTMLFormElement>(null)
  const consultar = () => {
    setErro('')
    api<{ contaCriada: boolean }>('/auth/status').then((s) => setContaCriada(s.contaCriada), (e) => setErro(e.message))
  }
  useEffect(consultar, [])

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    setErro('')
    setEnviando(true)
    try {
      if (!contaCriada) {
        await api('/auth/registrar', 'POST', { nome: f.nome, email: f.email, senha: f.senha }, { 'X-Setup-Key': f.chave.trim() })
        setContaCriada(true)
      }
      const token = await autenticar(f.email, f.senha)
      const abrir = () => flushSync(() => abrirSessao(token))
      // Sem WebGL ou com movimento reduzido a onda não toca, e a tela apenas troca.
      const tocou = cartao.current && sweepPage({ ...sweepFrom(cartao.current, 'center'), colors: ONDA, work: Promise.resolve(), change: abrir })
      if (!tocou) abrir()
    } catch (x) {
      setErro((x as Error).message)
      setEnviando(false)
      // A janela nega com a cabeça, como no Mac.
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        cartao.current?.closest('[data-glass-host]')?.animate({ transform: [0, -12, 10, -7, 4, 0].map((x) => `translateX(${x}px)`) }, { duration: 420, easing: 'ease-in-out' })
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <GlassCard tint={0.42} blur={6} optics={VIDRO} className="surge w-full max-w-md rounded-[40px] p-8">
        <Janela />
        <h1 className="grande text-4xl">FluxaFinance</h1>
        <p className="mt-1 text-[15px]">
          {contaCriada === false ? 'Crie a conta deste computador. Só existe uma, e ela é sua.' : 'Entre para ver para onde vai o seu dinheiro.'}
        </p>
        {contaCriada === null ? (
          erro && <GlassButton className="mt-6" size="lg" onClick={consultar}>Tentar de novo</GlassButton>
        ) : (
          <form ref={cartao} key={String(contaCriada)} onSubmit={enviar} className="em-sequencia mt-6 flex flex-col gap-4">
            {!contaCriada && <Campo rotulo="Nome" name="nome" required maxLength={100} autoComplete="name" />}
            <Campo rotulo="E-mail" name="email" type="email" required maxLength={150} autoComplete="username" />
            <CampoSenha rotulo="Senha" name="senha" required minLength={contaCriada ? undefined : 12} maxLength={72}
              autoComplete={contaCriada ? 'current-password' : 'new-password'} dica={contaCriada ? undefined : 'Use pelo menos 12 caracteres.'} />
            {!contaCriada && <Campo rotulo="Chave de instalação" name="chave" required autoComplete="off" dica="Aparece na janela que abriu o FluxaFinance pela primeira vez." />}
            <GlassButton type="submit" size="lg" material="tinted" disabled={enviando} className={`mt-2 w-full ${PRINCIPAL}`}>
              {enviando ? 'Entrando…' : contaCriada ? 'Entrar' : 'Criar conta'}
            </GlassButton>
          </form>
        )}
        {erro && <p role="alert" className="mt-4 text-sm font-medium text-erro">{erro}</p>}
      </GlassCard>
    </main>
  )
}
