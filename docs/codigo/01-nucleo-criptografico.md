# 1 — Núcleo criptográfico

Os arquivos em [`src/crypto/`](../../src/crypto/) são os únicos que participam do
cálculo da senha. Os cinco do caminho principal — `spec`, `salt`, `derive`,
`render` e `fingerprint` — somam 580 linhas; com a receita e o worker, o
diretório inteiro tem 746. Nenhum deles sabe que existe uma tela.

---

## `spec.ts` — o contrato imutável

**185 linhas · [ver arquivo](../../src/crypto/spec.ts)**

Este arquivo é uma lista de constantes. É também o arquivo mais perigoso do
projeto, e o cabeçalho dele avisa:

> **ATENÇÃO:** tudo neste arquivo faz parte do contrato de reprodutibilidade.
> Mudar qualquer valor aqui muda TODAS as senhas já geradas. Evoluir o algoritmo
> é uma decisão do dono do projeto e quebra toda senha existente: foi assim que o
> `dpgen:v1` virou o `dpgen:v2` (2026-12-17), e o v1 foi descartado.

### O que ele define

```ts
export const ALGO_VERSION = 'dpgen:v2'      // entra no salt
export const HASH_LENGTH = 128               // bytes pedidos ao Argon2id

export const LOWER  = 'abcdefghijklmnopqrstuvwxyz'
export const UPPER  = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
export const DIGITS = '0123456789'
export const SYMBOLS_SAFE = '!#$%&()*+,-./:;<=>?@[]^_{|}~'
export const SYMBOLS_EXTRA = '"\'`\\ '
export const SYMBOLS_LIMITED = '!#$&?@'
export const AMBIGUOUS = 'O0oIl1|'
```

**Por que três conjuntos de símbolos.** O "limitado" (`! # $ & ? @`, só seis) existe
para sites que aceitam pouquíssimos especiais — antes era preciso gerar a senha e
trocar um símbolo à mão. Ele é um valor **novo** de `symbolSet` (`limited`): como o
rótulo da política entra no salt, nenhuma senha já gerada com `safe` ou `extended`
muda. O "seguro" (28 caracteres) evita aspas,
crase, barra invertida e espaço — os caracteres que formulários mal escritos
rejeitam ou escapam de forma inconsistente. O "estendido" acrescenta esses cinco,
para quem quer entropia máxima e sabe que o site aguenta.

**Por que os ambíguos.** `O 0 o I l 1 |` são os caracteres que se confundem ao
**ler** ou **ditar** uma senha. A opção existe para quando a senha vai ser
digitada num teclado de TV ou lida em voz alta ao telefone.

### Os perfis de custo

```ts
export const COST_PROFILES = {
  fast:     { memorySize:  32 * 1024, iterations: 2, parallelism: 1 },
  balanced: { memorySize:  64 * 1024, iterations: 3, parallelism: 1 },
  high:     { memorySize: 256 * 1024, iterations: 4, parallelism: 1 },
}
```

O comentário acima explica a consequência mais importante:

> O perfil de custo altera a saída do Argon2id, logo faz parte da "receita": a
> mesma senha-mestra com perfis diferentes gera senhas diferentes.

Fundamentação dos valores em
[Argon2id §6.4](../bibliotecas/hash-wasm/#64-escolha-dos-parâmetros-no-dpgen).

### Os formatos prontos

```ts
export const PRESETS = {
  compat:    { length: 12, …, symbols: false, excludeAmbiguous: true },
  standard:  { length: 16, …, symbols: true },
  long:      { length: 32, …, symbols: true },
  pin:       { length:  6, …, digits: true, /* só dígitos */ },
  lowercase: { length: 20, …, /* só minúsculas */ },
}
```

Há também `matchPreset()`, que faz o caminho inverso: dada uma política, descobre
se ela equivale a algum formato pronto. É o que faz a interface destacar o chip
certo, ou mostrar "Personalizado".

---

## `salt.ts` — normalizar e montar o salt

**183 linhas · [ver arquivo](../../src/crypto/salt.ts)**

### As duas normalizações, e por que são diferentes

```ts
export function normalizeSecret(master: string): string {
  return master.normalize('NFKC')                              // só Unicode
}

export function normalizeField(value: string): string {
  return value.normalize('NFKC').trim().toLowerCase()          // agressiva
}
```

Serviço e login passam por `trim()` e `toLowerCase()` porque `"  GitHub.COM "` e
`"github.com"` **devem** gerar a mesma senha — um espaço extra colado sem querer
não pode custar o acesso à conta.

A senha-mestra **não** passa. Espaços nas pontas e maiúsculas fazem parte do
segredo que o usuário escolheu. Normalizá-la reduziria a entropia dela.

**O que é NFKC.** Unicode permite escrever o mesmo caractere de formas
diferentes: "ç" pode ser um único ponto de código, ou "c" seguido de uma cedilha
combinante. Visualmente idênticos, bytes diferentes — logo, senhas diferentes.
NFKC converte tudo para uma forma canônica única. Sem isso, copiar e colar a
mesma senha de dois lugares diferentes poderia dar resultados distintos.

### A pré-imagem do salt

```ts
const fields = [
  ALGO_VERSION,              // "dpgen:v2"
  normalizeService(service), // "github.com" (sem ponto final, domínio em punycode)
  normalizeField(login),     // "roni"
  String(counter),           // "1"
  policyTag(policy),         // "16|1111|safe|0"
].map((field) => encoder.encode(field))
// cada campo entra como "<tamanho em bytes>:<bytes>"
// → 8:dpgen:v210:github.com4:roni1:114:16|1111|safe|0
```

O **prefixo de tamanho** é o que impede colisões entre campos: nenhum caractere
dentro de um campo pode ser confundido com a fronteira do seguinte. O v1 usava um
separador fixo (`\x1f`) e `service="a␟b", login="c"` colidia com
`service="a", login="b␟c"` (achado A1 da auditoria de segurança de 2026-12-17).
Texto Unicode malformado (surrogate solto) é **recusado**, não convertido em U+FFFD,
e serviço/login têm no máximo 512 caracteres. O raciocínio geral de colisões por
concatenação está em [SHA-256 §4](../bibliotecas/webcrypto-sha256/#4-a-armadilha-da-concatenação).

### O `policyTag`

```ts
export function policyTag(policy: Policy): string {
  const flags = [policy.lower, policy.upper, policy.digits, policy.symbols]
    .map((on) => (on ? '1' : '0')).join('')
  return [String(policy.length), flags, policy.symbolSet,
          policy.excludeAmbiguous ? '1' : '0'].join('|')
}
```

A política padrão vira `16|1111|safe|0`. Ela entra no salt de propósito, com um
custo real para o usuário — o raciocínio completo está em
[SHA-256 §5](../bibliotecas/webcrypto-sha256/#5-por-que-o-formato-entra-no-salt).

### As validações

```ts
export function assertValidCounter(counter: number): void { … }
export function assertValidPolicy(policy: Policy): void { … }
```

Elas lançam erro em vez de "consertar" o valor. Um comprimento inválido tem que
parar a derivação, não produzir uma senha aproximada — que o usuário guardaria
sem saber que ela é irreprodutível.

---

## `derive.ts` — a orquestração

**123 linhas · [ver arquivo](../../src/crypto/derive.ts)**

É a função pública do núcleo:

```ts
export async function generatePassword(input: DerivationInput): Promise<string> {
  const salt = await buildSalt(service, login, counter, policy)
  const key  = await deriveKey(master, salt, cost)
  try {
    return renderPassword(key, policy)
  } finally {
    key.fill(0)     // limpeza best-effort
  }
}
```

### O `key.fill(0)`

Sobrescreve com zeros os 128 bytes derivados assim que a senha é montada. O
comentário no código é honesto sobre o alcance disso:

```ts
key.fill(0) // limpeza best-effort; não há garantia contra cópias do GC
```

O coletor de lixo do JavaScript pode ter movido esse buffer na memória, deixando
cópias que o programa não alcança. Em JavaScript não existe apagamento garantido.
Zerar é melhor que não zerar, e não é a mesma coisa que apagar. Mais em
[ciclo de vida dos dados](../ciclo-de-vida-dos-dados.md#8-o-que-não-se-consegue-apagar).

### Erros com causa legível

```ts
export class DerivationError extends Error {
  readonly kind: 'memory' | 'wasm' | 'input' | 'unknown'
}
```

A função `classify()` traduz exceções técnicas em categorias que a interface sabe
explicar. Quando o perfil "Alto" (256 MiB) estoura o limite de WebAssembly de um
celular, o usuário lê:

> "Seu navegador não conseguiu reservar a memória do perfil escolhido. Tente o
> perfil Equilibrado ou Rápido — lembrando que isso muda a senha gerada."

**Nunca há fallback automático.** Cair silenciosamente para um perfil mais barato
geraria uma senha diferente, e o usuário só descobriria depois — talvez muito
depois.

---

## `render.ts` — bytes viram senha

**161 linhas · [ver arquivo](../../src/crypto/render.ts)**

Três estágios: corpo da senha, caracteres obrigatórios, inserção em posições
derivadas. O algoritmo completo e a matemática estão em
[BigInt §4 e §5](../bibliotecas/bigint-aritmetica/#4-o-algoritmo).

Vale destacar duas funções auxiliares.

**`charsetsFor()`** monta o alfabeto e detecta configurações impossíveis:

```ts
if (set.length === 0)
  throw new RangeError('a exclusão de caracteres ambíguos esvaziou um dos conjuntos')
if (policy.length < required.length)
  throw new RangeError(`comprimento ${policy.length} é curto demais para
                        ${required.length} classes obrigatórias`)
```

**`satisfiesPolicy()`** confere o resultado: comprimento certo, todos os
caracteres dentro do alfabeto, ao menos um de cada classe. Usada nos testes e
disponível como verificação de sanidade.

---

## `fingerprint.ts` — os três símbolos (conferência sob demanda)

**[ver arquivo](../../src/crypto/fingerprint.ts)**

Deriva três pares (forma, cor) dos seis primeiros bytes de um **Argon2id no perfil
padrão, com sal próprio** (`fingerprintBytes` em `derive.ts`, executado no worker). A parte pura
(rótulo, paleta e `glyphsFromBytes`) fica aqui, sem `hash-wasm`, para o botão não
puxar o WASM para o bundle principal.

Na versão anterior a marca era um HMAC rápido recalculado a cada tecla, e a auditoria
de segurança mostrou que isso permitia recuperar a mestra caractere a caractere a
partir de um vídeo da digitação. Agora ela só aparece quando a pessoa toca no
escudo, some em 10 s (ou ao mudar a mestra) e custa o mesmo que testar um palpite de senha no perfil padrão (64 MiB, 3
passagens). Ainda são 24 bits visíveis da mestra completa: não fotografe nem
compartilhe.

---

## `recipe.ts` — a URL de parâmetros

**155 linhas · [ver arquivo](../../src/crypto/recipe.ts)**

Como o DPGen não grava nada, o usuário teria que decorar comprimento, versão e
conjunto de símbolos. A "receita" resolve isso codificando os parâmetros
**não-secretos** no fragmento da URL:

```
https://andradasdev.github.io/dpgen/#v=1&s=github.com&u=roni&c=1&n=16&f=1111&y=safe&x=0&k=balanced
```

Três decisões de projeto:

**Formato legível, não codificado.** `URLSearchParams` em vez de base64. Qualquer
pessoa lê a URL e vê exatamente o que está ali — o que é auditável, e o que
importa quando a alegação é "não tem segredo aqui".

**No fragmento (`#`), não na query (`?`).** O fragmento **não é enviado ao
servidor** em nenhuma requisição HTTP. Mesmo que houvesse um servidor, ele não
veria a receita.

**Não existe campo para o segredo.** O tipo `Recipe` não tem `master`. Um teste
guarda essa intenção contra o futuro:

```ts
it('nunca inclui a senha-mestra', () => {
  expect(encodeRecipe(recipe)).not.toContain('master')
  expect(Object.keys(recipe)).not.toContain('master')
})
```

**A leitura é estrita.** `decodeRecipe` devolve `null` para qualquer coisa irreconhecível e
**recusa a receita inteira** se um parâmetro presente for inválido (fora de faixa, com zeros à
esquerda, repetido, com texto inválido): nada é "corrigido" em silêncio. Um fragmento corrompido,
ou uma âncora comum como `#faq`, nunca derruba a página:

```ts
decodeRecipe('#v=1&s=x&n=999&c=-5&k=inexistente')   // → null (receita recusada)
decodeRecipe('#v=1&s=x.com&n=16&c=3')               // → { service: 'x.com', counter: 3, … }
```

E o aviso na interface é explícito: o link não carrega o segredo, mas **revela
quais serviços você usa**, e o histórico do navegador costuma sincronizar na
nuvem.

---

## `worker.ts` e `worker-protocol.ts` — fora da thread principal

**38 + 22 linhas**

O Argon2id ocupa a CPU por centenas de milissegundos. Na thread principal, isso
congelaria a página inteira — o navegador chegaria a sugerir "fechar esta aba".

O worker é uma linha de execução separada:

```ts
ctx.onmessage = async (event: MessageEvent<DeriveRequest>) => {
  const { id, input } = event.data
  const startedAt = performance.now()
  try {
    const password = await generatePassword(input)
    ctx.postMessage({ id, ok: true, password,
                      elapsedMs: Math.round(performance.now() - startedAt) })
  } catch (error) {
    ctx.postMessage({ id, ok: false, kind: …, message: … })
  }
}
```

O comentário do arquivo registra um benefício além do desempenho:

> Efeito colateral bem-vindo: a senha-mestra vive na memória deste worker, que é
> descartado assim que o app termina.

O `id` em cada mensagem existe para descartar respostas obsoletas — se o usuário
clicar duas vezes, a resposta do primeiro pedido não pode sobrescrever a do
segundo. A gestão disso está em
[useDerivation](./03-idioma-tema-estado.md#usederivation--o-ciclo-do-worker).

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [Mapa do código](./README.md) | [Documentação](../README.md) | [2 — Interface](./02-interface.md) |
