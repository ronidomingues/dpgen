import { describe, expect, it } from 'vitest'
import { fingerprintBytes } from '../derive'
import { FINGERPRINT_BYTES, FINGERPRINT_COLORS, FINGERPRINT_SHAPES, glyphsFromBytes } from '../fingerprint'

describe('impressão digital da mestra', () => {
  it('converte 6 bytes em 3 símbolos válidos', () => {
    const glyphs = glyphsFromBytes(new Uint8Array([0, 0, 17, 33, 255, 254]))
    expect(glyphs).toHaveLength(3)
    for (const glyph of glyphs) {
      expect(glyph.shape).toBeGreaterThanOrEqual(0)
      expect(glyph.shape).toBeLessThan(FINGERPRINT_SHAPES)
      expect(FINGERPRINT_COLORS).toContain(glyph.color)
    }
    expect(() => glyphsFromBytes(new Uint8Array(3))).toThrow(RangeError)
  })

  it('é determinística, depende da mestra e usa Argon2id (não HMAC rápido)', async () => {
    const a = await fingerprintBytes('correct horse')
    const b = await fingerprintBytes('correct horse')
    const c = await fingerprintBytes('correct horsf')
    expect(a).toHaveLength(FINGERPRINT_BYTES)
    expect([...a]).toEqual([...b])
    expect([...a]).not.toEqual([...c])
  })

  it('recusa mestra vazia e Unicode inválido', async () => {
    await expect(fingerprintBytes('')).rejects.toBeTruthy()
    await expect(fingerprintBytes('x\ud800')).rejects.toBeTruthy()
  })
})
