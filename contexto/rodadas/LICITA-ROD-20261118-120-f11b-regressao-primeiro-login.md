# LICITA-ROD-20261118-120 — F11B: regressão de primeiro login após M017

- **ID:** `LICITA-ROD-20261118-120`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Corte:** `2026-11-18`
- **PR:** `#68`, branch `feat/f11-batches-m017-20261118`.
- **Base da alteração:** `f289ca5e4abd01af88a8e108891a93e5d4969312` (PR empilhado sobre #67).

## Evidência operacional — PowerShell do gestor

Após `git fetch`, `git switch feat/f11-batches-m017-20261118`, `git pull --ff-only` e `node tools/f11-batches-check.mjs`:

- M017 Miniflare, **3/3 testes PASS**: BEGIN bloqueia empresa/autorizações comuns; lotes de 16 SQL com checkpoint, rollback/replay, integridade FK; FINISH concilia e preserva bloqueio antes da transferência de anexos.
- Node F11B+F11 original, **24/25 PASS**; falha em `first verified login links to only configured company with ADMIN and audit`, `web/tests/f11-single-operator.test.mjs:38`. Erro `SecurityError: forbidden` na linha 49 do novo `ensureSingleOperatorAccess`.
- A cadeia interrompeu antes de M015, F1, 110 testes UI, build e Context; **NÃO foram executados nesta tentativa**. Não afirmar gate global PASS.

## Causa e remediações preparadas (ainda sem execução Windows pós-commit)

O código anterior F11B mudou a leitura de empresa ativa de `SELECT id ... ativo=1` para `SELECT id,ativo ...`. O mock de regressão preservado da F11 original devolve apenas `{id}`, tornando `company.ativo!==1` verdadeiro e recusando o primeiro login. A alteração mudou desnecessariamente o contrato da consulta normal.

- **Correção:** preservar a consulta da empresa ativa original; para empresa inativa, somente com `LICITA_PROD_F11_BATCHED_ENABLED=f11_batches_v1`, buscar `id,ativo` e permitir exclusivamente vínculo ADMIN pré-existente; jamais provisionar nova conta/vínculo enquanto empresa bloqueada.
- **Regressão nova D1:** após o BEGIN de M017, chamar `ensureSingleOperatorAccess` com usuário Access já vinculado e empresa inativa: retorno `already_linked`, zero usuários novos, empresa continua inativa; sem flag de recuperação, retorno 403.
- **Saúde F1:** M017 acrescenta duas tabelas; reconhecer explicitamente os totais antigos (49) e novos (51), sem informar esquema indisponível após instalação.
- Verificação isolada V8 do código corrigido (não Node/D1): mock original ativo = provisionado ADMIN e três escritas previstas; empresa bloqueada = vínculo ADMIN existente sem escrita; flag OFF = 403. A prova de integração Miniflare do novo teste e do gate inteiro precisa ser refeita no Windows.

## Gates que continuam obrigatórios

`node tools/f11-batches-check.mjs` integral no HEAD corrigido. Exigir 4/4 (ou mais) Miniflare F11B, 25/25 (ou mais) F11, F11 original, regressões M015/F1, 110/110 UI, build/budget e `F11_LOCAL_SCOPED_GATES_PASS` e `F11_BATCHES_LOCAL_SCOPED_GATES_PASS`. Context delta sem regressões.

Mesmo com a bateria local verde, a F11B **NÃO** está homologada em runtime Cloudflare: NEXT recalcula o plano completo a cada requisição; orçamento de CPU/Workerd Free e fluxo de cópia dos anexos/finanças ainda exigem prova. M017 não aplicada no D1 remoto; PR #68 e PR #67 draft, main sem alterações, sem deploy nem dados reais importados.
