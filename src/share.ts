/**
 * Compartilhar um site para o DPGen (Web Share Target).
 *
 * Com o app instalado, "Compartilhar → DPGen" abre a página com
 * `?title=…&text=…&url=…`. Daqui sai só o NOME DO SERVIÇO; nada é derivado nem
 * guardado. O resultado é um palpite editável: o campo continua à vista.
 *
 * Regra do nome: hostname sem o prefixo `www.` (o salt já normaliza caixa e
 * espaços). Subdomínios ficam, porque `accounts.exemplo.com` e `exemplo.com`
 * podem ser contas diferentes — e trocar o nome troca a senha.
 */

/** Mesmo limite do serviço vindo do link de receita. */
const MAX_SERVICE = 256

const URL_IN_TEXT = /https?:\/\/[^\s<>"']+/i

function hostnameOf(raw: string): string | null {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    const host = url.hostname.replace(/^www\./i, '')
    return host.length > 0 && host.length <= MAX_SERVICE ? host : null
  } catch {
    return null
  }
}

/** Extrai o serviço do que o sistema entregou; null quando não há nada aproveitável. */
export function serviceFromShare(query: string): string | null {
  const params = new URLSearchParams(query)
  const url = params.get('url')
  const text = params.get('text')
  const title = params.get('title')

  if (url) {
    const host = hostnameOf(url.trim())
    if (host) return host
  }
  // Muitos apps (Chrome no Android, por exemplo) mandam o link dentro do `text`.
  for (const field of [text, title]) {
    const found = field?.match(URL_IN_TEXT)?.[0]
    const host = found ? hostnameOf(found) : null
    if (host) return host
  }
  // Sem URL: aceita um texto curto que já seja um domínio ("github.com").
  const bare = (text ?? title ?? '').trim()
  if (bare.length <= MAX_SERVICE && /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(bare)) {
    return bare.replace(/^www\./i, '')
  }
  return null
}

/** Verdadeiro quando a query veio do compartilhamento do sistema. */
export function isShareQuery(query: string): boolean {
  const params = new URLSearchParams(query)
  return params.has('url') || params.has('text') || params.has('title')
}
