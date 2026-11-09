# ADR R7 E5 A2 — ponte financeira sintética F3–F7

**Data:** 08/11/2026. **Código implementado na PR #35; testes CI ainda não executados por indisponibilidade de runner. A2 não foi aprovada nem publicada.**

## Contexto e decisão

A1 disponibiliza um **candidato** de identidade/cadastros sob `licita-hml.lunaris.dev.br` com JWT RS256, revogação, empresa e papéis. O usuário confirmou com prints a associação do domínio e a política Cloudflare Access **All traffic** encaminhando para login Google. Ainda faltam prova JWT assinada pelo backend, associação de duas empresas, D1 HML vinculado, rollback e 401/403/200 remotos; **A1_REMOTE=OPEN**. O Worker HML publicado continua `hml_not_ready`/503.

A2 estende o **código candidato**, não o Worker publicado:

- `web/ui/worker/a2-runtime-gate.mjs` preserva F3–F7 em `test_local_only` quando rodados localmente e só admite runtime HML na origem HTTPS literal da A1, com **DB D1** e conjunto simultâneo de variáveis `A1_HML_*` + `A2_HML_STAGE=a2_synthetic_financial`, `A2_HML_ENABLED=f3_f7_synthetic_only`, `A2_HML_SCOPE=isolated_hml_d1_only`. Se qualquer requisito faltar, HTTP 503. Em especial, `licita.lunaris.dev.br` jamais é admissível.
- `web/src/hml/a2-candidate.mjs` compõe A1 F1/F2 e apenas as F3–F7. A pessoa autenticada, a sessão ativa e o papel na **empresa solicitada** são conferidos **antes de consultar as tabelas**. Os BFFs ainda reaplicam autorização por registro/ancestrais/ACL R7.
- Banco HML de testes exige empresa ativa `TESTE - `, documento de identificação vazio, sem fornecedores, órgãos, licitações, títulos, empenhos, compras, recorrências ou notas fiscais com nomes/números de aparência não fictícia; nunca servir registros `origem_dado='LEGADO'`. Também verifica PII em órgãos/fornecedores e URL/chave em licitação, NF e envio. Base mista resulta em HTTP 503. Essa é proteção **adicional**, não certificação absoluta de que uma pessoa não digitou dado real.
- Toda alteração HTTP POST/PATCH exige `Origin` exata, `Content-Type: application/json`, cabeçalho `X-Lunaris-Synthetic-Only: confirmed`, `intentId` iniciado por `a2-test-`, até 8192 bytes e dados tipados. Texto livre deve indicar `TESTE - `, identificadores curtos permitem apenas códigos, valores monetários por campo são limitados a R$ 100 mil (10.000.000 centavos), URLs/PII/documentos reais não são permitidos. Os serviços usam CAS, idempotência, journal e D1 batch existentes.
- A execução é **somente escrituração sintética no D1 HML**; não movimenta banco, envia e-mail, executa Google Drive, conecta R2, mostra documentos nem chama Gemini. F8/F9/F10, arquivo, retenção e endpoints R7 `/r7` continuam HTTP 503 em A2. Nenhum novo binding ou migration produtiva.
- `web/src/hml/index.mjs` vigente continua 503, `wrangler.hml.jsonc` continua com D1 fictício e `wrangler.jsonc` da produção permanece somente com `ASSETS`. A2 só possui manifesto `tests/wrangler-a2-hml-dryrun.jsonc` com Worker de nome diferente e UUID D1 dummy **exclusivamente para dry-run**.

## Limites contratuais relevantes

A2 é a integração HML das **telas financeiras F3–F7**, reutilizando contratos de R7 previamente verificados em Workerd local. A E5 exige **58/58 contratos R7 comprovados remotamente**, incluindo documentos e demais operações de A3; portanto **não se pode declarar 58/58 E2E HML com o código A2**, muito menos E6. A segurança de JWT, tenant, CAS, montantes, liquidação parcial, reversão e recorrência tem regressão local e novo plano de testes A2, mas não execução HTTP externa.

## Situação da CI em 08/11/2026

Na PR #35, tentativa inicial no commit `a04d3188eea78eed1a5d42a39592ce7793ba1387`: **16/16 GitHub Actions reportaram `failure` sem executar qualquer etapa**. API informou para os jobs **runner_id=0, `steps:[]`, duração 0 ms**, todos concluídos em 3–5 segundos. Isso **não prova falha de código** e não prova sucesso. O erro de infraestrutura/billing/runners exato requer confirmação na UI/organização GitHub; não inventar diagnóstico. Commits seguintes adaptaram o preflight e reforçaram PII. Em SHA final, repetir toda CI. **A2_LOCAL=NAO_HOMOLOGADA até testes realmente executarem.**

[Runbook](../operations/R7_E5_A2_HML_RUNBOOK_V1.md) · [matriz](../operations/R7_E5_A2_TEST_MATRIX_V1.md) · [rodada 036](../../contexto/rodadas/LICITA-ROD-20261108-036-e5-a2-financeiro-hml.md).
