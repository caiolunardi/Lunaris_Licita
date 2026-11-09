# LICITA-ROD-20261108-036 — A2 financeiro no HML candidato

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261108-036`
- **Estado da rodada:** `BLOQUEADA` — código e testes escritos; execução da CI não chegou a receber runner, não há homologação local nem remota.
- **Corte:** 09/11/2026, America/Sao_Paulo.
- **Base:** A1 `6f51fbb8ece8d6674e6297f716aae05e53ea5655`, [PR #34](https://github.com/caiolunardi/Lunaris_Licita/pull/34).
- **PR A2:** [#35](https://github.com/caiolunardi/Lunaris_Licita/pull/35), branch `feat/r7-e5-a2-financeiro-hml-sintetico-20261108`.
- **Âncora:** Licita-Round: LICITA-ROD-20261108-036.

## Entregas e escopo comprovável

- Candidato `web/src/hml/a2-candidate.mjs` compõe F1/F2 e F3–F7. `web/ui/worker/a2-runtime-gate.mjs` faz fail-closed por origem exata HML, flags independentes, somente empresa `TESTE -` e checagens PII/LEGADO, além de GET com ACL por usuário, POST/PATCH com header test-only e intent a2-test. Cinco BFFs preservam o caminho local do laboratório existente.
- Regressões e cenários preparados: `web/integration/e5-a2-hml-miniflare.test.mjs` (12 novos cenários assinados), `web/tests/r7-e5-a2-gate.test.mjs` (4 verificações), F3–F7 e R7 já existentes, `.github/workflows/a2-hml-finance.yml` e `tests/wrangler-a2-hml-dryrun.jsonc`. Ainda **sem log de execução**.
- `tools/audit-e5-runtime-readiness.mjs` agora distingue F1/F2 candidatas A1, F3–F7 candidatas A2 e F8–F10 locais; `operationalReady` continua false. `wrangler.jsonc` da main não foi tocado; HML `web/src/hml/index.mjs` e `wrangler.hml.jsonc` continuam canário 503/dummies.
- Domínio HML e política Access All traffic foram observados pelo operador em prints, com login Google solicitado. Nenhum JWT real foi validado no backend, D1 HML não foi associado ao candidato, nenhum teste HTTP A2, migração ou deploy foi feito.

## Bloqueio CI que impede aceite

Em `a04d3188eea78eed1a5d42a39592ce7793ba1387`, os 16 workflows terminaram `failure` em 3–5 segundos, sem nenhuma step, `runner_id=0` e 0ms faturável. Isso é **execução não iniciada**, não falha de teste e não aprovação. Confirmar no GitHub Actions problema de agendamento, permissões, billing/cotas, organização ou incidente; não afirmar causa sem evidência. Depois reexecutar 16/16 no SHA final, verificar logs, resolver falhas de código se surgirem e alterar estado desta rodada somente com provas.

## Próxima ação
1. Resolver os runners; executar suíte A2+regressões+dry-run e verificador de contexto sem erros.
2. O responsável prefere uma bateria humana integrada após A3/A4. Prosseguir só com desenvolvimento local até prova mínima de A1 remoto; não publicar API financeira no HML/produção.
3. Na A3, integrar documentos e armazenamento apenas em ambiente sintético sob JWT/ACL, com R2 testado, backups independentes e restore; retomar migração depois A4 e fechar 58 contratos E5 remoto + E6.
4. [decisão](../../docs/architecture/ADR_R7_E5_A2_FINANCEIRO_HML_V1.md) · [Matriz](../../docs/operations/R7_E5_A2_TEST_MATRIX_V1.md) · [Runbook](../../docs/operations/R7_E5_A2_HML_RUNBOOK_V1.md) · [handoff](../HANDOFF_E5_A2_A3_20261108.md).

**Veredito:** `A2_IMPL=PRONTO_PARA_VERIFICACAO`; `A2_TESTES=NAO_EXECUTADOS`; `A2_HML=NAO_IMPLANTADA`; `A1_HML_REMOTA=OPEN`; `R7_E5_E6=OPEN`; `MIGRACAO_REAL=NO`; `MAIN_PROD=INTACTA`.
