# LICITA-ROD-20261108-028 — F5 empenhos, compras, quantidades e custos

- **Sistema:** `licita`; **protocolo:** `context/v1`; **ID:** `LICITA-ROD-20261108-028`.
- **Corte/fuso:** 2026-11-08, America/Sao_Paulo.
- **Estado da rodada:** `EM_EXECUCAO` — aguarda gates de CI do HEAD final e atualização de contexto.
- **PR:** [#26](https://github.com/caiolunardi/Lunaris_Licita/pull/26), draft, branch `feat/frontend-f5-empenhos-compras-20261108`, base F4 PR #25 SHA `63149c0dacde8994e77f7b7035f6a3b27893dc49`.
- **Mandato:** desenvolver F5 com UI+Worker+D1 sintético/testes e registrar decisões para retomada independente de chats.
- **Âncora:** `Licita-Round: LICITA-ROD-20261108-028`.
- **Sem autorização externa:** `main`, PROD, HML, D1/R2 remoto, Access, credenciais, migração legada, deploy/merge e migrations permanecem **intocados**.
- **Estados remotos:** `F5_REMOTO=BLOCKED`; `R7_E5_FUNCIONAL=OPEN`; `R7_E6=OPEN`; `AUDITORIA_INDEPENDENTE=PENDING`.

## Trabalho implementado
- Worker `web/ui/worker/f5-commercial.mjs`: GET lista/ficha EMPENHOS/COMPRAS, GET saldos quantitativos itens ganhos/empenhados, POST criar empenho/compra chamando R7 `createCommitment`/`createPurchase`, PATCH custos e datas da compra com D1.batch CAS+journal+audit, ACL negativa em pai/filho e isolamento por tenant.
- Reutilização da R7 W5 0006: gatilhos proíbem empenhar acima do ganho e comprar acima do empenhado; 2 empenhos fracionados e 2 compras sem excedentes, replays sem duplicidade.
- **Defeito real descoberto:** `CRIAR_PURCHASE` não incluía fornecedor no hash de idempotência. Após PATCH de custo sobre a compra o `operacao_id` original já não podia ser usado como defesa. Correção estrita em `web/src/r7/commercial-steps.mjs` **somente para PURCHASE**, incluindo `fornecedorId` no hash; teste cobre replay posterior com fornecedor diferente, exige 409. NÃO desfazer esse ajuste por ser numa fase R7 anterior.
- UI `web/ui/src/commercial` em `/empenhos`, `/compras`, tabelas, fichas, formulários com quantidade disponível, fornecedor selecionável, condição/frete/outros custos/prazos; demo fictícia segregada por empresa, em memória, sem gerar boleto, NF, recebível ou fluxo de caixa.
- `web/integration/f5-miniflare.test.mjs` e workflow F5; `web/ui/tests/e2e/f5.spec.ts` 390/768/1280 e API remota 503; regressões gerais de F0–F4.
- Documentos: [ADR F5](../../docs/frontend/ADR_F5_EMPENHOS_COMPRAS_V1.md), [contrato API F5](../../docs/frontend/F5_API_CONTRACT_V1.md), [matriz F5](../../docs/frontend/F5_TEST_MATRIX_V1.md), [handoff F5→F6](../HANDOFF_F5_F6_20261108.md).

## Pendências
Não executar F6 (despacho, notas, entregas), F7 (contas a receber/fluxo real), F8 (R2/Drive PDFs), E5 homologação funcional nem E6 auditoria por inferência. Não criar títulos, recibos ou contas com base no resultado GANHO, empenho ou compra. F5 usa **saldos quantitativos**, não saldo em dinheiro. LCP/INP em infraestrutura real, a11y/teclado, EXPLAIN volumoso, revisão adversarial, teste de corrida concorrente externo e migração LEGADO permanecem pendentes.

## Encerramento
Só encerrar a rodada no **escopo de implementação local** após CI F5, F0 UI, F1–F4, CI raiz/contexto verdes no mesmo HEAD. Documentar referências de runs e SHA. Não usar `VERIFICADA` ou `ACEITA_NO_ESCOPO` sem auditoria e aceite formal. Próxima F6: envios/entregas/notas sobre empenho e compra, em PR própria baseada no HEAD validado da F5.
