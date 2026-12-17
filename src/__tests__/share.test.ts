import { describe, expect, it } from 'vitest'
import { isShareQuery, serviceFromShare } from '../share'

describe('serviceFromShare', () => {
  it('usa o hostname do parâmetro url, sem www', () => {
    expect(serviceFromShare('?url=https%3A%2F%2Fwww.github.com%2Flogin')).toBe('github.com')
  })

  it('mantém subdomínios', () => {
    expect(serviceFromShare('?url=https://accounts.exemplo.com/x')).toBe('accounts.exemplo.com')
  })

  it('acha o link dentro do text (Chrome no Android)', () => {
    const q = new URLSearchParams({ title: 'Entrar', text: 'Veja https://banco.com.br/app?x=1 agora' })
    expect(serviceFromShare(q.toString())).toBe('banco.com.br')
  })

  it('aceita um domínio solto no text', () => {
    expect(serviceFromShare('?text=www.netflix.com')).toBe('netflix.com')
  })

  it('ignora esquemas que não são http(s) e textos sem domínio', () => {
    expect(serviceFromShare('?url=javascript:alert(1)')).toBeNull()
    expect(serviceFromShare('?text=olá mundo')).toBeNull()
    expect(serviceFromShare('')).toBeNull()
  })
})

describe('limite de tamanho', () => {
  it('recusa um serviço gigante em vez de preencher o campo', () => {
    expect(serviceFromShare(`?text=http://${'a'.repeat(100_000)}.com`)).toBeNull()
    expect(serviceFromShare(`?text=${'a'.repeat(300)}.com`)).toBeNull()
  })
})

describe('isShareQuery', () => {
  it('reconhece só os parâmetros do compartilhamento', () => {
    expect(isShareQuery('?url=x')).toBe(true)
    expect(isShareQuery('?outra=1')).toBe(false)
  })
})
