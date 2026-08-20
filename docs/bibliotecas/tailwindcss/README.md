# Tailwind CSS

> **O que é:** o sistema de estilos — cores, espaçamentos, tipografia, tema claro
> e escuro.
> **Onde aparece:** [`src/index.css`](../../../src/index.css) e as classes em
> todos os componentes
> **Versão:** `tailwindcss@4.3.3` + `@tailwindcss/vite` (dependências de
> desenvolvimento — o resultado é CSS puro)

---

## 1. Para uma criança

Imagine uma caixa de lápis de cor onde cada lápis tem um nome curtinho e sempre a
mesma cor: o `bg-surface` é sempre o cinza do cartão, o `text-fg` é sempre a cor
da letra.

Em vez de escrever "pinte esta caixa de cinza claro número 246, com cantos
redondos de 12 pixels e sombra suave", você escreve `bg-surface rounded-xl
shadow-card`.

O melhor: quando alguém trocar o tema para escuro, todos os lápis mudam de cor
sozinhos. Você não precisa repintar nada.

---

## 2. A ideia: classes utilitárias

CSS tradicional separa estrutura (HTML) de aparência (arquivo `.css`), ligando os
dois por nomes de classe inventados:

```html
<div class="cartao-gerador">…</div>
```
```css
.cartao-gerador { background: #fff; border-radius: 12px; padding: 24px; }
```

Tailwind aplica os estilos direto:

```html
<div class="bg-surface rounded-xl p-6">…</div>
```

Parece pior à primeira vista — e o debate é antigo. Os ganhos concretos:

**Não existe nome para inventar.** Nomear é um dos problemas difíceis da
programação, e nomes de classe CSS envelhecem mal (`.cartao-azul` que virou
verde).

**Não existe CSS morto.** O Tailwind gera só as classes efetivamente usadas. Ao
apagar um componente, o CSS dele desaparece junto — automaticamente. Folhas de
estilo tradicionais acumulam regras órfãs que ninguém ousa remover.

**Alterações são locais.** Mexer numa classe utilitária afeta só aquele elemento.
Mexer numa classe CSS compartilhada pode quebrar telas que você nem sabia que
existiam.

**O CSS final é pequeno.** 34 KB, 7 KB comprimido, para a página inteira.

---

## 3. Tailwind v4: configuração em CSS

A versão 4 abandonou o `tailwind.config.js`. A configuração vive no próprio CSS:

```css
@import 'tailwindcss';

@theme {
  --color-bg: #f6f7fb;
  --color-surface: #ffffff;
  --color-fg: #10141c;
  --color-accent: #6d28d9;
  --radius-card: 1.25rem;
  --font-mono: 'JetBrains Mono Variable', ui-monospace, monospace;
}
```

Cada token dentro de `@theme` gera as classes correspondentes: `--color-bg` cria
`bg-bg`, `text-bg`, `border-bg`; `--radius-card` cria `rounded-card`.

Um arquivo a menos, e os tokens viram **variáveis CSS reais**, acessíveis em
tempo de execução — o que é exatamente o que o esquema de temas usa.

---

## 4. Tema claro e escuro sem piscar

Este é o ponto tecnicamente mais interessante do arquivo de estilos.

O DPGen **não guarda nada** — nem a preferência de tema. Então o tema precisa
funcionar corretamente já na primeira pintura, sem JavaScript.

A solução são três blocos, em ordem crescente de especificidade:

```css
/* 1. Valores claros, o padrão */
@theme { --color-bg: #f6f7fb; … }

/* 2. Escuro se o sistema pedir, a menos que o usuário tenha forçado claro */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) { --color-bg: #0b0f14; … }
}

/* 3. Escolha explícita vence em qualquer direção */
:root[data-theme='dark'] { --color-bg: #0b0f14; … }
```

O resultado:

| Situação | Resultado |
|---|---|
| Sistema claro, sem escolha | claro |
| Sistema escuro, sem escolha | escuro — **sem piscar**, decidido pelo CSS |
| Sistema escuro, usuário escolheu claro | claro (bloco 2 é anulado pelo `:not`) |
| Sistema claro, usuário escolheu escuro | escuro (bloco 3, mais específico) |

O JavaScript só entra para o botão de troca, e apenas adiciona ou remove o
atributo `data-theme` no `<html>`:

```ts
// src/hooks/useTheme.ts
if (!overridden) document.documentElement.removeAttribute('data-theme')
else document.documentElement.setAttribute('data-theme', theme)
```

Sem esse cuidado, a página abriria em claro e escureceria depois que o JavaScript
carregasse — o desagradável "flash de tema errado".

Como os componentes usam apenas tokens semânticos (`bg-surface`, `text-fg-muted`),
**nenhum deles precisa saber que existe tema escuro**. Não há uma única classe
`dark:` no projeto.

---

## 5. Utilitários próprios

```css
@utility surface-card {
  background-color: color-mix(in oklab, var(--color-surface) 88%, transparent);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  backdrop-filter: blur(12px);
}
```

`surface-card` aparece em dezenas de lugares — cartões do hero, do gerador, das
seções. Definido uma vez, muda em todos.

`color-mix(in oklab, …)` mistura cores no espaço **OKLab**, que é
perceptualmente uniforme: uma mistura 50/50 parece de fato o meio do caminho para
o olho humano, o que não acontece em sRGB.

---

## 6. Mobile-first, na prática

Os modificadores do Tailwind (`sm:`, `md:`, `lg:`) são `min-width`. A classe sem
prefixo vale para telas pequenas; os prefixos **adicionam** regras conforme a tela
cresce.

Isso obriga a projetar primeiro para o celular:

```tsx
<div className="grid gap-4 sm:grid-cols-2">     {/* 1 coluna, 2 a partir de 640px */}
```

Um exemplo real do projeto — o botão "Gerar senha" fica fixo no rodapé da tela no
celular, e volta ao fluxo normal no desktop:

```tsx
className="sticky bottom-0 … sm:static sm:border-t-0 sm:bg-transparent"
```

No celular o polegar sempre alcança o botão enquanto o formulário rola. No
desktop o cartão inteiro cabe na tela, e uma barra fixa só cobriria campos.

Outro detalhe que veio da revisão em tela real:

```css
input, select, textarea, summary { scroll-margin-block: 6rem; }
```

Sem isso, o teclado virtual do celular cobre o campo em foco.

---

## 7. Uma armadilha que apareceu no projeto

Durante a revisão em 390 px, a página ganhou 95 px de rolagem horizontal. A causa:

```tsx
<div className="grid …">
  <div className="flex flex-col gap-2">      {/* faltava min-w-0 */}
    <div className="overflow-x-auto">…</div>  {/* régua de chips rolável */}
```

Itens de grid e flex têm `min-width: auto` por padrão, o que os impede de encolher
abaixo do conteúdo. A régua de chips roláveis esticava a coluna inteira, e a
coluna esticava a página.

```tsx
<div className="flex min-w-0 flex-col gap-2">
```

É a causa mais comum de rolagem horizontal indesejada em layouts modernos, e vale
conhecer.

---

## 8. Por que Tailwind

| Alternativa | Por que não |
|---|---|
| **CSS puro** | Totalmente viável aqui. Perderia-se a eliminação automática de CSS morto e a disciplina de tokens — que é o que faz o tema funcionar sem `dark:` espalhado |
| **CSS Modules** | Resolve o escopo, mas não traz sistema de design nem tokens |
| **styled-components / Emotion** | CSS-in-JS aumenta o bundle **de produção** e adiciona trabalho em tempo de execução. Tailwind desaparece no build |
| **Bootstrap / Material UI** | Trazem componentes prontos com estética própria. O DPGen queria identidade própria e superfície mínima |

O ponto decisivo: **Tailwind não existe no site publicado**. O que vai para o ar é
CSS puro, 7 KB comprimido. É uma dependência de desenvolvimento, não de produção —
distinção que importa numa ferramenta de segurança.

---

## 9. Movimento e acessibilidade

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

Quem configurou o sistema para reduzir animações — por enxaqueca vestibular,
epilepsia fotossensível ou simples preferência — não recebe nenhuma. A barra de
progresso indeterminada da derivação para de pulsar.

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [Vite](../vite/) | [Documentação](../../README.md) | [vite-plugin-pwa](../vite-plugin-pwa/) |
