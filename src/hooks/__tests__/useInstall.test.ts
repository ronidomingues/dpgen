import { describe, expect, it } from 'vitest'
import { detectPlatform } from '../useInstall'

describe('detectPlatform', () => {
  it('reconhece Android', () => {
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130 Mobile', 5)).toBe('android')
  })
  it('reconhece iPhone e iPad', () => {
    expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 5)).toBe('ios')
    expect(detectPlatform('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 5)).toBe('ios')
  })
  it('trata o iPadOS que se apresenta como Mac com toque como iOS', () => {
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('ios')
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe('other')
  })
  it('o resto é other', () => {
    expect(detectPlatform('Mozilla/5.0 (X11; Linux x86_64) Firefox/130', 0)).toBe('other')
  })
})
