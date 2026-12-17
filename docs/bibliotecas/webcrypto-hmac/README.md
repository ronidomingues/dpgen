# WebCrypto — HMAC-SHA-256

> **Nota (2026-12-17).** A impressão digital descrita aqui deixou de usar HMAC: a
> auditoria de segurança mostrou que um HMAC rápido atualizado a cada tecla permitia
> recuperar a mestra por prefixos. Hoje ela é calculada sob demanda com Argon2id
> (veja `spec/dpgen-v2.md`, seção 7). Este documento descreve a versão anterior e fica
> como estudo do compromisso.

> **O que é:** a função que gera os três símbolos coloridos ao lado da
> senha-mestra — a *impressão digital*.
> **Onde aparece:** [`src/crypto/fingerprint.ts`](../../../src/crypto/fingerprint.ts)
> **De onde vem:** `crypto.subtle.importKey` + `crypto.subtle.sign` — API nativa.
> **Zero dependências instaladas.**

> ⚠️ **Este é o único componente do DPGen que troca segurança por
> usabilidade de forma mensurável.** A seção 6 quantifica exatamente quanto. Leia
> antes de decidir deixar a impressão digital ligada.

---

## 1. Para uma criança

Você já viu aqueles cadeados de bicicleta com números? Antes de sair de casa você
gira os números, e sempre confere: "3-7-1, certo".

Agora imagine que, além dos números, o cadeado tivesse uma janelinha que mostra
**três desenhos coloridos**. Quando você acerta os números, aparecem sempre um
triângulo verde, uma estrela roxa e um círculo azul. Sempre os mesmos três.

Se um dia você girar os números e aparecer um quadrado amarelo, você **sabe na
hora** que errou — sem precisar tentar abrir o cadeado.

É isso que a impressão digital faz. Enquanto você digita sua senha-mestra,
aparecem três desenhos. Se são os de sempre, você digitou certo. Se mudaram, você
errou uma letra.

### Por que isso é útil

Sem ela, errar a senha-mestra é **silencioso**. O DPGen não tem como saber que
você errou — ele não guarda a senha certa para comparar. Ele simplesmente gera
uma senha diferente, com toda a calma, e você só descobre o erro quando o site
recusa o login.

### E por que tem um preço

Os três desenhos são calculados **a partir da sua senha-mestra**. Isso significa
que eles carregam um pedacinho de informação sobre ela. Pequeno — mas se alguém
tirar uma foto da sua tela, esse pedacinho ajuda muito quem quiser adivinhar sua
senha. A seção 6 mostra o quanto.

---

## 2. O problema: por que não usar SHA-256 direto

A tentação óbvia seria:

```
impressãoDigital = SHA-256("dpgen:v2:fingerprint" ‖ senhaMestra)
```

Funcionaria. Mas construções assim têm um histórico ruim, e a razão é o
**ataque de extensão de comprimento** descrito na
[documentação do SHA-256](../webcrypto-sha256/#66-o-ataque-de-extensão-de-comprimento-e-por-que-não-importa-aqui).

Como o SHA-256 é Merkle–Damgård, quem conhece `SHA-256(chave ‖ m)` e o
comprimento da chave consegue calcular `SHA-256(chave ‖ m ‖ padding ‖ m')` para
qualquer `m'` — **sem conhecer a chave**.

Na variante `SHA-256(m ‖ chave)` o ataque de extensão não se aplica, mas surge
outro problema: uma colisão em `m` vira uma colisão no resultado inteiro.

O **HMAC** foi desenhado para resolver os dois casos de uma vez, e vem com
demonstração de segurança. Quando existe uma construção padronizada, analisada e
gratuita, usar uma artesanal é uma escolha difícil de justificar.

---

## 3. A construção

```
HMAC(K, m) = H( (K' ⊕ opad) ‖ H( (K' ⊕ ipad) ‖ m ) )
```

onde:

| Símbolo | Valor |
|---|---|
| `H` | SHA-256 |
| `B` | tamanho do bloco de `H` = **64 bytes** |
| `K'` | a chave ajustada para exatamente `B` bytes |
| `ipad` | o byte `0x36` repetido `B` vezes |
| `opad` | o byte `0x5C` repetido `B` vezes |

O ajuste de `K'`:

- se `|K| > B` → `K' = H(K)` completado com zeros até `B`
- se `|K| ≤ B` → `K' = K` completado com zeros até `B`

Visualmente:

```
   chave ──┬──⊕ ipad ──┐
           │           ├──► H ──► resumo interno ──┐
   mensagem ───────────┘                            │
           │                                        ├──► H ──► HMAC
           └──⊕ opad ──────────────────────────────┘
```

### Por que dois hashes aninhados

O hash **interno** comprime a mensagem misturada com a chave. O hash **externo**
processa esse resultado com a chave de novo, mas com uma máscara diferente.

Esse segundo passo é o que mata a extensão de comprimento: o atacante que
conhecesse o estado interno final não conseguiria continuar, porque o resultado
publicado passou por uma segunda aplicação de `H` cuja entrada ele não conhece.

### Por que `0x36` e `0x5C`

Em binário, `0x36 = 00110110` e `0x5C = 01011100`. Eles diferem em **4 bits** —
metade dos bits do byte, a distância de Hamming máxima útil.

O efeito é que `K ⊕ ipad` e `K ⊕ opad` funcionam como **duas chaves distintas e
não relacionadas** derivadas da mesma chave original. Se fossem parecidos, um
atacante poderia relacionar as duas metades da construção.

São, novamente, valores "sem nada na manga": qualquer um verifica a distância de
Hamming em dez segundos.

---

## 4. Para quem programa: como se usa

```ts
// src/crypto/fingerprint.ts
const encoder = new TextEncoder()

const key = await crypto.subtle.importKey(
  'raw',
  encoder.encode(normalizeSecret(master)),   // a senha-mestra é a CHAVE
  { name: 'HMAC', hash: 'SHA-256' },
  false,                                      // não extraível
  ['sign'],
)

const signature = await crypto.subtle.sign(
  'HMAC',
  key,
  encoder.encode('dpgen:v2:fingerprint'),     // a mensagem é FIXA
)
```

Dois detalhes valem comentário.

**A direção está invertida em relação ao uso comum.** Normalmente a chave é fixa
e a mensagem varia (autenticar requisições, por exemplo). Aqui é o contrário: a
mensagem é uma constante e o segredo entra como chave.

Isso é legítimo e é exatamente o que a teoria autoriza. HMAC é uma **função
pseudoaleatória (PRF)** indexada pela chave; avaliá-la num ponto fixo produz um
valor pseudoaleatório que depende deterministicamente do segredo. É a forma
canônica de obter "um identificador estável e imprevisível a partir de um
segredo".

**`extractable: false`.** O navegador nunca devolve o material da chave para o
JavaScript. Uma proteção modesta — o segredo já está numa variável JavaScript
logo acima —, mas sem custo.

### 4.1 Dos bytes aos símbolos

O HMAC devolve 32 bytes. Os **seis primeiros** viram três pares:

```ts
for (let i = 0; i < 3; i += 1) {
  glyphs.push({
    shape: bytes[i * 2]     % 16,     // 16 formas: 8 silhuetas × preenchida/vazada
    color: bytes[i * 2 + 1] % 16,     // 16 cores da paleta
  })
}
```

As 16 formas são 8 silhuetas geométricas (círculo, quadrado, triângulo, losango,
hexágono, estrela, cruz, gota) em duas versões, preenchida e vazada. Escolhidas
para serem distinguíveis **de relance e de canto de olho** — a marca só cumpre a
função se o reconhecimento for automático.

Os 26 bytes restantes são descartados. Isso é relevante para a análise da seção 6:
**o que vaza são 24 bits, não 256.**

---

## 5. Por que existe uma impressão digital

O DPGen não guarda nada. Consequência direta: **ele não tem como verificar se
você digitou a senha-mestra corretamente.** Não existe hash armazenado para
comparar.

Sem algum tipo de verificação, o modo de falha é péssimo:

```
digita a mestra errada  →  gera uma senha (errada), sem aviso nenhum
                        →  cola no site
                        →  "senha incorreta"
                        →  o usuário não sabe se errou a mestra,
                           o serviço, a versão ou o formato
```

A impressão digital dá **retorno imediato**, antes de qualquer derivação, e sem
armazenar nada: os símbolos são função apenas do que está no campo neste
instante.

É a mesma ideia das *randomart* que o OpenSSH mostra para chaves SSH, e do
esquema adotado pelo LessPass — o projeto que popularizou senhas determinísticas
e de onde o DPGen herda o conceito.

---

## 6. Para quem estuda matemática: quanto custa exatamente

Esta é a seção que importa. Vamos quantificar o vazamento.

### 6.1 Quanta informação a marca revela

Cada glifo tem 16 formas × 16 cores = 256 possibilidades = **8 bits**. São três
glifos independentes:

```
espaço de impressões digitais = 256³ = 2²⁴ ≈ 16,7 milhões
```

Como o HMAC é uma PRF, a saída é indistinguível de uniforme. Ou seja: a
impressão digital **particiona o espaço de senhas-mestras em 2²⁴ classes de
tamanho aproximadamente igual**.

Um atacante que veja a marca sabe em qual das 16,7 milhões de classes sua
senha-mestra está.

Ingenuamente, 24 bits parece pouco diante de uma senha de 40 ou 60 bits de
entropia. **Esse raciocínio está errado**, e a razão é o custo assimétrico das
duas funções.

### 6.2 O ataque de filtragem

Sem a impressão digital, o atacante que capturou uma senha derivada precisa
testar cada candidato de senha-mestra com o **Argon2id** — caro por construção:

```
custo = N × custo(Argon2id)
```

Com a impressão digital, ele ganha um filtro **barato**:

```
1. para cada candidato: calcula HMAC-SHA-256  →  descarta se a marca não bate
2. sobrevivem apenas N / 2²⁴ candidatos
3. só esses passam pelo Argon2id

custo = N × custo(HMAC) + (N / 2²⁴) × custo(Argon2id)
```

O truque é que o passo 1 usa um hash **rápido**. O atacante trocou trabalho caro
por trabalho barato numa proporção de 16,7 milhões para 1.

### 6.3 Os números

Usando as medições reais desta máquina e taxas típicas de GPU de ponta:

| Operação | CPU (1 núcleo) | GPU de ponta |
|---|---|---|
| HMAC-SHA-256 | 2,4 µs | ~5 × 10⁹ /s |
| Argon2id 64 MiB, t=3 | 296 ms | ~10³ /s |

Cenário: dicionário de `N = 2⁴⁰` candidatos (≈ 10¹² — uma lista grande de senhas
vazadas com variações), atacante com **uma** GPU:

| | Sem impressão digital | Com impressão digital exposta |
|---|---|---|
| Trabalho barato | — | 2⁴⁰ HMAC ≈ **3,5 minutos** |
| Sobreviventes | 2⁴⁰ | 2⁴⁰ / 2²⁴ = 2¹⁶ = 65 536 |
| Trabalho caro | 2⁴⁰ Argon2id | 2¹⁶ Argon2id ≈ **65 segundos** |
| **Total** | **≈ 35 anos** | **≈ 5 minutos** |

A exposição da marca acelera o ataque por um fator da ordem de **10⁶**.

Generalizando: o ganho do atacante é limitado por

```
fator de aceleração ≈ min( 2²⁴ , custo(Argon2id) / custo(HMAC) )
```

Como `custo(Argon2id)/custo(HMAC) ≈ 10⁵` na CPU e ≈ 10⁶–10⁷ na GPU, e `2²⁴ ≈
1,7 × 10⁷`, os dois termos são da mesma ordem. **A marca de 24 bits foi
dimensionada, involuntariamente, quase exatamente no ponto que extrai o máximo de
vantagem para o atacante.**

### 6.4 O que isso significa na prática

Três leituras honestas:

**A marca não é um problema se ninguém a vê.** Ela é renderizada localmente,
nunca é transmitida, nunca é armazenada. O modelo de ameaça relevante é
específico: foto da tela, gravação de tela, compartilhamento de tela em reunião,
espelhamento em projetor, alguém olhando por cima do ombro.

**Se ela vazar, a proteção cai para o que a mestra sozinha aguenta contra um hash
rápido.** Uma senha-mestra de 60+ bits (quatro ou mais palavras aleatórias)
continua fora de alcance mesmo assim: 2⁶⁰ HMACs em GPU levariam ~7 anos. Uma
mestra de 40 bits, não.

**O vazamento é permanente e retroativo.** A marca não muda. Uma foto tirada hoje
serve para atacar as senhas derivadas ontem e amanhã.

### 6.5 Mitigações possíveis

O DPGen oferece hoje **um interruptor** em *Opções avançadas* para desligar a
marca, e um aviso em vermelho ao lado dela: *"Não compartilhe nem fotografe esta
marca."*

Alternativas de projeto que reduziriam ou eliminariam o problema:

| Alternativa | Efeito | Custo |
|---|---|---|
| Reduzir para **1 glifo** (8 bits) | Fator de aceleração cai de 2²⁴ para 2⁸ | Muito menos poder de detectar erro de digitação |
| Derivar a marca do **Argon2id**, não do HMAC | Elimina o filtro barato: o atacante volta a pagar Argon2id por candidato | Exige serviço e login preenchidos, e uma espera de ~300 ms — perde-se o retorno imediato durante a digitação |
| Marca **desligada por padrão** | Vazamento só para quem opta conscientemente | Muitos usuários errariam a mestra sem perceber |
| Remover a marca | Elimina o vazamento | Volta o modo de falha silencioso da seção 5 |

A segunda linha é a mais interessante tecnicamente: derivar a marca do próprio
resultado do Argon2id restauraria a assimetria de custo, ao preço de a marca só
aparecer **junto com a senha**, não antes dela.

> **Recomendação de quem escreveu esta documentação:** se o seu modelo de ameaça
> inclui câmeras, gravação ou compartilhamento de tela — reuniões remotas,
> escritório aberto, suporte técnico remoto —, **desligue a impressão digital**
> em *Opções avançadas*. Se você usa o DPGen sozinho, num aparelho pessoal, o
> ganho de usabilidade provavelmente compensa.

---

## 7. A demonstração de segurança do HMAC

Para fechar o ciclo: por que confiar que o HMAC é uma PRF?

**Bellare, Canetti e Krawczyk (1996)** provaram que HMAC é um MAC seguro se a
função de compressão subjacente for resistente a colisão e uma PRF.

**Bellare (2006)** fortaleceu o resultado: HMAC é uma PRF assumindo **apenas** que
a função de compressão é uma PRF — sem exigir resistência a colisão do hash.

Essa segunda versão tem consequência prática relevante: quando o MD5 e o SHA-1
tiveram sua resistência a colisão quebrada, o HMAC-MD5 e o HMAC-SHA-1 **não**
caíram junto. A construção aninhada sobrevive à queda de uma das propriedades.

É esse tipo de robustez em profundidade que justifica preferir uma construção
padronizada a uma artesanal, mesmo quando a artesanal "parece" suficiente.

---

## 8. Para ir mais fundo

- **RFC 2104** — a especificação do HMAC:
  https://www.rfc-editor.org/rfc/rfc2104
- **FIPS 198-1** — a norma do NIST.
- **Bellare, Canetti, Krawczyk — "Keying Hash Functions for Message
  Authentication"** (CRYPTO 1996), a demonstração original.
- **Bellare — "New Proofs for NMAC and HMAC: Security without
  Collision-Resistance"** (CRYPTO 2006), o resultado mais forte.
- **Web Crypto API — SubtleCrypto.sign():**
  https://developer.mozilla.org/docs/Web/API/SubtleCrypto/sign

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [SHA-256](../webcrypto-sha256/) | [Documentação](../../README.md) | [Aritmética](../bigint-aritmetica/) |
