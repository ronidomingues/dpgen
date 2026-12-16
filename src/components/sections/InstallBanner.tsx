import { useState } from 'react'
import { useI18n } from '../../i18n/I18nProvider'
import { useInstall } from '../../hooks/useInstall'
import { Button } from '../ui/primitives'
import { CloseIcon, DownloadIcon, ShareIcon } from '../ui/icons'

/**
 * Convite de instalação no topo da página, só no celular e só enquanto o app
 * não está instalado. Com o diálogo nativo disponível (Chrome/Edge), o botão o
 * abre; sem ele (iOS, Firefox…), o mesmo botão mostra o passo a passo.
 */
export function InstallBanner() {
  const { t } = useI18n()
  const { platform, canPrompt, showBanner, install, dismiss } = useInstall()
  const [showSteps, setShowSteps] = useState(false)

  if (!showBanner) return null

  const steps = t.install[platform]

  return (
    <aside
      aria-labelledby="instalar-titulo"
      className="mt-4 flex gap-3 rounded-xl border border-border border-l-4 border-l-accent bg-surface p-4 shadow-card"
    >
      <div className="min-w-0 flex-1">
        <h2 id="instalar-titulo" className="text-sm font-bold text-fg">
          {t.install.title}
        </h2>
        <p className="mt-1 text-sm text-fg-muted">{t.install.body}</p>

        {showSteps && !canPrompt && (
          <p className="mt-3 flex items-start gap-2 rounded-lg bg-surface-2 p-3 text-sm text-fg">
            {platform === 'ios' && <ShareIcon className="mt-0.5 size-5 shrink-0 text-accent-fg" />}
            <span>{steps}</span>
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="md"
            onClick={() => (canPrompt ? void install() : setShowSteps((v) => !v))}
          >
            <DownloadIcon className="size-5" />
            {canPrompt ? t.install.action : t.install.how}
          </Button>
          <Button variant="ghost" size="md" onClick={dismiss}>
            {t.install.later}
          </Button>
        </div>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t.install.later}
        className="-mt-1 -mr-1 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-2 hover:text-fg"
      >
        <CloseIcon className="size-4" />
      </button>
    </aside>
  )
}
