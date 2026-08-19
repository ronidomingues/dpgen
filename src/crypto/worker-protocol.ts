import type { DerivationInput } from './spec'

export interface DeriveRequest {
  id: number
  input: DerivationInput
}

export interface DeriveSuccess {
  id: number
  ok: true
  password: string
  elapsedMs: number
}

export interface DeriveFailure {
  id: number
  ok: false
  kind: 'memory' | 'wasm' | 'input' | 'unknown'
  message: string
}

export type DeriveResponse = DeriveSuccess | DeriveFailure
