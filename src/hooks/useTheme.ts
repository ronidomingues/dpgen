import { useCallback, useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

/**
 * Tema em memória apenas, COMPARTILHADO entre todos os componentes.
 *
 * O CSS já cobre claro e escuro via `prefers-color-scheme`, então a página abre
 * correta sem nenhum JavaScript e sem piscar. Este módulo só existe para o botão
 * de troca manual, que vale enquanto a aba estiver aberta, coerente com a promessa
 * de não gravar nada no aparelho.
 *
 * O estado vive no módulo (e não em cada `useState`) porque a barra e o rodapé
 * precisam enxergar a MESMA escolha: com estados separados, o logo do rodapé ficava
 * ilegível depois da troca manual (achado QA-01).
 */
interface ThemeState {
  theme: Theme
  overridden: boolean
}

const query: MediaQueryList | null =
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null

let state: ThemeState = { theme: query?.matches === false ? 'light' : 'dark', overridden: false }
const listeners = new Set<() => void>()

function apply(next: ThemeState): void {
  state = next
  if (typeof document !== 'undefined') {
    if (next.overridden) document.documentElement.setAttribute('data-theme', next.theme)
    else document.documentElement.removeAttribute('data-theme')
  }
  listeners.forEach((listener) => listener())
}

// Enquanto a pessoa não escolher, seguimos o sistema em tempo real.
query?.addEventListener('change', (event) => {
  if (!state.overridden) apply({ theme: event.matches ? 'dark' : 'light', overridden: false })
})

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
const getSnapshot = () => state

export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const current = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const toggleTheme = useCallback(() => {
    apply({ theme: state.theme === 'dark' ? 'light' : 'dark', overridden: true })
  }, [])
  return { theme: current.theme, toggleTheme }
}
