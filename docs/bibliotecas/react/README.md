# React

> **O que é:** a biblioteca que desenha a interface e a mantém sincronizada com o
> que o usuário digitou.
> **Onde aparece:** todo o [`src/components/`](../../../src/components/),
> [`src/App.tsx`](../../../src/App.tsx)
> **Versão:** `react@19.2.8` + `react-dom@19.2.8` — **as únicas dependências de
> produção além do `hash-wasm`**

---

## 1. Para uma criança

Imagine um quadro branco mágico. Você não apaga e redesenha as coisas na mão: você
escreve num papelzinho **como o quadro deveria estar**, e o quadro se ajusta
sozinho — mudando só o que precisou mudar.

Se você escrever "o botão diz 'Gerando…'", o quadro troca só o texto do botão. Não
redesenha a página inteira.

React é esse quadro. Você descreve **como as coisas deveriam parecer** para cada
situação, e ele cuida de mexer na tela.

---

## 2. A ideia central: interface como função do estado

A programação tradicional de interfaces é uma sequência de instruções: "pegue o
botão, mude o texto, desabilite-o, mostre a barra de progresso".

React inverte. Você escreve uma **função** que, dado o estado atual, devolve a
aparência:

```tsx
<Button disabled={status === 'working'}>
  {status === 'working' ? t.gen.working : t.gen.submit}
</Button>
```

Não há instrução para "mudar o texto". Há uma **descrição** de qual texto
corresponde a qual estado. Quando `status` muda, React recalcula e ajusta a tela.

O ganho é que estados impossíveis ficam difíceis de criar. No modelo imperativo é
fácil esquecer de reabilitar um botão em algum caminho de erro; no declarativo, o
botão está desabilitado **se e somente se** `status === 'working'`.

---

## 3. Como o DPGen usa

### 3.1 Estado nos componentes

```tsx
// src/components/generator/GeneratorCard.tsx
const [master, setMaster] = useState('')
const [service, setService] = useState('')
const [policy, setPolicy] = useState<Policy>(DEFAULT_POLICY)
```

`useState` guarda um valor **em memória, enquanto a aba estiver aberta**. É onde a
senha-mestra vive — e o fato de ser memória volátil, e não armazenamento, é
central para a promessa do projeto. Ver
[ciclo de vida dos dados](../../ciclo-de-vida-dos-dados.md).

### 3.2 Contexto para o que é global

Idioma precisa ser acessível em qualquer componente. Passar de mão em mão por
dezenas de níveis seria insuportável, então usa-se **Context**:

```tsx
// src/i18n/I18nProvider.tsx
<I18nContext.Provider value={{ locale, t, setLocale, toggleLocale }}>
  {children}
</I18nContext.Provider>

// em qualquer componente, por mais fundo que esteja:
const { t } = useI18n()
```

### 3.3 Efeitos para o mundo exterior

`useEffect` sincroniza com coisas que não são React — o DOM global, timers,
eventos do navegador:

```tsx
// Aplica uma receita vinda da URL, e continua ouvindo mudanças de fragmento
useEffect(() => {
  function applyFromHash() { … }
  applyFromHash()
  window.addEventListener('hashchange', applyFromHash)
  return () => window.removeEventListener('hashchange', applyFromHash)
}, [])
```

A função devolvida é a **limpeza**. React a chama quando o componente sai da tela,
o que evita vazamento de ouvintes de evento e de timers. Esse padrão aparece
também em `useClipboard` (cancelar os timers de limpeza) e `useDerivation`
(encerrar o Web Worker).

### 3.4 Ganhos de acessibilidade quase de graça

```tsx
const id = useId()
<label htmlFor={id}>…</label>
<input id={id} aria-describedby={`${id}-hint`} />
```

`useId` gera identificadores únicos e estáveis. Sem isso, associar rótulo a campo
em componentes reutilizáveis exigiria inventar um esquema de nomes — e um
identificador duplicado quebra silenciosamente o leitor de tela.

---

## 4. Por que React (e por que quase não usar React)

Este projeto é uma página só, com um formulário. A pergunta é legítima: por que
uma biblioteca de 250 KB?

**O argumento contra:** JavaScript puro faria isso. Menos código, menos
dependências, menos superfície de ataque — e superfície de ataque importa numa
ferramenta de segurança.

**O argumento a favor, que prevaleceu:** o formulário tem mais estado do que
parece. Senha-mestra, serviço, login, versão, política com sete campos, perfil de
custo, visibilidade da senha, visibilidade da impressão digital, painel avançado
aberto ou fechado, estado da derivação, resultado, erro, detecção de resultado
obsoleto, idioma, tema. São mais de vinte peças de estado que interagem.

Em JavaScript puro isso vira manipulação manual do DOM, e é exatamente onde
aparecem bugs de sincronização — o tipo de bug que, aqui, faria a interface
mostrar uma senha que não corresponde aos parâmetros na tela.

O detector de resultado obsoleto ilustra bem:

```tsx
const stale = result !== null && derivedSignature.current !== signature(input)
```

Uma linha, declarativa: "o resultado está velho se os parâmetros de agora não são
os que o geraram". No modelo imperativo, seria preciso lembrar de chamar uma
função de invalidação em cada um dos vinte pontos onde algum parâmetro muda —
esquecer um significaria mostrar uma senha errada como se fosse a certa.

### 4.1 O custo, medido

| Recurso | Tamanho |
|---|---|
| JavaScript total (React + app + Argon2id WASM) | 254 KB → **81 KB** com gzip |
| CSS | 34 KB → 7 KB com gzip |

Para comparação, uma única imagem de banner costuma passar disso. E como o site é
uma PWA, tudo isso é baixado **uma vez** e depois servido do cache local.

### 4.2 O que o React **não** toca

Vale registrar a fronteira. O React cuida **apenas da interface**. O núcleo
criptográfico — [`src/crypto/`](../../../src/crypto/) — é TypeScript puro, sem
uma linha de React, testável isoladamente e reimplementável em qualquer
linguagem.

Essa separação é a razão de a [implementação de referência em Node](../node-crypto-argon2/)
poder existir em 350 linhas.

---

## 5. React 19: o que mudou aqui

O projeto usa recursos do React 19 que simplificaram o código:

**`ref` como propriedade comum.** Antes era preciso envolver o componente em
`forwardRef`. Agora:

```tsx
interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>       // basta declarar
}
```

**`<Context.Provider>` simplificado** e melhorias no tratamento de erros de
hidratação — irrelevantes aqui, já que a página não usa renderização no servidor.

---

## 6. Modo estrito

```tsx
// src/main.tsx
<StrictMode>
  <App />
</StrictMode>
```

Em desenvolvimento, o `StrictMode` monta cada componente **duas vezes** e executa
os efeitos duas vezes, de propósito. É desconfortável e é o ponto: efeitos que não
limpam corretamente atrás de si falham de forma visível.

Foi o que garantiu que o Web Worker da derivação fosse encerrado corretamente e
que os ouvintes de `hashchange` não se acumulassem. Em produção, o modo estrito
não faz nada.

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [TypeScript](../typescript/) | [Documentação](../../README.md) | [Vite](../vite/) |
