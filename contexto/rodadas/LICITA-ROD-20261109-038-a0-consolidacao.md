# LICITA-ROD-20261109-038 — A0 consolidação da cadeia A1–A3

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261109-038`
- **Estado da rodada:** `EM_EXECUCAO` — CI funcional pública 507/507 PASS; revisão do diff e verificador de contexto privado pendentes.
- **Corte:** 2026-11-09, America/Sao_Paulo.
- **Base main:** `5d13569d43ec1d9cbdfd3375f71fdf8431d8c7cb`.
- **Segundo pai:** PR #36 HEAD `4dccdd1d554baa001ae32fe9eb53b2893ffa8997`.
- **Ancestral comum:** `406c679d7fd61512172eb79a5ce6556e79a15508`.
- **Branch:** `a0-consolidacao-20261109`.
- **PR:** [#37](https://github.com/caiolunardi/Lunaris_Licita/pull/37), draft.
- **Âncora:** Licita-Round: LICITA-ROD-20261109-038.

## Mandato

Não reiniciar F0–F10. O trabalho dessas fases foi a implementação visual e a integração à `main` pela PR #32. A1–A6 são a trilha para transformar o baseline visual em software funcional, homologado e migrado.

## Trabalho de A0

1. Reconciliar a cadeia PR #33 → #34 → #35 → #36 sobre a `main` atual, preservando os 29 commits que a main recebeu após o ancestral comum `406c679`.
2. Criar um commit de merge com `main` como primeiro pai e o HEAD da PR #36 como segundo pai; resolver os documentos de continuidade usando a versão atual da main como base e reaplicar os registros A1–A3.
3. Preservar código, testes, ADRs, runbooks, matrizes e handoffs das PRs #33–#36.
4. Restringir os workflows novos E5/A1/A2 a `workflow_dispatch`, alinhando-os à governança de Actions manual-only do repositório privado.
5. Ampliar o workflow `quality.yml` (já manual) para executar seletivamente testes locais de A1, A2, A3.1, F8 e R7 no SHA da branch A0.
6. Atualizar STATUS, continuidade, pendências, índice de rodadas e handoff.

## Evidências observadas

- PR #33: check runs do SHA `94efa196d13fab469dd07c800d6ecc48d0b7fad0` concluídos com sucesso; levantamento E5/E6 somente, sem homologação.
- PR #34: 15/15 workflows SUCCESS no checkpoint final registrado; 11/11 Workerd A1 e 30/30 regressões F1/F2. A1 remota permanece aberta.
- PR #35: check runs no SHA `4a4f9d3cea76f4c5926fb79077b9b3cecdbb1244` falharam antes de iniciar etapas; não interpretar como falha dos testes. Evidência posterior do responsável: integração A2 12/12 PASS após remediação das fixtures. HML remota aberta.
- PR #36: A3 gate Node 5/5 e integração Workerd/D1/R2 6/6 PASS. F8 13/15 antes do patch de drenagem; regressões F8/R7 após patch pendentes. A3.2 ainda aberta.

## Atualização — execução A0 no laboratório público (09/11/2026)

A suíte funcional foi executada no repositório público sanitizado pela [PR #12](https://github.com/caiolunardi/Lunaris_Licita_Public/pull/12), branch `ci/a0-functional-lab-20261109`, HEAD `08c675b7fd1396e7517f472ee03b3b9d1df6a690`. [Run push #42694285035](https://github.com/caiolunardi/Lunaris_Licita_Public/actions/runs/42694285035): **SUCCESS**, Gitleaks aprovado, 507/507 testes Node/Workerd PASS (0 falhas/0 skips), Python/SQLite, gates estáticos, UI/build e Wrangler dry-runs aprovados. A cópia pública usa domínios `.invalid`, emissores JWT sintéticos com JWKS injetado, D1 UUID zero e sem contexto privado. Nenhum deploy, migration remota ou operação com dados reais.

PR pública #12 permanece draft; PR privada #37 permanece draft. O run de evento pull_request #42694295239 estava em andamento no momento do registro. A CI pública comprova apenas comportamento local/sintético. Não comprova E5 remoto, E6, Drive/backup/restore, migração histórica ou cutover.

## Limites de A0

- Não altera `main`; PR #37 permanece draft.
- Não altera `wrangler.jsonc`, `wrangler.hml.jsonc`, migrations, bindings, secrets ou recursos Cloudflare.
- Não faz deploy, migration remota, operações D1/R2 remotas, download/cópia de anexos reais ou escrita em Sheets/Drive.
- Não homologa E5, não executa E6 e não autoriza migração ou cutover.

## Critério de encerramento

A suíte integrada já passou no laboratório público (507/507 no SHA `08c675b`). A0 será encerrada após confirmar o run de evento PR, revisar o diff da PR privada #37 e executar o verificador de contexto privado com zero erros. A aprovação/merge da PR #37 na main é decisão separada; CI pública verde não autoriza merge, deploy ou cutover.

## Próximo passo

Confirmar o run PR #42694295239, revisar a PR privada #37 e executar `node tools/verify-context.mjs . context.config.json` localmente. Depois iniciar a prova remota A1 somente no HML isolado e sob autorização supervisionada.
