/*
 * Anti-clickjacking. O GitHub Pages não permite cabeçalhos HTTP, e a diretiva
 * `frame-ancestors` da CSP é IGNORADA quando vem em <meta>: sem isto, qualquer
 * site poderia embutir o DPGen num <iframe> invisível e induzir cliques ou
 * digitação (auditoria de segurança, 2026-12-17).
 *
 * Carregado de forma síncrona no <head>, antes de o app montar. Se a página
 * estiver dentro de um quadro, apaga tudo e mostra só um aviso com um link para
 * abrir o DPGen numa aba própria. Arquivo externo porque a CSP barra script inline.
 */
;(function () {
  var framed = false
  try {
    framed = window.top !== window.self
  } catch (e) {
    framed = true // acesso negado ao topo também significa "estou num quadro"
  }
  if (!framed) return

  window.__dpgenFramed = true
  var root = document.documentElement
  while (root.firstChild) root.removeChild(root.firstChild)

  var body = document.createElement('body')
  body.setAttribute('role', 'alert')
  var text = document.createElement('p')
  var pt = (navigator.language || '').slice(0, 2).toLowerCase() === 'pt'
  text.textContent = pt
    ? 'Por segurança, o DPGen não funciona dentro de outra página. Abra-o numa aba própria.'
    : 'For security, DPGen does not work inside another page. Open it in its own tab.'
  var link = document.createElement('a')
  link.href = location.origin + location.pathname // sem o fragmento (a receita)
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.textContent = pt ? 'Abrir o DPGen' : 'Open DPGen'
  body.appendChild(text)
  body.appendChild(link)
  root.appendChild(body)

  // Interrompe o parser: sem isso o resto do HTML (abertura, #root) seria inserido
  // depois do aviso, e os scripts do app ainda carregariam.
  window.stop()
})()
