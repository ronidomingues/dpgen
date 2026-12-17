import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n/I18nProvider'
import { useHashDialog } from '../../hooks/useHashDialog'
import { entropyBits } from '../../crypto/render'
import { strengthOf, type Strength } from '../../crypto/strength'
import type { Policy } from '../../crypto/spec'
import { EntropyMeter } from '../generator/EntropyMeter'
import { Modal } from '../ui/Modal'
import { cx } from '../ui/primitives'
import { CloseIcon } from '../ui/icons'

/** Fragmento que abre a janela. Não é uma receita, então o gerador o ignora. */
const STRENGTH_HASH = '#forca'

export const useStrength = () => useHashDialog(STRENGTH_HASH)

/**
 * Janela "Força": o medidor completo e o adendo "O que é entropia?", calculados
 * para o formato que está escolhido no gerador naquele momento.
 */
export function StrengthDialog({
  open,
  onClose,
  policy,
}: {
  open: boolean
  onClose: () => void
  policy: Policy
}) {
  const { t } = useI18n()
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.gen.meter.title}
      titleId="forca-titulo"
      closeLabel={t.about.close}
      widthClass="w-[min(40rem,calc(100vw-1.5rem))]"
    >
      <p className="mb-4 text-sm text-fg-muted">{t.gen.meter.dialogNote}</p>
      {/* Só monta com a janela aberta: o adendo reabre expandido a cada visita. */}
      {open && <EntropyMeter policy={policy} defaultOpen showTitle={false} />}
    </Modal>
  )
}

export interface GeneratedInfo {
  /** Formato com que a senha foi gerada: a janela "Força" aberta pelo aviso usa este. */
  policy: Policy,
  /** Muda a cada geração, para o aviso reaparecer mesmo com a mesma força. */
  key: number
  level: Strength
  bits: number
}

/** Resume a política gerada para o aviso. Nunca recebe a senha. */
export function describeStrength(policy: Policy): Omit<GeneratedInfo, 'key'> | null {
  try {
    const bits = entropyBits(policy)
    return { policy, level: strengthOf(bits), bits }
  } catch {
    return null
  }
}

const LEVEL_TEXT: Record<Strength, string> = {
  weak: 'text-danger',
  fair: 'text-warn',
  good: 'text-ok',
  excellent: 'text-accent-fg',
}

/** Quanto o aviso fica na tela. */
export const TOAST_MS = 8000

/**
 * Aviso curto depois de gerar: "Sua senha é Forte". Os detalhes ficam na janela
 * "Força" (botão na barra), para não carregar a tela principal de informação.
 */
export function StrengthToast({
  info,
  onDetails,
  onClose,
}: {
  info: GeneratedInfo | null
  onDetails: () => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const [paused, setPaused] = useState(false)

  // O aviso some sem disparar mouseleave/blur (ex.: "Ver detalhes"): sem isto a pausa ficava presa.
  useEffect(() => {
    if (!info) setPaused(false)
  }, [info])

  useEffect(() => {
    if (!info || paused) return
    const timer = setTimeout(onClose, TOAST_MS)
    return () => clearTimeout(timer)
  }, [info, paused, onClose])

  const m = t.gen.meter

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[4.75rem] z-40 flex justify-center px-4">
      {/* A região viva fica SEMPRE montada: uma região criada já com texto costuma não ser anunciada. */}
      <div role="status" aria-live="polite" className="contents">
        {info && (
          <div
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className="animate-rise pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-border bg-surface py-2.5 pr-2 pl-4 shadow-lift"
          >
            <p className="min-w-0 text-sm text-fg">
              {m.toast.lead}{' '}
              <strong className={cx('font-bold', LEVEL_TEXT[info.level])}>
                {m.levels[info.level]}
              </strong>
              <span className="block font-mono text-xs text-fg-subtle tabular-nums">
                {Math.round(info.bits)} bits · {m.toast.note}
              </span>
            </p>
            <button
              type="button"
              onClick={onDetails}
              className="shrink-0 rounded-lg px-2.5 py-2 text-sm font-semibold text-accent-fg underline-offset-4 hover:underline"
            >
              {m.toast.details}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={m.toast.close}
              title={m.toast.close}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-fg-subtle hover:bg-surface-2 hover:text-fg"
            >
              <CloseIcon className="size-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
