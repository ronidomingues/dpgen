/**
 * Anti-clickjacking, segunda linha de defesa.
 *
 * A primeira é `public/frame-guard.js`, carregado antes do app. Se ele não carregar
 * (um caminho profundo com o service worker ativo já fez o script dar 404), esta
 * checagem roda antes de o React montar e faz o mesmo: apaga a página e mostra só um
 * aviso com um link para abrir o DPGen numa aba própria.
 */

export function isFramed(): boolean {
  try {
    return window.top !== window.self
  } catch {
    return true // acesso negado ao topo também significa "estou num quadro"
  }
}

export function blockFramedPage(): void {
  const root = document.documentElement
  while (root.firstChild) root.removeChild(root.firstChild)

  const body = document.createElement('body')
  body.setAttribute('role', 'alert')
  const text = document.createElement('p')
  const pt = navigator.language.slice(0, 2).toLowerCase() === 'pt'
  text.textContent = pt
    ? 'Por segurança, o DPGen não funciona dentro de outra página. Abra-o numa aba própria.'
    : 'For security, DPGen does not work inside another page. Open it in its own tab.'
  const link = document.createElement('a')
  link.href = location.origin + import.meta.env.BASE_URL // sem o fragmento (a receita)
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.textContent = pt ? 'Abrir o DPGen' : 'Open DPGen'
  body.append(text, link)
  root.appendChild(body)
  window.stop()
}
