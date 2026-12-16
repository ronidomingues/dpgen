#!/usr/bin/env node
/**
 * DPGen (`dpgen:v1`) — implementação de referência.
 *
 * ZERO dependências: usa apenas `node:crypto` (Node >= 24, que traz Argon2id
 * nativo). Este arquivo existe para que suas senhas nunca dependam de este site
 * continuar no ar. Com Node e este arquivo você regenera qualquer senha.
 *
 * Ele também é a fonte de verdade dos vetores de teste: `npm test` compara a
 * implementação TypeScript do app contra `spec/vectors.json`, gerado aqui.
 *
 * Uso:
 *   node spec/reference.mjs --service github.com --login roni --preset standard
 *   (a senha-mestra é lida do stdin; use --master apenas em scripts, ciente de
 *    que ela fica no histórico do shell e na lista de processos)
 *
 *   node spec/reference.mjs --self-test     # confere spec/vectors.json
 */

import { argon2Sync, createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

// ---------------------------------------------------------------------------
// Constantes do algoritmo — espelham src/crypto/spec.ts
// ---------------------------------------------------------------------------

const ALGO_VERSION = 'dpgen:v1'
const FIELD_SEPARATOR = '\x1f'
const HASH_LENGTH = 128

const LOWER = 'abcdefghijklmnopqrstuvwxyz'
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const DIGITS = '0123456789'
const SYMBOLS_SAFE = '!#$%&()*+,-./:;<=>?@[]^_{|}~'
const SYMBOLS_EXTRA = '"\'`\\ '
const SYMBOLS_EXTENDED = SYMBOLS_SAFE + SYMBOLS_EXTRA
const SYMBOLS_LIMITED = '!#$&?@'
const AMBIGUOUS = 'O0oIl1|'

const COST_PROFILES = {
  fast: { memorySize: 32 * 1024, iterations: 2, parallelism: 1 },
  balanced: { memorySize: 64 * 1024, iterations: 3, parallelism: 1 },
  high: { memorySize: 256 * 1024, iterations: 4, parallelism: 1 },
}

const PRESETS = {
  compat: { length: 12, lower: true, upper: true, digits: true, symbols: false, symbolSet: 'safe', excludeAmbiguous: true },
  standard: { length: 16, lower: true, upper: true, digits: true, symbols: true, symbolSet: 'safe', excludeAmbiguous: false },
  long: { length: 32, lower: true, upper: true, digits: true, symbols: true, symbolSet: 'safe', excludeAmbiguous: false },
  pin: { length: 6, lower: false, upper: false, digits: true, symbols: false, symbolSet: 'safe', excludeAmbiguous: false },
  lowercase: { length: 20, lower: true, upper: false, digits: false, symbols: false, symbolSet: 'safe', excludeAmbiguous: false },
}

// ---------------------------------------------------------------------------
// Algoritmo
// ---------------------------------------------------------------------------

const normalizeSecret = (s) => s.normalize('NFKC')
const normalizeField = (s) => s.normalize('NFKC').trim().toLowerCase()

function policyTag(p) {
  const flags = [p.lower, p.upper, p.digits, p.symbols].map((on) => (on ? '1' : '0')).join('')
  return [String(p.length), flags, p.symbolSet, p.excludeAmbiguous ? '1' : '0'].join('|')
}

function buildSalt(service, login, counter, policy) {
  const preimage = [
    ALGO_VERSION,
    normalizeField(service),
    normalizeField(login),
    String(counter),
    policyTag(policy),
  ].join(FIELD_SEPARATOR)
  return createHash('sha256').update(preimage, 'utf8').digest()
}

function strip(charset, excludeAmbiguous) {
  if (!excludeAmbiguous) return charset
  return [...charset].filter((c) => !AMBIGUOUS.includes(c)).join('')
}

function charsetsFor(policy) {
  const symbols =
    policy.symbolSet === 'extended'
      ? SYMBOLS_EXTENDED
      : policy.symbolSet === 'limited'
        ? SYMBOLS_LIMITED
        : SYMBOLS_SAFE
  const required = []
  if (policy.lower) required.push(strip(LOWER, policy.excludeAmbiguous))
  if (policy.upper) required.push(strip(UPPER, policy.excludeAmbiguous))
  if (policy.digits) required.push(strip(DIGITS, policy.excludeAmbiguous))
  if (policy.symbols) required.push(strip(symbols, policy.excludeAmbiguous))
  if (required.length === 0) throw new RangeError('nenhum conjunto de caracteres habilitado')
  if (required.some((s) => s.length === 0)) throw new RangeError('conjunto vazio após excluir ambíguos')
  if (policy.length < required.length) throw new RangeError('comprimento menor que o número de classes')
  return { full: required.join(''), required }
}

function renderPassword(key, policy) {
  const { full, required } = charsetsFor(policy)
  let n = 0n
  for (const byte of key) n = (n << 8n) | BigInt(byte)

  const take = (mod) => {
    const m = BigInt(mod)
    const idx = Number(n % m)
    n = n / m
    return idx
  }

  const chars = []
  for (let i = 0; i < policy.length - required.length; i += 1) chars.push(full[take(full.length)])
  const mandatory = required.map((set) => set[take(set.length)])
  for (const c of mandatory) chars.splice(take(chars.length + 1), 0, c)
  return chars.join('')
}

export function generatePassword({ master, service, login, counter, policy, cost }) {
  const profile = COST_PROFILES[cost]
  if (!profile) throw new RangeError(`perfil de custo desconhecido: ${cost}`)
  const key = argon2Sync('argon2id', {
    message: Buffer.from(normalizeSecret(master), 'utf8'),
    nonce: buildSalt(service, login, counter, policy),
    parallelism: profile.parallelism,
    tagLength: HASH_LENGTH,
    memory: profile.memorySize,
    passes: profile.iterations,
  })
  return renderPassword(Buffer.from(key), policy)
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

const HERE = dirname(fileURLToPath(import.meta.url))
const VECTORS_PATH = join(HERE, 'vectors.json')

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (!token.startsWith('--')) continue
    const key = token.slice(2)
    const next = argv[i + 1]
    if (next === undefined || next.startsWith('--')) {
      args[key] = true
    } else {
      args[key] = next
      i += 1
    }
  }
  return args
}

function readMasterFromStdin() {
  try {
    const raw = readFileSync(0, 'utf8')
    return raw.replace(/\r?\n$/, '')
  } catch {
    return ''
  }
}

function policyFromArgs(args) {
  const preset = typeof args.preset === 'string' ? args.preset : 'standard'
  if (!(preset in PRESETS)) {
    throw new Error(`preset desconhecido: ${preset} (use ${Object.keys(PRESETS).join(', ')})`)
  }
  const policy = { ...PRESETS[preset] }
  if (args.length) policy.length = Number.parseInt(args.length, 10)
  if (args['no-lower']) policy.lower = false
  if (args['no-upper']) policy.upper = false
  if (args['no-digits']) policy.digits = false
  if (args['no-symbols']) policy.symbols = false
  if (args.symbols === true) policy.symbols = true
  if (args['symbol-set']) policy.symbolSet = args['symbol-set']
  if (args['exclude-ambiguous']) policy.excludeAmbiguous = true
  return policy
}

function buildVectors() {
  // Entradas fixas, escolhidas para exercitar acentos, unicode, cada preset,
  // cada perfil de custo e os dois extremos de comprimento.
  const cases = [
    { name: 'standard/balanced', master: 'correct horse battery staple', service: 'github.com', login: 'roni', counter: 1, preset: 'standard', cost: 'balanced' },
    { name: 'standard/counter-2', master: 'correct horse battery staple', service: 'github.com', login: 'roni', counter: 2, preset: 'standard', cost: 'balanced' },
    { name: 'standard/normalizacao', master: 'correct horse battery staple', service: '  GitHub.COM  ', login: '  RONI ', counter: 1, preset: 'standard', cost: 'balanced' },
    { name: 'compat/sem-simbolos', master: 'senha mestra com acentuação: ção ñ ü', service: 'banco.com.br', login: 'maria@example.com', counter: 1, preset: 'compat', cost: 'balanced' },
    { name: 'long/32', master: 'ǝɹnɔǝs-ʎʇʇǝɹd 🔐', service: 'aws.amazon.com', login: 'root', counter: 7, preset: 'long', cost: 'balanced' },
    { name: 'pin/digitos', master: 'p1n-master', service: 'cofre', login: '', counter: 1, preset: 'pin', cost: 'fast' },
    { name: 'lowercase/tv', master: 'p1n-master', service: 'netflix.com', login: 'casa', counter: 1, preset: 'lowercase', cost: 'fast' },
    { name: 'custom/64-estendido', master: 'x', service: 'maximo.example', login: 'u', counter: 9999, preset: 'long', cost: 'high', overrides: { length: 64, symbolSet: 'extended' } },
    { name: 'custom/16-especiais-limitados', master: 'correct horse battery staple', service: 'site-restritivo.example', login: 'roni', counter: 1, preset: 'standard', cost: 'balanced', overrides: { symbolSet: 'limited' } },
    { name: 'custom/6-ambiguos-fora', master: 'x', service: 'minimo.example', login: 'u', counter: 1, preset: 'standard', cost: 'fast', overrides: { length: 6, excludeAmbiguous: true } },
  ]

  return {
    algorithm: ALGO_VERSION,
    note: 'Gerado por spec/reference.mjs. Alterar qualquer valor aqui significa quebrar todas as senhas já em uso.',
    cases: cases.map((c) => {
      const policy = { ...PRESETS[c.preset], ...(c.overrides ?? {}) }
      return {
        name: c.name,
        input: { master: c.master, service: c.service, login: c.login, counter: c.counter, policy, cost: c.cost },
        expected: generatePassword({ master: c.master, service: c.service, login: c.login, counter: c.counter, policy, cost: c.cost }),
      }
    }),
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2))

  if (args['regenerate-vectors']) {
    if (!args['i-know-this-breaks-every-existing-password']) {
      console.error(
        'Recusado. Regerar os vetores só faz sentido se o algoritmo mudou —\n' +
          'e mudar o algoritmo invalida todas as senhas já em uso.\n' +
          'Se é mesmo isso, repita com --i-know-this-breaks-every-existing-password.',
      )
      process.exit(1)
    }
    writeFileSync(VECTORS_PATH, `${JSON.stringify(buildVectors(), null, 2)}\n`)
    console.log(`vetores regravados em ${VECTORS_PATH}`)
    return
  }

  if (args['self-test']) {
    const stored = JSON.parse(readFileSync(VECTORS_PATH, 'utf8'))
    let failures = 0
    for (const testCase of stored.cases) {
      const actual = generatePassword(testCase.input)
      const ok = actual === testCase.expected
      if (!ok) failures += 1
      console.log(`${ok ? 'ok  ' : 'FALHA'}  ${testCase.name}`)
    }
    if (failures > 0) {
      console.error(`\n${failures} vetor(es) divergiram — a implementação de referência mudou.`)
      process.exit(1)
    }
    console.log(`\n${stored.cases.length} vetores conferem.`)
    return
  }

  const service = typeof args.service === 'string' ? args.service : ''
  if (!service) {
    console.error('uso: node spec/reference.mjs --service <domínio> [--login <usuário>] [--counter N] [--preset standard] [--cost balanced]')
    process.exit(1)
  }
  const master = typeof args.master === 'string' ? args.master : readMasterFromStdin()
  if (!master) {
    console.error('senha-mestra vazia (informe pelo stdin: `echo -n "..." | node spec/reference.mjs ...`)')
    process.exit(1)
  }
  if (typeof args.master === 'string') {
    console.error('aviso: --master fica no histórico do shell e na lista de processos; prefira o stdin.')
  }

  console.log(
    generatePassword({
      master,
      service,
      login: typeof args.login === 'string' ? args.login : '',
      counter: args.counter ? Number.parseInt(args.counter, 10) : 1,
      policy: policyFromArgs(args),
      cost: typeof args.cost === 'string' ? args.cost : 'balanced',
    }),
  )
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
