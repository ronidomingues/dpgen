/**
 * Construção do salt do DPGen (`dpgen:v2`).
 *
 * O salt é público: ele só combina serviço, login, contador e política. O único
 * segredo do sistema é a senha-mestra, que entra como *password* do Argon2id.
 */

import {
  ALGO_VERSION,
  MAX_COUNTER,
  MAX_LENGTH,
  MIN_COUNTER,
  MIN_LENGTH,
  type Policy,
} from './spec'

/** Tamanho máximo de serviço e login. Acima disso a entrada é rejeitada, não truncada. */
export const MAX_FIELD_LENGTH = 512

/**
 * Texto com surrogate UTF-16 solto (ex.: "\ud800") não é Unicode válido e o
 * TextEncoder o troca por U+FFFD em silêncio, fazendo entradas DIFERENTES gerarem
 * o mesmo resultado. Rejeitamos em vez de converter.
 */
function assertWellFormed(value: string, what: string): void {
  const wellFormed = (value as string & { isWellFormed?: () => boolean }).isWellFormed
  const ok =
    typeof wellFormed === 'function'
      ? wellFormed.call(value)
      : !/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(value)
  if (!ok) {
    throw new RangeError(`${what} contém texto Unicode inválido (surrogate solto)`)
  }
}

/**
 * A senha-mestra é normalizada apenas em forma Unicode. Sem trim e sem
 * lowercase: espaços e maiúsculas são parte do segredo que o usuário digitou.
 */
export function normalizeSecret(master: string): string {
  assertWellFormed(master, 'a senha-mestra')
  return master.normalize('NFKC')
}

/**
 * Serviço e login são normalizados de forma agressiva para que "GitHub.com ",
 * "github.com" e "GITHUB.COM" produzam a mesma senha — erros de digitação
 * casuais não devem custar o acesso à conta.
 */
export function normalizeField(value: string): string {
  assertWellFormed(value, 'o campo')
  const normalized = value.normalize('NFKC').trim().toLowerCase()
  if (normalized.length > MAX_FIELD_LENGTH) {
    throw new RangeError(`campo longo demais (máximo ${MAX_FIELD_LENGTH} caracteres)`)
  }
  return normalized
}

/**
 * Nome de serviço: o mesmo que `normalizeField`, mais a forma canônica de
 * domínio — sem ponto final e, quando há letras não-ASCII, em punycode (a forma
 * que um link compartilhado traz). Assim "café.com", "xn--caf-dma.com" e
 * "github.com." coincidem com o que a pessoa vê no navegador.
 * Textos com espaço, barra ou outros separadores de URL ficam como estão.
 */
export function normalizeService(value: string): string {
  // Pontos finais ideográficos (U+3002, U+FF61) valem como ponto num domínio (UTS 46).
  let host = normalizeField(value).replace(/[\u3002\uff61]/g, '.').replace(/\.+$/, '')
  // `%` ficaria de fora: o analisador de host decodificaria `%41` e juntaria entradas diferentes.
  if (
    /[^\x00-\x7f]/.test(host) &&
    /^[^\s/@:?#\\%]+$/.test(host) &&
    host.includes('.')
  ) {
    try {
      host = new URL(`https://${host}`).hostname.replace(/\.+$/, '')
    } catch {
      // Não é um domínio válido: mantém o texto normalizado.
    }
  }
  return host
}

/**
 * Representação canônica da política. Entra no salt para que qualquer mudança
 * de parâmetro gere uma senha totalmente independente, sem correlação com as
 * variantes anteriores da mesma conta.
 */
export function policyTag(policy: Policy): string {
  // Com símbolos desligados o conjunto de símbolos não muda o alfabeto, então NÃO pode
  // mudar o salt: senão a mesma configuração visível geraria senhas diferentes
  // (achado R-01 da re-auditoria).
  const flags = [policy.lower, policy.upper, policy.digits, policy.symbols]
    .map((on) => (on ? '1' : '0'))
    .join('')
  return [
    String(policy.length),
    flags,
    policy.symbols ? policy.symbolSet : 'safe',
    policy.excludeAmbiguous ? '1' : '0',
  ].join('|')
}

export function assertValidCounter(counter: number): void {
  if (!Number.isInteger(counter) || counter < MIN_COUNTER || counter > MAX_COUNTER) {
    throw new RangeError(
      `contador inválido: precisa ser um inteiro entre ${MIN_COUNTER} e ${MAX_COUNTER}`,
    )
  }
}

export function assertValidPolicy(policy: Policy): void {
  if (
    !Number.isInteger(policy.length) ||
    policy.length < MIN_LENGTH ||
    policy.length > MAX_LENGTH
  ) {
    throw new RangeError(
      `comprimento inválido: precisa ser um inteiro entre ${MIN_LENGTH} e ${MAX_LENGTH}`,
    )
  }
  if (!['safe', 'extended', 'limited'].includes(policy.symbolSet)) {
    throw new RangeError(`conjunto de símbolos desconhecido: ${String(policy.symbolSet)}`)
  }
  if (!policy.lower && !policy.upper && !policy.digits && !policy.symbols) {
    throw new RangeError('pelo menos um conjunto de caracteres precisa estar habilitado')
  }
}

/**
 * Bytes canônicos que serão passados pelo SHA-256.
 *
 * Cada campo entra como `<tamanho em bytes UTF-8, em decimal>:<bytes>`. O
 * tamanho vem antes do conteúdo, então nenhum caractere de um campo pode ser
 * confundido com a fronteira do campo seguinte (o separador fixo do v1 permitia
 * que `a␟b | c` e `a | b␟c` colidissem).
 */
export function saltPreimage(
  service: string,
  login: string,
  counter: number,
  policy: Policy,
): Uint8Array {
  assertValidCounter(counter)
  assertValidPolicy(policy)
  const encoder = new TextEncoder()
  const normalizedService = normalizeService(service)
  // Um serviço que se reduz a nada (".", "...", "…") geraria a mesma senha de qualquer outro vazio.
  if (normalizedService.length === 0) {
    throw new RangeError('serviço vazio depois da normalização')
  }
  const fields = [
    ALGO_VERSION,
    normalizedService,
    normalizeField(login),
    String(counter),
    policyTag(policy),
  ].map((field) => encoder.encode(field))

  const chunks: Uint8Array[] = []
  for (const bytes of fields) {
    chunks.push(encoder.encode(`${bytes.length}:`), bytes)
  }
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0))
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

/** SHA-256 da pré-imagem canônica → 32 bytes de salt. */
export async function buildSalt(
  service: string,
  login: string,
  counter: number,
  policy: Policy,
): Promise<Uint8Array> {
  const preimage = saltPreimage(service, login, counter, policy)
  const digest = await crypto.subtle.digest('SHA-256', preimage as BufferSource)
  return new Uint8Array(digest)
}
