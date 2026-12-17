# 3 — Idioma, tema e estado

Os arquivos em [`src/hooks/`](../../src/hooks/) e
[`src/i18n/`](../../src/i18n/) ligam a interface ao núcleo criptográfico e ao
navegador.

Um tema atravessa todos eles: **nada é gravado**. Idioma, tema e resultado vivem
apenas enquanto a aba estiver aberta.

---

## `useDerivation` — o ciclo do worker

**133 linhas · [ver arquivo](../../src/hooks/useDerivation.ts)**

Gerencia o Web Worker que executa o Argon2id.

### Criação sob demanda

```ts
const ensureWorker = useCallback((): Worker => {
  if (workerRef.current) return workerRef.current
  const worker = new Worker(new URL('../crypto/worker.ts', import.meta.url), {
    type: 'module',
    name: 'dpgen-kdf',
  })
  …
})
```

O worker só nasce na **primeira** geração. Quem chegou na página apenas para ler
o texto nunca paga o custo de carregar e compilar o WebAssembly do Argon2id.

### Descarte de respostas obsoletas

```ts
const requestId = useRef(0)

worker.onmessage = (event) => {
  const response = event.data
  if (response.id !== requestId.current) return    // resposta obsoleta
  …
}
```

Cada pedido recebe um número. Se o usuário clicar duas vezes, ou mudar um
parâmetro e gerar de novo antes da primeira derivação terminar, a resposta antiga
chega **depois** — e seria exibida como se fosse a atual.

Sem esse cuidado, a tela poderia mostrar a senha de `github.com` enquanto o
formulário exibe `banco.com.br`. O usuário copiaria a senha errada, sem qualquer
sinal de que algo deu errado.

### Worker que falhou não é reaproveitado

```ts
worker.onerror = (event) => {
  setError({ kind: 'wasm', message: event.message || 'worker error' })
  setStatus('error')
  disposeWorker()      // o próximo pedido cria outro
}
```

Um worker que estourou pode estar com o módulo WebAssembly em estado
inconsistente. Recriar é barato; confiar num estado desconhecido para gerar uma
senha, não.

### `reset()` leva o segredo junto

```ts
const reset = useCallback(() => {
  requestId.current += 1
  setStatus('idle'); setResult(null); setError(null)
  disposeWorker()                      // encerra a thread e libera sua memória
}, [disposeWorker])
```

`worker.terminate()` encerra a linha de execução e libera a memória dela — onde
estavam a senha-mestra e os 128 bytes derivados. É a forma mais completa de
apagamento disponível em JavaScript, e é por isso que "Limpar tudo" chama
`reset()`.

---

## `useClipboard` — cópia com autodestruição

**83 linhas · [ver arquivo](../../src/hooks/useClipboard.ts)**

O cabeçalho explica o problema:

> Deixar uma senha parada na área de transferência é um vazamento silencioso:
> qualquer app, site com permissão de colar ou histórico de clipboard do sistema
> pode lê-la depois.

```ts
export const CLIPBOARD_TTL_MS = 30_000

clearTimer.current = setTimeout(() => {
  navigator.clipboard.readText()
    .then((current) => {
      if (current === lastCopied.current) return navigator.clipboard.writeText('')
      return undefined                       // o usuário copiou outra coisa
    })
    .catch(() => navigator.clipboard.writeText('').catch(() => undefined))
}, CLIPBOARD_TTL_MS)
```

Primeiro tenta **ler** a área de transferência para confirmar que o conteúdo
ainda é a senha — se o usuário copiou outra coisa nesses 30 segundos, não se
apaga o trabalho dele. Se a leitura for negada (o Firefox nega por padrão),
sobrescreve às cegas, que é o comportamento de Bitwarden e LastPass.

### Honestidade na interface

A limpeza é **melhor-esforço**. Vários navegadores só permitem escrever na área
de transferência durante um gesto do usuário, e o histórico de clipboard do
sistema operacional pode já ter guardado o valor.

Por isso o texto na tela diz:

> "Tentamos limpar a área de transferência em 30 segundos — nem todo navegador
> permite."

E não "a área de transferência é limpa automaticamente". A diferença entre *tentar*
e *garantir* importa quando o assunto é uma senha.

---

## `useTheme` — claro e escuro sem gravar nada

**56 linhas · [ver arquivo](../../src/hooks/useTheme.ts)**

```ts
let state = { theme, overridden: false }          // estado DO MÓDULO, compartilhado
function apply(next) {
  state = next
  if (next.overridden) document.documentElement.setAttribute('data-theme', next.theme)
  else document.documentElement.removeAttribute('data-theme')   // volta a seguir o sistema
  listeners.forEach((listener) => listener())
}
// useTheme() lê o estado com useSyncExternalStore: a barra e o rodapé veem a MESMA escolha
```

O JavaScript **não decide** o tema inicial — quem decide é o CSS, com
`prefers-color-scheme`. Isso elimina o "flash de tema errado": a página já pinta
correta na primeira renderização, sem esperar o JavaScript carregar. O mecanismo
está em [Tailwind §4](../bibliotecas/tailwindcss/#4-tema-claro-e-escuro-sem-piscar).

Enquanto o usuário não escolher manualmente, o tema **acompanha o sistema em tempo
real**:

```ts
const query = window.matchMedia('(prefers-color-scheme: dark)')
query.addEventListener('change', onChange)
```

Se o celular alterna para o modo escuro ao anoitecer, a página acompanha sem
recarregar.

**Consequência da política de não gravar nada:** a escolha manual vale só para a
sessão. Recarregou, volta ao tema do sistema. É o preço coerente de não usar
`localStorage` — e não abrir exceção "só para o tema" mantém a promessa
verificável: uma busca por `localStorage` no código não encontra nada.

---

## `i18n/` — dois idiomas verificados pelo compilador

**pt.ts (343) · en.ts (338) · I18nProvider.tsx (66)**

### O dicionário como objeto tipado

```ts
// pt.ts — a fonte de verdade
export const pt = { hero: { titleLead: 'A mesma senha,', … }, … }
export type Dictionary = typeof pt

// en.ts — precisa satisfazer exatamente a mesma forma
export const en: Dictionary = { hero: { titleLead: 'The same password,', … }, … }
```

Acrescentar uma chave em português sem traduzir **quebra o build**. É tradução
verificada por compilador em vez de por revisão manual.

### Sem função de busca

```tsx
const { t } = useI18n()
<h1>{t.hero.titleLead}</h1>
```

`t` **é** o dicionário. Não há `t('hero.titleLead')` com string a ser resolvida em
tempo de execução — o editor completa os nomes, e uma chave inexistente é erro de
compilação.

Valores que dependem de números usam funções:

```ts
entropy: (bits: number) => `${Math.round(bits)} bits de entropia`,
elapsed: (ms: number) => `derivada em ${(ms / 1000).toFixed(1)} s`,
```

Cada idioma controla a própria construção da frase — importante porque a ordem
das palavras muda entre línguas.

### Detecção e troca

```ts
function detectLocale(): Locale {
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language]
  for (const language of languages) {
    if (language.toLowerCase().startsWith('pt')) return 'pt'
    if (language.toLowerCase().startsWith('en')) return 'en'
  }
  return 'pt'
}
```

Percorre a lista de preferências do navegador na ordem. Alguém com
`['es', 'en', 'pt']` recebe inglês — a primeira das duas línguas disponíveis que
ele de fato prefere.

```ts
useEffect(() => { document.documentElement.lang = t.htmlLang }, [t.htmlLang])
```

Atualizar `<html lang>` faz o leitor de tela trocar de voz e o navegador aplicar
as regras corretas de hifenização.

Como o idioma não é gravado, ele também volta ao padrão do navegador a cada
recarregamento.

---

## Onde cada dado vive

| Dado | Onde fica | Sobrevive ao recarregamento? |
|---|---|---|
| Senha-mestra | `useState` + memória do worker | **Não** |
| Serviço, login, versão, formato | `useState` | Não — a menos que estejam na URL |
| Senha gerada | `useState` | **Não** |
| Idioma | `useState` | Não — redetectado |
| Tema | estado de módulo (`useSyncExternalStore`) + atributo no `<html>` | Não — volta ao sistema |
| Receita | fragmento da URL, se o usuário copiou o link | Sim, se ele usar o link |
| Arquivos do site | cache do service worker | Sim — é o que permite usar offline |

A última linha é a única persistência do projeto, e ela guarda **o programa**,
não os dados. Ver [vite-plugin-pwa §5](../bibliotecas/vite-plugin-pwa/#5-o-que-a-pwa-não-guarda).

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [2 — Interface](./02-interface.md) | [Documentação](../README.md) | [4 — Testes, build e deploy](./04-testes-build-deploy.md) |
