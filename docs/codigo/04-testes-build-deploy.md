# 4 — Testes, build e deploy

Como o projeto se verifica antes de ir para o ar, e como ele é empacotado e
publicado.

---

## A ordem das verificações

```
npm run vectors    → a implementação de referência confere consigo mesma
       ↓
npm test           → o aplicativo (WASM) confere contra os vetores da referência (nativo)
       ↓
tsc --noEmit       → verificação de tipos
       ↓
vite build         → empacota em dist/
       ↓
deploy             → publica
```

Se qualquer etapa falhar, as seguintes não rodam. **Um build que quebre a
reprodutibilidade das senhas não chega ao ar** — deixar o deploy falhar é o
comportamento correto, não um incômodo a contornar.

---

## Os 101 testes automatizados

Detalhes em [Vitest](../bibliotecas/vitest/). Resumo do que cada arquivo protege:

| Arquivo | Protege contra |
|---|---|
| `vectors.test.ts` | O algoritmo mudar sem ninguém notar (17 vetores gerados pela referência) |
| `paridade.test.ts` | O app e a implementação de referência divergirem (fuzz diferencial, erros simétricos) |
| `render.test.ts` | Senhas fora do formato, com padrão explorável ou com entropia mal calculada |
| `salt.test.ts` | Colisões entre contas, normalização inconsistente, símbolos ocultos mudando o salt |
| `recipe.test.ts` | O segredo vazar no link e links que rebaixam a política em silêncio |
| `fingerprint.test.ts` | A conferência da mestra voltar a ser um oráculo barato |
| `strength.test.ts` | Faixas de força, tempo de ataque e dicas erradas |
| `classify.test.ts` | Uma falha de memória do WASM aparecer como "entrada inválida" |
| `manifest.test.ts` | Atalhos do app que não batem com os formatos, e plural errado |
| `share.test.ts` | O "Compartilhar → DPGen" preencher um serviço absurdo |
| `useInstall.test.ts` | O convite de instalação detectar o sistema errado |

O comentário no topo de `vectors.test.ts` é uma instrução para quem vier depois:

> Se ele quebrar, o algoritmo mudou e todas as senhas já em uso deixaram de ser
> reproduzíveis. Ajustar os vetores para "passar" é exatamente o erro que este
> arquivo existe para impedir.

E regerar os vetores exige uma flag constrangedora:

```bash
node spec/reference.mjs --regenerate-vectors --i-know-this-breaks-every-existing-password
```

---

## Verificação em navegador real

Testes unitários cobrem a matemática. Eles **não** cobrem se o botão funciona, se a
página cabe num celular, ou se algo é gravado sem querer. Por isso o fluxo completo é
conferido num Chromium de verdade, dirigido pelo protocolo de depuração (CDP), contra o
build de produção, antes de cada publicação importante. As verificações cobrem:

- **Reprodutibilidade ponta a ponta:** a senha gerada **pela interface** é idêntica à da
  implementação de referência em Node (Argon2id nativo), com a normalização do serviço
  (maiúsculas, espaços, ponto final, domínio internacional).
- **Zero persistência:** depois de digitar a mestra, gerar, copiar e trocar idioma e tema,
  `localStorage`, `sessionStorage`, cookies e IndexedDB ficam vazios; só existe o cache de
  arquivos estáticos do service worker.
- **Zero requisições externas:** todas as requisições vão para o próprio domínio.
- **Offline:** com a rede desligada, a página recarrega e gera a mesma senha.
- **Proteções:** link de receita malicioso (`k=toString`, `n=4`, zeros à esquerda, texto
  inválido) é recusado; XSS pelo fragmento e pelo compartilhamento não executa; a página
  não funciona dentro de um `<iframe>` de outra origem, nem por um caminho profundo com o
  service worker ativo, nem com o script do guard bloqueado; a CSP não tem violações.
- **Interface:** aviso de força, janela "Força" (que acompanha o formato), janela "Sobre"
  com teclado de abas, botão Voltar com as janelas, foco depois de gerar, Enter nos campos,
  "Limpar tudo" apagando estado, aviso e fragmento da URL, e o logo do rodapé acompanhando
  a troca manual de tema.
- **Responsividade e acessibilidade:** sem rolagem horizontal de 320 a 1280 px, nem com fonte
  de 200%; nome da marca inteiro na barra; abas do "Sobre" com altura cheia.

**Bugs reais encontrados assim** (nenhum apareceria em teste unitário): o botão de copiar
sem nome acessível no celular; colar um link de receita numa aba aberta que não fazia nada
(navegação só de fragmento não recarrega); o anti-clickjacking que o service worker
contornava num caminho profundo; o logo do rodapé ilegível depois da troca manual de tema;
e a senha gerada que ficava fora da tela no celular.

---

## O build

```bash
npm run build     # = tsc --noEmit && vite build
```

Saída:

```
dist/index.html                   5,62 kB │ gzip:  2,25 kB
dist/assets/index-*.css          45,56 kB │ gzip:  9,24 kB
dist/assets/index-*.js          283,66 kB │ gzip: 90,60 kB
dist/assets/worker-*.js          33,52 kB
dist/manifest.webmanifest         1,41 kB

PWA  precache 26 entries (814,04 KiB)
```

O site inteiro — código, fontes, ícones, WebAssembly do Argon2id — cabe em cerca
de 815 KB, baixados uma única vez.

Detalhes da configuração em [Vite](../bibliotecas/vite/). Os pontos que mais
importam:

**A CSP é injetada só em produção.** Em desenvolvimento ela quebraria o *hot
reload*.

```
default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self';
font-src 'self'; img-src 'self' data:; connect-src 'self';
worker-src 'self'; manifest-src 'self'; base-uri 'none';
form-action 'none'
```

Não há nenhum host externo na lista. A página não consegue falar com terceiros
nem se quisesse. A diretiva `frame-ancestors` **não** está na lista de propósito: dentro
de um `<meta>` o navegador a ignora, e o GitHub Pages não permite cabeçalhos. A proteção
contra embutir o site num `<iframe>` é o `public/frame-guard.js`.

**Sourcemaps ficam ligados.** Ao contrário do usual, aqui o código-fonte **é** o
argumento: qualquer pessoa abre as ferramentas de desenvolvedor e confere que o
TypeScript publicado corresponde ao do repositório.

---

## O deploy cross-repo

O código vive em `ronidomingues/dpgen` (conta pessoal); o site é servido de
`andradasdev/dpgen` (organização), em
**https://andradasdev.github.io/dpgen/**.

```
┌──────────────────────────┐   push do dist/   ┌──────────────────────────┐
│ ronidomingues/dpgen      │ ────────────────► │ andradasdev/dpgen        │
│  código + testes + build │   autenticado     │  só o build, servido     │
│                          │   com PAT         │  pelo GitHub Pages       │
└──────────────────────────┘                   └──────────────────────────┘
```

O workflow
[`build-and-push-to-andradasdev.yml`](../../.github/workflows/build-and-push-to-andradasdev.yml)
roda a cada push na `main`: `npm ci` → `npm run vectors` → `npm test` →
`npm audit --omit=dev` → `npm run build` → atestado de proveniência → publicação.
As actions são fixadas por SHA e o token de escrita só é visto pelo último passo.

O `GITHUB_TOKEN` automático do Actions só dá permissão sobre o repositório onde o
workflow roda. Escrever em outro repositório exige um **Fine-grained personal
access token** guardado como secret.

→ **[Manual completo do deploy](../manual-deploy-github-pages-cross-repo.md)**,
com a criação do token passo a passo, a política da organização, o registro do
secret e o diagnóstico de erro 403.

### Uma consequência importante

O workflow publica com `git push --force` de um único commit novo: o repositório de
destino é **reescrito inteiro** a cada publicação. Ele contém apenas o conteúdo de `dist/` — não há
`spec/`, `reference.mjs` nem `LICENSE` lá.

Por isso os links do rodapé apontam para o repositório **fonte**:

```ts
// src/config.ts
export const REPO_URL = 'https://github.com/ronidomingues/dpgen'
```

Apontar para o destino deixaria o rodapé cheio de 404 — e um link quebrado numa
ferramenta de segurança é pior que link nenhum, porque a auditabilidade é o
argumento central da página.

---

## Reproduzindo tudo localmente

```bash
git clone https://github.com/ronidomingues/dpgen
cd dpgen
npm ci                 # versões exatas do package-lock.json
npm run vectors        # 17 vetores conferem
npm test               # 101 testes passam
npm run build
npm run preview        # serve dist/ em http://localhost:4173/dpgen/
```

E o teste que mais convence, feito à mão:

```
1. abra a página
2. ative o modo avião
3. recarregue
4. gere uma senha
```

Se funcionar, a alegação de que nada é enviado está provada de um jeito que
nenhuma auditoria de código substitui.

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [3 — Idioma, tema e estado](./03-idioma-tema-estado.md) | [Documentação](../README.md) | [Ciclo de vida dos dados](../ciclo-de-vida-dos-dados.md) |
