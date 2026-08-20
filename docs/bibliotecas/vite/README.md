# Vite

> **O que é:** a ferramenta que junta dezenas de arquivos de código num punhado
> de arquivos estáticos que o navegador entende.
> **Onde aparece:** [`vite.config.ts`](../../../vite.config.ts)
> **Versão:** `vite@8.2.1` (dependência de desenvolvimento)

---

## 1. Para uma criança

Você escreveu uma história em 60 folhas soltas, cada uma numa gaveta diferente da
casa. Ninguém consegue ler assim.

O Vite é o ajudante que junta tudo na ordem certa, tira as partes que ninguém vai
ler, aperta o texto para ocupar menos espaço e entrega **um livrinho fininho**.

E enquanto você ainda está escrevendo, ele faz outra coisa: assim que você muda
uma palavra, a página no seu navegador se atualiza sozinha, na hora.

---

## 2. Os dois modos

### Desenvolvimento (`npm run dev`)

Vite serve os arquivos **quase sem transformar**, aproveitando que navegadores
modernos entendem módulos ES nativamente. Cada arquivo é transformado apenas
quando pedido.

O resultado prático: o servidor sobe em milissegundos, e uma alteração aparece na
tela quase instantaneamente (*Hot Module Replacement*), preservando o estado da
página — você não perde o que digitou no formulário.

### Produção (`npm run build`)

Aqui a estratégia se inverte. O Rollup (embutido no Vite) analisa tudo, remove
código não utilizado (*tree-shaking*), minifica, divide em pedaços e adiciona um
hash ao nome de cada arquivo:

```
dist/assets/index-CVuAtPzW.js     ← o hash muda quando o conteúdo muda
```

Esse hash resolve o problema de cache: o navegador pode guardar o arquivo para
sempre, porque uma nova versão terá **outro nome**.

Saída real do DPGen:

```
dist/index.html                   2,87 kB │ gzip:  1,25 kB
dist/assets/index-*.css          34,04 kB │ gzip:  7,19 kB
dist/assets/index-*.js          253,86 kB │ gzip: 80,66 kB
dist/assets/worker-*.js          32,00 kB
dist/manifest.webmanifest         0,60 kB
```

---

## 3. A configuração do DPGen, decisão por decisão

### 3.1 `base` — o caminho onde o site mora

```ts
const base = process.env.BASE_PATH ?? '/dpgen/'
```

O site é servido em `https://andradasdev.github.io/dpgen/` — dentro de uma
**subpasta**. Sem esta configuração, o HTML pediria `/assets/index.js` e o
navegador procuraria na raiz do domínio, que não existe: página em branco.

O Vite reescreve todos os caminhos, inclusive dentro do CSS:

```css
url(/dpgen/fonts/inter-latin-wght-normal.woff2)
```

A variável de ambiente permite ao CI sobrescrever o valor. Ver o
[manual de deploy](../../manual-deploy-github-pages-cross-repo.md#82-o-base_path-e-a-tela-branca).

### 3.2 O Web Worker

```ts
worker: { format: 'es' }
```

```ts
// src/hooks/useDerivation.ts
new Worker(new URL('../crypto/worker.ts', import.meta.url), { type: 'module' })
```

Esse padrão — `new URL(..., import.meta.url)` — é reconhecido pelo Vite, que
empacota o worker como um arquivo separado (`worker-*.js`, 32 KB) e substitui a
URL pelo caminho final. Funciona igual em desenvolvimento e em produção.

O worker existe porque o Argon2id trava a thread por centenas de milissegundos.
Ver [idioma, tema e estado](../../codigo/03-idioma-tema-estado.md).

### 3.3 A CSP injetada só no build

```ts
function cspPlugin() {
  return {
    name: 'dpgen-csp',
    apply: 'build' as const,        // ← só em produção
    transformIndexHtml() {
      return [{ tag: 'meta', attrs: {
        'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }]
    },
  }
}
```

A política é rigorosa:

```
default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self';
font-src 'self'; img-src 'self' data:; connect-src 'self';
worker-src 'self' blob:; manifest-src 'self'; base-uri 'none';
form-action 'none'; frame-ancestors 'none'
```

`default-src 'none'` significa: **nada é permitido, exceto o que for liberado
explicitamente**. Não há host externo em lugar nenhum da lista — a página não
consegue falar com terceiros nem se quisesse.

`'wasm-unsafe-eval'` é o único afrouxamento, e é necessário para compilar o
módulo WebAssembly do Argon2id. Ele permite compilar WASM, **não** permite `eval`
de JavaScript.

O `apply: 'build'` é essencial: em desenvolvimento essa política quebraria o Hot
Module Replacement, que precisa de WebSocket e injeta estilos em linha. O plugin
é um exemplo de como estender o Vite — a API de plugins é a mesma do Rollup.

### 3.4 Sourcemaps em produção

```ts
build: { sourcemap: true }
```

Normalmente se desativa sourcemaps em produção, para não expor o código-fonte.
Aqui é o oposto: **o código-fonte é o argumento de venda**. Qualquer pessoa pode
abrir as ferramentas de desenvolvedor e ler exatamente o TypeScript que gerou o
bundle publicado, verificando que ele corresponde ao repositório.

Numa ferramenta cuja principal alegação é "confie porque você pode conferir",
esconder o código seria contraditório.

### 3.5 Variáveis em `index.html`

```html
<meta property="og:image" content="%VITE_SITE_URL%icons/og.png" />
```

O Vite substitui `%VITE_*%` pelos valores do `.env` no momento do build. É usado
para as tags Open Graph, que precisam de URL **absoluta** — scrapers de link do
WhatsApp, Slack e redes sociais não resolvem caminhos relativos de forma
confiável.

### 3.6 A pasta `public/`

Arquivos em `public/` são copiados para `dist/` **sem processamento**, mantendo o
nome. É onde ficam:

- `fonts/` — os quatro `.woff2` com os subconjuntos latinos
- `icons/` — favicon, ícones da PWA, imagem Open Graph
- `.nojekyll` — impede que o GitHub Pages passe o site pelo Jekyll, que apagaria
  arquivos começados com `_`

---

## 4. Por que Vite

| Alternativa | Por que não |
|---|---|
| **webpack** | Padrão histórico, muito poderoso, mas com configuração longa e desenvolvimento visivelmente mais lento |
| **Parcel** | Zero configuração é ótimo até você precisar de um plugin específico — como o de CSP |
| **esbuild puro** | Extremamente rápido, mas sem servidor de desenvolvimento, HMR ou ecossistema de plugins |
| **Sem empacotador** | Possível: módulos ES nativos e CSS puro. Perderia-se o Tailwind, o TypeScript, o `hash-wasm` do npm e o hash de cache nos nomes |

Vite venceu por três razões concretas neste projeto: a integração com o
[Vitest](../vitest/) (mesma resolução de módulos nos testes e no build), o
suporte nativo a Web Workers, e a API de plugins que permitiu injetar a CSP
apenas em produção com quinze linhas.

---

## 5. Reproduzindo o build

```bash
npm ci          # instala exatamente as versões do package-lock.json
npm run build   # tsc --noEmit && vite build
npm run preview # serve dist/ como ele vai para o ar
```

`npm ci` (em vez de `npm install`) instala **exatamente** as versões travadas no
`package-lock.json`, sem atualizar nada. É o que torna o build reproduzível — e é
o que o CI usa.

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [React](../react/) | [Documentação](../../README.md) | [Tailwind CSS](../tailwindcss/) |
