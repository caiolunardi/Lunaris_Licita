## Evidência complementar local de 09/11/2026

Após instalar Miniflare e selecionar Python 3.12 por `LICITA_PYTHON`, responsável executou `node --test web/integration/e5-a3-hml-miniflare.test.mjs`: **6 de 6 testes PASS**. Foram cobertas negativas produção/Drive, JWT/tenant, upload verificado em R2 e D1, download íntegro, replay/Origin e preservação da A2 sem bucket. Estado da rodada permanece `EM_EXECUCAO`: regressão A2/F8/R7, remoto, restauração real, E5 e E6 não foram comprovados. Correção de portabilidade de 13 arquivos de teste aceita `LICITA_PYTHON` no Windows sem mudar cenários.

# LICITA-ROD-20261108-037 — A3.1 F8 candidata HML

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261108-037`
- **Estado da rodada:** `EM_EXECUCAO` — gate Node 5/5 aprovado localmente; integração, CI e aceite pendentes.
- **Corte:** 08/11/2026, America/Sao_Paulo.
- **Base:** A2 4a4f9d3, PR #35; A1 PR #34. Main visual 406c679 intacta.
- **Âncora:** Licita-Round: LICITA-ROD-20261108-037.

## Entrega
Candidato A3 F8 com D1/R2 HML sintético, JWT Access/sessão/tenant/ACL, controles de nome e intenção fictícios, bytes/versionamento SHA existentes em F8 e recusa de archive-copy. A2 recebe env sem R2. Entrada HML original, Wrangler produção/HML, deploys, migrações remotas, dados Sheets/Drive/legado e arquivos reais NÃO mudaram.

## Limites e provas
Testes Node e Miniflare/D1/R2 foram criados sem execução na entrega inicial. O responsável posteriormente executou os testes Node de gate em seu PC (5/5 PASS); a bateria Miniflare/D1/R2 segue pendente. A2 tinha gate Node 4/4 aprovado por captura humana, mas sua bateria Workerd completa segue pendente. A3.2 Drive OAuth + backup independente + restauração não implementada. E5 58/58 e E6 seguem abertas.

## Evidências recebidas em 09/11/2026

Captura do PowerShell: `node --check web/src/hml/a3-candidate.mjs` sem erro; `node --test web/tests/r7-e5-a3-gate.test.mjs` apresentou **5 testes PASS e 0 FAIL**. O verificador do `context/v1` retornou 11 erros documentais antes da correção, incluindo rótulos reservados, campos obrigatórios da rodada 037 e `STATUS` apontando para a rodada 036. A reexecução após a correção ainda depende da máquina do responsável. Não há prova de integração Workerd/D1/R2, IAM real, E5 remoto ou E6 independente.

## Retomada
[Decisão técnica A3.1](../../docs/architecture/ADR_R7_E5_A3_DOCUMENTOS_HML_V1.md) · [Runbook Windows](../../docs/operations/R7_E5_A3_HML_RUNBOOK_V1.md) · [Handoff A2→A3](../HANDOFF_E5_A2_A3_20261108.md) · [Handoff A3.1→A3.2](../HANDOFF_E5_A3_PARCIAL_20261108.md).

**Veredito:** A3_1_CODIGO=PREPARADO; A3_1_TESTES=NOT_RUN; A3_REMOTE=OPEN; A3_2_DRIVE_BACKUP=OPEN; A4_MIGRADOR=OPEN; E5/E6=OPEN; MAIN_PROD=INTACTA.

## Incidente de regressão A2 em 09/11/2026

No PC do responsável, a suíte `e5-a2-hml-miniflare.test.mjs` retornou **7 PASS / 5 FAIL** (SHA `53115b1`). O oitavo cenário tentou excluir fisicamente um título LEGADO previamente inserido no tenant e1, mas a R4 rejeitou a operação (correto). A fixture permaneceu no mesmo tenant, e os quatro cenários restantes retornaram HTTP 503 `hml_synthetic_only`; não há prova de que sejam quatro defeitos independentes. Remediação **somente de teste**: criar os tenants descartáveis e3/e4 para verificar separadamente LEGADO e identificador não nulo, sem exclusão de históricos, e confirmar e1/e2 não contaminados. A2 regressão pós-remediação **NOT_RUN**, A3 integração 6/6 PASS permanece evidência independente.
