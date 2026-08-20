# O código, explicado

Esta seção percorre **todo** o código do DPGen sem pressupor que você programe.
A ideia é que alguém que nunca abriu um editor consiga entender o que cada
arquivo faz e por quê.

O projeto inteiro tem **cerca de 4 000 linhas** em `src/`, sendo que quase 700
delas são texto da interface em dois idiomas. O núcleo que realmente gera a senha
tem **580 linhas** — com a receita e o worker, `src/crypto/` inteiro soma 746.

---

## A regra de ouro da organização

O projeto tem uma divisão que explica tudo:

```
src/crypto/     ← gera a senha.    TypeScript puro. Sem interface. Testável sozinho.
src/components/ ← desenha a tela.  Nunca calcula nada criptográfico.
src/hooks/      ← liga os dois.
src/i18n/       ← todo o texto visível, em português e inglês.
```

Essa fronteira não é organizacional, é de **segurança**. O núcleo criptográfico
não importa nada de React, não conhece o DOM e não sabe que existe uma tela. Isso
permite:

- testá-lo isoladamente, sem navegador;
- reimplementá-lo em [200 linhas de Node](../../spec/reference.mjs);
- auditá-lo lendo cinco arquivos pequenos, em vez de vasculhar a aplicação inteira.

---

## Mapa completo

### O que gera a senha — `src/crypto/`

| Arquivo | Linhas | O que faz |
|---|---|---|
| [`spec.ts`](../../src/crypto/spec.ts) | 176 | Constantes do algoritmo: alfabetos, formatos, perfis de custo. **Nada aqui pode mudar** sem invalidar todas as senhas |
| [`salt.ts`](../../src/crypto/salt.ts) | 104 | Normaliza as entradas e monta o salt com SHA-256 |
| [`derive.ts`](../../src/crypto/derive.ts) | 98 | Chama o Argon2id e junta as peças |
| [`render.ts`](../../src/crypto/render.ts) | 125 | Converte 128 bytes numa senha legível |
| [`fingerprint.ts`](../../src/crypto/fingerprint.ts) | 77 | Os três símbolos coloridos da senha-mestra |
| [`recipe.ts`](../../src/crypto/recipe.ts) | 106 | Codifica os parâmetros **não-secretos** numa URL |
| [`worker.ts`](../../src/crypto/worker.ts) | 38 | Roda a derivação fora da thread principal |
| [`worker-protocol.ts`](../../src/crypto/worker-protocol.ts) | 22 | Os tipos das mensagens trocadas com o worker |

→ **[Detalhado em: 1 — Núcleo criptográfico](./01-nucleo-criptografico.md)**

### O que desenha a tela — `src/components/`

| Arquivo | Linhas | O que faz |
|---|---|---|
| [`generator/GeneratorCard.tsx`](../../src/components/generator/GeneratorCard.tsx) | 368 | O formulário inteiro — o coração da interface |
| [`generator/ResultPanel.tsx`](../../src/components/generator/ResultPanel.tsx) | 170 | Mostra a senha, copia, mede a entropia |
| [`generator/AdvancedOptions.tsx`](../../src/components/generator/AdvancedOptions.tsx) | 141 | Comprimento, classes de caracteres, custo |
| [`generator/Fingerprint.tsx`](../../src/components/generator/Fingerprint.tsx) | 84 | Desenha os três símbolos |
| [`ui/primitives.tsx`](../../src/components/ui/primitives.tsx) | 249 | Botão, campo, chip, interruptor — as peças reutilizáveis |
| [`ui/icons.tsx`](../../src/components/ui/icons.tsx) | 136 | Todos os ícones, como SVG inline |
| [`sections/Sections.tsx`](../../src/components/sections/Sections.tsx) | 199 | Como funciona, Segurança, Na prática, FAQ |
| [`sections/Chrome.tsx`](../../src/components/sections/Chrome.tsx) | 125 | Barra superior, hero e rodapé |
| [`sections/FlowDiagram.tsx`](../../src/components/sections/FlowDiagram.tsx) | 187 | O diagrama do fluxo, em SVG |

→ **[Detalhado em: 2 — Interface](./02-interface.md)**

### O que liga as pontas — `src/hooks/` e `src/i18n/`

| Arquivo | Linhas | O que faz |
|---|---|---|
| [`hooks/useDerivation.ts`](../../src/hooks/useDerivation.ts) | 91 | Gerencia o worker: pedidos, respostas, erros, cancelamento |
| [`hooks/useClipboard.ts`](../../src/hooks/useClipboard.ts) | 72 | Copia com autodestruição em 30 segundos |
| [`hooks/useTheme.ts`](../../src/hooks/useTheme.ts) | 43 | Tema claro/escuro, só em memória |
| [`i18n/pt.ts`](../../src/i18n/pt.ts) | 343 | Todo o texto em português — a fonte de verdade |
| [`i18n/en.ts`](../../src/i18n/en.ts) | 338 | Todo o texto em inglês |
| [`i18n/I18nProvider.tsx`](../../src/i18n/I18nProvider.tsx) | 66 | Detecta e troca o idioma |

→ **[Detalhado em: 3 — Idioma, tema e estado](./03-idioma-tema-estado.md)**

### Como o projeto se verifica e se publica

| Arquivo | O que faz |
|---|---|
| [`src/crypto/__tests__/`](../../src/crypto/__tests__/) | 40 testes — vetores, conformidade, normalização, privacidade do link |
| [`spec/dpgen-v1.md`](../../spec/dpgen-v1.md) | A especificação completa do algoritmo |
| [`spec/reference.mjs`](../../spec/reference.mjs) | Implementação de referência em Node, zero dependências |
| [`spec/vectors.json`](../../spec/vectors.json) | Entradas fixas e senhas esperadas |
| [`vite.config.ts`](../../vite.config.ts) | Build, CSP, PWA, Web Worker |
| [`.github/workflows/`](../../.github/workflows/) | Testes → build → publicação |

→ **[Detalhado em: 4 — Testes, build e deploy](./04-testes-build-deploy.md)**

---

## Como uma senha nasce: o caminho pelo código

Seguindo um clique em "Gerar senha", arquivo por arquivo:

```
1.  GeneratorCard.tsx     você clica no botão
          │
2.  useDerivation.ts      empacota as entradas e manda para o worker
          │
3.  worker.ts             recebe (agora fora da thread da interface)
          │
4.  derive.ts             orquestra a derivação
          │
5.    ├─ salt.ts          normaliza serviço/login → SHA-256 → salt de 32 bytes
          │
6.    ├─ hash-wasm        Argon2id(mestra, salt, 64 MiB, 3 passagens) → 128 bytes
          │
7.    └─ render.ts        128 bytes → BigInt → divisões sucessivas → senha
          │
8.  worker.ts             devolve { senha, tempo } pela mensagem
          │
9.  useDerivation.ts      confere o id do pedido e guarda o resultado
          │
10. ResultPanel.tsx       mostra mascarada, com botão de revelar
```

Os passos 3 a 8 acontecem num **Web Worker** — uma linha de execução separada.
É por isso que a interface continua respondendo durante os ~300 ms do Argon2id.

Para o rastreamento completo de cada dado, incluindo quando ele é apagado, veja
[o ciclo de vida dos dados](../ciclo-de-vida-dos-dados.md).

---

## Convenções que se repetem no código

**Comentários explicam o *porquê*, não o *quê*.** O código já diz o que faz. Os
comentários registram a decisão:

```ts
// A legenda fica FORA do SVG de propósito: dentro dele, ela sumiria junto
// com o resto do desenho na rolagem horizontal do celular — que é
// exatamente onde ela mais precisa ser lida.
```

**Nomes em português no domínio, em inglês na plataforma.** Funções e tipos que
falam com o navegador seguem a convenção do JavaScript (`renderPassword`,
`buildSalt`); comentários, documentação e textos são em português.

**Erros explícitos em vez de recuperação silenciosa.** Quando o perfil de custo
"Alto" não cabe na memória do aparelho, o programa **mostra um erro**. Nunca cai
para um perfil mais barato — isso geraria uma senha diferente sem o usuário
perceber.

**Nada é gravado.** Não existe uma única chamada a `localStorage`,
`sessionStorage`, `document.cookie` ou `indexedDB` em todo o código de aplicação.
Isso é verificável com uma busca, e há um teste automatizado que confirma.

---

| Índice | Próximo → |
|---|---|
| [Documentação](../README.md) | [1 — Núcleo criptográfico](./01-nucleo-criptografico.md) |
