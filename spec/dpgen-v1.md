# Especificação `dpgen:v1`

Este documento define, de forma completa e sem ambiguidade, como uma senha é
derivada. Ele existe para que suas senhas **não dependam deste site continuar no
ar**: qualquer pessoa com esta página consegue reimplementar o algoritmo e
regerar exatamente as mesmas senhas.

A implementação de referência, em Node e sem nenhuma dependência externa, está em
[`reference.mjs`](./reference.mjs). Os vetores de teste estão em
[`vectors.json`](./vectors.json).

> **Contrato de imutabilidade.** Nada nesta especificação pode mudar. Uma vírgula
> alterada aqui invalida todas as senhas já em uso. Uma eventual evolução deve
> nascer como `dpgen:v2`, coexistindo com a v1.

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
service := lowercase(trim(NFKC(service)))
login   := lowercase(trim(NFKC(login)))
```

A senha-mestra passa apenas por normalização Unicode NFKC — espaços nas pontas e
maiúsculas fazem parte do segredo. Serviço e login são normalizados de forma
agressiva para que `"  GitHub.COM "` e `"github.com"` produzam a mesma senha.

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
- `symbolSet` — a string literal `safe`, `extended` ou `limited`;
- `ambiguousFlag` — `1` se caracteres ambíguos são excluídos, senão `0`.

Exemplo: a política padrão vira `16|1111|safe|0`.

---

## 3. Salt

```
SEP        := U+001F (ASCII Unit Separator)
preimage   := "dpgen:v1" ‖ SEP ‖ service ‖ SEP ‖ login ‖ SEP ‖ decimal(counter) ‖ SEP ‖ policyTag
salt       := SHA-256(UTF-8(preimage))           // 32 bytes
```

O separador U+001F é o que impede colisões por concatenação: sem ele,
`service="ab", login="c"` e `service="a", login="bc"` gerariam o mesmo salt.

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

A entrada tem 1024 bits. O pior caso (`length = 64`, alfabeto estendido de 90
caracteres) consome cerca de 450 bits. O desvio da distribuição uniforme fica na
ordem de 2⁻⁵⁷⁰ — irrelevante em qualquer sentido prático.

---

## 7. Impressão digital da senha-mestra

Recurso auxiliar de interface, **não** faz parte da derivação da senha:

```
glifos := HMAC-SHA-256( key = UTF-8(NFKC(master)), message = UTF-8("dpgen:v1:fingerprint") )
```

Dos 32 bytes resultantes, os seis primeiros formam três pares `(forma, cor)`:
`forma_i = byte[2i] mod 16`, `cor_i = byte[2i+1] mod 16`.

Custo de privacidade: expõe 24 bits de um hash **rápido** da senha-mestra. Quem
fotografar a tela ganha um oráculo barato para testar palpites offline. Por isso
a marca é desligável e nunca deve ser compartilhada.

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
duzentas linhas de JavaScript — é a única dependência real do seu esquema de
senhas.
