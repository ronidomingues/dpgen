import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n/I18nProvider'
import { cx } from '../ui/primitives'
import { CloseIcon } from '../ui/icons'
import { Faq, HowItWorks, Practice, Security } from './Sections'

/** Fragmento que abre a janela. Não é uma receita, então o gerador o ignora. */
const ABOUT_HASH = '#sobre'

/**
 * Estado da janela "Sobre", sincronizado com o histórico: o botão Voltar do
 * Android fecha a janela em vez de sair do app, e `#sobre` pode ser linkado.
 */
export function useAbout() {
  const [open, setOpen] = useState(() => window.location.hash === ABOUT_HASH)

  useEffect(() => {
    const sync = () => setOpen(window.location.hash === ABOUT_HASH)
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [])

  function show() {
    if (window.location.hash !== ABOUT_HASH) {
      history.pushState({ about: true }, '', ABOUT_HASH)
    }
    setOpen(true)
  }

  function hide() {
    if (history.state?.about) {
      history.back() // desfaz o pushState; o popstate fecha a janela
    } else {
      history.replaceState(null, '', window.location.pathname + window.location.search)
      setOpen(false)
    }
  }

  return { open, show, hide }
}

const TABS = [
  { id: 'how', Content: HowItWorks },
  { id: 'sec', Content: Security },
  { id: 'practice', Content: Practice },
  { id: 'faq', Content: Faq },
] as const

export function AboutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const [tab, setTab] = useState(0)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const Active = TABS[tab]!.Content

  return (
    <dialog
      ref={ref}
      aria-labelledby="sobre-titulo"
      // Esc dispara `cancel`: passamos pelo histórico em vez de fechar direto.
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose() // clique no fundo
      }}
      className="m-auto max-h-[92dvh] w-[min(56rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-border bg-surface p-0 text-fg shadow-lift backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <header className="flex items-center gap-2 border-b border-border px-4 py-3 sm:px-6">
          <h2 id="sobre-titulo" className="mr-auto text-lg font-bold">
            {t.about.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.about.close}
            title={t.about.close}
            className="inline-flex size-11 items-center justify-center rounded-xl text-fg-muted transition hover:bg-surface-2 hover:text-fg"
          >
            <CloseIcon className="size-5" />
          </button>
        </header>

        <div
          role="tablist"
          aria-label={t.about.nav}
          className="no-scrollbar flex gap-1 overflow-x-auto border-b border-border px-3 sm:px-5"
        >
          {t.about.tabs.map((label, index) => (
            <button
              key={label}
              type="button"
              role="tab"
              id={`sobre-aba-${index}`}
              aria-selected={tab === index}
              aria-controls="sobre-painel"
              onClick={() => setTab(index)}
              className={cx(
                '-mb-px h-11 shrink-0 border-b-2 px-3 text-sm font-medium whitespace-nowrap transition',
                tab === index
                  ? 'border-focus text-fg'
                  : 'border-transparent text-fg-muted hover:text-fg',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          id="sobre-painel"
          role="tabpanel"
          aria-labelledby={`sobre-aba-${tab}`}
          className="overflow-y-auto overscroll-contain p-4 sm:p-6"
        >
          <Active />
        </div>
      </div>
    </dialog>
  )
}
