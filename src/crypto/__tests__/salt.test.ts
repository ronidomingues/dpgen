import { describe, expect, it } from 'vitest'
import {
  assertValidCounter,
  assertValidPolicy,
  buildSalt,
  normalizeField,
  normalizeSecret,
  policyTag,
  saltPreimage,
} from '../salt'
import { DEFAULT_POLICY, MAX_COUNTER, MAX_LENGTH, MIN_LENGTH, PRESETS } from '../spec'

const hex = (bytes: Uint8Array) =>
  [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')

describe('normalização', () => {
  it('serviço e login ignoram espaços e caixa', () => {
    expect(normalizeField('  GitHub.COM ')).toBe('github.com')
    expect(normalizeField('RONI@Example.com')).toBe('roni@example.com')
  })

  it('a senha-mestra preserva espaços e caixa', () => {
    expect(normalizeSecret(' Senha Mestra ')).toBe(' Senha Mestra ')
  })

  it('aplica NFKC para que formas Unicode equivalentes coincidam', () => {
    // "ç" pré-composto vs. "c" + cedilha combinante
    expect(normalizeSecret('ç')).toBe(normalizeSecret('ç'))
    expect(normalizeField('CAFÉ')).toBe(normalizeField('café'))
  })
})

describe('policyTag', () => {
  it('distingue políticas diferentes', () => {
    const tags = new Set([
      policyTag(PRESETS.standard),
      policyTag(PRESETS.long),
      policyTag(PRESETS.pin),
      policyTag(PRESETS.compat),
      policyTag(PRESETS.lowercase),
      policyTag({ ...PRESETS.standard, symbolSet: 'extended' }),
      policyTag({ ...PRESETS.standard, excludeAmbiguous: true }),
    ])
    expect(tags.size).toBe(7)
  })
})

describe('saltPreimage', () => {
  it('usa o separador de unidade entre os campos', () => {
    const text = new TextDecoder().decode(
      saltPreimage('github.com', 'roni', 1, PRESETS.standard),
    )
    expect(text.split('\x1f')).toEqual([
      'dpgen:v1',
      'github.com',
      'roni',
      '1',
      '16|1111|safe|0',
    ])
  })

  it('não confunde campos vizinhos (sem ambiguidade de concatenação)', () => {
    // Sem separador, ("ab","c") e ("a","bc") colidiriam.
    const a = saltPreimage('ab', 'c', 1, PRESETS.standard)
    const b = saltPreimage('a', 'bc', 1, PRESETS.standard)
    expect(hex(a)).not.toBe(hex(b))
  })
})

describe('buildSalt', () => {
  it('tem 32 bytes', async () => {
    expect((await buildSalt('github.com', 'roni', 1, DEFAULT_POLICY)).length).toBe(32)
  })

  it('muda quando qualquer entrada muda', async () => {
    const base = hex(await buildSalt('github.com', 'roni', 1, DEFAULT_POLICY))
    const variants = await Promise.all([
      buildSalt('gitlab.com', 'roni', 1, DEFAULT_POLICY),
      buildSalt('github.com', 'outro', 1, DEFAULT_POLICY),
      buildSalt('github.com', 'roni', 2, DEFAULT_POLICY),
      buildSalt('github.com', 'roni', 1, { ...DEFAULT_POLICY, length: 17 }),
      buildSalt('github.com', 'roni', 1, { ...DEFAULT_POLICY, excludeAmbiguous: true }),
    ])
    for (const variant of variants) expect(hex(variant)).not.toBe(base)
  })

  it('é estável para entradas equivalentes após normalização', async () => {
    const a = hex(await buildSalt('  GitHub.com ', ' RONI ', 1, DEFAULT_POLICY))
    const b = hex(await buildSalt('github.com', 'roni', 1, DEFAULT_POLICY))
    expect(a).toBe(b)
  })
})

describe('validações', () => {
  it('recusa contadores fora da faixa', () => {
    expect(() => assertValidCounter(0)).toThrow(RangeError)
    expect(() => assertValidCounter(1.5)).toThrow(RangeError)
    expect(() => assertValidCounter(MAX_COUNTER + 1)).toThrow(RangeError)
    expect(() => assertValidCounter(1)).not.toThrow()
  })

  it('recusa comprimentos fora da faixa', () => {
    expect(() => assertValidPolicy({ ...DEFAULT_POLICY, length: MIN_LENGTH - 1 })).toThrow(RangeError)
    expect(() => assertValidPolicy({ ...DEFAULT_POLICY, length: MAX_LENGTH + 1 })).toThrow(RangeError)
    expect(() => assertValidPolicy({ ...DEFAULT_POLICY, length: MAX_LENGTH })).not.toThrow()
  })
})
