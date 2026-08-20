# TypeScript

> **O que é:** JavaScript com verificação de tipos — pega uma classe inteira de
> erros antes de o programa rodar.
> **Onde aparece:** [`tsconfig.json`](../../../tsconfig.json) e todos os arquivos
> `.ts` / `.tsx`
> **Versão:** `typescript@5.9.3` (dependência de desenvolvimento)

---

## 1. Para uma criança

Imagine uma caixa de brinquedos onde cada peça só encaixa num buraco do formato
certo: a estrela no buraco de estrela, o círculo no de círculo.

JavaScript é uma caixa **sem** formatos: você enfia qualquer peça em qualquer
buraco. Às vezes funciona, às vezes o brinquedo quebra — e você só descobre
quando vai brincar.

TypeScript põe os formatos de volta. Se você tentar enfiar a peça errada, ele
avisa **na hora de montar**, não na hora de brincar.

---

## 2. Por que isso importa num gerador de senhas

Num site comum, um erro de tipo dá um botão quebrado. Aqui, daria **uma senha
errada** — silenciosamente.

Exemplo concreto do risco:

```ts
// Se `counter` chegasse como string "2" em vez do número 2:
String(counter)   // "2" nos dois casos → mesma senha, sem erro aparente

// Mas se chegasse como "02":
String("02")      // "02" ≠ "2" → salt diferente → SENHA DIFERENTE
```

Um bug desses não trava nada. Ele simplesmente faz o usuário perder o acesso à
conta, sem nenhuma pista do motivo. A tipagem elimina a categoria.

---

## 3. Os tipos que carregam o contrato

O tipo `Policy` é a definição executável do que é um formato de senha:

```ts
export interface Policy {
  length: number
  lower: boolean
  upper: boolean
  digits: boolean
  symbols: boolean
  symbolSet: SymbolSet          // 'safe' | 'extended' — não uma string qualquer
  excludeAmbiguous: boolean
}
```

`SymbolSet` é um **tipo de união literal**: só os dois valores existem. Escrever
`symbolSet: 'seguro'` não compila. Sem isso, um erro de digitação viraria um salt
diferente e um conjunto de senhas irrecuperáveis.

O mesmo vale para `CostProfileId` (`'fast' | 'balanced' | 'high'`) e `PresetId`.

### 3.1 O dicionário de idiomas se verifica sozinho

```ts
// src/i18n/pt.ts
export type Dictionary = typeof pt

// src/i18n/en.ts
export const en: Dictionary = { … }
```

O português é a fonte de verdade; o inglês precisa satisfazer **exatamente** a
mesma forma. Acrescentar uma chave em português sem traduzir **quebra o build**.

É tradução verificada por compilador em vez de por revisão manual — e custou uma
linha.

---

## 4. As opções escolhidas

```jsonc
{
  "strict": true,
  "noUnusedLocals": true,
  "noUnusedParameters": true,
  "noFallthroughCasesInSwitch": true,
  "noUncheckedIndexedAccess": true,
  "isolatedModules": true,
  "verbatimModuleSyntax": true
}
```

A mais relevante para este projeto é **`noUncheckedIndexedAccess`**. Ela faz o
TypeScript admitir que acessar um índice de array **pode** devolver
`undefined`:

```ts
const chars = full[idx]        // tipo: string | undefined
chars.push(full[idx]!)         // o "!" é uma afirmação explícita
```

Isso força quem escreve a **provar para si mesmo** que o índice está no
intervalo. Em `render.ts` o `!` aparece exatamente onde `take()` já garante
matematicamente que `idx < |conjunto|`. O tipo obriga a tornar essa garantia
consciente em vez de tácita.

**`noUnusedLocals`** pegou código morto durante o desenvolvimento — por exemplo,
uma constante importada que deixou de ser usada quando uma linha redundante da
interface foi removida.

---

## 5. O que TypeScript **não** faz

Vale ser preciso, porque a confiança excessiva em tipos é um risco próprio.

TypeScript **desaparece na compilação**. Não existe verificação em tempo de
execução: os tipos são apagados e sobra JavaScript puro.

Isso significa que dados vindos de **fora** do programa — a URL da receita, por
exemplo — não são validados pelos tipos. Precisam de validação explícita:

```ts
// src/crypto/recipe.ts — não confia no tipo, confere o valor
function clampInt(raw: string | null, min: number, max: number, fallback: number) {
  const value = Number.parseInt(raw ?? '', 10)
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}
```

E os limites do algoritmo são checados em tempo de execução, não por tipos:

```ts
export function assertValidPolicy(policy: Policy): void {
  if (!Number.isInteger(policy.length) || policy.length < MIN_LENGTH || …) {
    throw new RangeError(…)
  }
}
```

A regra que o projeto segue: **tipos para o que é interno, validação para o que
vem de fora.**

---

## 6. Onde ele entra no fluxo

```bash
npm run build     # = tsc --noEmit && vite build
```

O `tsc --noEmit` **só verifica** — não gera arquivos. Quem transforma TypeScript
em JavaScript é o [Vite](../vite/), que apaga os tipos sem verificá-los (por
velocidade).

A separação é intencional: a verificação roda uma vez, no build e no CI; a
transformação roda a cada tecla, no desenvolvimento. Se a verificação falhar, o
build para antes de empacotar qualquer coisa.

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [Vitest](../vitest/) | [Documentação](../../README.md) | [React](../react/) |
