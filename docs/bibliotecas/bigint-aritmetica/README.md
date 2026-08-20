# BigInt — aritmética de precisão arbitrária

> **O que é:** a matemática que transforma 128 bytes aleatórios numa senha
> legível, sem introduzir viés.
> **Onde aparece:** [`src/crypto/render.ts`](../../../src/crypto/render.ts)
> **De onde vem:** `BigInt`, tipo primitivo do JavaScript desde 2020 (ES2020).
> **Zero dependências instaladas.**

---

## 1. Para uma criança

Imagine que você tem um **cofrinho cheio de moedas de 1 centavo** — tantas que
ninguém consegue contar. E você precisa trocar tudo por outros tipos de moeda.

A troca funciona assim: você pega o monte todo e divide em grupos de 90. O que
**sobra** (0 a 89) você troca por uma figurinha. O monte que **restou** você
divide de novo por 90, e a sobra vira outra figurinha. E de novo, e de novo.

No fim você tem um punhado de figurinhas — e cada figurinha é uma letra da sua
senha!

```
monte gigante ÷ 90  →  sobra 42  →  figurinha nº 42 = "q"
monte que restou ÷ 90  →  sobra 7  →  figurinha nº 7 = "H"
monte que restou ÷ 90  →  sobra 88  →  figurinha nº 88 = "}"
...
```

É exatamente assim que se troca dinheiro de um país por outro, ou que se escreve
um número em outra base. E é assim que o DPGen escreve sua senha.

### O detalhe que faz toda a diferença

O monte precisa ser **muito, muito maior** do que o necessário. Se o monte
acabasse quase no fim, as últimas figurinhas sairiam "torta" — algumas
apareceriam mais que outras.

O DPGen usa um monte de **1024 bits** para gastar só uns 436. Sobra tanto que a
diferença é literalmente menor que a chance de você adivinhar um átomo específico
do universo inteiro. A seção 6 faz essa conta.

---

## 2. O problema

O [Argon2id](../hash-wasm/) entrega **128 bytes** que, para todos os efeitos
práticos, são aleatórios. Precisamos transformá-los numa senha que:

1. tenha exatamente o comprimento pedido (por exemplo, 16 caracteres);
2. use apenas o alfabeto escolhido (por exemplo, 90 caracteres);
3. contenha **ao menos um** caractere de cada classe exigida (uma minúscula, uma
   maiúscula, um dígito, um símbolo — muitos sites recusam senhas sem isso);
4. seja **totalmente determinística** — os mesmos bytes sempre dão a mesma senha,
   em qualquer plataforma;
5. não introduza **viés** — nenhum caractere pode ser mais provável que outro.

Os requisitos 3 e 5 puxam em direções opostas, e é aí que mora a dificuldade.

### A solução ingênua e por que ela falha

```
para cada byte:  caractere = alfabeto[ byte % 90 ]
```

Isso viola o requisito 5. Um byte vale de 0 a 255, e `256 = 2×90 + 76`. Então:

- os índices 0 a 75 aparecem **três vezes** (por exemplo, 0, 90, 180)
- os índices 76 a 89 aparecem **duas vezes** (por exemplo, 76, 166)

Os primeiros 76 caracteres do alfabeto ficam **1,5 vez mais prováveis** que os
outros 14. Isso é **viés de módulo**, e num gerador de senhas é um defeito real:
reduz a entropia efetiva e dá ao atacante uma ordem de tentativas melhor que a
aleatória.

---

## 3. Por que `BigInt` e não `Number`

O JavaScript comum representa números como ponto flutuante de 64 bits
(IEEE 754). Isso dá **53 bits** de mantissa — inteiros exatos só até
`Number.MAX_SAFE_INTEGER = 2⁵³ − 1 ≈ 9 × 10¹⁵`.

Precisamos de **1024 bits**. Com `Number`, o cálculo silenciosamente perderia
precisão e produziria senhas erradas — sem nenhum erro, sem nenhum aviso.

`BigInt` é o tipo de inteiro de **precisão arbitrária** do JavaScript, padronizado
no ES2020. Ele cresce conforme necessário, limitado só pela memória.

```js
2n ** 1024n          // funciona, exato
Number(2 ** 1024)    // Infinity
```

O sufixo `n` marca literais BigInt. Os dois tipos **não se misturam** — somar um
`BigInt` com um `Number` lança `TypeError`. Essa rigidez é intencional e, aqui,
bem-vinda: ela transforma um bug silencioso de precisão num erro imediato.

**Custo:** as operações são O(n²) no tamanho dos números, com implementação
escolar. Para 1024 bits e ~68 divisões, o tempo total é da ordem de
**microssegundos** — irrelevante diante dos ~300 ms do Argon2id.

---

## 4. O algoritmo

### 4.1 Bytes para inteiro

```ts
export function bytesToBigInt(bytes: Uint8Array): bigint {
  let n = 0n
  for (const byte of bytes) n = (n << 8n) | BigInt(byte)
  return n
}
```

Isso lê os bytes como um número na **base 256**, big-endian (o primeiro byte é o
mais significativo). Com 128 bytes:

```
n = Σ(i=0..127) b_i · 256^(127−i)          n ∈ [0, 2¹⁰²⁴)
```

O deslocamento `<< 8n` é multiplicação por 256; o `| BigInt(byte)` soma o próximo
dígito. É a regra de Horner.

### 4.2 A extração

```ts
function take(n: bigint, modulus: number): [bigint, number] {
  const m = BigInt(modulus)
  return [n / m, Number(n % m)]     // [quociente, resto]
}
```

Cada chamada devolve um índice (o resto) e o número reduzido (o quociente). Isso é
**conversão para base mista** (*mixed radix*): em vez de todos os dígitos na
mesma base, cada posição pode ter a sua.

É o mesmo mecanismo de converter segundos em "dias, horas, minutos, segundos" —
bases 60, 60, 24 — mas com bases criptográficas.

### 4.3 Os três estágios

```ts
export function renderPassword(key: Uint8Array, policy: Policy): string {
  const { full, required } = charsetsFor(policy)
  let n = bytesToBigInt(key)

  // Estágio 1 — corpo da senha, sobre o alfabeto completo
  const chars: string[] = []
  const bulk = policy.length - required.length
  for (let i = 0; i < bulk; i += 1) {
    const [rest, idx] = take(n, full.length)
    n = rest
    chars.push(full[idx]!)
  }

  // Estágio 2 — um caractere garantido de cada classe exigida
  const mandatory: string[] = []
  for (const set of required) {
    const [rest, idx] = take(n, set.length)
    n = rest
    mandatory.push(set[idx]!)
  }

  // Estágio 3 — inserção em posições também derivadas
  for (const c of mandatory) {
    const [rest, pos] = take(n, chars.length + 1)
    n = rest
    chars.splice(pos, 0, c)
  }

  return chars.join('')
}
```

**Estágio 1** produz `L − k` caracteres livres, onde `L` é o comprimento e `k` o
número de classes exigidas.

**Estágio 2** garante o requisito 3: um caractere de cada classe.

**Estágio 3** é o que impede um padrão explorável. Sem ele, os `k` caracteres
obrigatórios ficariam sempre **no fim** da senha, e todo atacante saberia disso:
as senhas de 16 caracteres do DPGen teriam sempre um símbolo na posição 16, uma
maiúscula na 15, e assim por diante. Uma redução gigantesca do espaço de busca.

---

## 5. Para quem estuda matemática: a inserção é uniforme

Uma pergunta natural sobre o estágio 3: inserir um a um, em posições uniformes
num arranjo que cresce, produz uma distribuição **uniforme** sobre os arranjos
finais? Ou algumas configurações são mais prováveis?

**Proposição.** Sim, é uniforme. E a demonstração é uma bijeção limpa.

**Demonstração.** Seja `L` o comprimento final e `k` o número de caracteres
obrigatórios, com corpo de tamanho `bulk = L − k`.

*Contagem dos arranjos finais.* Um arranjo é determinado por: quais `k` das `L`
posições recebem caracteres obrigatórios, e qual obrigatório vai em qual. Como os
`k` caracteres são distinguíveis:

```
#arranjos = C(L, k) · k! = L! / (L−k)! = P(L, k)
```

*Contagem das sequências de inserção.* O primeiro obrigatório entra num arranjo
de `bulk` elementos, logo há `bulk + 1` posições possíveis. O segundo entra num
de `bulk + 1`, logo `bulk + 2` posições. E assim por diante:

```
#sequências = (bulk+1)(bulk+2)···(bulk+k)
            = (L−k+1)(L−k+2)···(L)
            = L! / (L−k)! = P(L, k)
```

*A correspondência é bijetiva.* Os dois conjuntos têm a mesma cardinalidade, e o
mapa é injetivo: dado um arranjo final, recupera-se a sequência de inserção
desfazendo o processo — remove-se o último obrigatório inserido (sabemos a ordem
de inserção, e os caracteres são distinguíveis por classe), anotando sua posição
atual como `p_k`; depois o penúltimo, e assim por diante. A recuperação é única.

Sendo uma bijeção, e sendo os índices `p₁,…,p_k` uniformes e independentes, cada
arranjo final tem probabilidade exatamente `1/P(L,k)`. ∎

Ou seja: o estágio 3 é uma amostragem uniforme sobre todas as colocações
possíveis dos caracteres obrigatórios. É a mesma estrutura do embaralhamento de
Fisher–Yates, lida ao contrário.

---

## 6. Para quem estuda matemática: o viés de módulo

Agora a pergunta central. Os índices extraídos por divisões sucessivas são
**realmente** uniformes?

**Resposta curta:** não exatamente — mas o desvio é da ordem de 2⁻⁵⁹⁰.

### 6.1 Formalização

Seja `N = 2¹⁰²⁴` e `n` uniforme em `{0, 1, …, N−1}`. Extraímos `k` dígitos com
módulos `m₁, …, m_k`, e definimos `M = ∏ mᵢ`.

**Observação-chave:** a tupla de dígitos `(d₁,…,d_k)` é exatamente a
representação em base mista de `n mod M`. Logo, a distribuição da tupla é a
distribuição de `n mod M`.

Escreva a divisão euclidiana `N = qM + s`, com `0 ≤ s < M`. Para cada resíduo
`r ∈ {0,…,M−1}`:

```
#{ n < N : n ≡ r (mod M) } = q + 1   se r < s
                           = q       se r ≥ s
```

Portanto `s` resíduos têm probabilidade `(q+1)/N` e `M − s` têm `q/N`, enquanto o
uniforme daria `1/M`.

### 6.2 A distância de variação total

```
d_TV = ½ Σ_r | P(r) − 1/M |
```

Calculando os dois desvios, com `1/M = (qM + s)/(NM)`:

```
(q+1)/N − 1/M = [(q+1)M − qM − s] / (NM) = (M − s) / (NM)
q/N     − 1/M = [qM − qM − s]     / (NM) = −s / (NM)
```

Logo:

```
d_TV = ½ [ s · (M−s)/(NM) + (M−s) · s/(NM) ]
     = s(M − s) / (NM)
```

O produto `s(M−s)` é máximo em `s = M/2`, onde vale `M²/4`. Assim:

```
        M
d_TV ≤ ───
       4N
```

### 6.3 Aplicando ao pior caso do DPGen

O pior caso é a senha mais longa sobre o maior alfabeto: `L = 64`, conjunto
estendido, quatro classes exigidas.

```
alfabeto completo:  26 + 26 + 10 + 33 = 95 caracteres
corpo:              64 − 4 = 60 extrações de módulo 95
obrigatórios:       módulos 26, 26, 10, 33
inserções:          módulos 61, 62, 63, 64
```

Em bits:

```
log₂(95⁶⁰)            = 60 × 6,5699  = 394,19
log₂(26·26·10·33)     = log₂(223 080) =  17,77
log₂(61·62·63·64)     = log₂(15 249 024) = 23,86
──────────────────────────────────────────────
log₂ M                                 = 435,82 bits
```

Portanto:

```
d_TV ≤ M/(4N) = 2^435,82 / 2^1026 = 2^−590,2
```

### 6.4 O que 2⁻⁵⁹⁰ significa

Números para calibrar a intuição:

| Grandeza | Ordem |
|---|---|
| Átomos no universo observável | ~2²⁶⁵ |
| Hashes computados pelo Bitcoin em toda a sua história | ~2⁹³ |
| Chance de acertar uma chave AES-256 num palpite | 2⁻²⁵⁶ |
| **Viés da renderização do DPGen** | **2⁻⁵⁹⁰** |

O desvio é irrelevante em qualquer sentido concebível. Ele é, na prática, um
artefato da definição — não uma propriedade observável.

### 6.5 Por que 128 bytes e não 64

Repetindo o cálculo com `T = 64` bytes, isto é, `N = 2⁵¹²`:

```
d_TV ≤ 2^435,82 / 2^514 = 2^−78,2
```

Ainda desprezível na prática. Mas 2⁻⁷⁸ é uma margem **finita**, e a diferença
custa exatamente 64 bytes de memória — nada. Com 128 bytes, mesmo que uma versão
futura do formato aumentasse muito o comprimento máximo ou o alfabeto, a margem
continuaria absurda.

Trata-se de escolher a folga pelo preço de zero.

### 6.6 A alternativa descartada: amostragem por rejeição

O método canônico para eliminar viés **completamente** é a rejeição:

```
faça:
  x = próximos bits
enquanto x ≥ ⌊2^b / m⌋ · m
devolva x mod m
```

Isso dá uniformidade **exata**, não aproximada. Foi descartado por um motivo
específico: **o consumo de entropia passa a ser variável**.

Numa função que precisa ser determinística e reimplementável, isso é um problema
sério. Duas implementações que consumam bits em ordens ligeiramente diferentes, ou
que tratem o esgotamento do material de forma diferente, produziriam senhas
diferentes. E o pior caso não tem cota superior: o laço pode, em princípio,
esgotar os 1024 bits.

A divisão sucessiva consome uma quantidade **fixa e previsível** de entropia, é
trivial de reimplementar em qualquer linguagem com inteiros grandes, e o viés
resultante é 2⁻⁵⁹⁰. A troca é obviamente favorável.

---

## 7. Entropia da senha gerada — uma nota honesta

A interface mostra "104 bits de entropia" para o formato padrão. Isso vem de:

```
H_formato = L · log₂(|alfabeto|) = 16 · log₂(90) = 103,87 bits
```

| Formato | Conta | Entropia |
|---|---|---|
| Compatível (12, sem símbolos, sem ambíguos) | 12 · log₂(56) | 69,7 bits |
| **Padrão** (16, alfabeto de 90) | 16 · log₂(90) | **103,9 bits** |
| Longa (32, alfabeto de 90) | 32 · log₂(90) | 207,7 bits |
| Só letras (20 minúsculas) | 20 · log₂(26) | 94,0 bits |
| PIN (6 dígitos) | 6 · log₂(10) | 19,9 bits |

**Mas essa não é a entropia real da sua senha.** O valor exibido supõe que os
bytes de entrada são genuinamente aleatórios. Eles não são: são a saída
determinística do Argon2id aplicado à sua senha-mestra.

A entropia verdadeira é:

```
H_real = min( H_formato , H_senha-mestra )
```

Se sua senha-mestra tem 40 bits de entropia, sua senha de 16 caracteres tem
**40 bits**, não 104. O formato só define um teto.

Isso não torna o indicador inútil — ele responde corretamente à pergunta "este
formato é forte o suficiente?", que é uma decisão real do usuário. Mas a pergunta
"minha senha é forte?" depende sobretudo da mestra, e nenhum medidor na tela pode
respondê-la, porque o DPGen não conhece — e não quer conhecer — a qualidade da
sua mestra.

É por isso que a documentação de segurança lista **"senha-mestra fraca"** como o
primeiro item da lista do que o sistema **não** protege.

---

## 8. Determinismo entre plataformas

Um detalhe que só aparece quando se tenta reimplementar o algoritmo: por que
usar inteiros grandes em vez de aritmética de 64 bits?

Porque **`BigInt` tem semântica exata e idêntica em toda parte**. Divisão inteira,
resto, deslocamento — tudo definido sem ambiguidade, sem overflow, sem
dependência de arquitetura, sem sinal implícito.

Ponto flutuante teria comportamento sutilmente diferente conforme a plataforma.
Inteiros de 64 bits precisariam de tratamento manual de overflow e de convenções
de sinal. Qualquer divergência produziria senhas diferentes — o pior tipo de bug
para este projeto, porque seria silencioso.

Isso é verificado na prática: a implementação em TypeScript (navegador) e a
[implementação de referência em Node](../node-crypto-argon2/) usam `BigInt` e
produzem resultados **byte a byte idênticos**, comprovado a cada `npm test`.

---

## 9. Para ir mais fundo

- **Knuth, D. — *The Art of Computer Programming*, vol. 2, §4.3** — aritmética de
  precisão múltipla e conversão de base, a referência clássica.
- **Lemire, D. — "Fast Random Integer Generation in an Interval"** (2019), sobre
  viés de módulo e como evitá-lo com custo baixo.
- **Especificação do BigInt (TC39):**
  https://tc39.es/ecma262/#sec-bigint-objects
- **Fisher–Yates / Knuth shuffle** — a estrutura dual da inserção da seção 5.

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [HMAC](../webcrypto-hmac/) | [Documentação](../../README.md) | [node:crypto](../node-crypto-argon2/) |
