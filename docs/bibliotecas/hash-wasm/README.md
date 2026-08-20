# hash-wasm — Argon2id

> **O que é:** a biblioteca que transforma sua senha-mestra em 128 bytes
> secretos, de propósito devagar.
> **Onde aparece:** [`src/crypto/derive.ts`](../../../src/crypto/derive.ts)
> **Versão:** `hash-wasm@4.12.0` · algoritmo Argon2id, versão 0x13 (RFC 9106)

---

## 1. Para uma criança

Imagine que você tem uma palavra secreta e quer transformá-la num monte de
números embaralhados que ninguém consiga desembaralhar de volta.

Isso é um **liquidificador de palavras**. Você joga a palavra dentro, aperta o
botão, e sai uma papa de números. Duas regras mágicas:

1. **A mesma palavra sempre vira a mesma papa.** Sempre. Em qualquer
   liquidificador do mundo.
2. **Não dá para "desliquidificar".** Olhando só a papa, ninguém descobre a
   palavra.

Agora vem o problema. Um ladrão pode ficar tentando: joga "abacaxi" no
liquidificador — não deu; joga "banana" — não deu; joga "123456"... Um
computador faz isso **bilhões de vezes por segundo**.

O Argon2id é um liquidificador especial: para funcionar, ele precisa espalhar
**uma mesa gigante de peças de quebra-cabeça** e ficar andando por elas. Você faz
isso uma vez e espera meio segundo — tudo bem. Mas o ladrão, para tentar um
bilhão de palavras ao mesmo tempo, precisaria de **um bilhão de mesas gigantes**.
Não existe sala no mundo que caiba tanta mesa.

Essa é a ideia inteira: **não adianta ser rápido se você não tem onde colocar as
peças.**

---

## 2. O problema que ele resolve

### 2.1 Por que um hash comum não basta

Um hash comum (SHA-256, por exemplo) foi projetado para ser **rápido**. Isso é
ótimo para verificar a integridade de um arquivo de 4 GB, e péssimo para proteger
uma senha.

Medindo nesta máquina (CPU comum de desktop, um núcleo):

| Operação | Tempo por execução |
|---|---|
| SHA-256 de uma string curta | **2,4 microssegundos** |
| Argon2id (64 MiB, 3 passagens) | **296 milissegundos** |

A razão entre eles é de aproximadamente **122 000 ×**.

Traduzindo para um ataque. Suponha que um atacante tenha um dicionário de 10
bilhões de senhas (≈ 2³³, o tamanho de vazamentos reais combinados):

| Proteção | Tempo para varrer o dicionário (1 núcleo) |
|---|---|
| SHA-256 | ≈ 6 horas |
| Argon2id 64 MiB | ≈ **80 anos** |

E isso ignorando que o atacante usaria GPUs — onde a diferença fica ainda maior,
como a seção 6 mostra.

### 2.2 A ideia central: custo que não se paraleliza

Existem três recursos que um atacante pode comprar: **tempo**, **núcleos de
processamento** e **memória**.

- Um hash rápido custa só tempo de CPU. Núcleos são baratos: uma GPU moderna tem
  ~16 000 deles. O atacante compra paralelismo e o custo despenca.
- Memória é **cara e finita**. Uma GPU de ponta tem 24 GB. Se cada tentativa
  exige 64 MiB, cabem no máximo 384 tentativas simultâneas — não 16 000.

Uma função com essa propriedade se chama **memory-hard**: seu custo real é
dominado pela memória, não pelo processamento.

---

## 3. História: a competição

Entre 2013 e 2015 aconteceu a **Password Hashing Competition (PHC)**, uma
competição aberta para escolher um sucessor de bcrypt e scrypt. Vinte e quatro
candidatos foram submetidos e analisados publicamente por criptógrafos.

**Argon2**, de Alex Biryukov, Daniel Dinu e Dmitry Khovratovich (Universidade de
Luxemburgo), venceu em julho de 2015.

Em setembro de 2021 virou padrão formal: **[RFC 9106](https://www.rfc-editor.org/rfc/rfc9106.html)**.
Hoje é a recomendação de primeira escolha da OWASP e do NIST para armazenamento
de senhas.

Vale registrar o que isso significa: o algoritmo passou por anos de tentativas
públicas de quebrá-lo, por gente cuja carreira depende de encontrar falhas. Isso
não prova que ele é seguro — nada prova —, mas é a evidência mais forte
disponível.

---

## 4. Para quem programa: como se usa

```ts
import { argon2id } from 'hash-wasm'

const chave = await argon2id({
  password: 'a senha-mestra do usuário',
  salt: saltDe32Bytes,        // Uint8Array
  memorySize: 65536,          // KiB → 64 MiB
  iterations: 3,              // passagens sobre a memória
  parallelism: 1,             // faixas independentes
  hashLength: 128,            // bytes de saída
  outputType: 'binary',       // Uint8Array em vez de hexadecimal
})
```

No DPGen isso está encapsulado em
[`deriveKey()`](../../../src/crypto/derive.ts), que traduz o perfil de custo
escolhido e converte qualquer erro numa mensagem legível.

### 4.1 Os parâmetros, um a um

| Parâmetro | Símbolo na RFC | O que controla | Valor no DPGen |
|---|---|---|---|
| `memorySize` | `m` | Memória usada, em KiB | 65 536 (64 MiB) |
| `iterations` | `t` | Quantas vezes o algoritmo varre toda a memória | 3 |
| `parallelism` | `p` | Faixas processáveis em paralelo | 1 |
| `hashLength` | `T` | Bytes de saída | 128 |
| `password` | `P` | O segredo | senha-mestra |
| `salt` | `S` | Valor público que individualiza a derivação | SHA-256(serviço‖login‖versão‖formato) |

Existem ainda dois parâmetros opcionais na RFC que o DPGen **não** usa: `K`
(secret/pepper — uma chave extra que ficaria no servidor) e `X` (associated
data). Como não há servidor, não haveria onde guardar um pepper.

> **O custo faz parte da senha.** Trocar `m` ou `t` muda a saída completamente.
> Por isso o perfil de custo é parte da "receita" que o usuário precisa lembrar,
> e por isso o DPGen **nunca** cai silenciosamente para um perfil mais barato
> quando a memória falha — ele mostra um erro. Um fallback silencioso geraria
> uma senha diferente sem o usuário perceber.

---

## 5. Anatomia: o que acontece lá dentro

Argon2 trabalha sobre **blocos de 1024 bytes**. Com `m = 65536` KiB, a memória é
uma sequência de **65 536 blocos** de 1 KiB cada.

### 5.1 Estrutura da memória

A memória é organizada como uma matriz `B[i][j]`:

- `i` ∈ {0, …, p−1} — as **faixas** (lanes)
- `j` ∈ {0, …, q−1} — as **colunas** dentro de cada faixa

com `q = m' / p`, onde `m' = 4p·⌊m/(4p)⌋` (arredondamento para que cada faixa se
divida em exatamente 4 **fatias**).

No DPGen, `p = 1`: uma única faixa de 65 536 colunas.

```
p = 1, m = 65536 blocos de 1 KiB

     fatia 0            fatia 1            fatia 2            fatia 3
┌──────────────────┬──────────────────┬──────────────────┬──────────────────┐
│ B[0][0] … B[0][16383] │ …            │ …                │ … B[0][65535]    │
└──────────────────┴──────────────────┴──────────────────┴──────────────────┘
```

### 5.2 Os passos

**Passo 1 — semente.** Todas as entradas são comprimidas num valor inicial de 64
bytes usando BLAKE2b:

```
H₀ = BLAKE2b-512( LE32(p) ‖ LE32(T) ‖ LE32(m) ‖ LE32(t) ‖ LE32(v) ‖ LE32(y)
                ‖ LE32(|P|) ‖ P ‖ LE32(|S|) ‖ S ‖ LE32(|K|) ‖ K ‖ LE32(|X|) ‖ X )
```

onde `v = 0x13` é a versão e `y = 2` identifica a variante Argon2id. Note que
**todos** os parâmetros entram em H₀ — é por isso que mudar `m` muda tudo.

**Passo 2 — os dois primeiros blocos de cada faixa:**

```
B[i][0] = H'¹⁰²⁴( H₀ ‖ LE32(0) ‖ LE32(i) )
B[i][1] = H'¹⁰²⁴( H₀ ‖ LE32(1) ‖ LE32(i) )
```

`H'` é uma função de hash de saída variável, construída a partir do BLAKE2b.

**Passo 3 — preenchimento (é aqui que a memória é gasta).** Para cada bloco
seguinte:

```
B[i][j] = G( B[i][j−1] , B[i'][j'] )
```

Ou seja: cada bloco novo depende do **bloco anterior** e de **um bloco escolhido
em outro lugar da memória**. Esse "outro lugar" (`i'`, `j'`) é o coração do
algoritmo — a seção 5.4 explica como ele é escolhido.

**Passo 4 — repetir.** O processo acima é uma *passagem*. Com `t = 3`, ele varre
toda a memória três vezes, sobrescrevendo os blocos.

**Passo 5 — extrair.** Ao final, faz-se o XOR dos últimos blocos de cada faixa e
comprime-se para o tamanho pedido:

```
C   = B[0][q−1] ⊕ B[1][q−1] ⊕ … ⊕ B[p−1][q−1]
Tag = H'ᵀ(C)                                   // T = 128 bytes no DPGen
```

### 5.3 A função de compressão G

`G(X, Y)` recebe dois blocos de 1024 bytes e devolve um. Internamente:

1. `R = X ⊕ Y`
2. Enxerga-se `R` como uma matriz 8×8 de registradores de 16 bytes
3. Aplica-se a permutação `P` (a função de rodada do **BLAKE2b**) a cada **linha**
4. Aplica-se `P` a cada **coluna** do resultado
5. Devolve `Z ⊕ R`

Os passos 3 e 4 — linhas e depois colunas — garantem **difusão completa**: depois
de G, cada bit da saída depende de todos os bits da entrada. É a mesma estratégia
do `MixColumns`/`ShiftRows` do AES.

O `P` do BLAKE2b é construído a partir de somas de 64 bits, XORs e rotações de
32, 24, 16 e 63 bits — operações que qualquer CPU faz em 1 ciclo, mas que não
têm atalho algébrico.

### 5.4 As três variantes e por que "id"

A diferença entre as variantes está **só** em como o bloco de referência
`B[i'][j']` é escolhido:

| Variante | Escolha do índice | Consequência |
|---|---|---|
| **Argon2d** | Derivada dos **dados** do bloco anterior (`data-dependent`) | Máxima resistência a trade-off memória/tempo, **mas** o padrão de acesso à memória depende da senha → vulnerável a ataque de canal lateral (cache timing) |
| **Argon2i** | Derivada de um contador, independente dos dados | Imune a canal lateral, **mas** o grafo de dependências é previsível → sofre ataques de redução de memória |
| **Argon2id** | **Híbrido** | Combina os dois |

A regra do Argon2id, textualmente na RFC 9106: comporta-se como **Argon2i na
primeira metade da primeira passagem**, e como **Argon2d no restante**.

A lógica é elegante. O momento perigoso para canal lateral é o começo, quando a
senha ainda está "fresca" nos acessos; ali usa-se indexação independente dos
dados. Depois que a memória já está embaralhada de forma que não revela a senha,
passa-se à indexação dependente dos dados, que é criptograficamente mais forte
contra trade-offs.

> **Por que isso importa na prática:** ataques publicados por Alwen e Blocki
> (2016) mostraram que o Argon2i de passagem única pode ser computado com
> complexidade área-tempo amortizada da ordem de `n^1.75` em vez do ideal
> `Ω(n²)`. O Argon2id não herda essa fraqueza, e é por isso que a RFC 9106 o
> nomeia como **escolha primária**.

---

## 6. Para quem estuda matemática: memory-hardness

### 6.1 A métrica certa não é tempo

Avaliar uma função de senha por "quanto tempo leva" é enganoso, porque o atacante
compra paralelismo. A métrica aceita é o **custo área-tempo (AT)**, de Thompson
(1979): o produto entre a área de silício necessária e o tempo de execução.

```
custo(atacante) ∝ AT = área × tempo
```

Para um hash comum como SHA-256, a área por instância é minúscula (alguns
milhares de portas lógicas). Duplicar o número de instâncias praticamente dobra a
área — o custo cresce **linearmente**, e o atacante simplesmente compra mais
silício.

Uma função memory-hard tem uma propriedade muito mais forte. Definição informal:

> Uma função é **memory-hard** se, para computá-la em tempo `T` usando espaço
> `S`, vale `S · T = Ω(n²)`, onde `n` é o número de blocos de memória.

O ponto crucial é o **quadrado**. Se o atacante tentar economizar memória usando
`S = n/q`, ele é obrigado a gastar tempo `T = Ω(q·n)`. O produto não melhora.

### 6.2 O trade-off memória/tempo

Por que reduzir memória custa tempo? Porque cada bloco depende de blocos
anteriores. Se você joga fora metade da memória, quando precisar de um bloco
descartado terá que **recomputá-lo** — o que exige recomputar as dependências
dele, e assim por diante, em cascata.

Formalmente, o algoritmo define um **grafo acíclico dirigido (DAG)** onde os
vértices são blocos e as arestas são dependências. A resistência do algoritmo é a
**depth-robustness** desse grafo: a propriedade de que remover qualquer conjunto
pequeno de vértices ainda deixa um caminho longo.

Para o Argon2id, com penalidade de recomputação, a estimativa da RFC 9106 é que
usar `m/q` de memória multiplica o trabalho por um fator que cresce
**superpolinomialmente** em `q`. Na prática: economizar memória não compensa.

### 6.3 O cálculo do custo real numa GPU

Este é o argumento que decide tudo. Vamos estimar o limite superior de um ataque
com uma GPU de ponta (NVIDIA RTX 4090):

**Restrição de capacidade.** Cada instância exige 64 MiB residentes:

```
instâncias simultâneas ≤ 24 576 MiB / 64 MiB = 384
```

Compare com SHA-256, onde cada instância precisa de ~200 bytes e a GPU roda
dezenas de milhares de threads em paralelo.

**Restrição de banda.** Com `t = 3` passagens, cada byte da memória é lido e
escrito pelo menos 3 vezes:

```
tráfego mínimo por hash ≈ 2 × 3 × 64 MiB = 384 MiB
banda da RTX 4090       ≈ 1 008 GB/s
limite superior         ≈ 1 008 000 MiB/s ÷ 384 MiB ≈ 2 600 hashes/s
```

Esse é um **limite teórico otimista** — implementações reais ficam bem abaixo,
tipicamente na casa das centenas de hashes por segundo, porque os acessos são
aleatórios e não sequenciais (a banda efetiva de acesso aleatório é uma fração da
nominal).

**Comparação:**

| | SHA-256 na mesma GPU | Argon2id 64 MiB |
|---|---|---|
| Taxa | ~10¹⁰ hashes/s | ~10³ hashes/s |
| Razão | — | **~10⁷ vezes mais lento** |

**O que isso significa para uma senha-mestra.** Assumindo 10³ hashes/s por GPU:

| Entropia da mestra | Exemplo | Tempo médio com 1 GPU | Com 1 000 GPUs |
|---|---|---|---|
| 30 bits | senha comum de dicionário | 6 dias | 9 minutos |
| 40 bits | senha "forte" típica | 17 anos | 6 dias |
| 60 bits | 4 palavras aleatórias | 18 milhões de anos | 18 mil anos |
| 80 bits | 6 palavras aleatórias | 10¹³ anos | 10¹⁰ anos |

A leitura correta desta tabela: **o Argon2id multiplica o custo do atacante por
um fator gigantesco, mas o expoente continua sendo a entropia da sua
senha-mestra.** Ele compra você cerca de 23 bits de entropia gratuitos
(log₂ de 10⁷). Não compra os outros 40.

É por isso que a interface do DPGen insiste numa frase longa e única, e por isso
a documentação de segurança lista "senha-mestra fraca" como algo de que o sistema
**não** protege.

### 6.4 Escolha dos parâmetros no DPGen

A RFC 9106 recomenda duas configurações:

1. `t=1, p=4, m=2 GiB` — quando há muita memória disponível
2. `t=3, p=4, m=64 MiB` — a opção de "memória limitada"

O DPGen usa a segunda, com uma modificação: **`p = 1` em vez de 4**.

**Por que 64 MiB e não 2 GiB:** o alvo é o navegador de um celular. Alocar 2 GiB
de WebAssembly é impossível na maioria dos aparelhos móveis. 64 MiB roda em
praticamente qualquer dispositivo dos últimos dez anos.

**Por que `p = 1`:** o parâmetro `p` existe principalmente para o *defensor* usar
múltiplos núcleos e assim pagar menos tempo pela mesma memória. No navegador, a
derivação roda num único Web Worker — não há ganho a colher. E há um efeito
colateral bom: `p = 1` maximiza a **profundidade sequencial** do grafo de
dependências, que é exatamente o que dificulta a paralelização pelo atacante. Sem
benefício em aumentar e com custo em segurança, `p = 1` é a escolha correta aqui.

**Por que `T = 128` bytes:** não é por segurança do Argon2 — 32 bytes já dariam
256 bits. São 128 bytes porque a etapa seguinte (converter em senha) consome
entropia por divisões sucessivas, e a folga determina o viés estatístico do
resultado. O
[documento de aritmética](../bigint-aritmetica/) faz essa conta em detalhe: com
128 bytes o desvio da uniformidade fica abaixo de 2⁻⁵⁸⁹.

**Os três perfis oferecidos:**

| Perfil | m | t | Tempo medido (WASM, 1 núcleo) |
|---|---|---|---|
| Rápido | 32 MiB | 2 | ~100 ms |
| **Equilibrado** (padrão) | 64 MiB | 3 | **~296 ms** |
| Alto | 256 MiB | 4 | ~1,6 s |

No navegador, a **primeira** derivação de uma sessão é mais lenta (mediu-se ~2 s)
porque inclui compilar o módulo WebAssembly. As seguintes usam o módulo já
compilado.

---

## 7. Por que hash-wasm e não outra biblioteca

O requisito de arquitetura do DPGen é duro: a página precisa rodar sob a política
`default-src 'none'`, **sem nenhuma requisição a terceiros**, e funcionar
offline. Isso elimina a maioria das opções.

| Opção | Por que não |
|---|---|
| `argon2-browser` | Carrega o `.wasm` como arquivo separado, via `fetch`. Exigiria afrouxar a CSP e complicaria o cache offline |
| `@noble/hashes` | Implementação em JavaScript puro, auditável e excelente — mas **ordens de grandeza mais lenta**. Com ela, 64 MiB/3 passagens levaria segundos demais, e a tentação seria baixar os parâmetros, destruindo justamente a proteção |
| `libsodium.js` | Correta e muito respeitada, mas traz a biblioteca inteira (~400 KB+). Superfície enorme para usar uma função só |
| `crypto.argon2` do Node | Nativa e rápida, mas **não existe em navegador**. É usada na implementação de referência (seção 8) |

**hash-wasm** ganha por três motivos concretos:

1. **O WebAssembly vem embutido em base64 dentro do módulo JavaScript.** Não há
   segundo arquivo, não há `fetch`, não há requisição. A CSP precisa apenas de
   `'wasm-unsafe-eval'` (para compilar o módulo), e o site funciona em modo avião.
2. **Desempenho próximo do nativo.** Medido acima: 296 ms contra 193 ms da
   implementação nativa em C do Node — apenas 1,5× mais lento, o que é excelente
   para WebAssembly.
3. **Escopo pequeno.** O módulo Argon2 tem cerca de 50 KB. Menos código para
   auditar.

---

## 8. Como sabemos que está correto

Uma biblioteca de criptografia que produz o resultado *errado* mas *consistente*
seria indetectável no uso normal — e catastrófica: suas senhas simplesmente não
seriam reproduzíveis por mais ninguém.

O DPGen resolve isso com **verificação cruzada entre implementações
independentes**:

- O aplicativo usa `hash-wasm` (Argon2id compilado para WebAssembly).
- A [implementação de referência](../node-crypto-argon2/) usa `crypto.argon2` do
  Node 24 (Argon2id nativo, em C, de outros autores).

`spec/vectors.json` guarda entradas fixas com as senhas esperadas, geradas pela
referência. A suíte de testes roda o aplicativo contra esses mesmos vetores.

```bash
npm run vectors   # a referência confere consigo mesma
npm test          # o app (WASM) confere contra os vetores da referência (nativo)
```

As duas implementações concordam **byte a byte**. Foi assim que se verificou, por
exemplo, que a saída para uma entrada de teste é idêntica nos dois caminhos:

```
hash-wasm: f9feef723a3e08845026d763d7f96e2ffee0b927579201f18ec3f14fcf3d4118
node core: f9feef723a3e08845026d763d7f96e2ffee0b927579201f18ec3f14fcf3d4118
```

Esses testes rodam no CI **antes** de qualquer publicação. Um build que quebre a
reprodutibilidade das senhas não chega ao ar.

---

## 9. Para ir mais fundo

- **RFC 9106** — a especificação normativa:
  https://www.rfc-editor.org/rfc/rfc9106.html
- **Biryukov, Dinu, Khovratovich — "Argon2: new generation of memory-hard
  functions"** (2016), o artigo original.
- **Alwen & Blocki — "Efficiently Computing Data-Independent Memory-Hard
  Functions"** (CRYPTO 2016), o ataque que motivou preferir a variante `id`.
- **Percival — "Stronger Key Derivation via Sequential Memory-Hard Functions"**
  (2009), o artigo do scrypt que introduziu a ideia de memory-hardness.
- **Thompson — "Area-time complexity for VLSI"** (1979), a origem da métrica AT.

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| — | [Documentação](../../README.md) | [SHA-256](../webcrypto-sha256/) |
