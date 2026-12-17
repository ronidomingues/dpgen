import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n/I18nProvider'
import { useClipboard } from '../../hooks/useClipboard'
import { Button, IconButton, cx } from '../ui/primitives'
import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon, LinkIcon } from '../ui/icons'

interface ResultPanelProps {
  password: string
  elapsedMs: number
  stale: boolean
  recipeUrl: string
}

/** Colorir por classe torna a leitura manual da senha muito menos penosa. */
function classOf(char: string): string {
  if (/[0-9]/.test(char)) return 'text-accent-2'
  if (/[a-zA-Z]/.test(char)) return 'text-fg'
  return 'text-accent-fg'
}

export function ResultPanel({
  password,
  elapsedMs,
  stale,
  recipeUrl,
}: ResultPanelProps) {
  const { t } = useI18n()
  const [revealed, setRevealed] = useState(false)
  const passwordClipboard = useClipboard({ autoClear: true })
  const recipeClipboard = useClipboard()

  // Uma senha nova sempre começa oculta, mesmo que a anterior estivesse visível.
  useEffect(() => setRevealed(false), [password])

  return (
    <section
      className={cx(
        'animate-rise rounded-2xl border p-4 transition',
        stale ? 'border-warn/50 bg-warn/5' : 'border-accent-fg/30 bg-accent-soft',
      )}
      aria-live="polite"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3
          id="resultado-titulo"
          tabIndex={-1}
          className="text-sm font-semibold text-fg outline-none"
        >
          {t.gen.result.title}
        </h3>
        <span className="text-xs text-fg-subtle tabular-nums">
          {t.gen.result.elapsed(elapsedMs)}
        </span>
      </div>

      <div className="flex items-stretch gap-2">
        <output
          className={cx(
            'flex min-h-14 flex-1 items-center overflow-x-auto rounded-xl border border-border bg-surface px-3 py-2',
            'font-mono text-lg leading-snug font-medium tracking-wide break-all',
          )}
        >
          {revealed ? (
            <span>
              {[...password].map((char, index) => (
                <span key={index} className={classOf(char)}>
                  {char === ' ' ? '␣' : char}
                </span>
              ))}
            </span>
          ) : (
            <span className="text-fg-subtle select-none" aria-label={t.gen.result.reveal}>
              {'•'.repeat(Math.min(password.length, 40))}
            </span>
          )}
        </output>
        <IconButton
          label={revealed ? t.gen.result.hide : t.gen.result.reveal}
          onClick={() => setRevealed((value) => !value)}
          className="self-center border border-border bg-surface"
        >
          {revealed ? <EyeOffIcon className="size-5" /> : <EyeIcon className="size-5" />}
        </IconButton>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="primary"
          className="flex-1"
          onClick={() => void passwordClipboard.copy(password)}
          // Senha desatualizada (os parâmetros mudaram): não se copia a senha errada sem querer.
          disabled={stale}
        >
          {passwordClipboard.state === 'copied' ? (
            <>
              <CheckIcon className="size-4" />
              {t.gen.result.copied}
            </>
          ) : (
            <>
              <CopyIcon className="size-4" />
              {t.gen.result.copy}
            </>
          )}
        </Button>
        <Button
          variant="secondary"
          onClick={() => void recipeClipboard.copy(recipeUrl)}
          // O rótulo some em telas estreitas, então o nome acessível precisa
          // vir do aria-label — senão o botão vira um ícone anônimo.
          aria-label={t.gen.result.recipe}
          title={t.gen.result.recipeNote}
        >
          <LinkIcon className="size-4" />
          <span className="hidden sm:inline">
            {recipeClipboard.state === 'copied'
              ? t.gen.result.recipeCopied
              : t.gen.result.recipe}
          </span>
        </Button>
      </div>

      <p className="mt-2 text-xs text-fg-subtle">
        {passwordClipboard.state === 'failed'
          ? t.gen.result.copyFailed
          : t.gen.result.clipboardNote}
      </p>

      {recipeClipboard.state === 'copied' && (
        <p className="mt-1 text-xs text-warn">{t.gen.result.recipeNote}</p>
      )}

      {stale && <p className="mt-2 text-xs font-medium text-warn">{t.gen.result.stale}</p>}
    </section>
  )
}
