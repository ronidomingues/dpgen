/**
 * Vetores de resposta conhecida.
 *
 * `spec/vectors.json` é gerado pela implementação de referência
 * (`spec/reference.mjs`), que usa o Argon2id NATIVO do Node — enquanto o app
 * usa o WASM do hash-wasm. Este teste é, portanto, um cross-check entre duas
 * implementações independentes do mesmo algoritmo.
 *
 * Se ele quebrar, o algoritmo mudou e todas as senhas já em uso deixaram de ser
 * reproduzíveis. Ajustar os vetores para "passar" é exatamente o erro que este
 * arquivo existe para impedir.
 */

import { describe, expect, it } from 'vitest'
import vectors from '../../../spec/vectors.json'
import { generatePassword } from '../derive'
import { satisfiesPolicy } from '../render'
import { ALGO_VERSION, type DerivationInput } from '../spec'

interface Vector {
  name: string
  input: DerivationInput
  expected: string
}

const cases = vectors.cases as unknown as Vector[]

describe('vetores conhecidos (dpgen:v1)', () => {
  it('os vetores são da versão de algoritmo esperada', () => {
    expect(vectors.algorithm).toBe(ALGO_VERSION)
    expect(cases.length).toBeGreaterThan(0)
  })

  it.each(cases.map((c) => [c.name, c] as const))('%s', async (_name, testCase) => {
    const password = await generatePassword(testCase.input)
    expect(password).toBe(testCase.expected)
    expect(satisfiesPolicy(password, testCase.input.policy)).toBe(true)
  })
})
