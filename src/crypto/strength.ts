/**
 * Leitura da entropia para o usuário: faixa de força, estimativa de tempo de
 * ataque e quantos caracteres faltam para uma meta. Só aritmética sobre
 * `entropyBits`; nada aqui toca em segredo.
 */

import { entropyBits } from './render'
import { MAX_LENGTH, type Policy } from './spec'

export type Strength = 'weak' | 'fair' | 'good' | 'excellent'

/** Limites das faixas, em bits. Sinal de comparação, não promessa. */
export const STRENGTH_BITS = { fair: 60, good: 80, excellent: 110 } as const

/** Fundo de escala do medidor. */
export const METER_MAX_BITS = 128

export function strengthOf(bits: number): Strength {
  if (bits < STRENGTH_BITS.fair) return 'weak'
  if (bits < STRENGTH_BITS.good) return 'fair'
  if (bits < STRENGTH_BITS.excellent) return 'good'
  return 'excellent'
}

/** Hipótese da estimativa: um atacante testando 1 trilhão de senhas por segundo. */
export const GUESSES_PER_SECOND = 1e12

const AGE_OF_UNIVERSE_YEARS = 13.8e9
const SECONDS_PER_YEAR = 31_557_600

export type CrackUnit = 'instant' | 'seconds' | 'minutes' | 'hours' | 'days' | 'years' | 'universe'

export interface CrackTime {
  unit: CrackUnit
  value: number
}

/**
 * Tempo médio para acertar: o atacante percorre, em média, metade do espaço de
 * possibilidades (2^(bits-1)).
 */
export function crackTime(bits: number, rate: number = GUESSES_PER_SECOND): CrackTime {
  const seconds = 2 ** (bits - 1) / rate
  if (seconds < 1) return { unit: 'instant', value: 0 }
  if (seconds < 60) return { unit: 'seconds', value: seconds }
  if (seconds < 3600) return { unit: 'minutes', value: seconds / 60 }
  if (seconds < 86_400) return { unit: 'hours', value: seconds / 3600 }
  const years = seconds / SECONDS_PER_YEAR
  if (years < 1) return { unit: 'days', value: seconds / 86_400 }
  if (years >= AGE_OF_UNIVERSE_YEARS) return { unit: 'universe', value: years / AGE_OF_UNIVERSE_YEARS }
  return { unit: 'years', value: years }
}

/**
 * Menor comprimento (mantendo o resto da política) que alcança `targetBits`.
 * `null` se já alcança ou se nem o máximo permitido alcança.
 */
export function minLengthFor(policy: Policy, targetBits: number): number | null {
  if (entropyBits(policy) >= targetBits) return null
  for (let length = policy.length + 1; length <= MAX_LENGTH; length += 1) {
    if (entropyBits({ ...policy, length }) >= targetBits) return length
  }
  return null
}

/**
 * Força teórica contra um atacante quântico IDEAL (algoritmo de Grover): metade dos
 * bits. É um piso pessimista: o Grover não se paraleliza bem e cada palpite exigiria
 * rodar o Argon2id (64 MiB) num circuito quântico, o que hoje é inviável.
 */
export function quantumBits(bits: number): number {
  return bits / 2
}

/** Bits que cada caractere a mais acrescenta, com a política atual. */
export function bitsPerExtraChar(policy: Policy): number | null {
  if (policy.length >= MAX_LENGTH) return null
  return entropyBits({ ...policy, length: policy.length + 1 }) - entropyBits(policy)
}
