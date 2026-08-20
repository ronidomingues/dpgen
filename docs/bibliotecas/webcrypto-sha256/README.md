# WebCrypto — SHA-256

> **O que é:** a função que comprime "github.com + roni + versão 1 + formato" num
> bloco fixo de 32 bytes — o *salt*.
> **Onde aparece:** [`src/crypto/salt.ts`](../../../src/crypto/salt.ts)
> **De onde vem:** `crypto.subtle.digest('SHA-256', …)` — API nativa do
> navegador. **Zero dependências instaladas.**

---

## 1. Para uma criança

Sabe a impressão digital do seu dedo? Ela é pequenininha, cabe num quadradinho de
papel — mas **não existe outra pessoa no mundo com a mesma**.

O SHA-256 faz impressões digitais de **textos**. Você dá a ele um texto de
qualquer tamanho — uma palavra, um livro inteiro, um filme — e ele devolve sempre
o mesmo tanto de números: 32 números, nem mais nem menos.

As regras são:

1. **O mesmo texto sempre dá a mesma impressão digital.**
2. **Textos diferentes dão impressões diferentes.** Mudar uma vírgula muda tudo.
3. **Não dá para voltar.** Da impressão digital, ninguém descobre o texto.

Repare na diferença para o liquidificador do [Argon2id](../hash-wasm/): aquele é
**devagar de propósito**. Este é **rápido de propósito** — e tudo bem, porque
aqui não estamos escondendo nenhum segredo.

### Por que rápido é aceitável aqui

O SHA-256 do DPGen mistura só informação **pública**: o nome do site, seu login,
o número da versão e o formato da senha. Nada disso é secreto — um atacante que
saiba que você tem conta no GitHub não descobriu nada.

O segredo (a senha-mestra) só entra depois, no Argon2id. **Cada peça no lugar
certo.**

---

## 2. O que o SHA-256 promete

Formalmente, uma função de hash criptográfico `H` deve satisfazer três
propriedades. Sendo `n` = 256 bits o tamanho da saída:

| Propriedade | Enunciado | Custo do melhor ataque |
|---|---|---|
| **Resistência à pré-imagem** | Dado `y`, achar `x` com `H(x) = y` | 2ⁿ = 2²⁵⁶ |
| **Resistência à segunda pré-imagem** | Dado `x`, achar `x' ≠ x` com `H(x') = H(x)` | 2ⁿ = 2²⁵⁶ |
| **Resistência a colisão** | Achar **qualquer** par `x ≠ x'` com `H(x) = H(x')` | 2ⁿ/² = 2¹²⁸ |

O expoente pela metade na terceira linha é o **paradoxo do aniversário**: numa
sala com 23 pessoas, a chance de duas fazerem aniversário no mesmo dia já passa
de 50%, embora o ano tenha 365 dias. O mesmo efeito combinatório vale para
hashes — achar *qualquer* colisão é muito mais fácil que achar uma colisão com um
alvo específico.

2¹²⁸ continua fora de alcance. Para comparação, estima-se que o Bitcoin tenha
computado ~2⁹³ hashes em toda a sua história.

**A propriedade que o DPGen realmente precisa é a resistência a colisão.** Se
dois serviços diferentes produzissem o mesmo salt, eles gerariam a **mesma
senha** — e um vazamento no site A entregaria a senha do site B. É exatamente o
que o método existe para evitar.

---

## 3. Para quem programa: como se usa

O SHA-256 não vem de biblioteca alguma. Ele está **dentro do navegador**, na API
Web Crypto:

```ts
const bytes = new TextEncoder().encode(texto)          // string → Uint8Array
const digest = await crypto.subtle.digest('SHA-256', bytes)
const salt = new Uint8Array(digest)                    // 32 bytes
```

Três consequências práticas de ser nativo:

- **Nada para instalar, nada para auditar.** O código é do navegador, escrito em
  C/Rust, revisado por milhares de olhos e otimizado com instruções de hardware
  (`SHA-NI` em CPUs Intel/AMD modernas).
- **É assíncrono** (`await`). A API foi desenhada assim para permitir
  implementações que descarregam o trabalho em hardware dedicado.
- **Só existe em contexto seguro** (`https://` ou `localhost`). Em `http://`
  comum, `crypto.subtle` é `undefined`. O GitHub Pages serve por HTTPS, então
  está resolvido.

### 3.1 A construção do salt no DPGen

```ts
// src/crypto/salt.ts
const parts = [
  ALGO_VERSION,            // "dpgen:v1"
  normalizeField(service), // "github.com"
  normalizeField(login),   // "roni"
  String(counter),         // "1"
  policyTag(policy),       // "16|1111|safe|0"
]
return new TextEncoder().encode(parts.join(FIELD_SEPARATOR))  // 0x1F entre campos
```

Cada decisão aqui tem um motivo, e as próximas seções explicam as duas mais
importantes.

---

## 4. A armadilha da concatenação

Este é o erro clássico, e vale entender bem.

Suponha que juntássemos os campos sem separador:

```
service = "ab", login = "c"   →  "abc"
service = "a",  login = "bc"  →  "abc"     ← mesmo texto!
```

Duas contas **diferentes** produziriam o **mesmo salt**, logo a **mesma senha**.
E o SHA-256 não teria culpa nenhuma: ele recebeu a mesma entrada, devolveu a
mesma saída, corretamente.

O problema não é a função de hash — é a **codificação ambígua** da entrada.

### A solução

O DPGen separa os campos com `U+001F` (*Unit Separator*), um caractere de
controle ASCII que existe desde 1963 exatamente para isso e que **nunca** aparece
num domínio ou num e-mail digitado por gente:

```
"dpgen:v1" ␟ "github.com" ␟ "roni" ␟ "1" ␟ "16|1111|safe|0"
```

Agora a decomposição é única: dado o texto final, existe **exatamente uma** forma
de dividi-lo em campos. Isso se chama **codificação injetiva** — a garantia
formal de que campos diferentes nunca colidem.

Há um teste dedicado a isso em
[`salt.test.ts`](../../../src/crypto/__tests__/salt.test.ts):

```ts
it('não confunde campos vizinhos (sem ambiguidade de concatenação)', () => {
  const a = saltPreimage('ab', 'c', 1, PRESETS.standard)
  const b = saltPreimage('a', 'bc', 1, PRESETS.standard)
  expect(hex(a)).not.toBe(hex(b))
})
```

> **Nota:** uma alternativa formalmente ainda mais robusta seria prefixar cada
> campo com seu comprimento (`LE32(|campo|) ‖ campo`), como o próprio Argon2 faz
> ao montar H₀. O separador funciona aqui porque `normalizeField` garante que
> `0x1F` não pode aparecer nos campos de entrada.

---

## 5. Por que o formato entra no salt

O `policyTag` — `16|1111|safe|0` — codifica comprimento, classes de caracteres,
conjunto de símbolos e exclusão de ambíguos. Ele **entra no salt**, e essa foi
uma decisão deliberada com um custo real.

**A consequência ruim:** mudar o comprimento de 16 para 20 não "estende" a senha.
Gera uma senha completamente diferente. O usuário precisa lembrar o formato
exato.

**A consequência boa:** as variantes de uma mesma conta ficam
**matematicamente independentes**. Quem obtiver a versão de 12 caracteres não
ganha nenhuma informação sobre a de 32 — os dois salts são diferentes, logo as
duas saídas do Argon2id são valores independentes.

Se o formato **não** entrasse no salt, todas as variantes viriam dos **mesmos**
128 bytes, apenas cortados de formas diferentes. Um atacante que conhecesse uma
delas poderia reconstruir parte das outras, porque estaria olhando a mesma
sequência de dígitos numa base diferente.

O DPGen compensa o custo com o botão "copiar link com os parâmetros", que grava a
receita (sem o segredo) numa URL.

---

## 6. Para quem estuda matemática: a construção

### 6.1 Merkle–Damgård

SHA-256 pertence à família **Merkle–Damgård**, o esquema que domina o design de
hashes desde os anos 1980. A ideia é reduzir "processar uma entrada de tamanho
arbitrário" a "processar um bloco de tamanho fixo, repetidamente".

```
              m₁          m₂          m₃            m_k
              │           │           │              │
              ▼           ▼           ▼              ▼
   IV ──────► f ────────► f ────────► f ─── … ─────► f ──────► H(m)
            (h₁)        (h₂)        (h₃)          (h_k)
```

- A mensagem é preenchida (*padding*) e dividida em blocos de **512 bits**.
- `f` é a **função de compressão**: recebe o estado de 256 bits e um bloco de 512
  bits, devolve um novo estado de 256 bits.
- `IV` é o estado inicial, fixo pela norma.

**Teorema de Merkle–Damgård:** se `f` é resistente a colisão, então `H` também é.
A demonstração é uma indução simples: uma colisão em `H` obriga, percorrendo a
cadeia de trás para frente, a existir uma colisão em `f` em algum ponto.

Esse teorema é a razão de o design ser tão duradouro — ele reduz a segurança do
todo à segurança de uma peça pequena e analisável.

### 6.2 Padding

O preenchimento precisa ser **injetivo**, senão o teorema acima quebra. SHA-256
usa:

```
m ‖ 1 ‖ 0···0 ‖ LE64... (na verdade BE64 do comprimento original em bits)
```

Acrescenta-se um bit `1`, depois o mínimo de zeros necessário, e por fim o
comprimento original da mensagem em bits, como inteiro **big-endian de 64 bits**,
de modo que o total seja múltiplo de 512.

Incluir o comprimento no final é o que impede que `"a"` e `"a\x80\x00…"` colidam.

### 6.3 Davies–Meyer: a compressão

A função `f` é construída a partir de uma **cifra de bloco** chamada SHACAL-2,
pelo esquema de Davies–Meyer:

```
h_i = E(m_i, h_{i−1}) ⊕ h_{i−1}
```

onde `E(chave, dado)` cifra `h_{i−1}` usando o **bloco da mensagem como chave**.

O XOR final com `h_{i−1}` é essencial: sem ele, a função seria **invertível**
(bastaria decifrar), destruindo a resistência à pré-imagem. É esse termo que
torna `f` uma função de mão única.

Prova-se que, se `E` é uma cifra de bloco ideal, Davies–Meyer é resistente à
pré-imagem com custo 2ⁿ e a colisão com custo 2ⁿ/².

### 6.4 As constantes "sem nada na manga"

SHA-256 usa 8 valores iniciais e 64 constantes de rodada. Elas **não** foram
escolhidas: são derivadas de números irracionais.

- **IV:** os primeiros 32 bits da parte fracionária das **raízes quadradas** dos
  8 primeiros primos (2, 3, 5, 7, 11, 13, 17, 19).
- **K₀…K₆₃:** os primeiros 32 bits da parte fracionária das **raízes cúbicas** dos
  64 primeiros primos.

Exemplo: `√2 = 1,41421356…`; a parte fracionária `0,41421356…` em binário, nos
primeiros 32 bits, dá `0x6a09e667` — o primeiro valor do IV.

Isso se chama **"nothing-up-my-sleeve number"** ("nada na manga", como o mágico
que mostra as mangas vazias). O propósito é político, não matemático: como
qualquer pessoa recalcula essas constantes em três linhas de código, ninguém pode
ter escondido uma porta dos fundos na escolha delas.

A preocupação é legítima. As constantes das S-boxes do DES ficaram sob suspeita
por décadas, e o gerador Dual_EC_DRBG — cujos parâmetros a NSA forneceu sem
justificativa — provou-se depois conter uma porta dos fundos matemática.

### 6.5 Estrutura interna

| Característica | Valor |
|---|---|
| Tamanho da palavra | 32 bits |
| Tamanho do bloco | 512 bits |
| Tamanho do estado | 256 bits (8 palavras) |
| Rodadas | 64 |
| Operações | soma mod 2³², XOR, AND, NOT, rotação e deslocamento à direita |

Cada rodada usa as funções:

```
Ch(x,y,z)  = (x ∧ y) ⊕ (¬x ∧ z)                   "escolha"
Maj(x,y,z) = (x ∧ y) ⊕ (x ∧ z) ⊕ (y ∧ z)          "maioria"
Σ₀(x) = ROTR²(x) ⊕ ROTR¹³(x) ⊕ ROTR²²(x)
Σ₁(x) = ROTR⁶(x) ⊕ ROTR¹¹(x) ⊕ ROTR²⁵(x)
```

A mistura de operações **aritméticas** (soma módulo 2³²) com **lógicas** (XOR,
rotações) é intencional: elas vivem em estruturas algébricas incompatíveis, o que
impede que o conjunto seja descrito por um sistema de equações tratável. É o
mesmo princípio que se vê na função `P` do BLAKE2b dentro do Argon2.

### 6.6 O ataque de extensão de comprimento (e por que não importa aqui)

Merkle–Damgård tem uma fraqueza conhecida. Como `H(m)` **é** o estado interno
final, quem conhece `H(m)` e `|m|` — mesmo sem conhecer `m` — pode calcular

```
H(m ‖ padding ‖ m')
```

para qualquer `m'` à escolha. Basta retomar a cadeia a partir do estado
publicado.

Isso quebra o uso ingênuo de `H(chave ‖ mensagem)` como código de autenticação —
e é precisamente o motivo pelo qual o [HMAC](../webcrypto-hmac/) existe, com sua
estrutura aninhada.

**No DPGen o ataque é irrelevante**, e a razão é estrutural: o salt **não é um
segredo nem um autenticador**. Ele é publicamente derivável — qualquer um que
saiba que você tem conta no GitHub calcula o mesmo salt. Sua função é apenas
individualizar a derivação, não autenticar nada. Estender o salt não daria ao
atacante poder nenhum, porque o segredo entra depois, no Argon2id.

Onde o DPGen realmente precisa de autenticação — a impressão digital — ele usa
HMAC, não `H(chave ‖ mensagem)`.

### 6.7 Por que 32 bytes de salt

A RFC 9106 recomenda salt de **pelo menos 16 bytes**; 16 é o valor sugerido para
uso geral. O DPGen usa 32 porque é o que o SHA-256 devolve naturalmente, e não há
motivo para descartar metade.

O papel do salt aqui é diferente do usual, e vale explicitar. Num banco de senhas
o salt é **aleatório** e serve para impedir tabelas pré-computadas (*rainbow
tables*) e para que duas pessoas com a mesma senha tenham hashes diferentes.

No DPGen o salt é **determinístico** — tem que ser, senão a senha não se
reproduziria. O benefício que resta é o mais importante dos dois: como o salt
inclui o serviço, **uma tabela pré-computada só serviria para um único site**.
Atacar `github.com` não adianta nada contra `banco.com.br`.

---

## 7. Por que não usar o texto cru como salt

O Argon2id aceita salt de tamanho variável. Por que não passar
`"dpgen:v1␟github.com␟roni␟1␟16|1111|safe|0"` direto?

Passar pelo SHA-256 traz quatro benefícios:

1. **Tamanho fixo e limitado.** Um usuário poderia colar um "serviço" de 10 000
   caracteres. O hash normaliza tudo para 32 bytes.
2. **Distribuição uniforme.** Textos em português são altamente estruturados e
   redundantes. A saída do SHA-256 é indistinguível de aleatória — que é o que a
   análise de segurança do Argon2 pressupõe do salt.
3. **Independência do encoding.** Toda a complicação de UTF-8, normalização
   Unicode e bytes multi-byte fica confinada num único ponto do código.
4. **Fronteira clara de auditoria.** `buildSalt()` tem uma responsabilidade só, e
   um teste só.

---

## 8. Para ir mais fundo

- **FIPS 180-4** — a norma do NIST que define SHA-256:
  https://csrc.nist.gov/pubs/fips/180-4/upd1/final
- **Merkle, R. — "A Certified Digital Signature"** (1979) e **Damgård, I. — "A
  Design Principle for Hash Functions"** (CRYPTO 1989), os dois artigos que
  fundaram a construção.
- **Preneel, Govaerts, Vandewalle** (1993), a análise sistemática dos 64 esquemas
  possíveis de hash a partir de cifra de bloco — Davies–Meyer é um dos 12 seguros.
- **Web Crypto API — SubtleCrypto.digest():**
  https://developer.mozilla.org/docs/Web/API/SubtleCrypto/digest

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [Argon2id](../hash-wasm/) | [Documentação](../../README.md) | [HMAC](../webcrypto-hmac/) |
