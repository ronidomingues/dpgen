# vite-plugin-pwa

> **O que é:** o que faz o site funcionar **sem internet** e poder ser instalado
> como aplicativo.
> **Onde aparece:** [`vite.config.ts`](../../../vite.config.ts) e
> [`src/main.tsx`](../../../src/main.tsx)
> **Versão:** `vite-plugin-pwa@1.3.0` (dependência de desenvolvimento; gera o
> service worker)

---

## 1. Para uma criança

Quando você visita um site, é como pedir um livro emprestado na biblioteca: se a
biblioteca fechar, você fica sem o livro.

Uma PWA é diferente. Na primeira visita, o site **tira uma cópia de si mesmo** e
guarda no seu computador. Depois disso, mesmo sem internet, mesmo se a biblioteca
fechar para sempre, você continua com a sua cópia.

O DPGen faz isso. Você pode entrar no site, desligar o wi-fi, e continuar gerando
suas senhas.

---

## 2. Por que isso é uma decisão de segurança, não de conveniência

Para a maioria dos sites, funcionar offline é comodidade. Aqui é parte do
argumento central.

**Primeiro: prova verificável de que nada é enviado.**

A página afirma que suas senhas nunca saem do aparelho. Como conferir? Existe um
teste que qualquer pessoa faz em dez segundos:

```
1. abra o site
2. ative o modo avião
3. recarregue a página
4. gere uma senha
```

Se funcionar, a alegação está provada de forma que nenhuma auditoria de código
substitui. Um site que precisasse mandar seus dados para um servidor **não
conseguiria** fazer isso.

**Segundo: independência real.**

Se o repositório for apagado, se o GitHub Pages cair, se o autor desaparecer — o
site instalado no seu aparelho continua funcionando. Combinado com a
[implementação de referência](../node-crypto-argon2/), significa que suas senhas
não dependem de ninguém continuar mantendo nada.

**Terceiro: menos superfície de ataque no uso diário.**

Uma vez em cache, a página não busca mais nada da rede. Não há oportunidade para
um servidor comprometido servir uma versão maliciosa no meio da sua sessão.

---

## 3. Como funciona: o service worker

Um **service worker** é um script que roda separado da página, entre ela e a
rede, e pode interceptar requisições:

```
     página                                      internet
       │                                            ▲
       │  "me dá o index.js"                        │
       ▼                                            │
  ┌─────────────────┐   tenho em cache?  sim ───►  devolve do cache
  │ service worker  │                              (não vai à rede)
  └─────────────────┘   não ───────────────────────┘
```

O plugin gera esse script automaticamente com o **Workbox**, do Google, e a
estratégia usada aqui é **precache**: durante a instalação, o worker baixa
**todos** os arquivos do site de uma vez e os guarda.

Resultado do build:

```
PWA v1.3.0
mode      generateSW
precache  26 entries (814.04 KiB)
```

Vinte e dois arquivos — HTML, JavaScript, CSS, fontes, ícones e o manifesto —
totalizando cerca de 815 KB. É o site inteiro.

Os nomes com hash gerados pelo [Vite](../vite/) são essenciais aqui: quando uma
nova versão é publicada, os nomes mudam, o worker percebe a diferença e baixa
apenas o que mudou.

---

## 4. A configuração

```ts
VitePWA({
  registerType: 'autoUpdate',
  workbox: {
    globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest,txt}'],
  // só a raiz do app cai no index.html offline (o anti-clickjacking depende disso)
  navigateFallbackAllowlist: [/^\/dpgen\/(index\.html)?(\?.*)?$/],
    maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
  },
  manifest: {
    name: 'DPGen — gerador determinístico de senhas',
    short_name: 'DPGen',
    id: base,
    lang: 'pt-BR',
    theme_color: '#0A0A12',
    display: 'standalone',
    start_url: '.',
    scope: '.',
    icons: [ … ],
  },
})
```

**`registerType: 'autoUpdate'`** — quando há versão nova, ela é baixada e ativada
sozinha, sem perguntar. Para uma ferramenta de segurança isso é o certo: não se
quer usuários rodando uma versão antiga com uma falha conhecida.

**`globPatterns`** — inclui `woff2` para que as fontes também fiquem offline. Sem
isso, o site abriria sem internet mas com a tipografia errada.

**`maximumFileSizeToCacheInBytes`** — o padrão do Workbox é 2 MiB. O bundle
principal, com o WebAssembly do Argon2id embutido, precisa de mais folga.

**`start_url: '.'` e `scope: '.'`** — relativos, porque o site mora numa subpasta
(`/dpgen/`). Caminhos absolutos apontariam para a raiz do domínio.

**`display: 'standalone'`** — instalado, abre em janela própria, sem barra de
endereços.

### 4.1 O registro

```ts
// src/main.tsx
import { registerSW } from 'virtual:pwa-register'
registerSW({ immediate: true })
```

`virtual:pwa-register` é um módulo **virtual**: não existe como arquivo, é gerado
pelo plugin durante o build. O tipo vem de `src/vite-env.d.ts`.

---

## 5. O que a PWA **não** guarda

Ponto crítico, e vale ser explícito.

O service worker guarda **os arquivos do programa**. Ele **não** guarda nenhum
dado seu.

Verificado em navegador real, após um uso completo (digitar a senha-mestra, gerar,
copiar, trocar idioma e tema):

```
localStorage:    vazio
sessionStorage:  vazio
cookies:         vazio
IndexedDB:       vazio
caches:          ["workbox-precache-v2-http://…/dpgen/"]   ← só arquivos estáticos
```

E um teste específico confirma que a senha-mestra não aparece em nenhum
armazenamento nem na URL.

A distinção em uma frase: **o cache guarda o programa, não os dados.** É a mesma
diferença entre ter a calculadora instalada e ter as contas que você fez nela.

---

## 6. Instalando como aplicativo

O `manifest.webmanifest` permite instalar o site como app:

- **Android/Chrome:** menu → "Instalar aplicativo"
- **iOS/Safari:** compartilhar → "Adicionar à Tela de Início"
- **Desktop:** ícone de instalação na barra de endereços

Instalado, ganha ícone próprio, abre sem barra de navegação e fica disponível em
modo avião — comportamento indistinguível de um aplicativo nativo, mas com o
código auditável e sem loja de aplicativos no caminho.

---

## 7. Por que vite-plugin-pwa

| Alternativa | Por que não |
|---|---|
| **Service worker escrito à mão** | Possível, e daria menos dependência. Mas exigiria manter manualmente a lista de arquivos com hash a cada build — um erro silencioso ali significa site quebrado offline |
| **Workbox direto** | É o que o plugin usa por baixo. Sem o plugin, seria preciso ligar a saída do Vite ao Workbox manualmente |
| **Sem PWA** | Perderia-se o teste do modo avião, que é a prova mais convincente da promessa de privacidade |

O plugin é dependência **de desenvolvimento**: o que vai para o ar é um `sw.js`
gerado, estático, legível e auditável como qualquer outro arquivo do site.

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [Tailwind CSS](../tailwindcss/) | [Documentação](../../README.md) | [Mapa do código](../../codigo/) |

## Vulnerabilidades do `glob` e do `minimatch` (2026-12-17)

O `workbox-build` (usado pelo plugin para listar os arquivos do precache) depende do
`glob@11` e do `minimatch@10`, que têm avisos de segurança (negação de serviço e
desvio de `ignore`). O workbox ainda não publicou versão que os atualize e o
`npm audit fix --force` só sugeria *rebaixar* o plugin. Por isso o `package.json`
força versões corrigidas **só dentro do `workbox-build`**:

```json
"overrides": { "workbox-build": { "glob": "^15.0.5", "minimatch": "^11.0.13" } }
```

Conferido: o build gera os mesmos arquivos e o mesmo `index.html` e `manifest`; o
`sw.js` tem o mesmo tamanho e as mesmas 26 entradas de precache (muda só a ordem da
lista). Os dois pacotes só rodam no build, nunca no navegador. Reavalie e remova o
`overrides` quando o `workbox-build` atualizar essas dependências.
