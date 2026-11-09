## Atualização pós-correção A2 — 12/12 PASS em 09/11/2026

No Windows, após sincronização com o commit `292ffad`, a execução de `node --test web/integration/e5-a2-hml-miniflare.test.mjs` terminou com **12 testes PASS, 0 FAIL**, incluindo proteção R4/LEGADO, segregação de tenant, recorrência, F4 e F5–F7. O verificador `node tools/verify-context.mjs . context.config.json` retornou **35 rodadas, 43 arquivos, 1 erro** em `contexto/CONTINUIDADE.md` (rótulo rótulo numérico reservado reservado pelo checker). O problema é documental, não falha dos testes financeiros. Reexecução do verificador após este commit ainda está pendente. Integração A3 Workerd/D1/R2 6/6 PASS previamente; F8/R7 regressões e E5/E6 remoto continuam pendentes.

O histórico abaixo registra a falha anterior à correção; não caracteriza o estado atual da suíte. A aprovação local não implica E5 58/58 remoto ou E6.


## Regressão A2 local — incidente de fixtures (09/11/2026)

No primeiro teste do responsável após configurar Python 3.12/Miniflare: 7 de 12 PASS. O cenário de LEGADO inseriu título em e1 e tentou apagá-lo, operação proibida pela guarda R4. O tenant e1 permaneceu com origem LEGADO e quatro cenários seguintes responderam `hml_synthetic_only`/503. A correção da suíte na branch A3 usa e3/e4 isolados e não faz DELETE. Nenhum backend, migração ou regra de segurança foi modificado. **12/12 ainda não comprovados**; exigir saída local no SHA corrigido. Posteriormente backportar o teste de A3 para a branch A2 antes da integração da cadeia de PRs.

# Matriz R7 E5 A2 — execução em Workerd, homologação pendente

**Não marcar testes como PASS sem log com `steps` realmente executados**. Falha de job com runner_id=0/steps vazios é `NOT_RUN`.

| Grupo | Evidência/arquivo | Critério |
| --- | --- | --- |
| A2 JWT e isolamento | `web/integration/e5-a2-hml-miniflare.test.mjs` (12 testes) | assinado/expirado/forjado; cross-tenant 403; CONSULTA sem escrita; F1/F2 preservadas |
| Escrita financeira | mesmo arquivo | 201 título avulso em centavos, journal + auditoria, repetição idempotente e intent divergente, nenhuma baixa/recebimento automático |
| Regra mensal | mesmo arquivo | recorrência e competência, prévia não credita dinheiro, controle de duplicatas |
| Licitação | mesmo arquivo | processo `TESTE - ` criado/replay; empresa distinta não vê o processo |
| F5/F6/F7 integração | mesmo arquivo | consultas por módulo sem contas reais, sem receita automática |
| Negativas fortes | mesmo arquivo | host de produção/URL alternativa 503, arquivo/Gabi e endpoints fora A2 503, alteração sem intenção/cabeçalho/Origin/cadastro sintético 403, banco contaminado LEGADO 503 |
| Gate independente | `web/tests/r7-e5-a2-gate.test.mjs` (4 testes) | flags/origem, reserva local, empresa com PII, contrato JSON test-only |
| Regressão existente | `f3-miniflare.test.mjs` ... `f7-miniflare.test.mjs` | preservação de todos os comandos locais R7/centavos/competências/aprovação/concorrência |
| R7 Core original | `web/integration/r7-miniflare.test.mjs` | regressão dos contratos R7; **não equivale 58/58 remoto** |
| F0/F1/F2/F8/F9/F10 | workflows já existentes | zero regressões, production visual isolada |
| E5 preflight | `tools/audit-e5-runtime-readiness.mjs` | F1/F2 A1, F3–F7 A2, F8–F10 locais; `operationalReady:false` |
| Dry-run | `tests/wrangler-a2-hml-dryrun.jsonc` | Worker de nome diferente, DB UUID dummy, `--dry-run`, sem Cloudflare secrets |
| HML remoto integrado | provas futuras | Access login/negação, duas empresas, JWT, D1 real HML, 58 rotas R7, F3–F7 sintéticas, rollback, restauração — **não executado** |

## Distinção de estados

`A2_CODIGO=IMPLEMENTADO`; `A2_CI=NOT_RUN` até resolver runners; `A2_REMOTE=OPEN`; `E5_REMOTE_58=OPEN`; `E6=OPEN`; `MIGRACAO=NO`. A habilitação externa só pode ocorrer depois de A1 remota validada; usuários preferem agrupar a bateria humana após A3/A4. Não ativar F3–F7 remotamente sem A1 e evidência de isolamento.

[decisão](../architecture/ADR_R7_E5_A2_FINANCEIRO_HML_V1.md) · [runbook](R7_E5_A2_HML_RUNBOOK_V1.md).
