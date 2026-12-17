# Manual: deploy cross-repo para GitHub Pages via GitHub Actions

Este manual descreve, do zero e sem pressupor conhecimento prévio, como publicar
um site estático em um repositório **diferente** daquele onde o código vive.

É o pipeline usado pelo DPGen:

| | Repositório | Papel |
|---|---|---|
| **A** (fonte) | `ronidomingues/dpgen` — perfil pessoal | Guarda o código, roda os testes e gera a pasta `dist/` |
| **B** (destino) | `andradasdev/dpgen` — organização | Recebe só o `dist/` e serve o site pelo GitHub Pages |

Resultado final: **https://andradasdev.github.io/dpgen/**

Esse padrão serve para manter o código-fonte na sua conta pessoal enquanto o site
oficial aparece sob o nome da organização.

> **Se você só quer refazer o deploy do DPGen**, pule para a
> [seção 14 (checklist)](#14-checklist-de-execução). As seções 1 a 13 explicam cada
> passo em detalhe.

---

## 1. Por que isso não funciona "de graça"

Todo workflow do GitHub Actions recebe automaticamente um token chamado
`GITHUB_TOKEN`. Ele é prático, mas tem um limite intransponível: **só dá permissão
sobre o repositório onde o workflow está rodando.**

Como aqui o workflow roda no repositório A e precisa **escrever** no repositório
B — que é de outro dono — o `GITHUB_TOKEN` não serve. É preciso criar
manualmente uma credencial com permissão explícita sobre B: um **Fine-grained
personal access token (PAT)**.

O caminho completo da credencial é:

```
você cria o token  ─►  guarda como "secret" no repo A  ─►  o workflow lê o secret
                                                            e usa para escrever no repo B
```

O token **nunca** entra no código. Ele fica no cofre de secrets do GitHub, e o
workflow o referencia por nome.

---

## 2. Conceitos do GitHub Pages que afetam as decisões

### 2.1 Tipos de site e a URL resultante

| Tipo | Nome exigido do repositório | URL |
|---|---|---|
| Site de usuário/organização (raiz) | `<owner>.github.io` (nome exato) | `https://<owner>.github.io` |
| Site de projeto | qualquer nome | `https://<owner>.github.io/<repo>/` |

Existe **um** site raiz por conta ou organização, e **um** site de projeto por
repositório.

O DPGen é um site de projeto: o repositório se chama `dpgen`, então a URL ganha o
sufixo `/dpgen/`. **Guarde esse detalhe** — ele reaparece na seção 6 e é a causa
número um de site publicado com a tela em branco.

### 2.2 Repositório privado exige plano pago

- **GitHub Free** (pessoal ou organização): Pages só funciona com repositório **público**.
- **GitHub Pro** (pessoal) ou **GitHub Team** e superiores (organização): Pages
  funciona também com repositório **privado**.

Repositório privado não é o mesmo que site privado: no plano pago, você escolhe
separadamente em *Settings → Pages → Visibility* se o site é público ou restrito
a membros. Dá, portanto, para esconder o código e ainda assim publicar o site
para todo mundo.

Confira o plano da organização em:

```
github.com/organizations/<sua-org>/settings/billing
```

---

## 3. Arquitetura do pipeline

```
┌──────────────────────────────┐               ┌──────────────────────────────┐
│  Repo A — fonte              │               │  Repo B — destino / Pages    │
│  ronidomingues/dpgen         │  git push     │  andradasdev/dpgen           │
│                              │ ────────────► │                              │
│  • código-fonte              │  só o dist/   │  • só arquivos estáticos     │
│  • testes                    │               │  • branch main reescrito     │
│  • workflow de build         │  autenticado  │    a cada deploy             │
│                              │  com o PAT    │  • Pages serve daqui         │
└──────────────────────────────┘               └──────────────────────────────┘
                                                              │
                                                              ▼
                                             https://andradasdev.github.io/dpgen/
```

Consequência importante do desenho: **o repositório B não guarda histórico nem
código**. O workflow faz `git push --force` de um único commit novo, o que apaga o
histórico do branch de destino a cada publicação. Nunca edite nada diretamente em B — qualquer alteração
some no próximo deploy.

---

## 4. Passo 1 — preparar o repositório de destino (B)

1. Na organização, crie o repositório `dpgen` (ou confirme que ele já existe).
2. Ele pode nascer completamente vazio: o primeiro deploy preenche tudo.
3. **Ainda não configure o Pages.** A opção de escolher o branch só aparece
   depois que existir pelo menos um commit no branch. Isso é feito na seção 7.

---

## 5. Passo 2 — liberar tokens fine-grained na organização

Esta etapa costuma ser esquecida e produz um erro `403` que parece inexplicável,
porque tudo o mais está certo.

Por padrão, muitas organizações **bloqueiam** o acesso via fine-grained tokens.
Um *owner* da organização precisa liberar:

```
Organização → Settings → Third-party Access → Personal access tokens → Settings
```

Escolha uma das opções:

- **Allow access via fine-grained personal access tokens** — libera o uso.
- Marque também **Require administrator approval** se quiser revisar cada token
  (é o mais seguro; só lembre que aprovar vira um passo obrigatório na seção 6).

Se a organização estiver com "Do not allow", nenhum token funcionará, por mais
correto que ele seja.

---

## 6. Passo 3 — criar o Fine-grained personal access token

O token é criado na **sua conta pessoal**, mas apontando para a **organização de
destino**. Essa inversão é o ponto que mais confunde.

### 6.1 Onde criar

```
GitHub → foto de perfil (canto superior direito) → Settings
       → Developer settings  (última opção do menu lateral esquerdo, no rodapé)
       → Personal access tokens → Fine-grained tokens
       → Generate new token
```

Atalho direto: `github.com/settings/personal-access-tokens`

### 6.2 O que preencher

| Campo | Valor | Por quê |
|---|---|---|
| **Token name** | `dpgen-deploy-andradasdev` | Nome livre, mas descritivo: você vai reencontrá-lo daqui a um ano |
| **Resource owner** | `andradasdev` | **O dono do repositório de DESTINO**, não a sua conta pessoal. Se marcar a sua conta, o token não terá poder nenhum sobre a organização |
| **Expiration** | 90 dias, ou uma data escolhida | Fine-grained tokens **sempre** expiram. Veja a seção 10 sobre renovação |
| **Repository access** | `Only select repositories` → marque `dpgen` | Nunca use "All repositories": um vazamento desse token daria acesso de escrita a tudo |
| **Permissions → Repository permissions → Contents** | `Read and write` | É a permissão que autoriza o `git push`. `Read-only` resulta em `403` |

As demais permissões podem ficar em `No access`. O deploy precisa apenas de
`Contents`.

> **Por que `Contents` basta:** o workflow só faz um `git push` de arquivos. Ele
> não cria issues, não mexe em Actions do repositório B e não altera
> configurações. Dar mais permissão que isso só aumenta o estrago de um eventual
> vazamento.

### 6.3 Copiar o token

Ao clicar em **Generate token**, o valor aparece **uma única vez**, no formato
`github_pat_...`. Copie imediatamente. Se perder, não há como recuperar — só
gerar outro.

### 6.4 Aprovar o token, se necessário

Se a organização exigir aprovação (seção 5), o token nasce como **Pending** e
**não funciona** até ser aprovado. Um *owner* precisa ir em:

```
Organização → Settings → Personal access tokens → Pending requests
```

e aprovar a solicitação.

Enquanto estiver pendente, o workflow falha com `403` — apesar de o token existir
e parecer correto. É a causa mais comum de erro neste manual inteiro.

---

## 7. Passo 4 — guardar o token como secret no repositório A

O token precisa chegar ao workflow sem nunca aparecer no código.

No repositório **A** (`ronidomingues/dpgen`):

```
Settings → Secrets and variables → Actions → aba "Secrets"
        → New repository secret
```

| Campo | Valor |
|---|---|
| **Name** | `DPGEN_ANDRADASDEV` |
| **Secret** | o valor `github_pat_...` copiado no passo anterior |

Cuidados:

- Cole o valor **sem espaços em volta e sem quebra de linha no final**. Um
  caractere invisível a mais quebra a autenticação com uma mensagem enganosa.
- O **nome** precisa bater **exatamente** com o que o workflow referencia em
  `secrets.DPGEN_ANDRADASDEV`. Maiúsculas e minúsculas importam.
- Depois de salvo, o GitHub nunca mais mostra o valor. Só é possível
  sobrescrevê-lo (*Update*) ou apagá-lo.

---

## 8. Passo 5 — o workflow no repositório A

Arquivo: `.github/workflows/build-and-push-to-andradasdev.yml`

```yaml
name: Build and Push to andradasdev/dpgen

on:
  push:
    branches: [main]
  workflow_dispatch:        # permite disparar manualmente pela aba Actions

concurrency:
  group: pages
  cancel-in-progress: false

permissions:
  contents: read

jobs:
  build-and-push:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write # assinatura da proveniência
      attestations: write
    steps:
      # Todas as actions fixadas por SHA de commit (o comentário diz a versão).
      - uses: actions/checkout@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09 # v5
        with:
          persist-credentials: false

      - uses: actions/setup-node@a0853c24544627f65ddf259abe73b1d18a591444 # v5
        with:
          node-version: '24'
          cache: npm

      - run: npm ci
      - run: npm run vectors
      - run: npm test
      - run: npm audit --omit=dev

      - name: Build
        run: npm run build
        env:
          BASE_PATH: /dpgen/

      - uses: actions/attest-build-provenance@4d101475d8b20a2381f78447822ac1eab6504dd8 # v4.2.2
        with:
          subject-path: dist/**

      - name: Publicar dist em andradasdev/dpgen
        env:
          DEPLOY_TOKEN: ${{ secrets.DPGEN_ANDRADASDEV }}
          SOURCE_SHA: ${{ github.sha }}
        run: |
          set -euo pipefail
          auth="$(printf 'x-access-token:%s' "$DEPLOY_TOKEN" | base64 -w0)"
          echo "::add-mask::$auth"
          cd dist
          git init -q -b main
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add -A
          git commit -q -m "deploy: ${GITHUB_REPOSITORY}@${SOURCE_SHA}"
          git -c "http.https://github.com/.extraheader=AUTHORIZATION: basic ${auth}" \
            push --force https://github.com/andradasdev/dpgen.git main
```

(O arquivo completo, com todos os comentários, está em
[`.github/workflows/`](../.github/workflows/build-and-push-to-andradasdev.yml).)

### 8.1 Linha a linha, o que importa

**Actions fixadas por SHA** — uma tag móvel (`@v5`) pode ser reapontada para código
malicioso. O SHA não. O comentário ao lado diz qual versão ele representa.

**`permissions: contents: read`** — o `GITHUB_TOKEN` do job só lê o código. Quem
escreve no repositório B não é ele, e sim o token do secret.

**O token só aparece no último passo.** Antes, uma action de terceiros
(`peaceiris/actions-gh-pages`) recebia o token pessoal: se ela fosse comprometida,
um atacante trocaria o JavaScript servido. Agora só o `git push` do último passo o
vê, e `persist-credentials: false` impede que o `checkout` o deixe no disco.

**`git push --force ... main`** — o equivalente do antigo `force_orphan`: cada deploy
recria o branch do zero, com **um único commit** (`git init` dentro de `dist/`).
Sem isso, o repositório B acumularia um commit de build por push, para sempre.
A consequência é que B não tem histórico para auditar; a proveniência vem do
atestado e da mensagem do commit (`deploy: <repositório>@<SHA de origem>`).

**`attest-build-provenance`** — assina, no Sigstore, que cada arquivo de `dist/`
foi gerado por este workflow a partir deste commit.

**`BASE_PATH: /dpgen/`** — o mais sutil e o mais destrutivo quando errado.

### 8.2 O `BASE_PATH` e a tela branca

Um site de projeto é servido em `https://andradasdev.github.io/dpgen/`, ou seja,
dentro de uma **subpasta**. Se o build gerar referências absolutas para a raiz
(`/assets/index.js`), o navegador procurará em
`https://andradasdev.github.io/assets/index.js` — que não existe. O resultado é
uma página em branco, sem erro visível além de `404` no console.

Por isso o build recebe `BASE_PATH=/dpgen/`, que o `vite.config.ts` consome:

```ts
const base = process.env.BASE_PATH ?? '/dpgen/'
```

Regras práticas:

- O valor é o nome do repositório de **destino** (B), não do fonte (A). Hoje os
  dois se chamam `dpgen`, então dá na mesma — mas fixar explicitamente evita
  quebra silenciosa se um dos dois for renomeado.
- Precisa começar **e** terminar com barra: `/dpgen/`.
- Se algum dia o site virar site raiz (repositório `andradasdev.github.io`), o
  valor passa a ser apenas `/`.

### 8.3 Jekyll e o arquivo `.nojekyll`

Por padrão, o GitHub Pages passa o conteúdo por um processador chamado Jekyll,
que **ignora arquivos e pastas começados com `_`** — exatamente o padrão de nomes
que muitos bundlers geram. O resultado seriam arquivos faltando sem explicação.

A solução é um arquivo vazio chamado `.nojekyll` na raiz do site. Neste projeto
ele vem de `public/.nojekyll`, que o Vite copia para o `dist/`; como o `git push` publica
o `dist/` como está, é esse arquivo que vale.

---

## 9. Passo 6 — ligar o Pages no repositório B

Faça isto **depois** do primeiro deploy bem-sucedido, quando o branch `main` de B
já existir com o conteúdo.

Em `andradasdev/dpgen`:

```
Settings → Pages
```

| Campo | Valor |
|---|---|
| **Source** | `Deploy from a branch` |
| **Branch** | `main` (o branch para onde o workflow faz push) |
| **Folder** | `/ (root)` |

Clique em **Save**.

> **Sobre o "workflow" do repositório B:** você não precisa escrever nenhum
> arquivo de workflow lá. Ao salvar essa configuração, o GitHub passa a rodar
> sozinho um workflow chamado **`pages-build-deployment`**, que você verá na aba
> *Actions* do repositório B a cada publicação. Ele é gerado e mantido pelo
> próprio GitHub.

A partir daí, todo push do repositório A dispara a cadeia completa:

```
push em A → build + testes → push do dist em B → pages-build-deployment em B → site no ar
```

A primeira publicação pode levar alguns minutos e o DNS pode demorar mais um
pouco para propagar.

---

## 10. Verificando que funcionou

1. **Repositório A → aba Actions**: o workflow *Build and Push to
   andradasdev/dpgen* deve estar verde. Se falhou, abra o job e veja em qual
   passo parou.
2. **Repositório B → aba Code**: deve conter os arquivos do build (`index.html`,
   `assets/`, `icons/`…) e **um único commit**.
3. **Repositório B → aba Actions**: o `pages-build-deployment` deve estar verde.
4. **Abra https://andradasdev.github.io/dpgen/** — a página deve carregar
   completa.
5. Se a página abrir **em branco**, pressione F12 e olhe o console. Vários `404`
   em `/assets/...` confirmam problema de `BASE_PATH` (seção 8.2).

---

## 11. Renovação do token

Fine-grained tokens **sempre** expiram — não existe opção "sem validade". Quando
a data chegar, o deploy passa a falhar com `403` do nada, sem nenhuma mudança no
código.

Para renovar:

1. `github.com/settings/personal-access-tokens` → abra o token → **Regenerate
   token** (mantém as mesmas permissões) ou crie um novo seguindo a seção 6.
2. Se a organização exigir aprovação, aprove de novo.
3. Atualize o secret `DPGEN_ANDRADASDEV` no repositório A (*Update*).

O GitHub envia um e-mail avisando da expiração próxima. Vale anotar a data na
agenda mesmo assim.

---

## 12. Diagnóstico — erro 403 no push

Mensagem típica no log do Actions:

```
remote: Permission to andradasdev/dpgen.git denied to <usuario>.
fatal: unable to access 'https://github.com/andradasdev/dpgen.git/':
The requested URL returned error: 403
```

Verifique nesta ordem, da causa mais comum para a mais rara:

1. **Token pendente de aprovação** (seção 6.4) — confira em *Organização →
   Settings → Personal access tokens → Pending requests*. Enquanto estiver
   *Pending*, o token não vale nada.
2. **Organização bloqueia fine-grained tokens** (seção 5) — se a política estiver
   em "Do not allow", nenhum token funciona.
3. **Resource owner errado** (seção 6.2) — o token precisa ter sido criado com
   *Resource owner* = `andradasdev`, não a sua conta pessoal. Esse campo **não
   pode ser editado depois**: é necessário criar outro token.
4. **Permissão incompleta** — `Contents` precisa estar em `Read and write`.
5. **Repositório não incluído** — em *Repository access*, confirme que `dpgen`
   está de fato selecionado.
6. **Nome do secret divergente** — o nome em *Settings → Secrets and variables →
   Actions* do repo A tem que ser idêntico ao usado no YAML.
7. **Token expirado** (seção 11).

### 12.1 Teste manual, fora do Actions

Isola se o problema é do token ou de como ele chega ao workflow:

```bash
git clone https://SEU_TOKEN_AQUI@github.com/andradasdev/dpgen.git teste-permissao
```

- **Falhou com 403** → o problema é o token ou suas permissões: itens 1 a 5 e 7.
- **Funcionou** → o token está certo; o problema é o secret no repositório A:
  item 6.

Apague a pasta `teste-permissao` depois — a URL com o token fica gravada em
`.git/config`.

---

## 13. Outros erros comuns

| Sintoma | Causa provável | Onde olhar |
|---|---|---|
| Página em branco, `404` em `/assets/...` | `BASE_PATH` errado ou ausente | Seção 8.2 |
| `404` na URL inteira | Pages não habilitado, ou branch/pasta errados | Seção 9 |
| Arquivos com `_` no nome faltando | Jekyll processando o site | Seção 8.3 |
| Deploy verde, mas site com conteúdo antigo | Cache do navegador ou do service worker | Recarregue com Ctrl+Shift+R |
| `npm test` falha no CI e o deploy nem roda | Teste quebrado de verdade — é proposital | Corrija antes de publicar |
| Workflow nem inicia | Push foi em outro branch que não `main` | `on.push.branches` no YAML |

> No DPGen, os passos `npm run vectors` e `npm test` rodam **antes** do deploy de
> propósito: eles verificam que o algoritmo continua gerando exatamente as mesmas
> senhas. Um build que quebre essa reprodutibilidade não pode chegar ao ar, então
> deixar o deploy falhar é o comportamento correto.

---

## 14. Checklist de execução

Para repetir o processo em outro projeto, na ordem:

- [ ] Criar o repositório de destino B (pode ficar vazio).
- [ ] Conferir se o plano permite Pages com a visibilidade desejada (seção 2.2).
- [ ] Liberar fine-grained tokens na organização (seção 5).
- [ ] Criar o PAT: *Resource owner* = organização de destino, acesso só ao repo
      de destino, `Contents: Read and write` (seção 6).
- [ ] Aprovar o token na organização, se exigido (seção 6.4).
- [ ] Salvar o token como secret no repositório **fonte** (seção 7).
- [ ] Adicionar o workflow de build + push no repositório fonte (seção 8).
- [ ] Ajustar o `BASE_PATH` para o nome do repositório de **destino** (seção 8.2).
- [ ] Fazer um push na `main` e conferir o workflow verde.
- [ ] Habilitar o Pages no repositório B apontando para o branch publicado
      (seção 9).
- [ ] Abrir a URL final e conferir no console que não há `404` (seção 10).
- [ ] Anotar a data de expiração do token (seção 11).
