import { useState } from 'react'
import { useI18n } from '../../i18n/I18nProvider'
import { useHashDialog } from '../../hooks/useHashDialog'
import { Modal } from '../ui/Modal'
import { cx } from '../ui/primitives'
import { Faq, HowItWorks, Practice, Security } from './Sections'

/** Fragmento que abre a janela. Não é uma receita, então o gerador o ignora. */
const ABOUT_HASH = '#sobre'

export const useAbout = () => useHashDialog(ABOUT_HASH)

const TABS = [
  { id: 'how', Content: HowItWorks },
  { id: 'sec', Content: Security },
  { id: 'practice', Content: Practice },
  { id: 'faq', Content: Faq },
] as const

export function AboutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const [tab, setTab] = useState(0)
  const Active = TABS[tab]!.Content

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.about.title}
      titleId="sobre-titulo"
      closeLabel={t.about.close}
      toolbar={
        <div
          role="tablist"
          aria-label={t.about.nav}
          className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-border px-3 sm:px-5"
        >
          {t.about.tabs.map((label, index) => (
            <button
              key={label}
              type="button"
              role="tab"
              id={`sobre-aba-${index}`}
              aria-selected={tab === index}
              aria-controls="sobre-painel"
              tabIndex={tab === index ? 0 : -1}
              onClick={() => setTab(index)}
              onKeyDown={(event) => {
                // Teclado de abas: ← → Home End (WAI-ARIA), com o foco indo junto.
                const last = TABS.length - 1
                const next =
                  event.key === 'ArrowRight' ? (index === last ? 0 : index + 1)
                  : event.key === 'ArrowLeft' ? (index === 0 ? last : index - 1)
                  : event.key === 'Home' ? 0
                  : event.key === 'End' ? last
                  : null
                if (next === null) return
                event.preventDefault()
                setTab(next)
                document.getElementById(`sobre-aba-${next}`)?.focus()
              }}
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
      }
    >
      <div id="sobre-painel" role="tabpanel" aria-labelledby={`sobre-aba-${tab}`}>
        <Active />
      </div>
      <p className="mt-8 border-t border-border pt-4 text-xs text-fg-subtle">
        <a
          href={`${import.meta.env.BASE_URL}THIRD-PARTY-NOTICES.txt`}
          target="_blank"
          rel="noreferrer noopener"
          className="underline decoration-border underline-offset-4 transition hover:text-fg hover:decoration-accent-fg"
        >
          {t.about.licenses}
        </a>
      </p>
    </Modal>
  )
}
