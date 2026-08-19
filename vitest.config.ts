import { defineConfig } from 'vitest/config'

// Testes rodam contra o núcleo criptográfico puro (src/crypto), sem DOM e sem
// os plugins do build (Tailwind/PWA/React) — mantém a suíte rápida e focada.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    testTimeout: 30_000, // Argon2id com 64 MiB é lento de propósito
  },
})
