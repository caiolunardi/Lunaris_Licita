# R7 — Etapa 2 de 6: expansão operacional e provas ponta a ponta locais (PARCIAL)

- **Corte:** 2026-11-07, America/Sao_Paulo; **rodada existente:** `LICITA-ROD-20261107-020`; [PR #19](https://github.com/caiolunardi/Lunaris_Licita/pull/19), draft empilhada na R6.
- **Parecer:** `R7_E2_EM_EXECUCAO_LOCAL_COM_BLOQUEIOS`, **NÃO CONCLUÍDA**. `READY_PARA_D1_REMOTO=NO`.
- **Evidência consolidada:** [CI 42391565530](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42391565530) success, 337 testes SQLite (334 anteriores + 3 novos), 72 integrações HTTP Workerd/D1/R2 local, suite Node/contexto e Wrangler D1 --local para `0001`→`0009`.
- **Esquema:** 46 tabelas STRICT, 55 índices explícitos, 243 triggers, 4 views. `0008` contém duas guardas físicas adicionais; `0009` acrescenta `nf_retificacoes`, preserva selo fiscal e autoriza correção SOMENTE em diário transacional.
- **Matriz dos 58:** [MATRIZ_R7_58_CONTRATOS.md](MATRIZ_R7_58_CONTRATOS.md) — **27 cenários WORKERD_LOCAL**, **31 PARCIAL_LOCAL**, **0 APROVADO_E2E**. Não transformar 72 subtestes em 72 contratos; os 27 foram escolhidos conservadoramente com fluxo observável e banco real local.

## Incrementos reais da etapa 2

### Operações comerciais reutilizáveis — FK01–FK04, Q01–Q08

- `web/src/r7/business-commands.mjs`: `decideAwardItem` altera resultado de licitação com CAS/diário e proíbe mudar item com empenho confirmado. `registerDeliveryAcceptance` grava quantidade aceita/recusada e motivo com CAS, papel e limite físico; duas requisições com mesma versão não vencem juntas.
- `web/src/r7/commercial-steps.mjs`: comandos genéricos `createCommitment`, `createPurchase`, `createShipment`, `createSalesInvoice` com DTO estrito, IDs novos criados no servidor, empresa do principal autenticado, vínculos compostos de pai/item e `db.batch` atômico com journal. Uma NF pode ser emitida antes de qualquer remessa, mas não faturar quantidade além do empenho. NF exige montante em centavos calculado por linha e parcelas cuja soma coincide com o documento.
- `migrations/0008_ddl_v1r_r7_etapa2_guardas.sql`: proíbe revisão de preço/ganho de item com empenho confirmado e obriga que documento de atestado de retenção seja vinculado especificamente à **conta a receber** (não somente à empresa).
- `migrations/0009_ddl_v1r_r7_etapa2_retificacoes.sql` + `web/src/r7/invoice-rectifications.mjs`: retificação fiscal `ADMIN` produz novo número/ID interno de NF, novo selo `nf_conciliacoes` e `nf_retificacoes` imutável; em `D1.batch` cancela a NF anterior e suas parcelas **sem recibos**, sem apagar a NF ou seus selos históricos. Se houver qualquer recebimento vinculado à original, rejeita. Crédito novo da original cancelada falha. O cliente não altera `empresa_id`, proveniência ou ator.
- Casos Workerd concretos: item de licitação e empenho errado rejeitados; duas disputas pela quantidade ganha; compra com item do empenho errado; NF com duas parcelas antes do envio; duas remessas posteriores sem excesso; aceitação com motivo/recusa e corrida CAS; NF selada com arredondamento de centavos; retificação administrativa com substituta e suspensão das parcelas da original; crédito em parcela cancelada rejeitado.

### Recorrências com revisão — REC01–REC05

- `web/src/r7/recurrence-revisions.mjs`: `reviseRecurringAmount` e `setRecurringLastMonth`. Valor alterado apenas em competência atual/futura **ainda não materializada**; motivo preservado em `operacoes.plano_json`, `recorrencia_revisoes` append-only. Encerramento por `fim_depois` não exclui título existente nem reabre competência cancelada; `materializeRecurrence` respeita as revisões. Concorrência e idempotência exercitadas no Workerd.
- Pendências ainda são significativas: UI/agendador e regra de múltiplas mudanças programadas, totais consolidados de regra/título, testes de calendário de ponta a ponta ao atravessar ano e fevereiro bissexto.

### Documentos e autorização local — DOC01–DOC04, OK09–OK12

- `web/src/r7/document-service.mjs`: `createDocumentAttachment` exige owner e papel allowlist, prova SHA-256 e tamanho após gravação R2 local, cria `documentos`, `documento_versoes`, `documento_localizacoes`, `documento_vinculos` e journal via transação. `readDocumentAttachment` verifica novamente hash/tamanho e RBAC da empresa, sem link público. O transporte JSON **test-only** limita 8 KiB por arquivo; arquivos maiores necessitarão streaming real na etapa 4.
- `appendDocumentVersion` e `readDocumentHistoricVersion` preservam todas as versões e alternam apenas ponteiro corrente com CAS. Testes mostram versão original legível por CONSULTA, nova versão distinta, corrida onde só um escritor vence e proibição física de UPDATE/DELETE da versão antiga.
- Testes também vinculam `NF_FORNECEDOR` à **compra** e `NF_VENDA_PDF` à **nota fiscal do órgão**. Comprovante de retenção fica na conta a receber exata.
- `archive.mjs` permanece com **Drive/backup injetados em memória**, com restauração simulada, duas versões e sem apagar R2. **Não** equivale a integração Google Drive real, ACL/streaming/backup em infraestrutura independente ou janela 24 meses + 30 dias comprovada.

### Financeiro positivo real local — OK02

- Workerd cria comprovante de retenção, atestado `ADMIN`, liquida primeira parcela com crédito monetário + retenção confirmada e segunda por crédito monetário; soma dos movimentos iguala a NF retificada e crédito adicional excedente não gera journal órfão. A retenção **prevista** isolada continua insuficiente.

## Falhas intermediárias e correções (registrar, não ocultar)

1. Testes de integração dos documentos consumiam o body HTTP duas vezes; corrigidos para `response.clone()` antes de logar/ler.
2. A guarda física de nova tabela deve seguir a assinatura `trg_r4_*_escopo_proveniencia`; a migration 0007 já traz essa regra.
3. Depois da retificação, a coluna de última operação da NF muda; testes que buscavam a criação original por `notas_fiscais.operacao_id` falharam e foram corrigidos para usar o vínculo **imutável `nf_retificacoes`**. Não remover testes negativos para obter verde.
4. `D1.meta.changes` pode contar alterações de triggers; usar `>=1` onde há efeitos auditados sem ignorar `0`. Concorrência e FKs continuam inspecionadas no banco local.

## 31 contratos com provas ainda parciais e gates que permanecem

Ainda precisam de fluxo completo/comprovação delimitada os IDs: **FK05, FK06, Q03, Q06, FIN01, FIN03, FIN05, FIN06, FIN08, FIN09, REC02, REC05, DOC03, DOC05, DOC06, DOC07, ACC01, ACC02, OPR01, OPR02, MIG01, MIG02, MIG03, MIG04, OK03, OK07, OK08, OK11, OK13, OK14, OK15**. Alguns têm uma parte importante implementada, mas não todos os ramos adversariais ou dependências externas.

A etapa 2 deve continuar por: endurecer FIN05 para impedir inserções SQL NATIVO não journalizadas sem atestado; completar comandos editáveis de título/parcelas; reserva e confirmação de e-mail com estado `INCERTO` e journal; teste completo de calendário/totais; gates e importador de migração *somente sintéticos* (migração histórica real continuará proibida); e aferição dos 58 contratos com testes por ID. IAM documental por entidade, backup Drive real e Workers Builds pertencem às etapas 3–5, e auditoria adversarial independente à 6.

**Proibições mantidas:** sem merge, sem `wrangler --remote`, sem deploy, sem tocar `main`, D1 HML/PROD, bucket R2 remoto, Google Drive/Sheets/Apps Script reais ou importação histórica. `web/src/index.js` publicado não importa rotas R7 e segue bootstrap. D1 remoto só após parecer independente e autorização humana explícita, dados/anexos legados só na última fase do aplicativo pronto e homologado.
