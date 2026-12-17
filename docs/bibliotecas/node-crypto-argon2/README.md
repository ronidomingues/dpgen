# node:crypto — Argon2id nativo

> **O que é:** uma **segunda** implementação do mesmo algoritmo, escrita por
> outras pessoas, usada para provar que a primeira está certa.
> **Onde aparece:** [`spec/reference.mjs`](../../../spec/reference.mjs)
> **De onde vem:** `crypto.argon2Sync` — módulo nativo do Node 24. **Zero
> dependências instaladas.**

---

## 1. Para uma criança

Quando você faz uma conta difícil de cabeça, o que faz para ter certeza? Pede
para outra pessoa fazer a mesma conta, sozinha, sem ver a sua resposta. Se as
duas derem o mesmo resultado, provavelmente está certo.

O DPGen faz exatamente isso. Ele tem **duas calculadoras diferentes**, feitas por
gente diferente, em linguagens diferentes:

- a do **site**, que roda no seu navegador;
- a de **conferência**, que roda no computador de quem programa.

Toda vez que alguém muda o código, as duas fazem as mesmas contas. Se derem
resultados diferentes, o programa **se recusa a ser publicado**.

---

## 2. Por que uma segunda implementação

Este é o risco específico de um gerador determinístico de senhas:

> Uma implementação que produza o resultado **errado**, mas **sempre o mesmo
> resultado errado**, é indetectável no uso normal.

O usuário geraria senhas, elas funcionariam nos sites, tudo pareceria bem. O
problema só apareceria no dia em que ele tentasse reproduzir uma senha com outra
ferramenta — e descobrisse que não consegue. Suas senhas estariam presas a um bug.

Testar a implementação contra ela mesma não detecta isso. É preciso comparar
contra algo **independente**.

### 2.1 O que "independente" significa aqui

| | Aplicativo | Referência |
|---|---|---|
| Biblioteca | `hash-wasm` | `node:crypto` |
| Linguagem de origem | C compilado para **WebAssembly** | C compilado para **nativo** |
| Autores | Dani Biró e contribuidores | Equipe do Node.js / libargon2 |
| Ambiente | Navegador | Node.js |
| Linguagem do chamador | TypeScript | JavaScript puro |

As duas seguem a mesma norma (RFC 9106), mas não compartilham código. A chance de
ambas terem o **mesmo** bug é remota — e um bug em qualquer uma delas aparece
imediatamente como divergência.

---

## 3. Para quem programa: a API

O Node 24 trouxe Argon2id para dentro do `node:crypto`, sem necessidade de
compilar módulos nativos:

```js
import { argon2Sync } from 'node:crypto'

const key = argon2Sync('argon2id', {
  message:     Buffer.from(master, 'utf8'),   // "password" na RFC
  nonce:       salt,                          // "salt" na RFC
  parallelism: 1,
  tagLength:   128,
  memory:      65536,                         // KiB
  passes:      3,
})
```

Note que a nomenclatura segue a **RFC** (`message`, `nonce`, `passes`,
`tagLength`), enquanto `hash-wasm` usa nomes mais coloquiais (`password`, `salt`,
`iterations`, `hashLength`). São os mesmos parâmetros.

### 3.1 A equivalência, verificada

```
hash-wasm: f9feef723a3e08845026d763d7f96e2ffee0b927579201f18ec3f14fcf3d4118
node core: f9feef723a3e08845026d763d7f96e2ffee0b927579201f18ec3f14fcf3d4118
```

Idênticos, byte a byte, para os mesmos parâmetros. Foi essa verificação que
autorizou usar a referência nativa como fonte de verdade dos vetores de teste.

**Desempenho medido** (64 MiB, t=3, p=1, um núcleo):

| Implementação | Tempo |
|---|---|
| `node:crypto` (nativo) | 193 ms |
| `hash-wasm` (WebAssembly) | 296 ms |

WebAssembly custa cerca de 1,5× o nativo — resultado excelente, e a razão de o
navegador conseguir manter os parâmetros recomendados sem tornar a espera
insuportável.

---

## 4. A implementação de referência

[`spec/reference.mjs`](../../../spec/reference.mjs) tem cerca de 350 linhas e
**zero dependências**. Ela reimplementa o algoritmo inteiro: normalização, salt,
derivação e renderização.

Ela cumpre três papéis:

### 4.1 Gerar os vetores de teste

```bash
node spec/reference.mjs --regenerate-vectors --i-know-this-breaks-every-existing-password
```

A flag longa é deliberadamente constrangedora. Regerar os vetores só faz sentido
se o algoritmo mudou — e mudar o algoritmo invalida todas as senhas já em uso. A
flag existe para impedir que alguém faça isso por reflexo, para "consertar" um
teste que quebrou.

### 4.2 Conferir a si mesma

```bash
npm run vectors      # node spec/reference.mjs --self-test
```

Detecta se a própria referência mudou de comportamento.

### 4.3 Ser o seu plano de recuperação

Este é o papel mais importante para o usuário final.

```bash
echo -n 'sua senha-mestra' | node spec/reference.mjs \
  --service github.com --login roni --counter 1 --preset standard
```

Se o site sair do ar, se o repositório for apagado, se o autor desaparecer — suas
senhas continuam recuperáveis com Node e este arquivo. É a diferença entre "eu
uso uma ferramenta" e "eu dependo de uma ferramenta".

> **Recomendação:** guarde uma cópia de `reference.mjs` junto das suas anotações
> de receita. São 350 linhas de JavaScript, e é a única dependência real do seu
> esquema de senhas.

Note que o segredo é lido do **stdin**, não de um argumento. Argumentos de linha
de comando ficam no histórico do shell e são visíveis na lista de processos para
qualquer usuário da máquina. Usar `--master` é possível, mas o programa emite um
aviso.

---

## 5. Como os dois lados se encontram

```
   spec/reference.mjs                     src/crypto/*.ts
   (Node, Argon2id nativo)                (navegador, Argon2id WASM)
            │                                       │
            │ gera                                  │ lê
            ▼                                       ▼
   ┌──────────────────────────────────────────────────────┐
   │            spec/vectors.json  (versionado no git)     │
   │                                                       │
   │  entradas fixas  →  senhas esperadas                  │
   └──────────────────────────────────────────────────────┘
                          │
                          │ npm test compara
                          ▼
              divergiu?  →  build falha, nada é publicado
```

Os nove vetores foram escolhidos para exercitar os pontos de risco:

| Vetor | O que testa |
|---|---|
| `standard/balanced` | O caminho padrão |
| `standard/counter-2` | Mudar a versão muda tudo |
| `standard/normalizacao` | `"  GitHub.COM  "` produz o mesmo que `"github.com"` |
| `compat/sem-simbolos` | Acentuação na senha-mestra (`ção ñ ü`) |
| `long/32` | Unicode exótico e emoji (`ǝɹnɔǝs-ʎʇʇǝɹd 🔐`) |
| `pin/digitos` | Login vazio, alfabeto de uma classe só |
| `lowercase/tv` | Alfabeto mínimo |
| `custom/64-estendido` | Comprimento máximo, conjunto estendido, perfil alto |
| `custom/6-ambiguos-fora` | Comprimento mínimo, exclusão de ambíguos |

Esses testes rodam no CI **antes** do deploy. Ver
[testes, build e deploy](../../codigo/04-testes-build-deploy.md).

---

## 6. Para quem estuda: sobre confiar em implementações

Vale nomear o que essa verificação **prova** e o que **não prova**.

**Prova:** que as duas implementações concordam nos nove pontos testados. Como
elas são independentes, isso é forte evidência de que ambas implementam a RFC
corretamente — um bug teria que ser idêntico nas duas.

**Não prova:** que estão corretas em *todas* as entradas. Testes por vetores são
amostragem, não demonstração. A cobertura completa exigiria verificação formal,
que não existe para nenhuma das duas.

**Não prova, tampouco:** que o Argon2id em si é seguro. Isso não é demonstrável —
é uma hipótese sustentada por dez anos de criptanálise pública sem quebra.

A postura honesta é reconhecer a cadeia de confiança inteira:

```
você confia no DPGen
  → que confia no hash-wasm e no node:crypto (verificados um contra o outro)
    → que confiam na especificação Argon2id (RFC 9106)
      → que confia no BLAKE2b
        → que confia em hipóteses de dificuldade computacional
          → que ninguém sabe demonstrar
```

Toda criptografia aplicada termina nesse mesmo ponto. O que se pode fazer é
encurtar a cadeia, torná-la visível e verificar cada elo que for verificável. É o
que este projeto tenta fazer.

---

## 7. Para ir mais fundo

- **Node.js `crypto.argon2`:** https://nodejs.org/api/crypto.html
- **libargon2** — a implementação de referência em C dos autores do algoritmo:
  https://github.com/P-H-C/phc-winner-argon2
- [Documentação do Argon2id neste projeto](../hash-wasm/)
- [Especificação `dpgen:v2`](../../../spec/dpgen-v2.md)

---

| ← Anterior | Índice | Próximo → |
|---|---|---|
| [Aritmética](../bigint-aritmetica/) | [Documentação](../../README.md) | [Vitest](../vitest/) |
