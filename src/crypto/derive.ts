/**
 * Derivação Argon2id + montagem da senha final.
 *
 * Argon2id é memory-hard: cada tentativa de adivinhar a senha-mestra custa
 * dezenas de MiB de RAM, o que arruína o paralelismo de GPUs e ASICs — a
 * vantagem central sobre PBKDF2/SHA-256 puro.
 */

import { argon2id } from 'hash-wasm'
import {
  COST_PROFILES,
  HASH_LENGTH,
  type CostProfileId,
  type DerivationInput,
} from './spec'
import { buildSalt, normalizeSecret } from './salt'
import { renderPassword } from './render'
import { FINGERPRINT_BYTES, FINGERPRINT_COST, FINGERPRINT_LABEL } from './fingerprint'

/** Erro de derivação com causa legível para a UI (ex.: WASM sem memória). */
export class DerivationError extends Error {
  readonly kind: 'memory' | 'wasm' | 'input' | 'unknown'
  constructor(kind: DerivationError['kind'], message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'DerivationError'
    this.kind = kind
  }
}

export function classify(error: unknown): DerivationError {
  const message = error instanceof Error ? error.message : String(error)
  // A falha de alocação do WASM é um RangeError ("Invalid typed array length"): a checagem de
  // memória vem ANTES da de entrada inválida, senão a pessoa lê a mensagem errada (QA-02).
  if (/typed array length|memory|allocat|out of bounds|grow/i.test(message)) {
    return new DerivationError(
      'memory',
      'o navegador não conseguiu reservar a memória exigida pelo perfil de custo',
      { cause: error },
    )
  }
  if (error instanceof RangeError) {
    return new DerivationError('input', message, { cause: error })
  }
  if (/wasm|WebAssembly|compile/i.test(message)) {
    return new DerivationError(
      'wasm',
      'não foi possível carregar o módulo WebAssembly do Argon2id',
      { cause: error },
    )
  }
  return new DerivationError('unknown', message, { cause: error })
}

/** Argon2id cru: senha-mestra + salt + perfil de custo → HASH_LENGTH bytes. */
export async function deriveKey(
  master: string,
  salt: Uint8Array,
  cost: CostProfileId,
): Promise<Uint8Array> {
  const profile = COST_PROFILES[cost]
  if (!profile) throw new DerivationError('input', `perfil de custo desconhecido: ${cost}`)
  try {
    return await argon2id({
      password: normalizeSecret(master),
      salt: salt as Uint8Array<ArrayBuffer>,
      iterations: profile.iterations,
      parallelism: profile.parallelism,
      memorySize: profile.memorySize,
      hashLength: HASH_LENGTH,
      outputType: 'binary',
    })
  } catch (error) {
    throw classify(error)
  }
}

/**
 * Ponto de entrada do algoritmo: entradas do usuário → senha.
 * Puro e determinístico — as mesmas entradas sempre produzem a mesma saída.
 */
export async function generatePassword(input: DerivationInput): Promise<string> {
  const { master, service, login, counter, policy, cost } = input
  if (master.length === 0) throw new DerivationError('input', 'senha-mestra vazia')
  if (service.trim().length === 0) throw new DerivationError('input', 'serviço vazio')

  let salt: Uint8Array
  try {
    salt = await buildSalt(service, login, counter, policy)
  } catch (error) {
    throw classify(error)
  }

  const key = await deriveKey(master, salt, cost)
  try {
    return renderPassword(key, policy)
  } catch (error) {
    throw classify(error)
  } finally {
    key.fill(0) // limpeza best-effort; não há garantia contra cópias do GC
  }
}

/**
 * Bytes da impressão digital da mestra: Argon2id no perfil padrão, com sal próprio
 * (SHA-256 do rótulo). O custo é o de testar um palpite de mestra de verdade.
 */
export async function fingerprintBytes(master: string): Promise<Uint8Array> {
  if (master.length === 0) throw new DerivationError('input', 'senha-mestra vazia')
  let salt: Uint8Array
  try {
    salt = new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(FINGERPRINT_LABEL)),
    )
  } catch (error) {
    throw classify(error)
  }
  const key = await deriveKey(master, salt, FINGERPRINT_COST)
  try {
    return key.slice(0, FINGERPRINT_BYTES)
  } finally {
    key.fill(0)
  }
}
