# Vitest

> **O que é:** o programa que executa os testes automáticos.
> **Onde aparece:** [`vitest.config.ts`](../../../vitest.config.ts) e
> [`src/crypto/__tests__/`](../../../src/crypto/__tests__/)
> **Versão:** `vitest@4.1.11` (dependência de desenvolvimento — não vai para o
> site publicado)

---

## 1. Para uma criança

Sabe quando a professora corrige a lição de casa? Ela tem um gabarito e confere
resposta por resposta.

O Vitest é o corretor de lição do programa. Existe uma lista de perguntas com as
respostas certas, e toda vez que alguém mexe no código, o Vitest refaz a lista
inteira. Se uma resposta sair errada, ele avisa antes de o programa ir para o ar.

No DPGen são **40 perguntas**, e todas precisam acertar.

---

## 2. O que os testes cobrem

Os testes ficam em onze arquivos (101 testes), cada um com uma responsabilidade:

| Arquivo | O que protege |
|---|---|
| [`vectors.test.ts`](../../../src/crypto/__tests__/vectors.test.ts) | **Reprodutibilidade**: o app produz exatamente as senhas dos 17 vetores de referência |
| [`paridade.test.ts`](../../../src/crypto/__tests__/paridade.test.ts) | **Duas implementações, uma resposta**: fuzz diferencial app × referência, com erros simétricos |
| [`render.test.ts`](../../../src/crypto/__tests__/render.test.ts) | **Conformidade**: comprimento certo, alfabeto certo, ao menos um caractere de cada classe, entropia exata |
| [`salt.test.ts`](../../../src/crypto/__tests__/salt.test.ts) | **Normalização e injetividade**: campos diferentes nunca colidem; símbolos desligados não mudam o salt |
| [`recipe.test.ts`](../../../src/crypto/__tests__/recipe.test.ts) | **Link**: a receita nunca carrega o segredo e valores inválidos recusam o link inteiro |
| [`fingerprint.test.ts`](../../../src/crypto/__tests__/fingerprint.test.ts) | **Conferência da mestra**: derivada com Argon2id, sem oráculo barato |
| [`strength.test.ts`](../../../src/crypto/__tests__/strength.test.ts) | **Força**: faixas, tempo de ataque, dicas |
| [`classify.test.ts`](../../../src/crypto/__tests__/classify.test.ts) | **Erros**: falta de memória do WASM não vira "entrada inválida" |
| [`manifest.test.ts`](../../../src/__tests__/manifest.test.ts), [`share.test.ts`](../../../src/__tests__/share.test.ts), [`useInstall.test.ts`](../../../src/hooks/__tests__/useInstall.test.ts) | **PWA**: atalhos, compartilhamento e detecção do sistema |

### 2.1 O teste mais importante

```ts
// vectors.test.ts
it.each(cases)('%s', async (_name, testCase) => {
  const password = await generatePassword(testCase.input)
  expect(password).toBe(testCase.expected)
  expect(satisfiesPolicy(password, testCase.input.policy)).toBe(true)
})
```

Este teste compara a implementação do aplicativo (Argon2id em WebAssembly) com os
vetores gerados pela [implementação de referência](../node-crypto-argon2/)
(Argon2id nativo do Node). É a verificação cruzada entre implementações
independentes.

O comentário no topo do arquivo é uma instrução para o futuro:

> Se ele quebrar, o algoritmo mudou e todas as senhas já em uso deixaram de ser
> reproduzíveis. Ajustar os vetores para "passar" é exatamente o erro que este
> arquivo existe para impedir.

### 2.2 Testes que verificam propriedades, não exemplos

Alguns testes não conferem um valor específico, e sim uma **propriedade** que
deve valer sempre. Exemplo:

```ts
it('insere os caracteres obrigatórios em posições variadas, não só no fim', () => {
  const positions = new Set<number>()
  for (let seed = 0; seed < 100; seed += 1) {
    const password = renderPassword(fakeKey(seed), policy)
    positions.add([...password].findIndex((c) => /[0-9]/.test(c)))
  }
  expect(positions.size).toBeGreaterThan(3)
})
```

Se o estágio de inserção fosse removido, os dígitos cairiam sempre na mesma
posição e este teste falharia — mesmo sem nenhum valor esperado codificado.

Há também um teste de sanidade estatística que verifica que nenhum caractere do
alfabeto domina a saída ao longo de 200 senhas.

### 2.3 A chave falsa

Os testes de `render.test.ts` **não** chamam o Argon2id. Eles usam um gerador
determinístico barato:

```ts
function fakeKey(seed: number): Uint8Array {
  const key = new Uint8Array(HASH_LENGTH)
  let state = seed >>> 0
  for (let i = 0; i < key.length; i += 1) {
    state = (state * 1664525 + 1013904223) >>> 0    // congruencial linear
    key[i] = (state >>> 24) & 0xff
  }
  return key
}
```

Isso é deliberado. A renderização é uma função pura de bytes → senha; ela não
precisa saber de onde vieram os bytes. Separar as duas coisas deixa a suíte
rápida (rodar 300 vezes o Argon2id levaria minutos) e isola a causa quando algo
quebra.

O congruencial linear é um gerador **péssimo** para criptografia e perfeito para
testes: reprodutível, rápido e com estatística boa o bastante para exercitar a
distribuição.

---

## 3. Por que Vitest

| Alternativa | Por que não |
|---|---|
| **Jest** | O padrão histórico, mas precisa de transpilação configurada à parte para TypeScript e módulos ES. Mais peças móveis |
| **node:test** | Nativo do Node, sem dependência — atraente. Mas não entende a resolução de módulos do Vite, o que exigiria duplicar configuração |
| **Vitest** | Reaproveita **a mesma configuração do Vite** que constrói o site |

O último ponto é o decisivo, e não é sobre conveniência: é sobre **validade do
teste**. Se o empacotador e o executor de testes resolvessem módulos de formas
diferentes, o código testado poderia não ser exatamente o código publicado. Com
Vitest, é.

---

## 4. Configuração

```ts
// vitest.config.ts
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    testTimeout: 30_000,   // Argon2id com 64 MiB é lento de propósito
  },
})
```

**`environment: 'node'`** — sem DOM simulado. Os testes cobrem só o núcleo
criptográfico, que é JavaScript puro. Não há teste de componente de interface
aqui; a interface foi verificada em navegador real (ver
[testes, build e deploy](../../codigo/04-testes-build-deploy.md)).

**`testTimeout: 30_000`** — o padrão do Vitest é 5 segundos. Dez execuções de
Argon2id a ~300 ms cada, mais a compilação do WASM, ultrapassam isso com folga. O
teste é lento porque o algoritmo é lento de propósito.

---

## 5. Como rodar

```bash
npm test              # roda uma vez
npm run test:watch    # reexecuta a cada alteração de arquivo
npm run vectors       # confere só a implementação de referência
```

Saída esperada:

```
 Test Files  4 passed (4)
      Tests  40 passed (40)
```

No CI, `npm run vectors` e `npm test` rodam **antes** do build e do deploy. Um
build que quebre a reprodutibilidade das senhas não chega ao ar — deixar o deploy
falhar é o comportamento correto.

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [node:crypto](../node-crypto-argon2/) | [Documentação](../../README.md) | [TypeScript](../typescript/) |
