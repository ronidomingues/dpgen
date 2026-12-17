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
- reimplementá-lo em [350 linhas de Node](../../spec/reference.mjs);
- auditá-lo lendo cinco arquivos pequenos, em vez de vasculhar a aplicação inteira.

---

## Mapa completo

### O que gera a senha — `src/crypto/`

| Arquivo | Linhas | O que faz |
|---|---|---|
| [`spec.ts`](../../src/crypto/spec.ts) | 185 | Constantes do algoritmo: alfabetos, formatos, perfis de custo. **Nada aqui pode mudar** sem invalidar todas as senhas |
| [`salt.ts`](../../src/crypto/salt.ts) | 183 | Normaliza as entradas (Unicode, domínio) e monta o salt com SHA-256, com cada campo precedido do seu tamanho |
| [`derive.ts`](../../src/crypto/derive.ts) | 123 | Chama o Argon2id, classifica os erros e calcula a base da impressão digital |
| [`render.ts`](../../src/crypto/render.ts) | 161 | Converte 128 bytes numa senha legível e calcula a entropia exata |
| [`strength.ts`](../../src/crypto/strength.ts) | 79 | Faixas de força, tempo médio de ataque e estimativa quântica |
| [`fingerprint.ts`](../../src/crypto/fingerprint.ts) | 69 | Os três símbolos coloridos da senha-mestra (conferência sob demanda) |
| [`recipe.ts`](../../src/crypto/recipe.ts) | 155 | Codifica e valida os parâmetros **não-secretos** numa URL |
| [`worker.ts`](../../src/crypto/worker.ts) | 47 | Roda a derivação e a conferência fora da thread principal |
| [`worker-protocol.ts`](../../src/crypto/worker-protocol.ts) | 43 | Os tipos das mensagens trocadas com o worker |

→ **[Detalhado em: 1 — Núcleo criptográfico](./01-nucleo-criptografico.md)**

### O que desenha a tela — `src/components/`

| Arquivo | Linhas | O que faz |
|---|---|---|
| [`generator/GeneratorCard.tsx`](../../src/components/generator/GeneratorCard.tsx) | 504 | O formulário inteiro: o coração da interface |
| [`generator/ResultPanel.tsx`](../../src/components/generator/ResultPanel.tsx) | 136 | Mostra a senha, copia, gera o link da receita |
| [`generator/EntropyMeter.tsx`](../../src/components/generator/EntropyMeter.tsx) | 197 | O medidor de entropia e o adendo "O que é entropia?" |
| [`generator/AdvancedOptions.tsx`](../../src/components/generator/AdvancedOptions.tsx) | 149 | Comprimento, classes de caracteres, custo |
| [`generator/Fingerprint.tsx`](../../src/components/generator/Fingerprint.tsx) | 120 | O escudo de conferência e os três símbolos |
| [`ui/primitives.tsx`](../../src/components/ui/primitives.tsx) | 254 | Botão, campo, chip, interruptor: as peças reutilizáveis |
| [`ui/Modal.tsx`](../../src/components/ui/Modal.tsx) | 82 | A janela modal (`<dialog>`) usada por "Sobre" e "Força" |
| [`ui/icons.tsx`](../../src/components/ui/icons.tsx) | 219 | Todos os ícones, como SVG inline |
| [`sections/Chrome.tsx`](../../src/components/sections/Chrome.tsx) | 228 | Barra superior, hero e rodapé |
| [`sections/About.tsx`](../../src/components/sections/About.tsx) | 90 | A janela "Sobre", com as quatro abas |
| [`sections/Strength.tsx`](../../src/components/sections/Strength.tsx) | 147 | A janela "Força" e o aviso "Sua senha é…" |
| [`sections/InstallBanner.tsx`](../../src/components/sections/InstallBanner.tsx) | 55 | O convite para instalar o app (celular) |
| [`sections/Sections.tsx`](../../src/components/sections/Sections.tsx) | 152 | Como funciona, Segurança, Na prática e FAQ (conteúdo do "Sobre") |
| [`sections/FlowDiagram.tsx`](../../src/components/sections/FlowDiagram.tsx) | 188 | O diagrama do fluxo, em SVG |

→ **[Detalhado em: 2 — Interface](./02-interface.md)**

### O que liga as pontas

| Arquivo | Linhas | O que faz |
|---|---|---|
| [`hooks/useDerivation.ts`](../../src/hooks/useDerivation.ts) | 133 | Gerencia o worker: pedidos, respostas, erros; encerra o worker ao terminar |
| [`hooks/useClipboard.ts`](../../src/hooks/useClipboard.ts) | 83 | Copia com autodestruição em 30 segundos |
| [`hooks/useTheme.ts`](../../src/hooks/useTheme.ts) | 56 | Tema claro/escuro compartilhado, só em memória |
| [`hooks/useHashDialog.ts`](../../src/hooks/useHashDialog.ts) | 38 | Liga uma janela ao histórico (`#sobre`, `#forca`) |
| [`hooks/useInstall.ts`](../../src/hooks/useInstall.ts) | 97 | O convite de instalação do PWA |
| [`frameGuard.ts`](../../src/frameGuard.ts) | 37 | Anti-clickjacking (segunda linha de defesa) |
| [`share.ts`](../../src/share.ts) | 58 | Extrai o serviço do "Compartilhar → DPGen" |
| [`i18n/pt.ts`](../../src/i18n/pt.ts) | 429 | Todo o texto em português: a fonte de verdade |
| [`i18n/en.ts`](../../src/i18n/en.ts) | 424 | Todo o texto em inglês |
| [`i18n/I18nProvider.tsx`](../../src/i18n/I18nProvider.tsx) | 70 | Detecta e troca o idioma, o título e a descrição |

→ **[Detalhado em: 3 — Idioma, tema e estado](./03-idioma-tema-estado.md)**

### Como o projeto se verifica e se publica

| Arquivo | O que faz |
|---|---|
| [`src/crypto/__tests__/`](../../src/crypto/__tests__/), [`src/__tests__/`](../../src/__tests__/), [`src/hooks/__tests__/`](../../src/hooks/__tests__/) | 101 testes: vetores, paridade app × referência, conformidade, normalização, colisões, receita, força, erros, atalhos do manifest |
| [`spec/dpgen-v2.md`](../../spec/dpgen-v2.md) | A especificação completa do algoritmo |
| [`spec/reference.mjs`](../../spec/reference.mjs) | Implementação de referência em Node, zero dependências |
| [`spec/vectors.json`](../../spec/vectors.json) | Entradas fixas e senhas esperadas |
| [`vite.config.ts`](../../vite.config.ts) | Build, CSP, PWA, Web Worker |
| [`.github/workflows/`](../../.github/workflows/) | Vetores → testes → auditoria → build → atestado → publicação |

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

Os passos 3 a 8 acontecem num **Web Worker**, uma linha de execução separada.
É por isso que a interface continua respondendo durante os ~300 ms do Argon2id. O worker
é encerrado assim que termina, para a senha-mestra não ficar retida na memória dele.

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
