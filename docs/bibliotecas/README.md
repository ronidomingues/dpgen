# Bibliotecas e primitivas

Cada pasta aqui explica uma peça do DPGen em três níveis: **para uma criança**,
**para quem programa** e **para quem estuda matemática**. Pare no nível que
quiser.

---

## O que realmente gera a senha

Apenas quatro peças participam do cálculo da senha. Três são padrões
internacionais; a quarta é aritmética.

```
   senha-mestra ─────────────────────────────────────┐
                                                      │
   serviço ┐                                          │
   login   ├──► SHA-256 ──► salt (32 B) ──────────────┤
   versão  │                                          │
   formato ┘                                          ▼
                                              ┌──────────────┐
                                              │  Argon2id    │  ← hash-wasm
                                              │  64 MiB, t=3 │
                                              └──────┬───────┘
                                                     │ 128 bytes
                                                     ▼
                                              ┌──────────────┐
                                              │   BigInt     │  ← divisões sucessivas
                                              │  base mista  │
                                              └──────┬───────┘
                                                     │
                                                     ▼
                                                   senha
```

| Peça | Pasta | Papel | De onde vem |
|---|---|---|---|
| **Argon2id** | [`hash-wasm/`](./hash-wasm/) | Transforma o segredo em 128 bytes, a um custo proibitivo para quem tenta adivinhar | `hash-wasm@4.12.0` |
| **SHA-256** | [`webcrypto-sha256/`](./webcrypto-sha256/) | Comprime os dados públicos num salt de tamanho fixo | Nativo do navegador |
| **HMAC-SHA-256** | [`webcrypto-hmac/`](./webcrypto-hmac/) | Era a impressão digital da senha-mestra; hoje ela usa Argon2id (o texto fica como estudo do compromisso) | Nativo do navegador |
| **BigInt** | [`bigint-aritmetica/`](./bigint-aritmetica/) | Converte os 128 bytes numa senha legível, sem viés | Nativo da linguagem |

> Repare que **três das quatro não são dependências instaladas**. São recursos do
> navegador e da linguagem. A única biblioteca de terceiros no caminho da senha é
> o `hash-wasm`.

### Por que uma função diferente em cada etapa

| Etapa | Precisa ser | Por quê |
|---|---|---|
| Salt (SHA-256) | **Rápida** | Só mistura dados públicos. Ninguém ganha nada atacando isso |
| Derivação (Argon2id) | **Lenta e cara em memória** | É aqui que o segredo entra. Cada tentativa do atacante tem que doer |
| Impressão digital (Argon2id, perfil padrão) | **Lenta como um palpite real** | Só roda sob demanda (botão), então não precisa responder a cada tecla; ser lenta tira do atacante o oráculo barato que o HMAC rápido dava ([história](./webcrypto-hmac/)) |
| Renderização (BigInt) | **Exata** | Qualquer imprecisão produziria senhas irreprodutíveis |

---

## Verificação independente

| Pasta | Papel |
|---|---|
| [`node-crypto-argon2/`](./node-crypto-argon2/) | Uma **segunda** implementação do Argon2id, por outros autores, que gera os vetores contra os quais o aplicativo é testado |
| [`vitest/`](./vitest/) | Executa a comparação: 101 testes que rodam antes de qualquer publicação |

A ideia: uma implementação que produza o resultado **errado mas consistente**
seria indetectável no uso normal. Só uma segunda implementação independente
revela isso.

---

## Arquitetura da aplicação

Nenhuma destas participa do cálculo da senha.

| Pasta | Papel | Vai para o site publicado? |
|---|---|---|
| [`react/`](./react/) | Interface e sincronização com o estado | **Sim** |
| [`typescript/`](./typescript/) | Verificação de tipos antes de rodar | Não — desaparece no build |
| [`vite/`](./vite/) | Empacota tudo num site estático; injeta a CSP | Não — é a ferramenta |
| [`tailwindcss/`](./tailwindcss/) | Sistema de estilos e temas | Não — vira CSS puro |
| [`vite-plugin-pwa/`](./vite-plugin-pwa/) | Faz o site funcionar offline | Gera o `sw.js` publicado |

---

## Dependências de produção: a lista completa

```json
"dependencies": {
  "hash-wasm": "^4.12.0",
  "react": "^19.2.8",
  "react-dom": "^19.2.8"
}
```

**Três.** Todo o resto é ferramenta de desenvolvimento e não existe no site que
vai para o ar.

Isso é deliberado. Cada dependência de produção é código de terceiros executando
no mesmo contexto que sua senha-mestra. Numa ferramenta de segurança, a lista
curta não é minimalismo estético — é redução de superfície de ataque.

E não há **nenhuma** requisição a terceiros em tempo de execução: as fontes são
auto-hospedadas, o WebAssembly vem embutido no bundle, não há CDN nem analytics.
A política de segurança de conteúdo do build de produção começa com
`default-src 'none'`.

---

## Ordem de leitura sugerida

Para entender o modelo criptográfico de ponta a ponta:

1. [**Argon2id**](./hash-wasm/) — o coração, e o conceito de *memory-hardness*
2. [**SHA-256**](./webcrypto-sha256/) — construção Merkle–Damgård e a armadilha da concatenação
3. [**HMAC**](./webcrypto-hmac/) — e a análise honesta do custo da impressão digital
4. [**BigInt**](./bigint-aritmetica/) — conversão de base e a demonstração do viés desprezível
5. [**node:crypto**](./node-crypto-argon2/) — como sabemos que tudo isso está certo

Depois: [o código explicado](../codigo/) e
[o ciclo de vida dos dados](../ciclo-de-vida-dos-dados.md).

---

| Índice | Próximo → |
|---|---|
| [Documentação](../README.md) | [Argon2id](./hash-wasm/) |
