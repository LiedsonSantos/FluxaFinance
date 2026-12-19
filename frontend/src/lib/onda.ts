import { sweepFrom, sweepPage } from '@/components/liquid-glass/glass-sweep'

const ONDA = ['#000000', '#48484a', '#aeaeb2', '#ffffff']

/**
 * A onda em preto e branco que explode de `origem`, atravessa a tela e mostra o que `mudar` trouxe. Sem WebGL ou com movimento reduzido, a tela apenas troca.
 * Com `coberta`, a origem não fica na frente da onda: é para quando o que abre passa por cima dela.
 */
export function explodir(origem: Element, mudar: () => void, coberta = false) {
  const de = sweepFrom(origem, 'center')
  if (!sweepPage({ ...de, under: coberta ? null : de.under, colors: ONDA, work: Promise.resolve(), change: mudar })) mudar()
}
