import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import { blockFramedPage, isFramed } from './frameGuard'
import './index.css'

// Dentro de um quadro de outra página, `public/frame-guard.js` já apagou tudo.
// Se o script não carregou (ou foi contornado), a checagem se repete aqui, antes do React.
if ((window as unknown as { __dpgenFramed?: boolean }).__dpgenFramed || isFramed()) {
  blockFramedPage()
  throw new Error('embutido em quadro')
}

const container = document.getElementById('root')
if (!container) throw new Error('#root não encontrado')

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// A abertura (markup em index.html, animação em index.css) já some sozinha aos
// 700 ms; aqui só a tiramos da árvore, depois que não há mais o que ver.
window.setTimeout(() => document.getElementById('abertura')?.remove(), 800)

// Cache offline: a página precisa funcionar em modo avião para que alguém possa
// auditá-la, desconectar e continuar usando. `autoUpdate` cuida das versões.
registerSW({ immediate: true })
