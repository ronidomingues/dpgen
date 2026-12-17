import { describe, expect, it } from 'vitest'
import { entropyBits } from '../render'
import { PRESETS } from '../spec'
import {
  bitsPerExtraChar,
  crackTime,
  METER_MAX_BITS,
  minLengthFor,
  quantumBits,
  STRENGTH_BITS,
  strengthOf,
} from '../strength'

describe('strengthOf', () => {
  it('respeita os limites das faixas', () => {
    expect(strengthOf(0)).toBe('weak')
    expect(strengthOf(STRENGTH_BITS.fair - 0.01)).toBe('weak')
    expect(strengthOf(STRENGTH_BITS.fair)).toBe('fair')
    expect(strengthOf(STRENGTH_BITS.good)).toBe('good')
    expect(strengthOf(STRENGTH_BITS.excellent)).toBe('excellent')
  })

  it('os presets caem nas faixas esperadas', () => {
    expect(strengthOf(entropyBits(PRESETS.pin))).toBe('weak')
    expect(strengthOf(entropyBits(PRESETS.standard))).toBe('good')
    expect(strengthOf(entropyBits(PRESETS.long))).toBe('excellent')
    expect(entropyBits(PRESETS.long)).toBeLessThan(METER_MAX_BITS * 2)
  })
})

describe('crackTime', () => {
  it('é instantâneo para pouca entropia e cresce com os bits', () => {
    expect(crackTime(20).unit).toBe('instant')
    expect(crackTime(45).unit).toBe('seconds')
    expect(crackTime(60).unit).toBe('days')
    expect(crackTime(80).unit).toBe('years')
    expect(crackTime(200).unit).toBe('universe')
  })

  it('cada bit a mais dobra o tempo', () => {
    const a = crackTime(70)
    const b = crackTime(71)
    expect(a.unit).toBe(b.unit)
    expect(b.value / a.value).toBeCloseTo(2, 6)
  })
})

describe('minLengthFor', () => {
  it('devolve o menor comprimento que atinge a meta', () => {
    const base = { ...PRESETS.standard, length: 8 }
    const n = minLengthFor(base, 80)
    expect(n).not.toBeNull()
    expect(entropyBits({ ...base, length: n! })).toBeGreaterThanOrEqual(80)
    expect(entropyBits({ ...base, length: n! - 1 })).toBeLessThan(80)
  })

  it('é null quando já atinge ou quando é impossível', () => {
    expect(minLengthFor(PRESETS.long, 80)).toBeNull()
    expect(minLengthFor(PRESETS.pin, 400)).toBeNull()
  })
})

describe('quantumBits', () => {
  it('é metade dos bits clássicos (Grover)', () => {
    expect(quantumBits(104)).toBe(52)
    expect(quantumBits(entropyBits(PRESETS.long))).toBeGreaterThan(100)
  })
})

describe('bitsPerExtraChar', () => {
  it('é log2 do alfabeto, aproximadamente', () => {
    expect(bitsPerExtraChar(PRESETS.lowercase)).toBeCloseTo(Math.log2(26), 1)
    expect(bitsPerExtraChar({ ...PRESETS.standard, length: 64 })).toBeNull()
  })
})
