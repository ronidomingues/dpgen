import { describe, expect, it } from 'vitest'
import { decodeRecipe, encodeRecipe, isWeakRecipe, recipeUrl, type Recipe } from '../recipe'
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

  it('recusa a receita inteira quando um parâmetro presente é inválido', () => {
    const invalid = [
      '#v=1&s=x&n=999', // fora da faixa
      '#v=1&s=x&n=4', // abaixo do mínimo: antes virava 6 em silêncio
      '#v=1&s=x&n=16abc', // parseInt aceitava
      '#v=1&s=x&n=0x20',
      '#v=1&s=x&n=1e3',
      '#v=1&s=x&n=-5',
      '#v=1&s=x&n=NaN',
      '#v=1&s=x&c=-5',
      '#v=1&s=x&c=0',
      '#v=1&s=x&c=99999999',
      '#v=1&s=x&f=1', // flags curtas ativavam tudo
      '#v=1&s=x&f=xxxx',
      '#v=1&s=x&y=outro',
      '#v=1&s=x&x=2',
      '#v=1&s=x&k=inexistente',
      '#v=1&s=x&n=16&n=6', // parâmetro repetido
    ]
    for (const fragment of invalid) expect(decodeRecipe(fragment), fragment).toBeNull()
  })

  it('recusa zeros à esquerda e texto inválido (achado R-05)', () => {
    for (const f of ['#v=1&s=x&n=0016', '#v=1&s=x&c=0000001', '#v=1&s=x&c=007']) {
      expect(decodeRecipe(f), f).toBeNull()
    }
    for (const f of ['#v=1&s=%FF', '#v=1&s=x&u=%C0%AF', '#v=1&s=%ED%A0%80']) {
      expect(decodeRecipe(f), f).toBeNull()
    }
    expect(decodeRecipe('#v=1&s=x.com&n=16&c=7')).not.toBeNull()
  })

  it('não aceita chaves herdadas do protótipo como perfil de custo', () => {
    for (const k of ['toString', 'constructor', '__proto__', 'hasOwnProperty', 'valueOf']) {
      expect(decodeRecipe(`#v=1&s=x&k=${k}`), k).toBeNull()
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('recusa texto longo demais e fragmento enorme', () => {
    expect(decodeRecipe(`#v=1&s=${'a'.repeat(300)}`)).toBeNull()
    expect(decodeRecipe(`#v=1&s=x&u=${'a'.repeat(5000)}`)).toBeNull()
  })

  it('usa os padrões quando o parâmetro está ausente', () => {
    const decoded = decodeRecipe('#v=1&s=x.com')
    expect(decoded?.policy.length).toBe(16)
    expect(decoded?.counter).toBe(1)
    expect(decoded?.cost).toBe('balanced')
  })

  it('marca como fraca a receita curta ou com custo "fast"', () => {
    expect(isWeakRecipe(decodeRecipe('#v=1&s=x&n=6&f=0010&k=fast')!)).toBe(true)
    expect(isWeakRecipe(decodeRecipe('#v=1&s=x&n=8')!)).toBe(true)
    expect(isWeakRecipe(decodeRecipe('#v=1&s=x&n=16&k=fast')!)).toBe(true)
    expect(isWeakRecipe(decodeRecipe('#v=1&s=x&n=16')!)).toBe(false)
    // 16 caracteres, mas só dígitos: 53 bits
    expect(isWeakRecipe(decodeRecipe('#v=1&s=x&n=16&f=0010')!)).toBe(true)
    expect(isWeakRecipe(decodeRecipe('#v=1&s=x&n=12&f=1000&x=1')!)).toBe(true)
  })
})
