import type { DerivationInput } from './spec'

/** Pedido de derivação de senha. */
export interface DeriveRequest {
  op: 'derive'
  id: number
  input: DerivationInput
}

/** Pedido da impressão digital da mestra (conferência sob demanda). */
export interface FingerprintRequest {
  op: 'fingerprint'
  id: number
  master: string
}

export type WorkerRequest = DeriveRequest | FingerprintRequest

export interface DeriveSuccess {
  op: 'derive'
  id: number
  ok: true
  password: string
  elapsedMs: number
}

export interface FingerprintSuccess {
  op: 'fingerprint'
  id: number
  ok: true
  bytes: Uint8Array
}

export interface WorkerFailure {
  op: 'derive' | 'fingerprint'
  id: number
  ok: false
  kind: 'memory' | 'wasm' | 'input' | 'unknown'
  message: string
}

export type DeriveResponse = DeriveSuccess | WorkerFailure
export type WorkerResponse = DeriveSuccess | FingerprintSuccess | WorkerFailure
