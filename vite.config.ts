import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * O app não fala com nenhum host além de si mesmo: fontes são auto-hospedadas,
 * o WASM do Argon2id vem embutido no bundle e não existe analytics.
 * `wasm-unsafe-eval` é o único afrouxamento, exigido para compilar o módulo WASM.
 *
 * `frame-ancestors` NÃO está aqui de propósito: em <meta> o navegador a ignora.
 * A proteção contra embutir o site em <iframe> é `public/frame-guard.js`.
 */
const CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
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

const packageVersion: string = JSON.parse(readFileSync('./package.json', 'utf8')).version

export default defineConfig({
  base,
  // Lê do package.json (e não de `npm_package_version`): `npx vite build` direto também mostra a versão.
  define: { __APP_VERSION__: JSON.stringify(packageVersion) },
  plugins: [
    react(),
    tailwindcss(),
    cspPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png'],
      workbox: {
        // O WASM do Argon2id vai embutido no JS, mas garantimos todo o resto offline.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest,txt}'],
        // Só a raiz do app cai no index.html offline. Antes, QUALQUER caminho sob
        // /dpgen/ (ex.: /dpgen/x/y) abria o app, e ali o `frame-guard.js` relativo
        // dava 404 e o anti-clickjacking era contornado.
        navigateFallbackAllowlist: [new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(index\\.html)?(\\?.*)?$`)],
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
        theme_color: '#0A0A12',
        background_color: '#0A0A12',
        display: 'standalone',
        orientation: 'any',
        start_url: '.',
        scope: '.',
        categories: ['security', 'utilities'],
        // Links do próprio app (receitas) abrem na janela já instalada, em vez
        // de numa aba do navegador (Chrome/Edge; o resto ignora).
        handle_links: 'preferred',
        launch_handler: { client_mode: 'navigate-existing' },
        // "Compartilhar → DPGen": o nome do site chega no campo Serviço.
        share_target: {
          action: '.',
          method: 'GET',
          enctype: 'application/x-www-form-urlencoded',
          params: { title: 'title', text: 'text', url: 'url' },
        },
        // Pressionar e segurar o ícone: receitas prontas (sem serviço nem segredo).
        shortcuts: [
          {
            name: 'Senha padrão',
            url: './#v=1&n=16&f=1111&y=safe&x=0&c=1&k=balanced',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Especiais limitados (! # $ & ? @)',
            url: './#v=1&n=16&f=1111&y=limited&x=0&c=1&k=balanced',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'PIN numérico',
            url: './#v=1&n=6&f=0010&y=safe&x=0&c=1&k=balanced',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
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
