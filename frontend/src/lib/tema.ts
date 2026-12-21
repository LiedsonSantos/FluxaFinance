import { useSyncExternalStore } from 'react'

export type Tema = 'claro' | 'escuro'
const CHAVE = 'fluxa-tema'
// Consultado só quando usado: fora do navegador (nos testes) não existe.
const sistema = () => matchMedia('(prefers-color-scheme: dark)')
const escolhido = () => { const t = localStorage.getItem(CHAVE); return t === 'claro' || t === 'escuro' ? t : null }
const doSistema = (): Tema => (sistema().matches ? 'escuro' : 'claro')

export const temaAtual = (): Tema => (document.documentElement.dataset.theme === 'dark' ? 'escuro' : 'claro')

/** O tema fica em data-theme no <html>, que o vidro, a onda e as classes dark: leem. */
function aplicar(t: Tema) {
  const raiz = document.documentElement
  if (raiz.dataset.theme === (t === 'escuro' ? 'dark' : 'light')) return
  raiz.dataset.theme = t === 'escuro' ? 'dark' : 'light'
  raiz.style.colorScheme = t === 'escuro' ? 'dark' : 'light'
  dispatchEvent(new Event('fluxa-tema'))
}

/** Antes da primeira tela: o que a pessoa escolheu, ou o do sistema enquanto ela não escolher. */
export function iniciarTema() {
  aplicar(escolhido() ?? doSistema())
  sistema().addEventListener('change', () => { if (!escolhido()) aplicar(doSistema()) })
}

export function trocarTema() {
  const novo: Tema = temaAtual() === 'escuro' ? 'claro' : 'escuro'
  localStorage.setItem(CHAVE, novo)
  aplicar(novo)
}

const ouvir = (avisar: () => void) => { addEventListener('fluxa-tema', avisar); return () => removeEventListener('fluxa-tema', avisar) }
export const useEscuro = () => useSyncExternalStore(ouvir, () => temaAtual() === 'escuro')
