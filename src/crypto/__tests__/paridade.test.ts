/**
 * Fuzz diferencial: a implementação do app (TypeScript + Argon2id em WASM) e a de
 * referência (Node, Argon2id nativo) têm de produzir a MESMA senha para qualquer
 * entrada. Qualquer divergência quebra a promessa "mesmas entradas, mesma senha".
 * A semente é fixa: o teste é determinístico.
 */

import { describe, expect, it } from 'vitest'
import * as reference from '../../../spec/reference.mjs'
import { generatePassword } from '../derive'
import { normalizeService } from '../salt'
import { PRESETS, type DerivationInput, type Policy } from '../spec'

function rng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

const TRICKY = ['', 'a', 'github.com', 'GitHub.COM.', 'café.com', 'CAFÉ.com.', 'xn--caf-dma.com',
  'ｗｗｗ.exemplo.com', 'ligação ﬁ', 'a\u001fb', 'x​y', '🔐.dev', 'مثال.com', 'ß.de', 'kK.com']

describe('paridade app × referência', () => {
  it('normalização de serviço é idêntica nas duas implementações', () => {
    for (const value of TRICKY) {
      expect(normalizeService(value), JSON.stringify(value)).toBe(reference.normalizeService(value))
    }
  })

  it('gera a mesma senha em 24 entradas aleatórias, incluindo Unicode estranho', async () => {
    const next = rng(20261217)
    const pick = <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)]!
    for (let i = 0; i < 24; i += 1) {
      const base = pick(Object.values(PRESETS))
      const policy: Policy = {
        ...base,
        length: 6 + Math.floor(next() * 40),
        symbolSet: pick(['safe', 'extended', 'limited'] as const),
        excludeAmbiguous: next() < 0.3,
      }
      const input: DerivationInput = {
        master: pick(['correct horse', 'senha-ção ñ', '🔐 emoji', 'x', 'á', ' espaço ']) + i,
        service: pick(TRICKY.filter((t) => t !== '')),
        login: pick(['', 'roni', 'ROni@Exemplo.com', 'é', 'a\u001fb']),
        counter: 1 + Math.floor(next() * 50),
        policy,
        cost: 'fast',
      }
      let appResult: string
      let refResult: string
      try {
        appResult = await generatePassword(input)
      } catch (error) {
        appResult = `ERRO:${error instanceof RangeError}`
      }
      try {
        refResult = reference.generatePassword(input)
      } catch (error) {
        refResult = `ERRO:${error instanceof RangeError}`
      }
      expect(appResult, JSON.stringify(input)).toBe(refResult)
    }
  })

  it('as duas recusam entrada inválida do mesmo jeito', async () => {
    const bad = [
      { master: 'x', service: 'a.com', login: '', counter: 0, policy: PRESETS.standard, cost: 'fast' as const },
      { master: 'x', service: 'a.com', login: '', counter: 1, policy: { ...PRESETS.standard, length: 100 }, cost: 'fast' as const },
      { master: 'x\ud800', service: 'a.com', login: '', counter: 1, policy: PRESETS.standard, cost: 'fast' as const },
      { master: 'x', service: '  ', login: '', counter: 1, policy: PRESETS.standard, cost: 'fast' as const },
    ]
    for (const input of bad) {
      await expect(generatePassword(input)).rejects.toBeTruthy()
      expect(() => reference.generatePassword(input)).toThrow()
    }
  })
})
