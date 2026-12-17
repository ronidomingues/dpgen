# DPGen

**Deterministic Password Generator** — gerador determinístico de senhas por
derivação de chave.
A senha não é guardada em lugar nenhum — ela é recalculada, toda vez, a partir da
sua senha-mestra e do nome do serviço. Mesmas entradas, mesma senha, em qualquer
aparelho, sem cofre e sem servidor.

Tudo acontece no navegador. A página é estática, não faz nenhuma requisição
depois de carregar e funciona offline.

```
senha-mestra (segredo)  ─┐
serviço + login + versão ├─> SHA-256 ─> salt ─> Argon2id ─> 128 bytes ─> senha
+ formato (público)      ─┘                      64 MiB · 3 passagens
```

---

## Documentação

A pasta [`docs/`](docs/) explica o projeto inteiro, do "o que é um hash?" até a
análise matemática do modelo criptográfico:

- [**Ciclo de vida dos dados**](docs/ciclo-de-vida-dos-dados.md) — o que acontece
  com cada dado que você digita, do teclado ao esquecimento
- [**As bibliotecas**](docs/bibliotecas/) — Argon2id, SHA-256, HMAC e a
  aritmética da renderização, cada uma do nível básico ao acadêmico
- [**O código explicado**](docs/codigo/) — arquivo por arquivo, sem pressupor que
  você programe
- [**Manual de deploy**](docs/manual-deploy-github-pages-cross-repo.md) — como
  publicar num repositório diferente do que guarda o código

---

## O que tem

- **Gerador:** senha-mestra, serviço, login, versão e formato (Compatível, Padrão,
  Longa, PIN, Só letras, ou personalizado, com três conjuntos de símbolos, inclusive
  o de poucos especiais `! # $ & ? @` que certos sites exigem).
- **Força da senha:** o botão **Força** da barra mostra a entropia, o tempo médio de
  ataque e o que a entropia não diz; depois de gerar, um aviso resume "Sua senha é…".
- **Conferência da senha-mestra:** o escudo ao lado do campo mostra, por 10 segundos,
  três símbolos que revelam um erro de digitação.
- **App instalável (PWA):** Android, Windows e Linux (Chrome e Edge), funciona
  offline, abre links de receita na janela instalada e aceita "Compartilhar → DPGen".
- **Sobre:** como funciona, segurança, uso na prática e perguntas frequentes.
- **Português e inglês**, tema claro e escuro.

---

## Como usar

1. Digite a **senha-mestra**, a única que você precisa decorar. Para conferir que
   digitou certo, toque no **escudo**: se os três símbolos forem os de sempre, está
   certa.
2. Informe o **serviço** (`github.com`) e o **login**.
3. Escolha o **formato** e clique em **Gerar senha**.

Para trocar a senha de um serviço sem mexer na mestra, aumente a **Versão**.

> **Versão do algoritmo.** O DPGen usa o algoritmo `dpgen:v2` (2026-12-17). Senhas
> geradas pelo `v1` não são reproduzíveis: o formato do salt mudou para eliminar uma
> colisão entre campos. Veja [`SECURITY.md`](SECURITY.md).

---

## O que este método troca pelo quê

**Ganha:** não existe cofre para vazar, arquivo para perder, backup para manter
ou sincronização para interceptar. Cada serviço recebe uma senha independente. O
algoritmo é público e reimplementável.

**Perde:** se você esquecer a senha-mestra, não há recuperação — não existe
servidor nem cópia. Você precisa lembrar (ou anotar) os parâmetros: formato,
versão e login. E não dá para trocar uma senha isolada sem usar o campo Versão.

Nada disso protege contra uma senha-mestra fraca ou um aparelho comprometido por
keylogger ou extensão maliciosa.

---

## Rodando localmente

```bash
npm ci
npm run dev        # servidor de desenvolvimento
npm test           # vetores, conformidade, paridade app x referência, receita, força
npm run vectors    # a implementação de referência confere os vetores
npm run build      # tsc --noEmit + build de produção em dist/
npm run preview    # serve o dist/ como ele vai para o ar
```

Requer Node 24 ou superior (a implementação de referência usa o Argon2id nativo
do Node).

---

## Recuperando suas senhas sem este site

O algoritmo está especificado em
[`spec/dpgen-v2.md`](spec/dpgen-v2.md), e
[`spec/reference.mjs`](spec/reference.mjs) é uma implementação completa em Node
com **zero dependências**:

```bash
echo -n 'sua senha-mestra' | node spec/reference.mjs \
  --service github.com --login roni --counter 1 --preset standard
```

Guarde uma cópia desse arquivo junto das suas anotações. São cerca de 350 linhas de
JavaScript, e é a única dependência real do seu esquema de senhas. A referência
recusa entrada inválida (`--length abc`, `--counter 0`) em vez de gerar uma senha
"aproximada".

---

## Auditando

O núcleo criptográfico fica em `src/crypto/`, sem React, sem DOM e sem abstração
nenhuma pelo caminho:

| Arquivo | Responsabilidade |
|---|---|
| [`src/crypto/spec.ts`](src/crypto/spec.ts) | Constantes do algoritmo, alfabetos, presets, perfis de custo |
| [`src/crypto/salt.ts`](src/crypto/salt.ts) | Normalização das entradas e construção do salt (campos com tamanho prefixado) |
| [`src/crypto/derive.ts`](src/crypto/derive.ts) | Argon2id e montagem da senha |
| [`src/crypto/render.ts`](src/crypto/render.ts) | Bytes → senha, com conformidade de política e entropia exata |
| [`src/crypto/fingerprint.ts`](src/crypto/fingerprint.ts) | Conferência da senha-mestra (sob demanda, com Argon2id) |
| [`src/crypto/recipe.ts`](src/crypto/recipe.ts) | Link com os parâmetros não secretos, com validação estrita |
| [`src/crypto/strength.ts`](src/crypto/strength.ts) | Faixas de força, tempo de ataque e estimativa quântica |

`npm test` compara a implementação do app (Argon2id em **WASM**, via `hash-wasm`)
com a implementação de referência (Argon2id **nativo do Node**), tanto nos vetores
conhecidos quanto num teste diferencial com entradas aleatórias e Unicode estranho.
Passar nos dois é um cross-check entre implementações independentes do mesmo
algoritmo. O processo de entrega publica um atestado de proveniência do build.

Conferindo as promessas você mesmo, no navegador:

- **Nada é enviado** — abra a aba Rede e recarregue: só há requisições ao próprio
  domínio. Ou desligue a internet e continue usando.
- **Nada é guardado** — em `Application → Storage`, `localStorage`,
  `sessionStorage`, cookies e IndexedDB ficam vazios. Só existe o cache de
  arquivos estáticos do service worker.
- **CSP** — o build de produção declara
  `default-src 'none'`, sem violações no console.

---

## Segurança

O modelo de ameaças, as decisões e seus custos estão em [`SECURITY.md`](SECURITY.md):
o que o DPGen protege e o que não protege, a resistência a computadores quânticos e a
cadeia de entrega. Para relatar uma vulnerabilidade use o **relato privado** do GitHub
(aba *Security* → *Report a vulnerability*), não uma issue pública.

---

## Publicando no GitHub Pages

O código vive neste repositório e o site é servido por **outro**, o
`andradasdev/dpgen` (a URL fica `https://andradasdev.github.io/dpgen/`). O workflow
[`build-and-push-to-andradasdev.yml`](.github/workflows/build-and-push-to-andradasdev.yml)
roda a cada push na `main`: vetores, testes, auditoria das dependências de produção,
build, atestado de proveniência e `git push` do `dist/` para o repositório de
destino, usando um token guardado no secret `DPGEN_ANDRADASDEV`.

Para publicar o seu:

1. Ajuste `REPO_URL` em [`src/config.ts`](src/config.ts) e `VITE_SITE_URL` no
   [`.env`](.env) para o seu usuário ou organização.
2. Confirme que `base` em [`vite.config.ts`](vite.config.ts) corresponde ao nome
   do repositório de destino (`/dpgen/`). Se usar um repositório `<usuario>.github.io`,
   mude para `/`.
3. No repositório de destino, em **Settings → Pages**, escolha **Deploy from a
   branch** (`main`, pasta `/`). **Não** use "GitHub Actions" como origem: o push do
   `dist/` não publicaria nada.
4. Crie o token e o secret como descrito no
   [manual de deploy](docs/manual-deploy-github-pages-cross-repo.md) e faça push na `main`.

---

## Licença

MIT. Ferramenta livre, fornecida como está, sem garantias — revise o código antes
de confiar suas contas a ela.
