import { useEffect, useRef, type ReactNode } from 'react'
import { CloseIcon } from './icons'
import { cx } from './primitives'

/**
 * Janela modal sobre `<dialog>` nativo (foco preso e leitura correta por leitores de
 * tela). Esc, o botão de fechar e o clique no fundo passam todos por `onClose`, que
 * deve desfazer a entrada de histórico (ver `useHashDialog`).
 */
export function Modal({
  open,
  onClose,
  title,
  titleId,
  closeLabel,
  toolbar,
  children,
  widthClass = 'w-[min(56rem,calc(100vw-1.5rem))]',
}: {
  open: boolean
  onClose: () => void
  title: string
  titleId: string
  closeLabel: string
  /** Faixa entre o cabeçalho e o corpo (as abas do "Sobre"). */
  toolbar?: ReactNode
  children: ReactNode
  /** Classe de largura (Tailwind). */
  widthClass?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Esc dispara `cancel`: passamos pelo histórico em vez de fechar direto.
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // Fechada por fora do React (CloseWatcher, `dialog.close()`): sincroniza o estado.
      onClose={() => {
        if (open) onClose()
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose() // clique no fundo
      }}
      className={cx(
        'm-auto max-h-[92dvh] overflow-hidden',
        widthClass,
        'rounded-2xl border border-border bg-surface p-0 text-fg shadow-lift backdrop:bg-black/60 backdrop:backdrop-blur-sm',
      )}
    >
      <div className="flex max-h-[92dvh] flex-col">
        <header className="flex items-center gap-2 border-b border-border px-4 py-3 sm:px-6">
          <h2 id={titleId} className="mr-auto text-lg font-extrabold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            title={closeLabel}
            className="inline-flex size-11 items-center justify-center rounded-xl text-fg-muted transition hover:bg-surface-2 hover:text-fg"
          >
            <CloseIcon className="size-5" />
          </button>
        </header>
        {toolbar}
        <div className="overflow-y-auto overscroll-contain p-4 sm:p-6">{children}</div>
      </div>
    </dialog>
  )
}
