import { toast } from '@/components/liquid-glass/glass-toast'
import { api } from './api'

type Aviso = { description?: string; action?: { label: string; onAction: () => void } }

/** Guarda a notificação para a aba Configurações. É um extra: se falhar, a operação já foi feita e nada muda. */
export const guardarAviso = (titulo: string, detalhe?: string) =>
  api('/atividade/avisos', 'POST', { titulo: titulo.slice(0, 120), detalhe: detalhe?.slice(0, 250) ?? null }).catch(() => {})

/** Mostra a notificação e a guarda. */
export function avisar(titulo: string, opcoes: Aviso = {}) {
  toast.success(titulo, opcoes)
  void guardarAviso(titulo, opcoes.description)
}
