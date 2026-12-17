import { describe, expect, it } from 'vitest'
import {
  assertValidCounter,
  assertValidPolicy,
  buildSalt,
  MAX_FIELD_LENGTH,
  normalizeField,
  normalizeSecret,
  normalizeService,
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
  it('prefixa cada campo com o tamanho em bytes UTF-8', () => {
    const text = new TextDecoder().decode(
      saltPreimage('github.com', 'roni', 1, PRESETS.standard),
    )
    expect(text).toBe('8:dpgen:v210:github.com4:roni1:114:16|1111|safe|0')
  })

  it('conta bytes, não caracteres', () => {
    const text = new TextDecoder().decode(saltPreimage('a.com', 'é', 1, PRESETS.standard))
    expect(text).toContain('2:é') // "é" = 2 bytes em UTF-8
  })

  it('não confunde campos vizinhos (sem ambiguidade de concatenação)', () => {
    const a = saltPreimage('ab', 'c', 1, PRESETS.standard)
    const b = saltPreimage('a', 'bc', 1, PRESETS.standard)
    expect(hex(a)).not.toBe(hex(b))
  })

  it('corrige a colisão do v1: o separador \\x1f dentro de um campo não vaza para o vizinho', () => {
    // No v1 estes pares geravam o MESMO salt (achado A1 da auditoria).
    const pairs: Array<[[string, string], [string, string]]> = [
      [['a\x1fb', 'c'], ['a', 'b\x1fc']],
      [['a\x1f1', 'b'], ['a', '1\x1fb']],
      [['x', '1\x1f1:y'], ['x\x1f1', 'y']],
    ]
    for (const [left, right] of pairs) {
      const a = saltPreimage(left[0], left[1], 1, PRESETS.standard)
      const b = saltPreimage(right[0], right[1], 1, PRESETS.standard)
      expect(hex(a), JSON.stringify([left, right])).not.toBe(hex(b))
    }
  })

  it('varre combinações pequenas e nunca produz duas pré-imagens iguais', () => {
    const alphabet = ['a', 'b', '1', ':', '\x1f', 'é']
    const strings: string[] = ['']
    for (const x of alphabet) {
      strings.push(x)
      for (const y of alphabet) strings.push(x + y)
    }
    const seen = new Map<string, string>()
    for (const service of strings) {
      if (service.trim() === '') continue
      for (const login of strings) {
        const key = hex(saltPreimage(service, login, 1, PRESETS.standard))
        const id = JSON.stringify([normalizeField(service), normalizeField(login)])
        const previous = seen.get(key)
        if (previous !== undefined && previous !== id) throw new Error(`colisão: ${previous} × ${id}`)
        seen.set(key, id)
      }
    }
    expect(seen.size).toBeGreaterThan(1000)
  })
})

describe('texto Unicode inválido', () => {
  it('recusa surrogate solto em vez de trocá-lo por U+FFFD', () => {
    expect(() => normalizeSecret('abc\ud800')).toThrow(RangeError)
    expect(() => normalizeField('x\udc00')).toThrow(RangeError)
    expect(() => normalizeService('\ud800.com')).toThrow(RangeError)
  })

  it('aceita pares substitutos válidos (emoji)', () => {
    expect(() => normalizeSecret('senha 🔐')).not.toThrow()
  })

  it('recusa campo longo demais', () => {
    expect(() => normalizeField('a'.repeat(MAX_FIELD_LENGTH + 1))).toThrow(RangeError)
    expect(() => normalizeField('a'.repeat(MAX_FIELD_LENGTH))).not.toThrow()
  })
})

describe('normalizeService', () => {
  it('remove o ponto final e põe domínio internacional em punycode', () => {
    expect(normalizeService('GitHub.com.')).toBe('github.com')
    expect(normalizeService('café.com')).toBe('xn--caf-dma.com')
    expect(normalizeService('xn--caf-dma.com')).toBe('xn--caf-dma.com')
    expect(normalizeService('  CAFÉ.com. ')).toBe('xn--caf-dma.com')
  })

  it('deixa como está o que não parece um domínio', () => {
    expect(normalizeService('meu banco')).toBe('meu banco')
    expect(normalizeService('café com leite')).toBe('café com leite')
    expect(normalizeService('github.com/login')).toBe('github.com/login')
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
