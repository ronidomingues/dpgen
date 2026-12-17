#!/usr/bin/env node
// Gera public/THIRD-PARTY-NOTICES.txt a partir das licenças em node_modules.
// A OFL (Inter e JetBrains Mono) exige o texto da licença e o copyright em cada
// cópia distribuída; React, react-dom, scheduler e hash-wasm (MIT) exigem o aviso.
// Uso: node scripts/gerar-avisos-de-terceiros.mjs   (rode de novo ao mudar dependências)
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const lerPkg = (nome) => JSON.parse(readFileSync(`${RAIZ}/node_modules/${nome}/package.json`, 'utf8'))
const lerLicenca = (nome) => readFileSync(`${RAIZ}/node_modules/${nome}/LICENSE`, 'utf8').trim()

const itens = [
  ['Inter (fonte)', '@fontsource-variable/inter', 'SIL Open Font License 1.1'],
  ['JetBrains Mono (fonte)', '@fontsource-variable/jetbrains-mono', 'SIL Open Font License 1.1'],
  ['React', 'react', 'MIT'],
  ['React DOM', 'react-dom', 'MIT'],
  ['scheduler', 'scheduler', 'MIT'],
  ['hash-wasm (Argon2id em WebAssembly)', 'hash-wasm', 'MIT'],
  ['Workbox (service worker e registro)', 'workbox-window', 'MIT'],
]

const partes = [
  'Avisos de licença de terceiros — DPGen\n' +
    '======================================\n\n' +
    'O DPGen distribui as obras abaixo, cada uma sob a sua licença. O código do DPGen\n' +
    'em si é MIT (veja o arquivo LICENSE do repositório).\n',
]
for (const [titulo, pacote, licenca] of itens) {
  const { version, homepage, repository } = lerPkg(pacote)
  const origem = homepage ?? (typeof repository === 'string' ? repository : repository?.url) ?? ''
  partes.push(
    `--------------------------------------------------------------------------------\n` +
      `${titulo}\nPacote: ${pacote}@${version}\nLicença: ${licenca}\n${origem ? `Origem: ${origem}\n` : ''}` +
      `--------------------------------------------------------------------------------\n\n${lerLicenca(pacote)}\n`,
  )
}
writeFileSync(`${RAIZ}/public/THIRD-PARTY-NOTICES.txt`, partes.join('\n'))
console.log('gerado: public/THIRD-PARTY-NOTICES.txt')
