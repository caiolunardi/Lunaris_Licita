# R7 — Continuação da rodada 020: quantidades, HTTP local e gates de migração

- **Data/corte:** 2026-11-07, America/Sao_Paulo.
- **Rodada:** `LICITA-ROD-20261107-020`, sem abrir nova R8.
- **PR:** [#19](https://github.com/caiolunardi/Lunaris_Licita/pull/19), **draft**, empilhada sobre PR #18 R6. Não foi solicitado/autorizado merge ou D1 remoto.
- **Parecer:** `R7_INTEGRACAO_LOCAL_AMPLIADA_COM_BLOQUEIOS`; **NÃO ENCERRADA**, `READY_PARA_D1_REMOTO=NO`.
- **Código disponível:** somente na branch da PR, não na `main`, nenhuma rota foi importada ao `web/src/index.js` bootstrap. Sem worker financeiro público.
- **Regressão estrutural:** [GitHub Actions 42381508151](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42381508151) passou com 0001→0006 e 18 novos cenários de quantidade.
- **Provas Workerd locais:** [execução 42383582891](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42383582891), success com D1/R2 simulado, HTTP JWT assinado, concorrência de crédito e CAS, eventos de pagamento e recorrência; [execução posterior 42383756469](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42383756469) requer conferência da conclusão antes de chamar o SHA final de verde.

## Mudanças da continuação, por arquivos

### 0006 — Quantidades comerciais no ponto de gravação

`migrations/0006_ddl_v1r_r7_quantidades.sql` adiciona **13 triggers**. Sob pai confirmado/emitido, um INSERT/UPDATE de item de empenho não excede a quantidade ganha do item de licitação, e a transição do pai de RASCUNHO/NULL a CONFIRMADO também confere os totais. A mesma abordagem vale para compras confirmadas contra empenho, notas fiscais EMITIDA/APRESENTADA contra empenho e envios DESPACHADO/ENTREGUE contra compra confirmada. Uma nova remessa não pode ser despachada se sua compra está em rascunho, e não pode ultrapassar o comprado. Nota fiscal **pode ser emitida antes da entrega**: a regra de quantidade da NF não depende do despacho. A redução da quantidade empenhada já comprometida com compra confirmada é negada.

`tests/test_ddl_v1_r7_quantidades.py` cobre **18 cenários** positivos/negativos; os testes antigos de LEGADO inconferido continuam aceitos e as seis migrations estão no `tests/test_ddl_v1.py` e na CI. Esquema após 0006: **43 tabelas, 54 índices explícitos, 218 triggers, 4 views**. Total esperado: **322 testes SQLite** (304 previamente + 18 novos). Somatórios/concorrência de Worker para todas as operações continuam gate; esta DDL não encerra os contratos comerciais.

### Worker HTTP **somente local** e comandos financeiros

- `web/src/r7/http.mjs`: router `Request/Response` para títulos (leitura), crédito, observação de título, quitação, desfazimento, estorno e recorrência. Requer JWT RS256 verificado, vínculo `usuarios_empresas`, papel/empresa, `Origin` para POST, JSON estrito, payload ≤16 KiB, DTO com campos permitidos. Habilitação somente por `R7_RUNTIME_ENABLED=test_local_only` com D1. Nenhuma rota é importada pelo bootstrap publicado.
- `web/src/r7/payments.mjs`: eventos **separados** para QUITACAO, DESFAZIMENTO e ESTORNO, com DTO estrito, `operacoes`, idempotência e `db.batch`. Estorno espelha data civil, valor e retenção do recebimento original e não é equivalente a desfazer boleto. Pagamento efetivo pode diferir do nominal, preservando valor real.
- `web/src/r7/recurrence.mjs`: materialização de competência nova da regra DIVERSO, calendário civil 29–31, primeira competência preservada, CAS, idempotência, impedimento de geração histórica silenciosa e **sem PDF obrigatório**. Revisões incertas bloqueiam a materialização.
- `web/src/r7/miniflare-only-worker.mjs` é **adaptador exclusivo de teste**, com JWKS público de chave RSA efêmera e flag `R7_TEST_ADAPTER=strictly_local`; não compartilhar suas variáveis com produção.
- `web/integration/r7-miniflare.test.mjs`: **23 casos HTTP no runtime Workerd/Miniflare**, incluindo JWT, dois tenants, papéis CONSULTA/OPERADOR, tentativas de falsificar `empresa_id`, créditos simultâneos com mesma referência, saldo insuficiente, replay/conflict, CAS paralelo, pagamento com valor efetivo diferente, desfazimento sem mexer em crédito bancário, estorno e duplicação de competência, além de leitura bytes R2 local.
- `web/tests/r7-http.test.mjs`, `web/tests/r7-payments.test.mjs`, `web/tests/r7-recurrence.test.mjs`: testes Node adicionais para DTO, CSRF, autorização, efeitos financeiros distintos, competência/vencimentos e replay.

### Documento, notificação e migração: gates sem autorização operacional

- `web/src/r7/retention.mjs`: avaliação conservadora de último encerramento + 24 meses, boleto fornecedor em aberto, saldo a receber, bloqueio legal, dono DIVERSO sem licitação, hash/bytes Drive declarados, backup independente **restaurado** declarado e mais 30 dias de sobreposição. Mesmo quando tudo parece favorável devolve `eligibleForHumanReview=true`, **nunca `deleteR2Authorized=true`**. A avaliação sintética NÃO comprova Drive real, restauração real ou retentativa.
- `web/src/r7/reconciliation.mjs`: confere inventário sintético de origem/destino por IDs e SHA, registra divergência de linha, fórmula/data ruim, URL inacessível, arquivo/versionamento incompletos e cobertura exatamente 350/350. **`approveCutover=false` sempre**; ainda não há importador que toque Sheets/Drive, fonte não foi inventariada.
- `web/src/r7/notifications.mjs`: entrada `INCERTO` da outbox jamais autoriza resend automático, exige conciliação manual. Novo pedido pode apenas reservar na avaliação pura, não efetua e-mail.
- `web/tests/r7-retention-reconciliation.test.mjs` (**17 casos**) e `web/tests/r7-notifications.test.mjs` (**4 casos**) verificam fail-closed e preservação; não promovem essas rotinas a integração externa concluída.
- `web/src/r7/documents.mjs`: leitura R2 real **local** via Miniflare e hash SHA, sem operação de exclusão; corrigido para validar `arrayBuffer` sem consumir `body` duas vezes.

## Falhas intermediárias rastreáveis (não ocultar)

- Miniflare estável inicialmente não suportava `compatibility_date=2026-11-06` do `wrangler.jsonc`; o ensaio **somente local** usa `2026-08-06` da versão fixada `miniflare@4.20260730.0`. A diferença runtime local vs produção continua um gate a verificar com binário atualizado.
- `D1.exec` do runtime local separa comandos por linhas e não trata DDL multiline/triggers corretamente. O teste passou a usar o próprio `sqlite3.complete_statement` para separar DDL inclusive `CASE` interno e executar cada comando completo com `db.prepare(...).run()`. As migrations não foram reescritas para contornar o simulador.
- `PRAGMA integrity_check` via binding D1 local é negado por `SQLITE_AUTH`, então a prova de integridade estrutural permanece nos testes SQLite locais completos, e o Workerd verifica efeitos reais e journals por SELECT.
- Corrigidos testes de seed com mais títulos, getter stream R2, data de competência sintética e export de funções; logs da PR preservam as CIs falhas. Sem desligar testes adversariais para obter sucesso.

## Estado dos 58 contratos e critério de fechamento

A [matriz](MATRIZ_R7_58_CONTRATOS.md) registra **54 cenários com evidências parciais locais**, **4 sem fluxo integrado específico** e **zero contratos integralmente homologados**. Os quatro casos ainda sem fluxo específico são **Q08** (NF versus soma monetária de itens/parcelas, com política de arredondamento a decidir), **FIN05** (retenção prevista não virar confirmada sem prova bancária), **OK01** (cadeia de licitação parcialmente ganha, 2 empenhos/compras/entregas e NF anterior a envio como um fluxo único) e **OK12** (arquivo histórico versionado R2→Drive com bytes/IDs e restaurabilidade provadas). O status `PARCIAL_LOCAL` não significa encerrado; os outros 54 ainda precisam satisfazer o teste end-to-end completo exigido no contrato.

**Gates externos/operacionais não vencidos:** autenticação Access real em ambiente controlado, política de registro/documento completa, APIs comerciais/mensais além do subconjunto atual, teste de concorrência de todos os somatórios, serviços Drive/R2 e backup real recuperável, janela de retenção 24m+30d, trilha de auditoria de migração integral, Workers Builds, revisão adversarial independente e decisão humana de liberar HML D1 remoto.

Nenhum recurso externo foi modificado. A migração integral de registros e anexos reais permanece **última fase**, após aplicativo pronto e homologado.
