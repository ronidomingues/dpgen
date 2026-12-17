import { describe, expect, it } from 'vitest'
import { classify } from '../derive'

describe('classify (mensagem de erro certa para cada falha)', () => {
  it('falta de memória do WASM é um RangeError, mas é "memory" e não "input" (QA-02)', () => {
    const wasm = new RangeError('Invalid typed array length: 268436480')
    expect(classify(wasm).kind).toBe('memory')
    expect(classify(new Error('WebAssembly.Memory(): could not allocate memory')).kind).toBe('memory')
    expect(classify(new Error('memory access out of bounds')).kind).toBe('memory')
  })

  it('entrada inválida continua sendo "input"', () => {
    expect(classify(new RangeError('comprimento inválido: precisa ser um inteiro entre 6 e 64')).kind).toBe('input')
    expect(classify(new RangeError('campo longo demais (máximo 512 caracteres)')).kind).toBe('input')
    expect(classify(new RangeError('serviço vazio depois da normalização')).kind).toBe('input')
  })

  it('falha de WASM e erro desconhecido', () => {
    expect(classify(new Error('WebAssembly.instantiate(): compile failed')).kind).toBe('wasm')
    expect(classify(new Error('algo inesperado')).kind).toBe('unknown')
    expect(classify('texto solto').kind).toBe('unknown')
  })
})
