import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * O app não fala com nenhum host além de si mesmo: fontes são auto-hospedadas,
 * o WASM do Argon2id vem embutido no bundle e não existe analytics.
 * `wasm-unsafe-eval` é o único afrouxamento, exigido para compilar o módulo WASM.
 */
const CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ')

/**
 * A CSP só entra no build de produção — em dev ela quebraria o HMR
 * (websocket + estilos injetados inline pelo Vite).
 */
function cspPlugin() {
  return {
    name: 'ard-csp',
    apply: 'build' as const,
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
          injectTo: 'head-prepend' as const,
        },
      ]
    },
  }
}

// GitHub Pages de projeto serve em /<repo>/. O CI sobrescreve via BASE_PATH.
const base = process.env.BASE_PATH ?? '/dpgen/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    cspPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png'],
      workbox: {
        // O WASM do Argon2id vai embutido no JS, mas garantimos todo o resto offline.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
      manifest: {
        name: 'DPGen — gerador determinístico de senhas',
        short_name: 'DPGen',
        description:
          'DPGen (Deterministic Password Generator) gera a mesma senha forte a partir das mesmas entradas, usando Argon2id. Sem cofre, sem servidor, sem armazenamento.',
        id: base,
        lang: 'pt-BR',
        dir: 'ltr',
        theme_color: '#0B0F14',
        background_color: '#0B0F14',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    sourcemap: true, // build auditável: dá para conferir o que foi publicado
  },
})
