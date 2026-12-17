import { useCallback, useEffect, useRef, useState } from 'react'

export type CopyState = 'idle' | 'copied' | 'failed'

/** Tempo até a limpeza automática da área de transferência. */
export const CLIPBOARD_TTL_MS = 30_000

// A limpeza vive no escopo do módulo, NÃO no componente: antes, desmontar o
// painel (por exemplo "Limpar tudo") cancelava o timer e a senha ficava para
// sempre na área de transferência (achado F-02 da auditoria).
let clearTimer: ReturnType<typeof setTimeout> | null = null
let lastCopied: string | null = null

function cancelScheduledClear() {
  if (clearTimer) clearTimeout(clearTimer)
  clearTimer = null
}

/** Apaga a área de transferência agora, se ainda for o conteúdo copiado por nós. */
export function clearClipboardNow(): void {
  cancelScheduledClear()
  const mine = lastCopied
  lastCopied = null
  if (mine === null || !navigator.clipboard) return
  navigator.clipboard
    .readText()
    .then((current) => (current === mine ? navigator.clipboard.writeText('') : undefined))
    .catch(() => navigator.clipboard.writeText('').catch(() => undefined))
}

/**
 * Cópia com autodestruição.
 *
 * Deixar uma senha parada na área de transferência é um vazamento silencioso:
 * qualquer app, site com permissão de colar ou histórico de clipboard do
 * sistema pode lê-la depois. Sobrescrevemos com string vazia após 30 s (ou na
 * hora, em "Limpar tudo").
 *
 * É melhor-esforço: alguns navegadores só permitem escrever no clipboard
 * durante um gesto do usuário e podem recusar a limpeza. Por isso o aviso na
 * interface diz o que tentamos fazer, sem prometer garantia.
 */
export function useClipboard(options: { autoClear?: boolean } = {}) {
  const { autoClear = false } = options
  const [state, setState] = useState<CopyState>('idle')
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Só o aviso visual "copiado" é do componente; a limpeza segue sem ele.
  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current)
    },
    [],
  )

  const copy = useCallback(
    async (text: string) => {
      if (resetTimer.current) clearTimeout(resetTimer.current)
      cancelScheduledClear()

      try {
        await navigator.clipboard.writeText(text)
        lastCopied = text
        setState('copied')
      } catch {
        setState('failed')
        return
      }

      resetTimer.current = setTimeout(() => setState('idle'), 2200)

      if (autoClear) {
        clearTimer = setTimeout(() => {
          clearTimer = null
          clearClipboardNow()
        }, CLIPBOARD_TTL_MS)
      }
    },
    [autoClear],
  )

  return { state, copy }
}
