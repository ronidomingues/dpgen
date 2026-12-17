import { describe, expect, it } from 'vitest'
import {
  bytesToBigInt,
  charsetsFor,
  entropyBits,
  renderPassword,
  satisfiesPolicy,
} from '../render'
import {
  AMBIGUOUS,
  DEFAULT_POLICY,
  HASH_LENGTH,
  MAX_LENGTH,
  MIN_LENGTH,
  PRESETS,
  PRESET_ORDER,
  SYMBOLS_EXTRA,
  SYMBOLS_LIMITED,
  type Policy,
} from '../spec'

/** Chave sintética determinística — evita depender do Argon2id nestes testes. */
function fakeKey(seed: number): Uint8Array {
  const key = new Uint8Array(HASH_LENGTH)
  let state = seed >>> 0
  for (let i = 0; i < key.length; i += 1) {
    state = (state * 1664525 + 1013904223) >>> 0
    key[i] = (state >>> 24) & 0xff
  }
  return key
}

describe('bytesToBigInt', () => {
  it('lê os bytes em big-endian', () => {
    expect(bytesToBigInt(new Uint8Array([0x01, 0x02]))).toBe(258n)
    expect(bytesToBigInt(new Uint8Array([0xff, 0xff]))).toBe(65535n)
    expect(bytesToBigInt(new Uint8Array())).toBe(0n)
  })
})

describe('charsetsFor', () => {
  it('remove os caracteres ambíguos de todos os conjuntos', () => {
    const { full } = charsetsFor({ ...DEFAULT_POLICY, excludeAmbiguous: true })
    for (const c of AMBIGUOUS) expect(full).not.toContain(c)
  })

  it('o conjunto estendido acrescenta os símbolos problemáticos', () => {
    const safe = charsetsFor({ ...DEFAULT_POLICY, symbolSet: 'safe' }).full
    const extended = charsetsFor({ ...DEFAULT_POLICY, symbolSet: 'extended' }).full
    for (const c of SYMBOLS_EXTRA) {
      expect(safe).not.toContain(c)
      expect(extended).toContain(c)
    }
  })

  it('o conjunto limitado usa só os seis especiais e gera senhas conformes', () => {
    const policy: Policy = { ...DEFAULT_POLICY, symbolSet: 'limited' }
    const { required } = charsetsFor(policy)
    expect(required[3]).toBe(SYMBOLS_LIMITED)
    expect(SYMBOLS_LIMITED).toBe('!#$&?@')
    const key = fakeKey(42)
    const password = renderPassword(key, policy)
    expect(satisfiesPolicy(password, policy)).toBe(true)
    const specials = [...password].filter((c) => !/[A-Za-z0-9]/.test(c))
    expect(specials.length).toBeGreaterThan(0)
    for (const c of specials) expect(SYMBOLS_LIMITED).toContain(c)
  })

  it('recusa política sem nenhum conjunto habilitado', () => {
    const empty: Policy = {
      ...DEFAULT_POLICY,
      lower: false,
      upper: false,
      digits: false,
      symbols: false,
    }
    expect(() => charsetsFor(empty)).toThrow(RangeError)
  })

  it('recusa comprimento menor que o número de classes obrigatórias', () => {
    // 4 classes ligadas não cabem em 3 caracteres; a validação de comprimento
    // mínimo dispara primeiro, mas o resultado é o mesmo: erro, não senha torta.
    expect(() => charsetsFor({ ...DEFAULT_POLICY, length: 3 })).toThrow(RangeError)
  })
})

describe('renderPassword', () => {
  it('é determinístico para a mesma chave e política', () => {
    const key = fakeKey(42)
    expect(renderPassword(key, DEFAULT_POLICY)).toBe(renderPassword(key, DEFAULT_POLICY))
  })

  it('respeita todos os presets', () => {
    for (const id of PRESET_ORDER) {
      const policy = PRESETS[id]
      for (let seed = 0; seed < 30; seed += 1) {
        const password = renderPassword(fakeKey(seed), policy)
        expect(password, `${id}/seed ${seed}`).toHaveLength(policy.length)
        expect(satisfiesPolicy(password, policy), `${id}/seed ${seed}`).toBe(true)
      }
    }
  })

  it('respeita os extremos de comprimento', () => {
    for (const length of [MIN_LENGTH, MAX_LENGTH]) {
      const policy = { ...DEFAULT_POLICY, length }
      const password = renderPassword(fakeKey(length), policy)
      expect(password).toHaveLength(length)
      expect(satisfiesPolicy(password, policy)).toBe(true)
    }
  })

  it('insere os caracteres obrigatórios em posições variadas, não só no fim', () => {
    // Se a inserção fosse fixa, todo PIN de 6 dígitos com símbolos ligados
    // teria o símbolo sempre na mesma casa — padrão explorável.
    const policy: Policy = { ...DEFAULT_POLICY, length: 8 }
    const positions = new Set<number>()
    for (let seed = 0; seed < 100; seed += 1) {
      const password = renderPassword(fakeKey(seed), policy)
      positions.add([...password].findIndex((c) => /[0-9]/.test(c)))
    }
    expect(positions.size).toBeGreaterThan(3)
  })

  it('distribui razoavelmente os caracteres do conjunto', () => {
    // Sanidade estatística grosseira: nenhum caractere deve dominar a saída.
    const policy: Policy = { ...DEFAULT_POLICY, length: 32 }
    const counts = new Map<string, number>()
    for (let seed = 0; seed < 200; seed += 1) {
      for (const c of renderPassword(fakeKey(seed), policy)) {
        counts.set(c, (counts.get(c) ?? 0) + 1)
      }
    }
    const total = [...counts.values()].reduce((a, b) => a + b, 0)
    const alphabetSize = charsetsFor(policy).full.length
    const max = Math.max(...counts.values())
    expect(counts.size).toBeGreaterThan(alphabetSize * 0.9)
    expect(max / total).toBeLessThan((1 / alphabetSize) * 3)
  })

  it('duas políticas diferentes sobre a mesma chave produzem senhas diferentes', () => {
    const key = fakeKey(7)
    const a = renderPassword(key, PRESETS.standard)
    const b = renderPassword(key, PRESETS.long)
    expect(a).not.toBe(b)
  })
})

describe('entropyBits', () => {
  it('cresce com o comprimento e com o tamanho do alfabeto', () => {
    expect(entropyBits(PRESETS.long)).toBeGreaterThan(entropyBits(PRESETS.standard))
    expect(entropyBits(PRESETS.standard)).toBeGreaterThan(entropyBits(PRESETS.pin))
    expect(entropyBits(PRESETS.pin)).toBeCloseTo(6 * Math.log2(10), 6)
  })

  it('é exata: conta só as senhas que atendem à política (um de cada classe)', () => {
    // Valores conferidos por enumeração na auditoria de segurança.
    expect(entropyBits(PRESETS.standard)).toBeCloseTo(103.61, 1)
    expect(entropyBits({ ...PRESETS.standard, length: 6 })).toBeCloseTo(37.13, 1)
    expect(entropyBits({ ...PRESETS.standard, symbolSet: 'limited' })).toBeCloseTo(96.9, 1)
    // Sempre menor que a fórmula ingênua length * log2(alfabeto).
    const naive = (p: typeof PRESETS.standard) =>
      p.length * Math.log2(charsetsFor(p).full.length)
    expect(entropyBits(PRESETS.standard)).toBeLessThan(naive(PRESETS.standard))
    // Uma classe só: coincide com a fórmula ingênua.
    expect(entropyBits(PRESETS.lowercase)).toBeCloseTo(20 * Math.log2(26), 6)
  })
})

describe('satisfiesPolicy', () => {
  it('rejeita comprimento errado e caracteres fora do conjunto', () => {
    expect(satisfiesPolicy('abc', PRESETS.pin)).toBe(false)
    expect(satisfiesPolicy('12345a', PRESETS.pin)).toBe(false)
    expect(satisfiesPolicy('123456', PRESETS.pin)).toBe(true)
  })
})
