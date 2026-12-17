import { useCallback, useEffect, useState } from 'react'

/**
 * Convite de instalação do PWA.
 *
 * Nada é gravado: se a pessoa dispensar o convite, ele volta na próxima visita.
 * É de propósito — o DPGen promete "0 bytes no seu aparelho", e lembrar de uma
 * dispensa exigiria localStorage. Insistir a cada visita é o comportamento
 * desejado, e dispensar vale só até recarregar a página.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type Platform = 'ios' | 'android' | 'other'

/** Pura, para testar sem navegador. iPadOS moderno se apresenta como Mac com toque. */
export function detectPlatform(userAgent: string, maxTouchPoints: number): Platform {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios'
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios'
  if (/Android/i.test(userAgent)) return 'android'
  return 'other'
}

// O evento pode disparar antes de o React montar: guardamos no escopo do módulo.
let deferred: BeforeInstallPromptEvent | null = null
let installedFlag = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((fn) => fn())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault() // adia o mini-aviso do Chrome: quem decide a hora somos nós
    deferred = event as BeforeInstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    installedFlag = true
    notify()
  })
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isMobileViewport(): boolean {
  return window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
}

export function useInstall() {
  const [, force] = useState(0)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const fn = () => force((n) => n + 1)
    listeners.add(fn)
    return () => void listeners.delete(fn)
  }, [])

  const platform = detectPlatform(navigator.userAgent, navigator.maxTouchPoints)
  const installed = installedFlag || isStandalone()

  const install = useCallback(async () => {
    if (!deferred) return
    const event = deferred
    deferred = null // o evento só serve uma vez
    notify()
    try {
      await event.prompt()
      const { outcome } = await event.userChoice
      if (outcome === 'accepted') setDismissed(true)
    } catch {
      // Sem gesto do usuário (ou diálogo já aberto): o botão "Como instalar" segue disponível.
    }
  }, [])

  return {
    platform,
    installed,
    /** O navegador entrega o diálogo nativo de instalação. */
    canPrompt: deferred !== null,
    /** Convite visível: celular, ainda não instalado e não dispensado nesta visita. */
    showBanner: !installed && !dismissed && isMobileViewport(),
    /** Botão da barra: qualquer navegador que sabe instalar e ainda não instalou. */
    showNavButton: !installed && deferred !== null,
    install,
    dismiss: () => setDismissed(true),
  }
}
