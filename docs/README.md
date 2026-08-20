# Documentação do DPGen

DPGen — *Deterministic Password Generator* — é um gerador de senhas que **não
guarda nada**. Em vez de armazenar suas senhas num cofre, ele as **recalcula**
toda vez a partir de uma senha-mestra e do nome do serviço.

Esta pasta explica o projeto inteiro, do "o que é um hash?" até a análise
matemática do modelo criptográfico.

---

## Por onde começar

**Nunca ouviu falar de derivação de chave?**
Comece pelo [ciclo de vida dos dados](./ciclo-de-vida-dos-dados.md) — ele conta a
história completa de uma senha, do momento em que você digita até o momento em
que ela desaparece da memória.

**Quer entender a matemática?**
Vá para [bibliotecas/](./bibliotecas/), na ordem:
[Argon2id](./bibliotecas/hash-wasm/) → [SHA-256](./bibliotecas/webcrypto-sha256/)
→ [HMAC](./bibliotecas/webcrypto-hmac/) →
[aritmética de precisão arbitrária](./bibliotecas/bigint-aritmetica/).

**Quer ler o código?**
[codigo/](./codigo/) explica cada arquivo do projeto, em ordem de importância,
sem pressupor que você programe.

**Quer publicar o site?**
[Manual de deploy cross-repo](./manual-deploy-github-pages-cross-repo.md).

---

## Índice completo

### Bibliotecas e primitivas

O núcleo criptográfico usa **quatro** peças. As três primeiras são padrões
internacionais; a quarta é aritmética pura.

| Documento | O que cobre | Papel no DPGen |
|---|---|---|
| [hash-wasm — Argon2id](./bibliotecas/hash-wasm/) | Função de derivação de chave memory-hard | **O coração.** Transforma a senha-mestra em 128 bytes secretos, a um custo proibitivo para quem tenta adivinhar |
| [WebCrypto — SHA-256](./bibliotecas/webcrypto-sha256/) | Função de hash criptográfico | Comprime serviço + login + versão + formato num salt de 32 bytes |
| [WebCrypto — HMAC](./bibliotecas/webcrypto-hmac/) | Código de autenticação de mensagem | Gera a impressão digital visual da senha-mestra |
| [Aritmética de precisão arbitrária](./bibliotecas/bigint-aritmetica/) | `BigInt` e conversão de base | Converte 128 bytes aleatórios numa senha legível, sem viés |

### Verificação independente

| Documento | Papel |
|---|---|
| [node:crypto — Argon2id nativo](./bibliotecas/node-crypto-argon2/) | Segunda implementação do mesmo algoritmo, usada para provar que a primeira está certa |
| [Vitest](./bibliotecas/vitest/) | Executa o cruzamento entre as duas implementações |

### Arquitetura da aplicação

| Documento | Papel |
|---|---|
| [React](./bibliotecas/react/) | Constrói a interface e a mantém sincronizada com o estado |
| [Vite](./bibliotecas/vite/) | Empacota o projeto num site estático |
| [Tailwind CSS](./bibliotecas/tailwindcss/) | Sistema de estilos e temas claro/escuro |
| [vite-plugin-pwa](./bibliotecas/vite-plugin-pwa/) | Faz o site funcionar offline |
| [TypeScript](./bibliotecas/typescript/) | Impede uma classe inteira de erros antes de rodar |

### O código

| Documento | Conteúdo |
|---|---|
| [Mapa do código](./codigo/) | Visão geral de todos os arquivos |
| [1 — Núcleo criptográfico](./codigo/01-nucleo-criptografico.md) | Os cinco arquivos que geram a senha |
| [2 — Interface](./codigo/02-interface.md) | Componentes, formulário, resultado |
| [3 — Idioma, tema e estado](./codigo/03-idioma-tema-estado.md) | i18n, tema, worker, área de transferência |
| [4 — Testes, build e deploy](./codigo/04-testes-build-deploy.md) | Como o projeto se verifica e se publica |

### A pergunta central

| Documento | |
|---|---|
| [**Qual o ciclo de vida dos dados de entrada?**](./ciclo-de-vida-dos-dados.md) | Rastreamento completo de cada dado, do teclado ao esquecimento |

---

## Convenção de notação

Os documentos usam notação matemática quando ela esclarece, e prosa quando ela
basta. Onde aparece:

| Símbolo | Significado |
|---|---|
| `‖` | concatenação de sequências de bytes |
| `⊕` | XOR bit a bit |
| `⌊x⌋` | parte inteira (piso) de x |
| `\|X\|` | tamanho de X (em bytes, ou cardinalidade de um conjunto) |
| `2^n` | 2 elevado a n |
| `log₂` | logaritmo na base 2 — "quantos bits" |

Cada documento começa com uma seção **"Para uma criança"**, sobe para **"Para
quem programa"** e termina em **"Para quem estuda matemática"**. Você pode parar
no nível que quiser.
