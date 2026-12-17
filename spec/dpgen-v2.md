# Especificação `dpgen:v2`

Este documento define, de forma completa e sem ambiguidade, como uma senha é
derivada. Ele existe para que suas senhas **não dependam deste site continuar no
ar**: qualquer pessoa com esta página consegue reimplementar o algoritmo e
regerar exatamente as mesmas senhas.

A implementação de referência, em Node e sem nenhuma dependência externa, está em
[`reference.mjs`](./reference.mjs). Os vetores de teste estão em
[`vectors.json`](./vectors.json).

> **Contrato de imutabilidade.** Nada nesta especificação pode mudar sem o dono do
> projeto decidir. Uma vírgula alterada aqui invalida todas as senhas já em uso.
>
> **Histórico.** A `v2` (2026-12-17) substituiu a `v1` depois de uma auditoria de
> segurança: o separador fixo do salt permitia colisões entre campos, texto Unicode
> malformado era trocado em silêncio e a impressão digital expunha um oráculo
> rápido. A `v1` foi descartada por decisão do dono (ele regerou suas senhas), e
> **senhas geradas pela v1 não são reproduzíveis por esta especificação**.

---

## 1. Entradas

| Nome | Tipo | Secreto | Descrição |
|---|---|---|---|
| `master` | string | **sim** | Senha-mestra. O único segredo do sistema. |
| `service` | string | não | Domínio ou nome do serviço. |
| `login` | string | não | Usuário ou e-mail da conta. Pode ser vazio. |
| `counter` | inteiro | não | Versão, para rotação. `1 ≤ counter ≤ 9999999`. |
| `policy` | objeto | não | Formato da senha (seção 4). |
| `cost` | enum | não | Perfil de custo do Argon2id (seção 5). |

### 1.1 Normalização

```
master  := NFKC(master)                          // sem trim, sem lowercase
login   := lowercase(trim(NFKC(login)))
service := canonicalHost(lowercase(trim(NFKC(service))))
```

Regras comuns:

- **Texto malformado é recusado.** Se `master`, `service` ou `login` contiver um
  surrogate UTF-16 solto (não é Unicode válido), a derivação **falha**. Converter
  em U+FFFD faria entradas diferentes gerarem a mesma senha.
- `service` e `login` têm no máximo **512** caracteres após a normalização; mais que
  isso, a derivação falha.
- `service` não pode ficar vazio (após `trim`) **nem se reduzir a nada depois da
  normalização** (`.`, `...`, `…`), e `master` não pode ser vazia.

A senha-mestra passa apenas por normalização Unicode NFKC — espaços nas pontas e
maiúsculas fazem parte do segredo. Serviço e login são normalizados de forma
agressiva para que `"  GitHub.COM "` e `"github.com"` produzam a mesma senha.

`canonicalHost(x)`: troca `。` (U+3002) e `｡` (U+FF61) por `.` e remove todos os pontos finais
de `x`. Depois, **somente se** `x`
tiver algum caractere não-ASCII, **e** não tiver espaço nem `/ @ : ? # \ %`, **e**
contiver um ponto, tenta `new URL("https://" + x).hostname` (WHATWG URL, que aplica
punycode) e usa o resultado; se a análise falhar, mantém `x`. Assim `café.com`,
`CAFÉ.com.` e `xn--caf-dma.com` dão o mesmo serviço (`xn--caf-dma.com`), que é o que
um link compartilhado traz.

---

## 2. Rótulo de política

Representação canônica da política, usada dentro do salt:

```
policyTag := length ‖ "|" ‖ flags ‖ "|" ‖ symbolSet ‖ "|" ‖ ambiguousFlag
```

onde:

- `length` — o comprimento em decimal, sem zeros à esquerda (ex.: `16`);
- `flags` — quatro caracteres `0`/`1`, **nesta ordem**: minúsculas, maiúsculas,
  dígitos, símbolos (ex.: `1111`);
- `symbolSet` — a string literal `safe`, `extended` ou `limited`. **Com `symbols = 0`
  usa-se sempre `safe`**, qualquer que seja o valor escolhido: o conjunto de símbolos não muda
  o alfabeto, então não pode mudar a senha;
- `ambiguousFlag` — `1` se caracteres ambíguos são excluídos, senão `0`.

Exemplo: a política padrão vira `16|1111|safe|0`.

---

## 3. Salt

Cada campo entra como o seu **tamanho em bytes UTF-8, em decimal, seguido de `:`
e dos próprios bytes**:

```
field(x)   := decimal(len(UTF-8(x))) ‖ ":" ‖ UTF-8(x)
preimage   := field("dpgen:v2") ‖ field(service) ‖ field(login)
              ‖ field(decimal(counter)) ‖ field(policyTag)
salt       := SHA-256(preimage)                    // 32 bytes
```

Exemplo: `service="github.com"`, `login="roni"`, `counter=1`, política padrão:

```
8:dpgen:v210:github.com4:roni1:114:16|1111|safe|0
```

O prefixo de tamanho é o que impede colisões entre campos: nenhum caractere dentro de
um campo (nem `:`, nem U+001F) pode ser confundido com a fronteira do campo seguinte.
A `v1` usava um separador fixo (U+001F) e `service="a␟b", login="c"` colidia com
`service="a", login="b␟c"`.

A política entra no salt **de propósito**. Consequência: mudar o comprimento de
16 para 20 não "estende" a senha — produz uma senha completamente diferente e
matematicamente independente da anterior.

---

## 4. Política

```
length            inteiro, 6 ≤ length ≤ 64
lower             booleano
upper             booleano
digits            booleano
symbols           booleano
symbolSet         "safe" | "extended" | "limited"
excludeAmbiguous  booleano
```

### 4.1 Alfabetos

```
LOWER            abcdefghijklmnopqrstuvwxyz
UPPER            ABCDEFGHIJKLMNOPQRSTUVWXYZ
DIGITS           0123456789
SYMBOLS_SAFE     !#$%&()*+,-./:;<=>?@[]^_{|}~
SYMBOLS_EXTRA    "'`\ .......... (aspas dupla, aspas simples, crase, barra invertida, espaço)
SYMBOLS_EXTENDED SYMBOLS_SAFE ‖ SYMBOLS_EXTRA
SYMBOLS_LIMITED  !#$&?@  (só 6 especiais, para sites muito restritivos)
AMBIGUOUS        O0oIl1|
```

Se `excludeAmbiguous` for verdadeiro, todo caractere presente em `AMBIGUOUS` é
removido de cada alfabeto selecionado, preservando a ordem dos demais.

### 4.2 Alfabeto efetivo

Os conjuntos habilitados são concatenados **nesta ordem fixa**: minúsculas,
maiúsculas, dígitos, símbolos. A ordem faz parte do algoritmo — trocá-la mudaria
todas as senhas.

```
required := lista dos alfabetos habilitados, na ordem acima
full     := concatenação de required
```

Condições de erro (a derivação deve falhar, nunca produzir uma senha aproximada):

- nenhum conjunto habilitado;
- algum conjunto ficou vazio após remover ambíguos;
- `length < |required|`.

### 4.3 Presets

| id | length | lower | upper | digits | symbols | symbolSet | ambíguos fora |
|---|---|---|---|---|---|---|---|
| `compat` | 12 | sim | sim | sim | não | safe | **sim** |
| `standard` | 16 | sim | sim | sim | sim | safe | não |
| `long` | 32 | sim | sim | sim | sim | safe | não |
| `pin` | 6 | não | não | sim | não | safe | não |
| `lowercase` | 20 | sim | não | não | não | safe | não |

---

## 5. Derivação

```
key := Argon2id(
  password    = UTF-8(master),
  salt        = salt,                 // 32 bytes da seção 3
  memorySize  = perfil.memory,        // em KiB
  iterations  = perfil.passes,
  parallelism = 1,
  tagLength   = 128                   // bytes → 1024 bits
)
```

Sem secret (key) e sem associated data. Versão do Argon2: **0x13 (19)**, o padrão
atual — é o que produzem tanto `hash-wasm` quanto `crypto.argon2` do Node.

### 5.1 Perfis de custo

| id | memória | passagens | paralelismo |
|---|---|---|---|
| `fast` | 32 MiB (32768 KiB) | 2 | 1 |
| `balanced` (padrão) | 64 MiB (65536 KiB) | 3 | 1 |
| `high` | 256 MiB (262144 KiB) | 4 | 1 |

O perfil **não** entra no salt: ele já altera a saída do Argon2id diretamente.
Ainda assim faz parte da receita que o usuário precisa lembrar.

---

## 6. Renderização

Os 128 bytes são lidos como um único inteiro sem sinal, **big-endian**:

```
n := 0
para cada byte b em key (do primeiro ao último):
    n := n * 256 + b
```

Em seguida, `take(m)` extrai um índice e consome entropia:

```
take(m):
    idx := n mod m
    n   := n div m        // divisão inteira
    devolve idx
```

O algoritmo:

```
chars := lista vazia

// 1. corpo da senha, sobre o alfabeto completo
repetir (length - |required|) vezes:
    chars.anexar( full[ take(|full|) ] )

// 2. um caractere obrigatório de cada classe, na ordem de `required`
mandatory := lista vazia
para cada conjunto s em required:
    mandatory.anexar( s[ take(|s|) ] )

// 3. inserção dos obrigatórios em posições também derivadas
para cada c em mandatory (na ordem):
    pos := take(|chars| + 1)
    chars.inserir(c, na posição pos)      // 0 = início, |chars| = fim

senha := concatenação de chars
```

O passo 3 é o que evita um padrão explorável: sem ele, os caracteres
obrigatórios ficariam sempre nas últimas posições.

### 6.1 Viés de módulo

A entrada tem 1024 bits. O pior caso (`length = 64`, alfabeto estendido de 95
caracteres) consome cerca de 420 bits. O desvio da distribuição uniforme fica na
ordem de 2⁻⁵⁹⁰ — irrelevante em qualquer sentido prático.

### 6.2 Entropia exata e uniformidade

A entropia mostrada pelo app é `log2` do **número de senhas que a política admite** (inclusão–exclusão
sobre as classes). Ela é exata nesse sentido. O gerador, porém, **não é uniforme** sobre essas senhas:
a probabilidade de cada uma é proporcional ao produto dos tamanhos das classes, porque cada classe
exigida força um caractere inserido numa posição derivada. A perda é pequena (entropia mínima até
cerca de 0,7 bit abaixo do valor mostrado nos presets) e foi medida por enumeração.

### 6.3 Dependência do Unicode e do IDNA

`normalize('NFKC')`, `toLowerCase()` e a conversão de domínio (`new URL(...).hostname`, UTS 46) dependem do
motor e da versão do Unicode (conferido em Node 24 e 26). Para serviços ASCII não há diferença; para
domínios internacionais raros ou scripts novos, motores com tabelas diferentes poderiam produzir sais
diferentes. Em caso de dúvida, use a forma ASCII do domínio (`xn--...`).

---

## 7. Impressão digital da senha-mestra

Recurso auxiliar de interface, **não** faz parte da derivação da senha. Serve para
perceber um erro de digitação na mestra antes de gerar.

```
salt   := SHA-256(UTF-8("dpgen:v2:fingerprint"))
bytes  := Argon2id(NFKC(master), salt, perfil padrão "balanced", 128 bytes)
glifos := três pares (forma, cor) a partir dos seis primeiros bytes
```

`forma_i = byte[2i] mod 16`, `cor_i = byte[2i+1] mod 16`.

Na `v1` a marca era um HMAC-SHA-256 rápido recalculado a cada tecla: quem filmasse a
tela via a marca de cada prefixo e recuperava a mestra caractere a caractere em
segundos. Na `v2`:

- só é calculada **quando a pessoa pede** (botão), some em 10 s e some na hora se a
  mestra mudar, então nunca há marca de prefixos;
- usa **Argon2id** com um sal próprio, então testar um palpite contra a marca custa o
  o mesmo que testar um palpite de senha no perfil padrão `balanced` (64 MiB, 3 passagens).

Custo de privacidade que permanece: são 24 bits visíveis da mestra completa. Não
fotografe nem compartilhe a marca.

---

## 8. Vetores de teste

[`vectors.json`](./vectors.json) traz entradas fixas e as senhas esperadas,
cobrindo os cinco presets, os três perfis de custo, os dois extremos de
comprimento, normalização de maiúsculas/espaços e entradas com acentuação e
emoji.

Conferir uma implementação:

```bash
node spec/reference.mjs --self-test    # confere a referência contra os vetores
npm test                               # confere a implementação do app contra os mesmos vetores
```

Como a referência usa o Argon2id **nativo do Node** e o app usa o **WASM** do
`hash-wasm`, passar nos dois é um cross-check entre implementações independentes.

---

## 9. Recuperando suas senhas sem este site

```bash
# Node >= 24 (traz Argon2id nativo). Nenhum pacote a instalar.
echo -n 'sua senha-mestra' | node spec/reference.mjs \
  --service github.com --login roni --counter 1 --preset standard --cost balanced
```

Guarde uma cópia de `reference.mjs` junto das suas anotações de receita. São
cerca de 350 linhas de JavaScript — é a única dependência real do seu esquema de
senhas.
