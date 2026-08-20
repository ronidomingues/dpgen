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

## Os 40 testes automatizados

Detalhes em [Vitest](../bibliotecas/vitest/). Resumo do que cada arquivo protege:

| Arquivo | Protege contra |
|---|---|
| `vectors.test.ts` | O algoritmo mudar sem ninguém notar |
| `render.test.ts` | Senhas fora do formato, ou com padrão explorável |
| `salt.test.ts` | Colisões entre contas diferentes, e normalização inconsistente |
| `recipe.test.ts` | O segredo vazar no link de parâmetros |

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

Testes unitários cobrem a matemática. Eles **não** cobrem se o botão funciona, se
a página cabe num celular, ou se algo é gravado sem querer.

Essas verificações foram feitas com automação de navegador (Firefox, via
Playwright), executando o fluxo completo do usuário. As mais relevantes:

### Reprodutibilidade ponta a ponta

Digitar `"  GitHub.COM  "` (com espaços e maiúsculas), gerar, e conferir que a
senha bate **exatamente** com o vetor produzido pelo Argon2id nativo do Node:

```
vetor conhecido com normalização: VtM<64a8=E0$2Pr!   ✓
```

Isso valida a cadeia inteira — interface, worker, WebAssembly, normalização,
salt, derivação e renderização — contra uma implementação independente.

### As duas promessas centrais

**Zero persistência**, após um uso completo (digitar a mestra, gerar, copiar,
trocar idioma e tema):

```
localStorage: []   sessionStorage: []   cookies: ""   IndexedDB: []
```

E uma busca pela senha-mestra em todos os armazenamentos e na URL: não encontrada.

**Zero requisições externas:**

```
requisições únicas: 9 | externas: 0
```

Todas as nove para o próprio domínio. Nenhuma fonte de terceiros, nenhum CDN,
nenhuma analytics.

**Funcionamento offline:** com a rede desligada, recarregar a página e gerar a
mesma senha:

```
a página carrega offline                       ✓
deriva offline a mesma senha: VtM<64a8=E0$2Pr! ✓
```

### Outras verificações

| Verificação | Resultado |
|---|---|
| Sem rolagem horizontal em 390 px | 0 px |
| Sem erros no console | nenhum |
| Links do rodapé apontam para o repositório fonte | 4 links |
| Legenda do diagrama visível sem rolar | ✓ |
| Mudar a versão gera senha diferente | ✓ |
| Voltar à versão anterior reproduz a mesma senha | ✓ |
| Receita repreenche os campos, sem o segredo | ✓ |
| "Limpar tudo" apaga estado e fragmento da URL | ✓ |
| Troca de idioma atualiza `<html lang>` | ✓ |

**Dois bugs reais foram encontrados assim**, e nenhum deles apareceria em teste
unitário:

1. O botão de copiar a receita ficava **sem nome acessível** no celular, onde o
   rótulo é escondido — invisível para leitores de tela.
2. Colar um link de receita numa aba já aberta **não fazia nada**, porque
   navegação só de fragmento não recarrega a página. Corrigido com um ouvinte de
   `hashchange`.

---

## O build

```bash
npm run build     # = tsc --noEmit && vite build
```

Saída:

```
dist/index.html                   2,87 kB │ gzip:  1,25 kB
dist/assets/index-*.css          34,04 kB │ gzip:  7,19 kB
dist/assets/index-*.js          253,86 kB │ gzip: 80,66 kB
dist/assets/worker-*.js          32,00 kB
dist/manifest.webmanifest         0,60 kB

PWA  precache 22 entries (764,91 KiB)
```

O site inteiro — código, fontes, ícones, WebAssembly do Argon2id — cabe em cerca
de 765 KB, baixados uma única vez.

Detalhes da configuração em [Vite](../bibliotecas/vite/). Os pontos que mais
importam:

**A CSP é injetada só em produção.** Em desenvolvimento ela quebraria o *hot
reload*.

```
default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self';
font-src 'self'; img-src 'self' data:; connect-src 'self';
worker-src 'self' blob:; manifest-src 'self'; base-uri 'none';
form-action 'none'; frame-ancestors 'none'
```

Não há nenhum host externo na lista. A página não consegue falar com terceiros
nem se quisesse.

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
`npm run build` → publicação.

O `GITHUB_TOKEN` automático do Actions só dá permissão sobre o repositório onde o
workflow roda. Escrever em outro repositório exige um **Fine-grained personal
access token** guardado como secret.

→ **[Manual completo do deploy](../manual-deploy-github-pages-cross-repo.md)**,
com a criação do token passo a passo, a política da organização, o registro do
secret e o diagnóstico de erro 403.

### Uma consequência importante

O workflow usa `force_orphan: true`: o repositório de destino é **reescrito
inteiro** a cada publicação. Ele contém apenas o conteúdo de `dist/` — não há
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
npm run vectors        # 9 vetores conferem
npm test               # 40 testes passam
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
