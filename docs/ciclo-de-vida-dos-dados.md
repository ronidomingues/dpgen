# Qual o ciclo de vida dos dados de entrada no sistema?

Este documento rastreia **cada dado** que você digita no DPGen: onde ele nasce,
por onde passa, em que se transforma, quantas cópias existem, quando morre — e o
que, honestamente, não se consegue apagar.

---

## Resposta curta

> Os dados de entrada existem **apenas na memória volátil da aba do navegador**,
> pelo tempo em que ela estiver aberta. Eles nunca tocam disco, nunca tocam a
> rede, e nunca chegam a servidor nenhum. A senha-mestra atravessa quatro
> contextos de memória (DOM → JavaScript → Web Worker → WebAssembly), é
> transformada em 128 bytes, e esses bytes são zerados assim que a senha é
> montada. Fechar a aba encerra tudo.

O resto deste documento detalha cada afirmação e mostra como verificá-la.

---

## 1. Os dados de entrada

| Dado | Secreto? | Exemplo | Origem |
|---|---|---|---|
| **Senha-mestra** | **Sim** — o único segredo do sistema | `correct horse battery staple` | Teclado |
| Serviço | Não | `github.com` | Teclado ou URL de receita |
| Login | Não | `roni` | Teclado ou URL de receita |
| Versão (contador) | Não | `1` | Botões ou URL de receita |
| Formato (política) | Não | 16 caracteres, todas as classes | Chips ou URL de receita |
| Perfil de custo | Não | `balanced` | Opções avançadas ou URL de receita |

A assimetria é o projeto inteiro: **um segredo, cinco parâmetros públicos.** Os
públicos podem ser anotados num papel, gravados numa URL ou ditos em voz alta sem
consequência. O segredo não sai da sua cabeça e da memória volátil da aba.

---

## 2. O ciclo, em cinco fases

```
        ┌─────────────────────────────────────────────────────────────────┐
        │  FASE 1 · NASCIMENTO                            thread principal │
        │                                                                  │
        │   teclado ──► elemento <input> no DOM ──► useState (JavaScript)  │
        │                                                                  │
        │   proteções: autocomplete=off · spellcheck=false                 │
        │              data-1p-ignore · sem <form action>                  │
        └────────────────────────────┬─────────────────────────────────────┘
                                     │
        ┌────────────────────────────▼─────────────────────────────────────┐
        │  FASE 2 · TRÂNSITO                     structuredClone (cópia)   │
        │                                                                  │
        │   postMessage({ master, service, login, counter, policy, cost }) │
        │                             │                                    │
        │                             ▼                                    │
        │              ═══ fronteira do Web Worker ═══                     │
        └────────────────────────────┬─────────────────────────────────────┘
                                     │
        ┌────────────────────────────▼─────────────────────────────────────┐
        │  FASE 3 · TRANSFORMAÇÃO                        thread do worker  │
        │                                                                  │
        │   públicos ──► NFKC + minúsculas ──► SHA-256 ──► salt (32 bytes) │
        │                                                    │             │
        │   mestra ────► NFKC ───────────────────────────────┤             │
        │                                                    ▼             │
        │                                       ╔═══════════════════════╗  │
        │                                       ║ Argon2id — memória    ║  │
        │                                       ║ linear do WebAssembly ║  │
        │                                       ║ 64 MiB · 3 passagens  ║  │
        │                                       ╚═══════════╤═══════════╝  │
        │                                                   │ 128 bytes    │
        │                                                   ▼              │
        │                                          BigInt ──► senha        │
        │                                                   │              │
        │                                    key.fill(0) ◄──┘  ← zeragem   │
        └────────────────────────────┬─────────────────────────────────────┘
                                     │
        ┌────────────────────────────▼─────────────────────────────────────┐
        │  FASE 4 · EXIBIÇÃO                              thread principal │
        │                                                                  │
        │   postMessage({ senha, tempo }) ──► useState ──► tela            │
        │                                                                  │
        │   mascarada por padrão · cópia com autodestruição em 30 s        │
        └────────────────────────────┬─────────────────────────────────────┘
                                     │
        ┌────────────────────────────▼─────────────────────────────────────┐
        │  FASE 5 · MORTE                                                  │
        │                                                                  │
        │   "Limpar tudo"  →  estado zerado + worker.terminate()           │
        │   fechar a aba   →  todos os contextos destruídos                │
        │                                                                  │
        │   NADA foi gravado. NADA foi enviado.                            │
        └──────────────────────────────────────────────────────────────────┘
```

---

## 3. Fase 1 — Nascimento

A senha-mestra entra por um campo de texto comum, com quatro camadas de proteção
contra vazamentos que aconteceriam por padrão:

```tsx
<Field
  type={showMaster ? 'text' : 'password'}
  autoComplete="off"        // o navegador não oferece salvar
  autoCapitalize="off"      // o teclado do celular não altera o texto
  autoCorrect="off"         // idem
  spellCheck={false}        // corretores não enviam o texto para a nuvem
  data-1p-ignore=""         // 1Password ignora o campo
  data-lpignore="true"      // LastPass idem
  data-bwignore="true"      // Bitwarden idem
/>
```

O `spellCheck={false}` é o menos óbvio e o mais importante: **alguns corretores
ortográficos enviam o texto digitado para servidores remotos** para sugerir
correções. Num campo de senha-mestra, isso seria um vazamento direto.

Não existe nenhum `<form>` com `action` na página. Não há para onde submeter, nem
por acidente.

Neste ponto o dado existe em **duas** cópias na thread principal:

1. o valor do elemento `<input>` no DOM;
2. a string em `useState`, no heap do JavaScript.

### Nascimento alternativo: a URL de receita

Os dados **públicos** podem entrar por outro caminho: um link salvo pelo usuário.

```
https://andradasdev.github.io/dpgen/#v=1&s=github.com&u=roni&c=1&n=16&f=1111&y=safe&x=0&k=balanced
```

Três propriedades importantes:

- Está no **fragmento** (`#`), que por especificação do HTTP **não é enviado ao
  servidor** em requisição nenhuma.
- **Não existe campo para a senha-mestra.** O tipo `Recipe` não tem `master`, e
  um teste guarda essa intenção contra alterações futuras.
- A leitura é defensiva: valores fora de faixa são limitados, e um fragmento
  irreconhecível (como `#faq`) é simplesmente ignorado.

A interface avisa o custo: o link **revela quais serviços você usa**, e o
histórico do navegador costuma sincronizar na nuvem.

---

## 4. Fase 2 — Trânsito para o worker

```ts
const request: DeriveRequest = { id: requestId.current, input }
ensureWorker().postMessage(request)
```

`postMessage` usa o **algoritmo de clonagem estruturada**: os dados são
serializados e recriados no worker. Não há memória compartilhada.

Consequência que importa para este documento: **agora existe uma segunda cópia da
senha-mestra**, no heap do worker. A original permanece na thread principal.
Apagar apenas uma das duas não bastaria — e é por isso que "Limpar tudo" faz as
duas coisas (seção 7).

Vale ser preciso sobre a fronteira: um Web Worker **não é um limite de
segurança**. Ele é um limite de *execução*, que existe para não travar a
interface. Código malicioso na mesma origem alcançaria os dois contextos.

---

## 5. Fase 3 — Transformação

É aqui que os dados deixam de ser o que você digitou.

### 5.1 Os públicos viram salt

```
"  GitHub.COM  "  ──NFKC──► "  github.com  " ──trim──► "github.com"
"  RONI "         ──────────────────────────────────► "roni"
```

A normalização agressiva existe para que um espaço colado sem querer não custe o
acesso à conta. A senha-mestra **não** passa por ela: espaços e maiúsculas são
parte do segredo.

Cada campo entra com o seu tamanho em bytes na frente (`<tamanho>:<bytes>`), o que
impede colisões entre contas diferentes, e o conjunto passa pelo SHA-256:

```
8:dpgen:v2 10:github.com 4:roni 1:1 14:16|1111|safe|0   (sem os espaços)
                          │
                       SHA-256
                          │
                          ▼
                  salt — 32 bytes públicos
```

→ [Como e por quê](./bibliotecas/webcrypto-sha256/)

### 5.2 O segredo encontra o salt

```
Argon2id(
  password    = NFKC(senha-mestra),
  salt        = os 32 bytes acima,
  memorySize  = 65 536 KiB,     // 64 MiB alocados na memória linear do WASM
  iterations  = 3,
  parallelism = 1,
  hashLength  = 128
)  →  128 bytes
```

Este é o ponto de não retorno. Depois daqui, **a senha-mestra deixou de existir
no fluxo** — o que segue são 128 bytes dos quais ninguém volta ao segredo.

Durante os ~300 ms de execução, a senha-mestra existe também numa **terceira**
cópia: dentro da memória linear do módulo WebAssembly.

→ [Como e por quê](./bibliotecas/hash-wasm/)

### 5.3 Os bytes viram senha

```
128 bytes ──► BigInt de 1024 bits ──► divisões sucessivas ──► "VtM<64a8=E0$2Pr!"
```

→ [Como e por quê](./bibliotecas/bigint-aritmetica/)

### 5.4 A primeira zeragem

```ts
try {
  return renderPassword(key, policy)
} finally {
  key.fill(0)     // limpeza best-effort
}
```

Os 128 bytes derivados são sobrescritos com zeros assim que a senha é montada. O
`finally` garante que isso aconteça mesmo se a renderização lançar erro.

O comentário no código é deliberadamente modesto — `best-effort` —, e a seção 8
explica por quê.

---

## 6. Fase 4 — Exibição

A senha volta pela mesma fronteira, e a partir daqui o objetivo muda: **limitar a
exposição**.

**Mascarada por padrão.** Uma senha nova sempre começa oculta, mesmo que a
anterior estivesse visível:

```tsx
useEffect(() => setRevealed(false), [password])
```

Na maioria das vezes o usuário quer copiar, não ler.

**Cópia com autodestruição.** A área de transferência é sobrescrita após 30
segundos — se o conteúdo ainda for a senha:

```ts
navigator.clipboard.readText().then((current) => {
  if (current === lastCopied.current) return navigator.clipboard.writeText('')
})
```

Melhor-esforço, e a interface diz isso: *"Tentamos limpar a área de transferência
em 30 segundos — nem todo navegador permite."*

**Aviso de resultado obsoleto.** Se algum parâmetro mudar depois da geração, o
painel avisa que a senha na tela não corresponde mais ao formulário. Copiá-la
seria um erro silencioso.

---

## 7. Fase 5 — Morte

### Por ação do usuário

```ts
function handleClear() {
  setMaster(''); setService(''); setLogin(''); setCounter(1)
  setPolicy(DEFAULT_POLICY); setCost(DEFAULT_COST_PROFILE)
  setShowMaster(false); setTouched(false)
  derivedSignature.current = null
  reset()                                    // ← encerra o worker
  if (window.location.hash) {
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }
}
```

O `reset()` chama `worker.terminate()`, que encerra a thread e libera a memória
dela — onde estavam a segunda cópia da senha-mestra e a memória linear do
WebAssembly. É o apagamento mais completo disponível em JavaScript.

A limpeza do fragmento da URL fecha o círculo: sem ela, a receita reapareceria ao
recarregar, e o botão não teria cumprido o que promete.

### Por fechamento da aba

Todos os contextos são destruídos: DOM, heap do JavaScript, thread do worker,
memória do WebAssembly. Como nada foi gravado, não há resíduo a recuperar.

### Por gerar outra senha

```ts
const derive = useCallback((input) => {
  requestId.current += 1
  setStatus('working'); setError(null); setResult(null)   // ← senha anterior descartada
  …
})
```

---

## 8. O que **não** se consegue apagar

Esta seção existe porque um documento sobre ciclo de vida de dados que só
listasse sucessos seria propaganda, não documentação.

### 8.1 Cópias deixadas pelo coletor de lixo

JavaScript não oferece apagamento garantido de memória. Strings são **imutáveis**:
`setMaster('')` não sobrescreve a string antiga, apenas deixa de referenciá-la. O
coletor de lixo a recolherá em algum momento — e pode já tê-la **movido** durante
uma compactação de heap, deixando cópias que o programa não alcança.

`key.fill(0)` funciona porque `Uint8Array` é mutável e tem memória própria. Ainda
assim, o coletor pode ter movido esse buffer antes.

**Conclusão honesta:** zerar é melhor que não zerar, e não é o mesmo que apagar.
Nenhuma aplicação web resolve isso — é uma limitação da plataforma, não deste
projeto.

### 8.2 Memória virtual em disco

Se o sistema operacional decidir paginar a memória do navegador para o disco
(swap), qualquer um dos dados pode acabar gravado — sem que a página saiba ou
possa impedir.

Mitigação real: criptografia de disco completa. Fora do alcance da aplicação.

### 8.3 Histórico de área de transferência

Windows (`Win+V`), macOS com gerenciadores de terceiros, Android e várias
distribuições Linux mantêm **histórico** de itens copiados. A senha pode ter sido
capturada nos primeiros segundos, antes da limpeza automática.

Mitigação: desativar o histórico de clipboard, ou digitar a senha em vez de
copiar.

### 8.4 A tela

Captura de tela, gravação, espelhamento, câmera, alguém olhando por cima do
ombro. A senha revelada e — de forma mais duradoura — a **impressão digital**
ficam expostas.

A impressão digital (o escudo ao lado do campo) merece atenção especial: ela não muda
nunca e expõe 24 bits da senha-mestra completa. Por isso só é calculada **quando você
toca no escudo**, some em 10 segundos e usa Argon2id (testar um palpite contra ela
custa o mesmo que testar um palpite de senha no perfil padrão). Ainda assim, não a fotografe nem a compartilhe.

→ [A história e a conta da versão anterior (HMAC)](./bibliotecas/webcrypto-hmac/#6-para-quem-estuda-matemática-quanto-custa-exatamente)

### 8.5 O aparelho comprometido

Keylogger, malware ou extensão maliciosa de navegador leem a senha-mestra
**enquanto você digita**, antes de qualquer proteção deste documento entrar em
ação.

Nenhum esquema de derivação resolve isso. É a primeira linha da lista do que o
sistema **não** protege, no [SECURITY.md](../SECURITY.md).

---

## 9. O que nunca acontece

| | Verificação |
|---|---|
| **Nada vai para a rede** | Após o carregamento, zero requisições. Nenhum host externo — nem fonte, nem CDN, nem analytics. A CSP começa com `default-src 'none'` |
| **Nada é gravado** | Nenhuma chamada a `localStorage`, `sessionStorage`, `document.cookie` ou `indexedDB` em todo o código de aplicação |
| **A senha-mestra nunca entra na URL** | O tipo `Recipe` não tem campo para ela; um teste garante isso |
| **O fragmento nunca vai ao servidor** | Por especificação do HTTP |

### A única persistência do projeto

O service worker guarda **os arquivos do programa** — HTML, JavaScript, CSS,
fontes, ícones — para o site funcionar offline. Ele **não** guarda dados do
usuário.

A distinção em uma frase: **o cache guarda a calculadora, não as contas que você
fez nela.**

---

## 10. Como verificar você mesmo

Nenhuma das afirmações acima precisa ser aceita por confiança.

### Em 30 segundos, sem ferramenta nenhuma

```
1. abra o site
2. ative o modo avião
3. recarregue a página
4. gere uma senha
```

Se funcionar, a alegação de que nada é enviado está provada de um jeito que
nenhuma auditoria de código substitui. Um site que precisasse de servidor **não
conseguiria** fazer isso.

### Com as ferramentas do navegador (F12)

**Aba Rede:** recarregue. Todas as requisições são para o próprio domínio.

**Aba Aplicativo → Armazenamento:** use o site inteiro — digite a mestra, gere,
copie, troque idioma e tema. Depois confira:

```
localStorage    → vazio
sessionStorage  → vazio
Cookies         → vazio
IndexedDB       → vazio
Cache Storage   → workbox-precache (só arquivos estáticos)
```

**Aba Console:**

```js
Object.keys(localStorage).length   // 0
document.cookie                    // ""
```

### Resultado da verificação automatizada

Executada em Firefox real, com o fluxo completo do usuário:

```
localStorage vazio ([])                                    ✓
sessionStorage vazio ([])                                  ✓
sem cookies ("")                                           ✓
sem IndexedDB da aplicação ([])                            ✓
senha-mestra não aparece em nenhum armazenamento nem na URL ✓
zero requisições externas (nenhuma)                        ✓
a página carrega offline                                   ✓
deriva offline a mesma senha: VtM<64a8=E0$2Pr!             ✓
```

→ [Detalhes em testes, build e deploy](./codigo/04-testes-build-deploy.md)

---

## 11. Comparação: o que muda em relação a um cofre

| | Gerenciador tradicional | DPGen |
|---|---|---|
| Onde a senha fica | Arquivo cifrado, em disco e na nuvem | **Em lugar nenhum** — é recalculada |
| Ciclo de vida | Permanente, até ser apagada | Existe apenas durante a sessão |
| O que vaza se o cofre vazar | Todas as senhas (protegidas pela mestra) | Não há cofre |
| O que vaza se o aparelho for comprometido | Tudo | A mestra, enquanto digitada |
| Sincronização | Necessária | Não existe |
| Recuperação se esquecer a mestra | Códigos de recuperação, às vezes | **Nenhuma** |
| Metadados (perguntas de segurança, códigos) | Guardados | Não cobertos |

O DPGen troca um risco por outro. Ele elimina a existência do cofre — e com ela,
toda uma classe de vazamentos, backups e sincronizações. Em troca, exige que você
lembre a senha-mestra e os parâmetros, e não oferece recuperação alguma.

Não é estritamente melhor. É um compromisso diferente, e este documento existe
para que você possa avaliá-lo com informação completa em vez de confiança.

---

## Leitura relacionada

- [Modelo de segurança](../SECURITY.md) — o que protege e o que não protege
- [Especificação `dpgen:v2`](../spec/dpgen-v2.md) — o algoritmo, formalmente
- [O código explicado](./codigo/) — arquivo por arquivo
- [As bibliotecas](./bibliotecas/) — a matemática por trás de cada peça

---

| ← Anterior | Índice |
|---|---|
| [4 — Testes, build e deploy](./codigo/04-testes-build-deploy.md) | [Documentação](./README.md) |
