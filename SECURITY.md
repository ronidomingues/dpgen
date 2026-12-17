# Modelo de segurança

## O segredo

A senha-mestra é o **único** segredo do sistema. Todo o resto — serviço, login,
versão, formato, perfil de custo — é público e entra no salt.

Consequência direta: a força de todas as suas senhas é a força da senha-mestra,
multiplicada pelo custo do Argon2id. Uma mestra que já apareceu num vazamento
conhecido não é salva por KDF nenhum.

## Do que protege

| Ameaça | Como |
|---|---|
| Vazamento de cofre | Não existe cofre. Nada é gravado no aparelho nem em servidor. |
| Interceptação de sincronização | Não há sincronização. Cada aparelho recalcula localmente. |
| Reuso de senha entre sites | O serviço entra no salt; senhas de sites diferentes são independentes. |
| Correlação entre variantes | O formato entra no salt; a versão de 12 caracteres não revela nada sobre a de 32. |
| Força bruta em GPU/ASIC | Argon2id com 64 MiB por tentativa inviabiliza o paralelismo massivo. |
| Dependência do projeto | Algoritmo especificado e com implementação de referência sem dependências. |

## Do que **não** protege

- **Senha-mestra fraca ou reutilizada.** Argon2id encarece cada palpite, não os
  elimina.
- **Aparelho comprometido.** Keylogger, malware ou extensão de navegador
  maliciosa leem a mestra enquanto você digita.
- **Coerção.** Você continua sendo capaz de revelar a mestra sob pressão.
- **Perda dos parâmetros.** Esquecer o formato ou a versão significa não
  reproduzir a senha. Não há como recuperar por tentativa e erro barato — cada
  tentativa custa uma derivação completa.
- **Metadados de conta.** Perguntas de segurança, códigos de recuperação e
  chaves de backup não são cobertos por este método.

## Decisões e seus custos

### A política entra no salt

Mudar o comprimento gera uma senha totalmente nova em vez de estender a
anterior. Ganho: independência matemática entre variantes. Custo: o usuário
precisa lembrar o formato exato. Mitigação: o botão "copiar link com os
parâmetros" grava a receita numa URL — sem o segredo.

### A impressão digital (conferência da mestra)

Sem uma conferência, uma mestra digitada errada gera em silêncio uma senha errada.
O escudo ao lado do campo mostra três símbolos derivados da mestra por 10 segundos.

A auditoria de segurança de 2026-12-17 mostrou que a versão anterior (HMAC rápido,
recalculado a cada tecla) permitia a quem filmasse a tela recuperar a mestra
caractere a caractere em segundos. Hoje a marca só é calculada **sob demanda**,
nunca durante a digitação, e usa **Argon2id** com sal próprio, então testar um
palpite contra ela custa o mesmo que testar um palpite de senha no perfil padrão
(64 MiB, 3 passagens). Resta o custo de
privacidade de 24 bits visíveis da mestra completa: não fotografe nem
compartilhe a marca, e evite-a perto de câmeras.

### Limpeza da área de transferência

A cópia da senha tenta sobrescrever a área de transferência após 30 segundos (e na
hora, em "Limpar tudo").
É melhor-esforço: vários navegadores só permitem escrever no clipboard durante
um gesto do usuário, e o histórico de clipboard do sistema operacional pode ter
guardado a senha antes disso. A interface diz que *tenta*, não que garante.

### O perfil "Alto" pode falhar

256 MiB de WebAssembly excedem o limite de vários navegadores móveis. Quando a
alocação falha, o app mostra um erro explícito — nunca cai silenciosamente para
um perfil mais barato, porque isso produziria uma senha diferente sem o usuário
perceber.

## Superfície de ataque do código

Dependências em produção: `react`, `react-dom`, `hash-wasm`. Nada mais. As
fontes são auto-hospedadas e o WASM do Argon2id vai embutido no bundle — a
página não faz nenhuma requisição a terceiros.

O build de produção declara uma CSP restritiva
(`default-src 'none'`, `script-src 'self' 'wasm-unsafe-eval'`), sem CDN, sem
analytics e sem host externo de fontes. O site é servido pelo GitHub Pages, que não
permite cabeçalhos HTTP: a CSP vai em `<meta>`, e `frame-ancestors` é **ignorada**
nesse formato. Por isso `public/frame-guard.js` apaga a página se ela for embutida
num `<iframe>` de outra origem (anti-clickjacking).

Links de receita (`#v=1&...`) são validados com rigor: um parâmetro inválido recusa
a receita inteira, e um link que gera uma senha mais fraca que a padrão (curta ou
com o perfil Rápido) mostra um aviso antes de gerar.

## Algoritmo `dpgen:v2`

A auditoria de 2026-12-17 encontrou uma ambiguidade no formato do salt do `v1`
(um separador fixo permitia colisão entre serviço e login) e texto Unicode
malformado sendo trocado em silêncio. O `v2` prefixa o tamanho de cada campo e
recusa texto malformado. O `v1` foi descartado por decisão do dono; senhas geradas
por ele não são reproduzíveis. Detalhes em [`spec/dpgen-v2.md`](spec/dpgen-v2.md).

### Serviços com letras Unicode muito novas

A conversão de domínios internacionais em punycode usa o motor do navegador (e a referência, o do
Node), e as tabelas de Unicode deles diferem para letras recém-atribuídas (medido: 154 de 129 mil
casos, todos em code points muito novos). Serviços comuns, ASCII ou com acentos, não são afetados.
Para o máximo de reprodutibilidade, digite um domínio com letras muito novas em punycode (`xn--…`).

## Entrega e cadeia de suprimentos

O código vive em `ronidomingues/dpgen` e um workflow publica o `dist/` em
`andradasdev/dpgen`. As actions são fixadas por SHA, o `GITHUB_TOKEN` tem permissão
mínima, o token de escrita no destino só é visto por um passo de `git push` (nenhuma
action de terceiros o recebe), as dependências de produção são auditadas a cada
deploy e a proveniência do `dist/` é atestada
(`gh attestation verify <arquivo> --repo ronidomingues/dpgen`, com um `gh`
recente). O build é reprodutível: com `npm ci` e o Node do workflow, o mesmo commit
gera o mesmo código e os mesmos mapas; só variam, conforme a profundidade do diretório do build, o nome com hash do
JavaScript (e, por consequência, o `index.html`, a `revision` do precache no `sw.js` e o
`sw.js.map`) e um caminho virtual do PWA nos `.map`.

## Computação quântica

O DPGen não usa criptografia de chave pública (a que o algoritmo de Shor quebra):
só Argon2id e SHA-256. Resta o algoritmo de Grover, que, num atacante quântico ideal,
reduz a força de uma busca à **metade dos bits** (uma senha de 104 bits equivale a cerca
de 52 bits no pior caso teórico). Na prática é bem menos grave: o Grover não se
paraleliza bem e cada palpite exigiria rodar o Argon2id (64 MiB) num circuito quântico,
o que hoje é inviável. A janela "Força" mostra essa estimativa, e o formato Longa
(32 caracteres, mais de 200 bits) deixa uma margem ampla para o que precisa durar
décadas. A senha-mestra continua sendo o elo mais fraco, com ou sem computador quântico.

| Componente | Exposição a computador quântico | Situação |
|---|---|---|
| Derivação da senha (Argon2id, SHA-256) | Só o ganho quadrático do Grover | Resistente; use o formato Longa e uma mestra longa para margem |
| Conexão com o site (TLS) | Troca de chaves (Shor), com risco de "coletar agora, decifrar depois" | Navegadores atuais já usam troca híbrida X25519 + ML-KEM; depende do navegador e do GitHub Pages |
| Assinatura dos commits (GPG, RSA 4096) | Forja futura de assinaturas (Shor) | **Em aberto:** ainda não há assinatura pós-quântica madura no GPG/OpenPGP nem no GitHub |
| Atestação do build (Sigstore, ECDSA) | Idem | **Em aberto:** acompanhar a adoção de ML-DSA no Sigstore |
| Sites onde as senhas são usadas | Fora do nosso alcance | — |

**Quando reavaliar:** a cada release do app, e sempre que o GitHub, o GnuPG (OpenPGP
pós-quântico) ou o Sigstore anunciarem assinatura com ML-DSA ou SLH-DSA. Nessa hora,
trocar a chave de assinatura e a atestação. Isso não muda as senhas geradas.

## Relatando um problema

**Vulnerabilidade:** use o relato privado do GitHub, em
<https://github.com/ronidomingues/dpgen/security/advisories/new>. **Não abra uma
issue pública** para falhas de segurança.

Para uma falha que afete senhas já geradas, descreva o impacto sobre a
reprodutibilidade — mudar o algoritmo invalida todas as senhas em uso, então a
correção exige uma nova versão do algoritmo.
