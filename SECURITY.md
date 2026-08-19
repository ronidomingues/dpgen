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

### A impressão digital usa um hash rápido

`HMAC-SHA-256(mestra, rótulo)` responde em microssegundos, o que permite mostrar
a marca enquanto o usuário digita, antes de qualquer derivação. Custo: são 24
bits de um hash rápido da mestra visíveis na tela. Numa foto ou gravação de
tela, isso vira um oráculo barato para testar palpites offline.

Por isso a marca é desligável nas opções avançadas e a interface avisa para não
compartilhá-la. Quem tem um modelo de ameaça que inclui câmeras ou captura de
tela deve desligá-la.

### Limpeza da área de transferência

A cópia da senha tenta sobrescrever a área de transferência após 30 segundos.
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
analytics e sem host externo de fontes.

## Relatando um problema

Abra uma issue no repositório. Para uma falha que afete senhas já geradas,
descreva o impacto sobre a reprodutibilidade — mudar o algoritmo invalida todas
as senhas em uso, então a correção quase certamente precisa nascer como
`dpgen:v2`, coexistindo com a v1.
