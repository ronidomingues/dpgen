import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { decodeRecipe } from '../crypto/recipe'
import { PRESETS } from '../crypto/spec'
import { pt } from '../i18n/pt'
import { en } from '../i18n/en'

const config = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8')
const shortcutUrls = [...config.matchAll(/url: '(\.\/#v=1[^']*)'/g)].map((m) => m[1]!)

describe('atalhos do manifest', () => {
  it('há atalhos e todos são receitas válidas', () => {
    expect(shortcutUrls.length).toBeGreaterThanOrEqual(3)
    for (const url of shortcutUrls) expect(decodeRecipe(url.slice(2)), url).not.toBeNull()
  })

  it('o atalho do PIN gera o MESMO PIN que o chip "PIN" (mesmo formato e custo, QA-03)', () => {
    const pin = shortcutUrls.map((u) => decodeRecipe(u.slice(2))!).find((r) => r.policy.length === 6)
    expect(pin).toBeDefined()
    expect(pin!.policy).toEqual(PRESETS.pin)
    expect(pin!.cost).toBe('balanced')
  })
})

describe('tempo de ataque: singular e plural', () => {
  it('"1 ano" e "1 year", mas "2 anos" e "2 years"', () => {
    expect(pt.gen.meter.crack.years('1')).toBe('1 ano')
    expect(pt.gen.meter.crack.years('2')).toBe('2 anos')
    expect(en.gen.meter.crack.years('1')).toBe('1 year')
    expect(en.gen.meter.crack.years('2')).toBe('2 years')
    expect(pt.gen.meter.crack.days('1')).toBe('1 dia')
  })
})
