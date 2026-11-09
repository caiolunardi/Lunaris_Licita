## Atualização consolidada — 09/11/2026

**Veredito permanece: E5 funcional ABERTA; E6 independente ABERTA.** A interface F0–F10 está integrada como baseline visual, mas nenhuma das provas locais abaixo equivale a homologação remota.

- **A1/F1–F2:** implementação candidata em PR #34; 15/15 workflows aprovados no checkpoint final registrado e testes locais Workerd. Worker candidato não implantado; JWT interno, membership, papéis, tenant e rollback remotos ainda não atestados.
- **A2/F3–F7:** candidato em PR #35. O teste local `e5-a2-hml-miniflare.test.mjs` foi executado após correção das fixtures e retornou 12/12 PASS. Os workflows GitHub associados ao SHA final terminaram sem etapas executadas; não usar esses failures como falha de código nem como aprovação. Reexecutar pela suíte manual integrada.
- **A3.1/F8:** gate Node 5/5 e integração Workerd/D1/R2 6/6 PASS. F8 original teve 13/15 antes da correção de drenagem limitada de streams; testes F8 pós-patch ainda precisam ser executados. A3.2 (Drive OAuth, backup independente e restore) continua aberta.
- **A4:** inventário preliminar read-only disponível; importador real e reconciliação completa não implementados.
- **E6:** auditoria independente ainda não iniciada. Nenhuma migração histórica ou ativação produtiva.

A suíte manual `quality.yml` na branch A0 agora inclui A1, A2, A3.1, F8 e R7. Disparar seletivamente com `workflow_dispatch`; se não houver runner, executar o roteiro Windows do [runbook A3.1](R7_E5_A3_HML_RUNBOOK_V1.md). Não reativar triggers automáticos e não repetir todos os workflows antigos.

---

**A2 — atualização 08/11/2026:** [PR #35](https://github.com/caiolunardi/Lunaris_Licita/pull/35) preparou F3–F7 em Worker HML candidato com JWT/tenant/PII sintético, **sem deploy e sem CI executada** (GitHub Actions falhou antes de iniciar runners). A1 remota ainda aberta, 58/58 E2E R7 remotos e E6 independentes não concluídos. Não declarar E5 apta e não habilitar banco de produção. [Runbook A2](R7_E5_A2_HML_RUNBOOK_V1.md).

**Checkpoint final do D1 sintético (08/11/2026):** `D1_HML_SYNTHETIC_TX_ROLLBACK=PASS`; canário remoto retornou `tenant_fk=rejected`, `duplicate_key=rejected`, `atomic_rollback=verified`, `business_data=empty`; **rollback final GET 503/`hml_not_ready`** comprovado na mesma rota. **Não representa E5 funcional completa. Front-end visual com fixtures autorizado como frente independente**, sem integrar ou ativar operações financeiras reais.

**Novo checkpoint HML (08/11/2026):** canário de transações D1 sintéticas retornou `tenant_fk=rejected`, `duplicate_key=rejected`, `atomic_rollback=verified`, `business_data=empty` em `workers.dev`. **Rollback da rota `/__hml/d1-transacoes` ainda pendente**; não liberar a API financeira.

**Rodada automatizada aprovada (08/11/2026):** [CI do canário transacional HML](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42447902839) com 165 Node, 130 Workerd/Miniflare, migrações SQLite e ensaios de FK/duplicidade rollback. **Esse resultado é LOCAL; provas HML remotas e E5/E6 continuam pendentes.**

**Checkpoint 08/11/2026:** gate `R2_HML_SINTETICO_WRITE_READ_DELETE=PASS` confirmado por payload e retorno à mesma rota com **GET 503 `hml_not_ready`**. A E5 funcional continua **ABERTA**; a linha R2 abaixo distingue prova sintética básica de uploads documentais completos.

# R7 E5 — matriz de fechamento funcional (08/11/2026)

**VEREDITO ATUAL: E5 FUNCIONAL ABERTA.** A CI local cobre 58/58 contratos em Workerd/Miniflare, mas nenhum contrato obteve prova E2E remota. D1 HML: migrations 0013, 49 tabelas, FK/quick OK, leitura remota comprovada e rollback 503.

| Gate | Comprovado | Ainda necessário |
| --- | --- | --- |
| D1 operacional | **PASS estrutural/leitura/rollback remoto e transações sintéticas FK cross-tenant/duplicidade/atomicidade**, com rollback final da rota HTTP 503 | **API financeira real R7** ainda `test_local_only`; validar operações financeiras remotas, idempotência/concorrência e IAM por empresa antes de liberar backend |
| Access e IAM | Worker-level All traffic; conta permitida/negada | JWT interno, revogação, papéis, empresa, acesso cruzado e URLs alternativas em API real |
| 58 contratos | Cobertura funcional 58/58 em ambiente local | Aprovação de casos end-to-end remotos, inclusive negativos e cross-tenant |
| R2 | **PASS operacional sintético remoto:** put/get/bytes/SHA/delete + cleanup confirmado e rollback HTTP 503 | Fluxos documentais completos, ACL por empresa, limites de tamanho/tipo, falhas e concorrência ainda pendentes |
| Google Drive | Adapter e refresh OAuth simulados | Conta/pasta isoladas, consentimento offline Drive próprio, upload, download, hash |
| Backup independente | Contrato/adaptador HTTPS com mocks | Provedor real distinto de Google e Cloudflare, armazenamento, restauração e falha |
| Observabilidade | CI e 503 fail-closed | Evidências de logs seguros, contingência, recuperação sem dados reais |
| E6 | Não iniciada | Auditoria adversarial independente com resultado formal |

**Sequência de execução:** canário R2 e rollback **[concluídos]**; canário IAM/tenant e operações financeiras sintéticas; Drive; backup externo e restore; matriz remota; E6. Nenhum resultado local justifica liberar main, dados históricos ou aplicação financeira em HML.

**Dependências externas atuais:** autorização e execução supervisionada no Cloudflare, Google OAuth Drive em conta e pasta apropriadas, e escolha/provisionamento de backend de backup independente. Não há acesso administrativo ao Cloudflare vinculado a este agente. O Worker HML continua 503 até provas supervisionadas.

READY_PARA_D1_REMOTO=NO para produção/release. R7_E5_FUNCIONAL=OPEN. R7_E6=OPEN. PR #19 draft.

## R7 E5 — R2 HML REAL comprovado: escrita, leitura, SHA e limpeza; rollback pendente (08/11/2026, São Paulo)

**Evidência visual enviada pelo operador** da rota `/__hml/r2-prova` do Worker `lunaris-licita-hml`, após correção de `Referrer-Policy` e clique único no formulário: resposta JSON com `"storage":"lunaris-licita-hml-anexos"`, `"mode":"synthetic_ephemeral_write_read_delete"`, `"bytes_verified":true`, `"sha256_verified":true` e `"cleanup":"confirmed"`. O canário aprovado pela CI (commit `ff01624d`, run `42446574874` SUCCESS) retorna esse payload somente depois de criar objeto sintético com chave aleatória, ler de volta, comparar bytes/SHA-256, executar `delete` na mesma chave e confirmar `get(key) === null`. **Prova operacional remota positiva, com exclusão confirmada**. A captura não exibe explicitamente o status HTTP 200; esse é o código previsto pela execução bem-sucedida.

**GATE PARCIAL: `R2_HML_REMOTE_SYNTHETIC_PAYLOAD=PASS`; `R2_HML_SINTETICO_WRITE_READ_DELETE` ainda depende de rollback 503.** O canário R2 **está temporariamente publicado** no Worker HML e deve ser revertido **antes de qualquer outro ensaio**: copiar `web/src/hml/index.mjs` original para `Workers & Pages > lunaris-licita-hml > Edit code`, implantar só no HML, confirmar GET `/__hml/r2-prova` HTTP 503 `{"error":"hml_not_ready"}` e também `/` bloqueada; preservar Cloudflare Access `All traffic`, política `Administradores HML` e bindings `DB -> lunaris-licita-hml`, `R2 -> lunaris-licita-hml-anexos`. Não repetir o POST: limpeza já confirmada.

**Não confundir com E5 funcional concluída:** upload documental/ACL por empresa, D1 financeiro sintético, Drive OAuth, backup independente/restauração, cobertura 58 contratos E2E real e auditoria E6 continuam abertas. Nenhuma nova migration ou modificação no Worker produtivo é necessária. [Runbook R2](R7_E5_R2_CANARIO_SINTETICO.md); [gates restantes](R7_E5_HOMOLOGACAO_FUNCIONAL_GATES.md). PR #19 draft, `READY_PARA_D1_REMOTO=NO` para produção.

