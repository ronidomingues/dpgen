# 2 — Interface

Os arquivos em [`src/components/`](../../src/components/) desenham a tela.
**Nenhum deles calcula nada criptográfico** — eles coletam entradas, pedem a
derivação e exibem o resultado.

---

## A montagem geral

**[`App.tsx`](../../src/App.tsx) · 40 linhas**

```tsx
<I18nProvider>          {/* idioma disponível em qualquer componente */}
  <a href="#gerador">Pular para o gerador</a>   {/* atalho de teclado */}
  <TopBar />            {/* Força, Sobre, links, idioma, tema */}
  <main>
    <InstallBanner />   {/* convite de instalação (só no celular) */}
    <Hero />
    <GeneratorCard />   {/* a ferramenta, logo abaixo do título */}
  </main>
  <Footer />
  <StrengthToast />     {/* aviso "Sua senha é…" depois de gerar */}
  <AboutDialog />       {/* "Sobre": como funciona, segurança, prática, perguntas */}
  <StrengthDialog />    {/* "Força": o medidor de entropia */}
</I18nProvider>
```

A ordem é a decisão de projeto mais importante da página: **a ferramenta vem
antes da explicação**. Quem já sabe o que quer não precisa rolar; quem quer
entender continua descendo.

O primeiro elemento é um *skip link* — invisível até receber foco pelo teclado.
Sem ele, quem navega por teclado ou leitor de tela teria que passar por toda a
barra superior a cada carregamento.

---

## `GeneratorCard.tsx` — o formulário

**504 linhas · [ver arquivo](../../src/components/generator/GeneratorCard.tsx)**

O maior arquivo do projeto, e o mais importante da interface.

### O estado

```tsx
const [master, setMaster] = useState('')
const [service, setService] = useState('')
const [login, setLogin] = useState('')
const [counter, setCounter] = useState(1)
const [policy, setPolicy] = useState<Policy>(DEFAULT_POLICY)
const [cost, setCost] = useState<CostProfileId>(DEFAULT_COST_PROFILE)
```

Tudo em memória, nada persistido. Fechou a aba, sumiu.

### Proteções no campo da senha-mestra

```tsx
<Field
  type={showMaster ? 'text' : 'password'}
  autoComplete="off"
  autoCapitalize="off"
  autoCorrect="off"
  spellCheck={false}
  data-1p-ignore=""      {/* 1Password */}
  data-lpignore="true"   {/* LastPass */}
  data-bwignore="true"   {/* Bitwarden */}
/>
```

Cada atributo evita um vazamento específico:

| Atributo | O que evita |
|---|---|
| `autoComplete="off"` | O navegador oferecer salvar a senha-mestra |
| `autoCapitalize`, `autoCorrect` | O teclado do celular alterar o que foi digitado — mudaria a senha gerada |
| `spellCheck={false}` | Corretores que enviam texto para servidores remotos |
| `data-*ignore` | Gerenciadores de senha capturarem o campo |

O `spellCheck` merece destaque: alguns corretores ortográficos **enviam o texto
digitado para a nuvem**. Num campo de senha-mestra, isso seria catastrófico.

Note também que não existe `<form>` com `action` em lugar nenhum da página. Não
há para onde submeter, nem por acidente.

### Detecção de resultado obsoleto

```tsx
const stale = result !== null && derivedSignature.current !== signature(input)
```

Se o usuário gera uma senha e depois muda o comprimento, a senha na tela deixa de
corresponder aos parâmetros exibidos. Copiá-la seria um erro.

A assinatura captura todos os parâmetros. Quando ela diverge, o painel muda de
cor e mostra: *"Os parâmetros mudaram. Gere de novo para ver a senha
correspondente."*

Uma linha declarativa substitui vinte pontos onde seria preciso lembrar de
invalidar o resultado manualmente.

### Receita vinda da URL

```tsx
useEffect(() => {
  function applyFromHash() {
    const recipe = decodeRecipe(window.location.hash)
    if (!recipe) return
    setService(recipe.service); setLogin(recipe.login); …
    masterRef.current?.focus()      // o único campo que falta
  }
  applyFromHash()
  window.addEventListener('hashchange', applyFromHash)
  return () => window.removeEventListener('hashchange', applyFromHash)
}, [])
```

O ouvinte de `hashchange` existe por um motivo descoberto em teste: colar um link
de receita na barra de endereços de uma aba **já aberta** muda só o fragmento e
**não recarrega a página**. Sem o ouvinte, o link pareceria não funcionar.

As âncoras da própria página (`#gerador`, `#faq`) não são afetadas porque
`decodeRecipe` devolve `null` para qualquer fragmento que não seja uma receita.

### O botão que gruda no rodapé

```tsx
className="sticky bottom-0 … sm:static sm:border-t-0 sm:bg-transparent"
```

No celular, "Gerar senha" fica fixo na base da tela enquanto o formulário rola —
o polegar sempre alcança. No desktop, o cartão inteiro cabe na tela e uma barra
fixa só cobriria campos.

### Limpar tudo

```tsx
function handleClear() {
  setMaster(''); setService(''); …
  reset()                          // encerra o worker, levando a mestra junto
  if (window.location.hash) {
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }
  masterRef.current?.focus()
}
```

Limpar remove também o fragmento da URL — senão a receita reapareceria ao
recarregar, e o botão não teria cumprido o que promete.

---

## `ResultPanel.tsx` — a senha na tela

**136 linhas · [ver arquivo](../../src/components/generator/ResultPanel.tsx)**

### Oculta por padrão

```tsx
const [revealed, setRevealed] = useState(false)
useEffect(() => setRevealed(false), [password])
```

Uma senha nova sempre começa mascarada, mesmo que a anterior estivesse visível. A
maioria das vezes o usuário quer **copiar**, não **ler** — e a senha na tela é
uma exposição desnecessária.

### Cópia com autodestruição

```tsx
const passwordClipboard = useClipboard({ autoClear: true })
```

A área de transferência é sobrescrita após 30 segundos. Detalhes e limitações em
[useClipboard](./03-idioma-tema-estado.md#useclipboard--cópia-com-autodestruição).

### Coloração por classe

```tsx
function classOf(char: string): string {
  if (/[0-9]/.test(char)) return 'text-accent-2'   // ciano: dígitos
  if (/[a-zA-Z]/.test(char)) return 'text-fg'      // cor normal
  return 'text-accent-fg'                          // violeta: símbolos
}
```

Ler `@k{)WlVZMK^0uelT` em preto e branco é penoso. Colorir por classe torna a
digitação manual muito menos sujeita a erro — e espaços viram `␣` visível, senão
seriam invisíveis no conjunto estendido.

### O medidor de entropia

```tsx
const bits = entropyBits(policy)
```

Mostra "104 bits de entropia" para o formato padrão. **Isso é a entropia do
formato, não da sua senha** — a real é o mínimo entre esse valor e a entropia da
sua senha-mestra. A nuance está explicada em
[BigInt §7](../bibliotecas/bigint-aritmetica/#7-entropia-da-senha-gerada--uma-nota-honesta).

### Um bug real que os testes pegaram

O botão de copiar a receita esconde o rótulo em telas estreitas:

```tsx
<span className="hidden sm:inline">{t.gen.result.recipe}</span>
```

No celular ele virava um ícone **sem nome acessível** — invisível para leitores de
tela. A correção:

```tsx
aria-label={t.gen.result.recipe}
```

Foi encontrado por um teste automatizado em navegador real, que não conseguiu
localizar o botão pelo nome.

---

## `AdvancedOptions.tsx` — os controles finos

**149 linhas · [ver arquivo](../../src/components/generator/AdvancedOptions.tsx)**

Recolhido por padrão. Quem não precisa, não vê.

O aviso vem primeiro, em amarelo:

> Qualquer mudança aqui gera uma senha completamente diferente. Anote o que
> escolheu.

Um detalhe de proteção: não é possível desligar o último conjunto de caracteres.

```tsx
const locked = selected && enabledCount === 1
```

Sem alfabeto não há senha — melhor impedir o clique do que mostrar um erro depois.

---

## `Fingerprint.tsx` — os três símbolos

**120 linhas · [ver arquivo](../../src/components/generator/Fingerprint.tsx)**

```tsx
const bytes = await request(requested)
if (currentMaster.current === requested) setGlyphs(glyphsFromBytes(bytes))
```

A marca só é calculada **quando a pessoa toca no escudo** e só é mostrada se a mestra
ainda for a mesma de quando o pedido saiu (digitar durante o cálculo descarta o
resultado). Ela some sozinha em `FINGERPRINT_VISIBLE_MS` (10 s) e some na hora se a
mestra mudar.

```tsx
if (!glyphs) return null
```

Com a mestra vazia, o componente some. Antes ele mostrava três círculos
tracejados, que roubavam largura do campo numa tela de 360 px — corrigido na
revisão visual em tela real.

```tsx
<div aria-hidden="true">
```

A marca é **escondida de leitores de tela**, de propósito. Descrevê-la em voz
alta ("triângulo verde, estrela roxa, círculo azul") anunciaria em áudio
justamente o que não deve ser dito em voz alta.

---

## `ui/primitives.tsx` — as peças reutilizáveis

**254 linhas · [ver arquivo](../../src/components/ui/primitives.tsx)**

`Button`, `IconButton`, `Field`, `Chip`, `Switch`, `Disclosure`. Definir uma vez
garante consistência visual e de acessibilidade em toda a página.

Dois cuidados que se repetem:

**Alvos principais de 44 px; fichas e interruptor menores (mínimo de 24 px, WCAG 2.5.8)
dedo. `IconButton` tem `size-11` (44 px) mesmo com ícone de 20 px.

**Rótulo obrigatório em botões de ícone.**

```tsx
export function IconButton({ label, … }: { label: string }) {
  return <button aria-label={label} title={label} … />
}
```

O `label` é **obrigatório** no tipo. Não é possível criar um botão de ícone anônimo
— o TypeScript recusa.

---

## `sections/` — o texto da página

**Sections.tsx (199) · Chrome.tsx (125) · FlowDiagram.tsx (187)**

A seção **Segurança** é a que mais diz sobre o projeto. Ela tem duas colunas:
"Protege você de" e "**Não** protege você de", com o mesmo peso visual. O subtítulo
explica por quê:

> Nenhuma ferramenta de segurança é honesta se só lista as próprias virtudes.

O **FlowDiagram** é SVG inline usando as variáveis CSS do tema — legível no claro
e no escuro sem duas versões. Em telas estreitas ele rola horizontalmente dentro
do próprio contêiner, em vez de espremer os rótulos.

A legenda fica **fora** do SVG, num `<figcaption>`:

```tsx
{/* A legenda fica FORA do SVG de propósito: dentro dele, ela sumiria junto
    com o resto do desenho na rolagem horizontal do celular — que é
    exatamente onde ela mais precisa ser lida. */}
```

Outro achado da revisão em tela real: dentro do SVG, a legenda era invisível no
celular.

---

## Acessibilidade: o resumo

| Recurso | Onde |
|---|---|
| Skip link | `App.tsx` |
| `aria-live="polite"` no resultado | `ResultPanel.tsx` — leitores anunciam a senha nova |
| `aria-busy` durante a derivação | `GeneratorCard.tsx` |
| `role="alert"` nos erros | `GeneratorCard.tsx` |
| `useId()` ligando rótulo e campo | `primitives.tsx` |
| Alvos de toque: principais ≥ 44 px; fichas 40 px; mínimo 24 px | `primitives.tsx` |
| Foco visível | `index.css` — `:focus-visible` com contorno de 2 px |
| `prefers-reduced-motion` | `index.css` |
| `<html lang>` acompanha o idioma | `I18nProvider.tsx` |

Verificado em navegador real: sem erros de console, sem rolagem horizontal em
390 px, e todos os controles alcançáveis por nome acessível.

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [1 — Núcleo criptográfico](./01-nucleo-criptografico.md) | [Documentação](../README.md) | [3 — Idioma, tema e estado](./03-idioma-tema-estado.md) |


## Identidade visual (visual v2, a família do Cestou)

O visual segue o do Cestou v2, "sóbrio com assinatura vibrante": superfícies
neutras e vidro, com a cor viva só no **degradê de assinatura**
`#7C5CFF → #22D3EE → #A3FF12` (120°), nos pontos de ação e nos números que
importam. Os valores vêm do `tokens.ts` do Cestou (branch `design/v2`) e ficam todos
em `index.css`. Títulos em JetBrains Mono 800, texto em Inter, raio de 22 px nos
cartões.

| Token / utilitário | Para quê |
|---|---|
| `bg-signature` | Preenchimento: botão principal, chip selecionado, interruptor ligado, barra de força. Conteúdo sempre `#0A0A12` |
| `text-signature` | Texto em degradê, só em destaques (a palavra "toda vez." do título). No claro usa a versão escurecida, para passar no AA |
| `--color-accent-fg` | Texto e traço em violeta (`#AE9AFF` no escuro, `#5B3EE0` no claro) |
| `--color-accent-2` | Ciano dos dígitos da senha (`#22D3EE` / `#0E7490`) |
| `--color-focus` | Anel de foco em ciano |
| `--color-field-border` | Borda dos campos, 3:1 contra o fundo (WCAG 1.4.11) |
| `surface-card` | Vidro: gradiente branco translúcido, borda de 1 px e brilho no topo. Os diálogos e campos são sólidos |
| `--blob-1..3` | As três manchas de luz do fundo (violeta, ciano e lima), estáticas |

Fundo `#0A0A12` no escuro e `#F4F4F8` no claro. A marca d'água lima fica só na
assinatura do dono do rodapé (manual da marca), e o logo da empresa nunca leva
efeito.

**Ícone.** `public/icons/favicon.svg` é a fonte: tile `#0A0A12`, cadeado em
contorno com o degradê de assinatura e três barras (violeta, ciano, lima) por
dentro, como a cesta do Cestou. O arco é aberto de propósito. `BrandMark`
(`ui/icons.tsx`) repete o desenho. Os PNGs (192, 512, 180 do iOS e o maskable) saem
de `bash scripts/gerar-icones.sh` (requer Inkscape): edite o SVG, nunca os PNGs.

## Instalação como app (PWA)

O manifest (`vite.config.ts`, plugin `VitePWA`) faz o app instalado se comportar
como nativo no Android, no Windows e no Linux (Chrome e Edge):

| Recurso | Efeito |
|---|---|
| `share_target` (GET) | "Compartilhar → DPGen" abre a página com `?title&text&url`. `src/share.ts` extrai só o **hostname** (sem `www.`, mantendo subdomínios) e `GeneratorCard` o põe no campo Serviço. A query é apagada da barra de endereços. Nada é derivado nem guardado |
| `shortcuts` | Pressionar e segurar o ícone: senha padrão, especiais limitados e PIN. São links de receita (`#v=1&…`) sem serviço e sem segredo |
| `handle_links: preferred` + `launch_handler` | Links do próprio app abrem na janela já instalada, em vez de uma aba (Chrome/Edge; outros navegadores ignoram) |
| `orientation: any` | A janela no desktop não fica presa ao modo retrato |

Limites: o iOS não captura links nem oferece o `share_target`, e nenhum PWA
consegue ser provedor de preenchimento automático do sistema.

## Estrutura da página: gerador primeiro, explicação na janela "Sobre"

A página abre com um cabeçalho de uma linha e o gerador. Todo o conteúdo
explicativo (como funciona, segurança, uso na prática, perguntas) fica em
`sections/About.tsx`, uma `<dialog>` nativa com quatro abas, que reaproveita os
componentes de `sections/Sections.tsx`.

- Abre pelo botão **Sobre** da barra (ou por `#sobre`).
- `useAbout` sincroniza a janela com o histórico (`#sobre`): o botão Voltar do
  Android fecha a janela em vez de sair do app, e o link `…/#sobre` já abre nela.
  `#sobre` não é uma receita, então `decodeRecipe` o ignora.
- Esc, o botão de fechar e o clique no fundo passam todos por `hide`.
- A `<dialog>` nativa já dá foco preso e leitura correta por leitores de tela.

## Barra de navegação e rodapé

A **navbar** concentra os links: Sobre, Especificação, Licença MIT e o ícone do
código-fonte. Em telas largas os links ficam na barra; abaixo de 768 px,
Especificação e Licença vão para o menu "Mais" (`<details>`).

O **rodapé** (marca e assinatura à esquerda, versão do app, algoritmo, copyright e offline à direita, centrados na vertical, com o espaço livre no meio; **lado a lado em todas as larguras**, com logo, nome e dados menores no celular) só identifica a autoria: logo oficial da Andrada's Dev
(`public/brand/`, cópias dos SVGs horizontais do manual, sem recolorir; o
`Footer` escolhe `fundo-escuro` ou `fundo-claro` conforme o tema), a assinatura
do dono, a versão e "© 2026 Andrada's Dev". A assinatura segue o manual da marca:
filete lima de 4 px à esquerda, nome discreto (menor que o logo, 14 px) e o cargo
"Dev" em mono maiúsculo de 10 px com `letter-spacing` de 0,12em. A versão vem do `package.json` por `define` no
`vite.config.ts` (`__APP_VERSION__`). A licença do repositório continua MIT.

## Convite para instalar o app

`hooks/useInstall.ts` guarda o evento `beforeinstallprompt` no escopo do módulo
(ele pode disparar antes de o React montar) e detecta o sistema
(`detectPlatform`, testada). `sections/InstallBanner.tsx` mostra o convite no topo
**só no celular** (largura até 767 px ou ponteiro de toque) e só enquanto o app
não está instalado (`display-mode: standalone`, `navigator.standalone`).

| Situação | Botão do convite |
|---|---|
| Chrome/Edge com o diálogo nativo disponível | **Instalar app** abre o diálogo do sistema |
| iOS (Safari), Firefox e demais | **Como instalar** mostra o passo a passo do sistema |

A barra de navegação também ganha um botão **Instalar** quando o diálogo nativo
está disponível. "Agora não" vale só até recarregar: **nada é gravado** (o app
promete "0 bytes" no aparelho, e lembrar a dispensa exigiria `localStorage`), então
o convite volta a cada visita. É a insistência desejada.

## Abertura animada (700 ms)

Mesma linha do tempo do Cestou v2: as três barras do cadeado sobem em sequência
(0–350 ms), o nome "dpgen" e o crédito "por andrada's dev" entram (350–550 ms) e
o conjunto encolhe a 70% e some (550–700 ms).

- **Markup** em `index.html` (`#abertura`), só com atributos SVG: a CSP
  (`style-src 'self'`) barra estilo inline. A **animação** está no fim de
  `src/index.css` (classes `.abertura*`).
- É CSS puro, então aparece no primeiro quadro, antes do JavaScript. Termina por
  tempo (`ard-ab-fundo` deixa a camada invisível) e não segura toque
  (`pointer-events: none`). `main.tsx` só a remove da árvore aos 800 ms.
- Fica sempre sobre `#0A0A12`, a cor do splash do sistema do PWA (`background_color`
  do manifest), para a emenda não aparecer. No Android o sistema mostra primeiro o
  ícone estático e a nossa animação continua dali.
- Com "reduzir movimento" ligado no sistema (`prefers-reduced-motion`), não aparece.
- Roda a cada carregamento completo da página, na web e no PWA. Nada é gravado.
- Para conferir um quadro, abra uma página de teste com o mesmo markup, pause com
  `document.getAnimations()` e defina `currentTime` (o atraso já conta).

## Endurecimentos da auditoria de segurança (2026-12-17)

- **Conferência da mestra sob demanda** (`FingerprintCheck`): o escudo ao lado do
  campo calcula a marca (Argon2id no perfil padrão, no worker), mostra por 10 s e some ao mudar
  a mestra. Não há mais marca durante a digitação.
- **Receita da URL estrita** (`decodeRecipe`): parâmetro presente e inválido recusa a
  receita inteira (nada de ajuste silencioso); `k` só aceita chaves próprias; o link
  que gera senha fraca (curta ou "fast") mostra um aviso (`isWeakRecipe`).
- **Área de transferência** (`useClipboard`): o timer de limpeza vive no módulo, então
  "Limpar tudo" (que desmonta o painel) não o cancela e ainda limpa na hora
  (`clearClipboardNow`).
- **Worker efêmero** (`useDerivation`): é encerrado quando o último pedido termina, e a
  mestra não fica retida na memória dele.
- **Anti-clickjacking** (`public/frame-guard.js`): a CSP em `<meta>` ignora
  `frame-ancestors`; este script, carregado antes do app, apaga a página se ela
  estiver dentro de um quadro e mostra só um link para abrir numa aba.
- **Entropia exata** (`entropyBits`): por inclusão–exclusão, em vez da fórmula otimista.

## Força da senha (medidor de entropia)

Para não carregar a tela principal de informação, o medidor **não fica mais no cartão
do gerador**. Ele vive numa janela aberta pelo botão **Força** da navbar
(`sections/Strength.tsx`, hash `#forca`, ligada ao histórico como o "Sobre" por
`hooks/useHashDialog.ts`; as duas janelas usam o `ui/Modal.tsx`).

- **Aviso após gerar** (`StrengthToast`): quando uma senha é gerada aparece, por 8 s,
  "Sua senha é **Forte**" e, abaixo, "104 bits · a mestra também conta", com o botão **Ver detalhes** (o aviso pausa ao passar o mouse ou focar). Recebe só
  o formato usado (`describeStrength(policy)`), **nunca a senha**.
- **Janela Força** (`StrengthDialog` → `generator/EntropyMeter.tsx`): calculada para o
  formato escolhido no gerador naquele momento (o `GeneratorCard` avisa o formato por
  `onPolicyChange`). Mostra a barra de 0 a 128 bits com marcas em 60, 80 e 110 (com
  `role="meter"`), os bits, o **tempo médio de ataque** (`crackTime`, em
  `crypto/strength.ts`: 2^(bits−1) tentativas a 1 trilhão por segundo, dito na tela como
  hipótese), uma **dica** quando a força é menor que "Forte" (`minLengthFor`) e o adendo
  **"O que é entropia?"**, já aberto: o que é um bit, quantos bits cada caractere soma
  (`bitsPerExtraChar`), como ler a escala e **o que a entropia não diz** (mede a senha
  gerada, não a mestra; não protege de phishing nem de site que guarda senha mal; a
  estimativa é comparação, não garantia).
- O medidor só é montado com a janela aberta, então o adendo reabre expandido.

A conta é a de `entropyBits` (exata, por inclusão–exclusão).

**Navbar no celular.** Para caber o botão Força, o GitHub e o "Instalar app" passam para
o menu "Mais" abaixo de `sm`.


## Computação quântica na interface

- **Janela Força:** uma linha logo abaixo do tempo de ataque mostra a força "contra um
  atacante quântico ideal (Grover)", que é `quantumBits(bits) = bits / 2`
  (`crypto/strength.ts`). Na explicação "O que é entropia?" há a seção **"E os
  computadores quânticos?"**, com o porquê de na prática ser bem menos grave.
- **Sobre → Perguntas:** "O DPGen resiste a computadores quânticos?".
- **Sobre → Na prática:** a dica "Precisa durar décadas?" recomenda o formato Longa.
- O raciocínio completo e as exposições fora do DPGen (TLS, assinaturas) estão em
  `SECURITY.md`, seção "Computação quântica".
