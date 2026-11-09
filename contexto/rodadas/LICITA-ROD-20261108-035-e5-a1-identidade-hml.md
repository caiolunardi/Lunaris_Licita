# LICITA-ROD-20261108-035 — A1 autenticação e cadastros em HML

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261108-035`
- **Estado da rodada:** `ENCERRADA` — apenas implementação e prova local, REMOTO/PROD NÃO HOMOLOGADOS.
- **Corte:** 08/11/2026, America/Sao_Paulo.
- **Âncora:** Licita-Round: LICITA-ROD-20261108-035.
- **Base:** pré-auditoria E5 [PR #33](https://github.com/caiolunardi/Lunaris_Licita/pull/33), SHA `94efa196d13fab469dd07c800d6ecc48d0b7fad0`.
- **Trabalho:** [PR draft #34](https://github.com/caiolunardi/Lunaris_Licita/pull/34), branch `feat/r7-e5-a1-hml-iam-20261108`.
- **Proibição:** não tocar `main`, não conectar D1/R2 produtivos, não habilitar F3–F10 no HML nem copiar dados reais.

## Trabalho executado

1. `web/ui/worker/a1-runtime-gate.mjs`: identifica local Workerd separado de origem HML literal `https://licita-hml.lunaris.dev.br`, flags exclusivas, DB D1, sem bypass de produção, variáveis de demais módulos proibidas.
2. `web/src/hml/a1-candidate.mjs`: Worker ALTERNATIVO somente F1/F2; sem health público, outras rotas HTTP 503; mantém `web/src/hml/index.mjs` original 503 para rollback. O candidato não foi implantado.
3. `f1-identity.mjs`: Access JWT RS256, emissor/audience e exp/nbf/iat, membership empresa/papel, token revogado e logout R7; no HML apenas após gates específicos. Sem autocadastro.
4. `f2-cadastros.mjs`: lista/ficha por empresa, consulta OPERADOR/CONSULTA/ADMIN, escrita só ADMIN/OPERADOR; HML aceita apenas nome `TESTE - ` sem email/CPF/CNPJ/telefone/endereço/outros campos privados, oculta cadastros não sintéticos e nunca altera LEGADO; CAS+idempotência+D1.batch/diário/auditoria.
5. `web/src/hml/a1-test-entry.mjs` injeta chaves JWKS **somente em testes**, nunca usado em candidato real; `e5-a1-hml-miniflare.test.mjs` 11 cenários Workerd/D1 com JWT assinado, cross-tenant, consulta, abuso de escrita, corrida e revogação. Regressão F1/F2 30 cenários já comprovada no checkpoint de código.
6. Manifest `tests/wrangler-a1-hml-dryrun.jsonc` de **nome diferente e D1 fake**, uso somente Wrangler `--dry-run`, CI `.github/workflows/a1-hml-iam.yml`. Corrigido auditor E5 estático para distinguir F1/F2 candidatas HML de F3–F10 locais sem interpretar A1 como acesso produtivo.

## Evidências, veredito e próxima fase

- **Checkpoint intermediário** `a585d13997c40f261f78596d598890de4b040eec`: 15/15 workflows GitHub Actions SUCCESS (incluindo novo E5 A1, E5 pré-auditoria, F0–F10, root), 11/11 Workerd A1 + 30/30 F1/F2; cabe revisar os 15/15 novamente no HEAD documental final da PR #34. **Não confundir checkpoint com teste remoto**.
- **Próximo gate externo:** obter autorização separada para domínio HML/Access All traffic, associação correta de D1 `lunaris-licita-hml`, identidades sintéticas, smoke 401/403/200/409, revogação e rollback 503; sem acesso administrativo Cloudflare no agente. [Runbook](../../docs/operations/R7_E5_A1_HML_RUNBOOK_V1.md), [matriz](../../docs/operations/R7_E5_A1_TEST_MATRIX_V1.md), [decisão](../../docs/architecture/ADR_R7_E5_A1_RUNTIME_HML_V1.md).
- **Handoff A1→A2** [aqui](../HANDOFF_E5_A1_A2_20261108.md). Não iniciar A2 remota antes de A1 remota; é possível planejar/verificar código A2 de forma offline e sintética.
- **Veredito:** `A1_IMPLEMENTADA_E_TESTADA_LOCAL=SIM`, `A1_HML_REMOTE=ABERTA`, `E5_FUNCIONAL=ABERTA`, `E6_INDEPENDENTE=ABERTA`, `PRODUCAO_FINANCEIRA=FECHADA`, `MIGRACAO_REAL=NAO`.
