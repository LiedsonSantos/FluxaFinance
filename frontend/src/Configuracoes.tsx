import { useEffect, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { Cancel01Icon } from '@hugeicons/core-free-icons'
import { GlassTabs } from '@/components/liquid-glass'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { Janela } from './Janela'
import { api, baixar, dataHora } from './lib/api'
import { guardarAviso } from './lib/avisos'
import { JANELA, ROTULOS } from './ui'

type Linha = { id: number; quando: string; titulo: string; detalhe: string | null }
type Lista = 'avisos' | 'acessos'
const LISTAS = [{ value: 'avisos', label: 'Notificações' }, { value: 'acessos', label: 'Acessos' }] as const
const VAZIAS: Record<Lista, string> = { avisos: 'Nenhuma notificação ainda.', acessos: 'Nenhum acesso registrado ainda.' }

const buscar = (lista: Lista): Promise<Linha[]> => lista === 'avisos'
  ? api<Linha[]>('/atividade/avisos')
  : api<{ id: number; quando: string; aparelho: string }[]>('/atividade/acessos').then((l) => l.map((a) => ({ id: a.id, quando: a.quando, titulo: a.aparelho, detalhe: null })))

/** Aba lateral de vidro, presa à direita. As listas só são buscadas com ela aberta. */
export function Configuracoes({ aoFechar }: { aoFechar: () => void }) {
  const [lista, setLista] = useState<Lista>('avisos')
  const [linhas, setLinhas] = useState<Linha[] | null>(null)
  const [versao, setVersao] = useState(0)
  const [erro, setErro] = useState('')
  const [erroPdf, setErroPdf] = useState('')
  const [gerando, setGerando] = useState(false)
  useEffect(() => {
    let vale = true
    setLinhas(null)
    setErro('')
    buscar(lista).then((l) => { if (vale) setLinhas(l) }, (e: Error) => { if (vale) setErro(e.message) })
    return () => { vale = false }
  }, [lista, versao])

  const gerar = async () => {
    setErroPdf('')
    setGerando(true)
    try {
      const hoje = new Date()
      const dia = [hoje.getFullYear(), hoje.getMonth() + 1, hoje.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
      await baixar('/relatorios/geral', `FluxaFinance geral ${dia}.pdf`)
      // Sem notificação flutuante: ela cobriria esta aba, e o botão e a lista já contam o que houve.
      await guardarAviso('PDF geral gerado', 'O arquivo está nos downloads deste aparelho.')
      setVersao((v) => v + 1)
    } catch (e) {
      setErroPdf((e as Error).message)
    } finally {
      setGerando(false)
    }
  }

  return (
    <GlassDialog open onOpenChange={(aberto) => { if (!aberto) aoFechar() }}>
      <GlassDialogContent {...JANELA} dim={0.2} className="lateral">
        <Janela volta />
        <div className="flex items-center justify-between gap-3">
          <GlassDialogTitle className="titulo text-xl!">Configurações</GlassDialogTitle>
          <GlassDialogClose aria-label="Fechar" className="-mr-2 w-12 px-0!"><HugeiconsIcon icon={Cancel01Icon} /></GlassDialogClose>
        </div>
        <section>
          <h3 className="font-semibold">PDF geral</h3>
          <p className="mt-1 mb-3 text-[15px]">Todas as entradas e baixas, mês a mês, e o saldo dos cofres hoje.</p>
          {/* Liso, como nas outras janelas: o motor recortaria um botão de vidro onde há outra peça de vidro na página de trás. */}
          <button type="button" disabled={gerando} onClick={() => void gerar()} className="inline-flex h-12 w-full items-center justify-center rounded-full bg-destaque px-5 text-[15px] font-semibold text-sobre-destaque transition-[scale] duration-150 active:scale-[0.97] disabled:opacity-45">
            {gerando ? 'Gerando…' : 'Gerar PDF'}
          </button>
          {erroPdf && <p role="alert" className="mt-3 text-sm font-medium text-erro">{erroPdf}</p>}
        </section>
        <section className="flex min-h-0 flex-1 flex-col">
          <GlassTabs aria-label="Atividade" options={[...LISTAS]} value={lista} onValueChange={(v) => setLista(v as Lista)} className={`self-start ${ROTULOS}`} />
          <div data-fixo="" className="mt-3 min-h-0 flex-1 overflow-y-auto" tabIndex={0} role="region" aria-label={LISTAS.find((l) => l.value === lista)!.label}>
            {erro && <p role="alert" className="py-2 text-sm font-medium text-erro">{erro}</p>}
            {linhas?.length === 0 && <p className="py-2">{VAZIAS[lista]}</p>}
            <ul className="divide-y divide-linha">
              {linhas?.map((l) => (
                <li key={l.id} className="py-3 pr-2">
                  <p className="font-medium">{l.titulo}</p>
                  {l.detalhe && <p className="text-sm">{l.detalhe}</p>}
                  <p className="text-[13px]">{dataHora(l.quando)}</p>
                </li>
              ))}
            </ul>
          </div>
          <p className="pt-3 text-[13px]">Só os 30 mais recentes ficam guardados.</p>
        </section>
      </GlassDialogContent>
    </GlassDialog>
  )
}
