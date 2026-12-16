import { describe, expect, it } from 'vitest'
import { decodeRecipe, encodeRecipe, recipeUrl, type Recipe } from '../recipe'
import { PRESETS } from '../spec'

const recipe: Recipe = {
  service: 'github.com',
  login: 'roni@example.com',
  counter: 3,
  policy: { ...PRESETS.long, symbolSet: 'extended', excludeAmbiguous: true },
  cost: 'high',
}

describe('receita', () => {
  it('faz ida e volta sem perder parâmetros', () => {
    expect(decodeRecipe(encodeRecipe(recipe))).toEqual(recipe)
  })

  it('preserva o conjunto de símbolos limitado na ida e volta', () => {
    const limited: Recipe = { ...recipe, policy: { ...recipe.policy, symbolSet: 'limited' } }
    expect(decodeRecipe(encodeRecipe(limited))).toEqual(limited)
  })

  it('nunca inclui a senha-mestra', () => {
    const encoded = encodeRecipe(recipe)
    expect(encoded).not.toContain('master')
    // O tipo Recipe não tem campo para o segredo — este teste guarda a intenção
    // caso alguém acrescente um por engano no futuro.
    expect(Object.keys(recipe)).not.toContain('master')
  })

  it('monta a URL no fragmento, não na query', () => {
    const url = recipeUrl(recipe, 'https://exemplo.github.io/dpgen/')
    expect(url).toContain('#')
    expect(new URL(url).search).toBe('')
    expect(decodeRecipe(new URL(url).hash)).toEqual(recipe)
  })

  it('aceita o fragmento com ou sem "#"', () => {
    const encoded = encodeRecipe(recipe)
    expect(decodeRecipe(`#${encoded}`)).toEqual(decodeRecipe(encoded))
  })

  it('devolve null para fragmentos irreconhecíveis', () => {
    expect(decodeRecipe('')).toBeNull()
    expect(decodeRecipe('#')).toBeNull()
    expect(decodeRecipe('#section-faq')).toBeNull()
    expect(decodeRecipe('#v=2&s=x')).toBeNull()
    expect(decodeRecipe('#v=1&f=0000')).toBeNull() // nenhum conjunto habilitado
  })

  it('sanitiza valores fora da faixa em vez de estourar', () => {
    const decoded = decodeRecipe('#v=1&s=x&n=999&c=-5&k=inexistente')
    expect(decoded?.policy.length).toBe(64)
    expect(decoded?.counter).toBe(1)
    expect(decoded?.cost).toBe('balanced')
  })
})
