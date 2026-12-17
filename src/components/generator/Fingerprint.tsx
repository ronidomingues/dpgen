import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n/I18nProvider'
import { glyphsFromBytes, type FingerprintGlyph } from '../../crypto/fingerprint'
import { IconButton } from '../ui/primitives'
import { ShieldIcon } from '../ui/icons'

/** Quanto tempo a marca fica na tela depois de pedida. */
export const FINGERPRINT_VISIBLE_MS = 10_000

/**
 * Conferência SOB DEMANDA da senha-mestra.
 *
 * A marca NÃO é mais recalculada a cada tecla (isso expunha a marca de cada
 * prefixo a quem filmasse a tela). Só aparece quando a pessoa toca no botão,
 * some sozinha em 10 s e some na hora se a mestra mudar.
 */
export function FingerprintCheck({
  master,
  request,
  onShownChange,
}: {
  master: string
  request: (master: string) => Promise<Uint8Array>
  /** Avisa o formulário quando a marca aparece ou some (para mostrar o aviso de privacidade). */
  onShownChange?: (shown: boolean) => void
}) {
  const { t } = useI18n()
  const [glyphs, setGlyphs] = useState<FingerprintGlyph[] | null>(null)
  const [busy, setBusy] = useState(false)
  // A mestra de AGORA: a marca só vale para o texto que foi conferido (achado A-1).
  const currentMaster = useRef(master)
  currentMaster.current = master

  useEffect(() => {
    onShownChange?.(glyphs !== null)
  }, [glyphs, onShownChange])

  // Qualquer mudança na mestra apaga a marca: ela só vale para o texto conferido.
  useEffect(() => setGlyphs(null), [master])

  useEffect(() => {
    if (!glyphs) return
    const timer = setTimeout(() => setGlyphs(null), FINGERPRINT_VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [glyphs])

  async function check() {
    if (master.length === 0 || busy) return
    setBusy(true)
    const requested = master
    try {
      const bytes = await request(requested)
      // Digitou durante o cálculo: a marca é de outro texto e não pode ser mostrada.
      if (currentMaster.current === requested) setGlyphs(glyphsFromBytes(bytes))
    } catch {
      setGlyphs(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {glyphs && (
        <div
          className="flex h-9 items-center gap-1 rounded-lg bg-surface-2 px-1.5"
          // Decorativa para leitores de tela: descrevê-la em voz alta anunciaria
          // justamente o que essa marca não deve ser dito em voz alta.
          aria-hidden="true"
        >
          {glyphs.map((glyph, index) => (
            <FingerprintShapeBox key={index} glyph={glyph} />
          ))}
        </div>
      )}
      <IconButton
        label={t.gen.fingerprint.check}
        onClick={() => void check()}
        disabled={master.length === 0 || busy}
        className={busy ? 'opacity-60' : undefined}
      >
        <ShieldIcon className="size-5" />
      </IconButton>
    </>
  )
}

function FingerprintShapeBox({ glyph }: { glyph: FingerprintGlyph }) {
  const filled = glyph.shape >= 8
  const base = glyph.shape % 8
  const geometry = [
    <circle key="c" cx="12" cy="12" r="7.6" />,
    <rect key="s" x="4.6" y="4.6" width="14.8" height="14.8" rx="3" />,
    <path key="t" d="M12 4 20.5 19H3.5Z" />,
    <path key="d" d="M12 3.6 20.4 12 12 20.4 3.6 12Z" />,
    <path key="h" d="M12 3.6 19.3 7.8v8.4L12 20.4 4.7 16.2V7.8Z" />,
    <path
      key="star"
      d="M12 3.5 14.29 8.85 20.08 9.37 15.71 13.21 17 18.88 12 15.9 7 18.88 8.29 13.21 3.92 9.37 9.71 8.85Z"
    />,
    <path key="p" d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5Z" />,
    <path
      key="drop"
      d="M12 3.5c4.5 5 6.5 7.7 6.5 10.5a6.5 6.5 0 0 1-13 0C5.5 11.2 7.5 8.5 12 3.5Z"
    />,
  ][base]

  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5 animate-rise"
      strokeWidth={2.2}
      strokeLinejoin="round"
      fill={filled ? glyph.color : 'none'}
      stroke={glyph.color}
    >
      {geometry}
    </svg>
  )
}
