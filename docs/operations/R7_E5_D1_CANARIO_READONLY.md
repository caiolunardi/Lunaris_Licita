# E5 — homologação final do D1 via canário somente-leitura

**Finalidade:** encerrar o gate **D1 HML operacional**, não a E5 do aplicativo. A migração `0013` já concluiu o schema remoto (49 tabelas, FK e quick_check OK). O canário temporário prova que o Worker HML autenticado consegue **ler o D1 real** e confirma integridade/ausência de dados de negócio **sem escrita**.

## Segurança e preparação

- Worker alvo **único**: `lunaris-licita-hml` (Cloudflare, NÃO `lunaris-licita` de produção).
- Manter `Workers > Access: All traffic / Administradores HML` ativo, login Google. O canário exige também `ctx.access.getIdentity()` com e-mail. Sem contexto autenticado o resultado é 403 e **nenhuma consulta ao D1**. Cabeçalhos de identidade enviados pelo cliente não servem.
- **Não usar CLI nem `wrangler.hml.jsonc`**: o arquivo tem placeholders deliberados. `tests/wrangler-hml-d1-canary.jsonc` é **exclusivamente para compilação dry-run da CI**, não para deploy.
- Não criar novas migrations, reset, `--apply`, `--remote`, `INSERT`, `UPDATE`, `DELETE`, seed, upload de R2 ou conexão Google Drive.
- O código temporário está em [`web/src/hml/d1-readonly-canary.mjs`](../../web/src/hml/d1-readonly-canary.mjs). Somente após CI verde na PR #19 ele pode ser copiado **integralmente** no editor do Worker HML, em substituição transitória ao `web/src/hml/index.mjs`. Conferir nome e Access antes de publicar.
- Não adicionar rota de negócio: `/__hml/d1-auditoria` é o único GET ativo no canário; as demais rotas continuam 503. Nenhuma consulta recebe parâmetros e a resposta nunca devolve registros do banco. Nenhum R2 é acessado.
- **Plano de reversão obrigatório:** imediatamente após a prova, restaurar o conteúdo de [`web/src/hml/index.mjs`](../../web/src/hml/index.mjs), publicar somente no Worker HML e comprovar 503 também em `/__hml/d1-auditoria`.

## Prova remota — somente quando autorizada e com CI verde

1. Com o Worker ainda no estado atual 503, conferir `Access: All traffic`, `Bindings: DB -> lunaris-licita-hml; R2 -> lunaris-licita-hml-anexos`, nome do Worker e sem custom domains.
2. Abrir `Edit code`, salvar cópia do código atual e substituir **apenas no Worker HML** por `d1-readonly-canary.mjs`. Revisar no editor o `export default` e publicar. **Não mudar bindings nem políticas**.
3. Em sessão autorizada pelo Google, visitar **`https://lunaris-licita-hml.lunarisgestaodetrafego.workers.dev/__hml/d1-auditoria`**. Esperado: **HTTP 200** e JSON exato:
   `{"database":"lunaris-licita-hml","schema":"0013","tables":49,"fk":"ok","quick_check":"ok","business_data":"empty","mode":"read_only"}`.
4. Sem autenticação, o Cloudflare deve redirecionar para Google; por defesa em profundidade, o Worker negará 403 se `ctx.access` não existir. Com conta fora da allow-list, o Access deve negar. Rotas `/` e `/api/boletos` ainda devem responder **503** depois da autenticação. Testar sem envio de dados reais e sem capturar tokens.
5. Se qualquer resultado divergir (403, 503 na rota especial, 500, contagem diferente), registrar **BLOQUEADO**, não repetir migration e não tentar corrigir o banco no painel. Voltar imediatamente ao código bloqueado e investigar o contexto Access/D1 separadamente.
6. **Reverter** copiando o `web/src/hml/index.mjs` original no editor do mesmo Worker, publicar e conferir **HTTP 503** com `{"error":"hml_not_ready"}` em `/` **e na rota temporária**. Confirmar novamente Access All traffic e os dois bindings. Armazenar somente resultado de status e commit, sem PII.

## Critério de conclusão do banco

**D1_HML_HOMOLOGADO** apenas se: migrations 0001–0013 já verificadas, 49 tabelas, FK/quick_check OK, identidade D1 correta, acesso remoto read-only pelo binding DB com HTTP 200 de sucesso, negação de acesso indevido, e **rollback ao 503 concluído**. O canário não testa operações financeiras nem R2. Os contratos e testes E5 restantes (segurança por empresa, anexos R2, Drive, backup externo/restore e E6 independente) continuam abertos.

A prova local é apenas teste offline + `wrangler deploy --dry-run`, não substitui as capturas do Worker real. Referências: [D1 Workers Binding API](https://developers.cloudflare.com/d1/worker-api/) e [Worker Access ctx.access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/).

## E5 — leitura real D1 HML comprovada com canário; rollback 503 PENDENTE (08/11/2026, São Paulo)

Captura do operador no hostname `lunaris-licita-hml.lunarisgestaodetrafego.workers.dev`, rota `/__hml/d1-auditoria`, apresenta JSON **exatamente**: `{"database":"lunaris-licita-hml","schema":"0013","tables":49,"fk":"ok","quick_check":"ok","business_data":"empty","mode":"read_only"}`. É o payload esperado da rota canário somente-leitura `web/src/hml/d1-readonly-canary.mjs`, que consulta o binding `DB` no Worker HML sob Cloudflare Access. A captura comprova **resultado remoto da leitura/validação**, mas **não mostra explicitamente o código HTTP 200**; cabe confirmação pela aba Network se necessário. Não existem evidências de gravações, e a rotina foi construída exclusivamente com SELECT/PRAGMA de leitura. Migrations 0001–0013 permanecem finalizadas e não devem ser repetidas.

**Gate `E5_D1_HML_REMOTE_READONLY_PAYLOAD=PASS` (evidência por captura)**. **Não declarar `D1_HML_HOMOLOGADO=YES` ainda**: falta reverter IMEDIATAMENTE o código temporário no Worker `lunaris-licita-hml` ao conteúdo do entrypoint versionado `web/src/hml/index.mjs`, publicar somente HML e demonstrar `/__hml/d1-auditoria` **HTTP 503** com `{"error":"hml_not_ready"}` (assim como `/`), preservando Access All traffic, `DB` e `R2`. A rota canário de banco **não deve permanecer habilitada** após a prova. [Runbook e rollback](R7_E5_D1_CANARIO_READONLY.md).

Mesmo após o rollback, o aceite cobre **a fase estrutural e integração read-only do D1 HML**, e não testes de escrita financeira, contratos 58/58, autorização por empresa, R2, Drive/backup, restore, auditoria E6 nem deploy de produção. PR #19 draft; `READY_PARA_D1_REMOTO=NO` para release/produção.

## Encerramento comprovado (08/11/2026)

Prova remota read-only: JSON `database=lunaris-licita-hml`, `schema=0013`, `tables=49`, `fk=ok`, `quick_check=ok`, `business_data=empty`. **Rollback validado:** screenshot da mesma rota `/__hml/d1-auditoria` exibe `hml_not_ready` com HTTP **503** no Console após publicação do entrypoint bloqueado. Gate D1 estrutural/read-only **PASS**; isso não libera E5 funcional nem endpoints financeiros. O código de diagnóstico permanece versionado para auditoria, mas não deve permanecer ativo remotamente.
