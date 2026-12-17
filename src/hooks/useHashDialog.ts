import { useEffect, useState } from 'react'

/**
 * Estado de uma janela (`<dialog>`) sincronizado com o histórico: o botão Voltar do
 * Android fecha a janela em vez de sair do app, e o fragmento (`#sobre`, `#forca`)
 * pode ser linkado. Fragmentos que não são receita são ignorados pelo gerador.
 */
export function useHashDialog(hash: string) {
  const [open, setOpen] = useState(() => window.location.hash === hash)

  useEffect(() => {
    const sync = () => setOpen(window.location.hash === hash)
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [hash])

  function show() {
    if (window.location.hash !== hash) {
      history.pushState({ dialog: hash }, '', hash)
    }
    setOpen(true)
  }

  function hide() {
    if (history.state?.dialog === hash) {
      history.back() // desfaz o pushState; o popstate fecha a janela
    } else {
      history.replaceState(null, '', window.location.pathname + window.location.search)
      setOpen(false)
    }
  }

  return { open, show, hide }
}
