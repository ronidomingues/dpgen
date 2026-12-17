/**
 * "Receita": os parâmetros NÃO-SECRETOS de uma senha, codificados no fragmento
 * (`#`) da URL.
 *
 * O app não grava nada no dispositivo, então o link é a única forma de o
 * usuário não precisar decorar comprimento, contador e conjunto de símbolos.
 * A senha-mestra nunca entra aqui — por construção, não existe campo para ela.
 *
 * Ainda assim é um recurso opcional: o link revela QUAIS serviços a pessoa usa,
 * e o histórico do navegador costuma sincronizar na nuvem.
 */

import { entropyBits } from './render'
import { STRENGTH_BITS } from './strength'
import {
  COST_PROFILES,
  DEFAULT_COST_PROFILE,
  MAX_COUNTER,
  MAX_LENGTH,
  MIN_COUNTER,
  MIN_LENGTH,
  type CostProfileId,
  type Policy,
  type SymbolSet,
} from './spec'

export interface Recipe {
  service: string
  login: string
  counter: number
  policy: Policy
  cost: CostProfileId
}

export function encodeRecipe(recipe: Recipe): string {
  const { policy } = recipe
  const flags = [policy.lower, policy.upper, policy.digits, policy.symbols]
    .map((on) => (on ? '1' : '0'))
    .join('')
  const params = new URLSearchParams({
    v: '1',
    s: recipe.service,
    u: recipe.login,
    c: String(recipe.counter),
    n: String(policy.length),
    f: flags,
    y: policy.symbolSet,
    x: policy.excludeAmbiguous ? '1' : '0',
    k: recipe.cost,
  })
  return params.toString()
}

/** URL absoluta com a receita, pronta para copiar. */
export function recipeUrl(recipe: Recipe, base: string): string {
  const url = new URL(base)
  url.hash = encodeRecipe(recipe)
  return url.toString()
}

/** Tamanho máximo de serviço e login vindos de um link. */
const MAX_TEXT = 256

/**
 * Inteiro decimal estrito dentro da faixa. `null` = ausente (usa o padrão);
 * `undefined` = presente porém inválido (a receita inteira é rejeitada).
 * Sem `parseInt`: ele aceitava "16abc", "0x20" e "1e3" como números.
 */
function strictInt(raw: string | null, min: number, max: number): number | null | undefined {
  if (raw === null) return null
  // Sem zeros à esquerda: duas grafias do mesmo número seriam dois links para a mesma receita.
  if (!/^[1-9]\d{0,8}$/.test(raw)) return undefined
  const value = Number(raw)
  return value >= min && value <= max ? value : undefined
}

/**
 * Lê uma receita do fragmento. Devolve null quando não há nada reconhecível OU
 * quando algum parâmetro está presente e inválido — um link que tenta rebaixar a
 * política com valores estranhos (n=4, k=toString, f=1…) é recusado por inteiro,
 * em vez de ser "corrigido" em silêncio. Um fragmento corrompido nunca deve
 * derrubar a página.
 */
export function decodeRecipe(fragment: string): Recipe | null {
  const raw = fragment.startsWith('#') ? fragment.slice(1) : fragment
  if (raw.length === 0 || raw.length > 4096) return null

  let params: URLSearchParams
  try {
    params = new URLSearchParams(raw)
  } catch {
    return null
  }
  if (params.get('v') !== '1') return null

  // Parâmetro repetido é ambíguo (qual vale?): recusa.
  const seen = new Set<string>()
  for (const key of params.keys()) {
    if (seen.has(key)) return null
    seen.add(key)
  }

  const length = strictInt(params.get('n'), MIN_LENGTH, MAX_LENGTH)
  const counter = strictInt(params.get('c'), MIN_COUNTER, MAX_COUNTER)
  if (length === undefined || counter === undefined) return null

  const flags = params.get('f') ?? '1111'
  if (!/^[01]{4}$/.test(flags)) return null

  const symbolParam = params.get('y')
  if (symbolParam !== null && !['safe', 'extended', 'limited'].includes(symbolParam)) return null
  const symbolSet: SymbolSet = (symbolParam as SymbolSet | null) ?? 'safe'

  const ambiguous = params.get('x')
  if (ambiguous !== null && ambiguous !== '0' && ambiguous !== '1') return null

  const costParam = params.get('k')
  // `in` enxergava a cadeia de protótipos ("toString", "constructor"): só chaves próprias.
  if (costParam !== null && !Object.hasOwn(COST_PROFILES, costParam)) return null
  const cost: CostProfileId = (costParam as CostProfileId | null) ?? DEFAULT_COST_PROFILE

  const service = params.get('s') ?? ''
  const login = params.get('u') ?? ''
  if (service.length > MAX_TEXT || login.length > MAX_TEXT) return null
  // U+FFFD é o que o URLSearchParams põe no lugar de UTF-8 inválido: vários links diferentes
  // cairiam no mesmo serviço sem a pessoa notar.
  if (service.includes('\ufffd') || login.includes('\ufffd')) return null

  const policy: Policy = {
    length: length ?? 16,
    lower: flags[0] === '1',
    upper: flags[1] === '1',
    digits: flags[2] === '1',
    symbols: flags[3] === '1',
    symbolSet,
    excludeAmbiguous: ambiguous === '1',
  }
  // Uma receita sem nenhum conjunto habilitado é impossível de renderizar.
  if (!policy.lower && !policy.upper && !policy.digits && !policy.symbols) return null

  return { service, login, counter: counter ?? 1, policy, cost }
}

/**
 * Receita vinda de um link que gera uma senha mais fraca que a padrão
 * (curta, com poucos tipos de caractere ou com o custo "fast"). A interface avisa antes de gerar.
 */
export function isWeakRecipe(recipe: Recipe): boolean {
  return (
    recipe.policy.length < 12 ||
    recipe.cost === 'fast' ||
    // Conjunto de caracteres reduzido (ex.: só dígitos) também enfraquece, mesmo com 16 caracteres.
    entropyBits(recipe.policy) < STRENGTH_BITS.good
  )
}
