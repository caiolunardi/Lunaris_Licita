# LICITA-ROD-20261108-028 — F5 empenhos, compras, quantidades e custos

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261108-028`
- **Corte/fuso:** 2026-11-08, America/Sao_Paulo.
- **Estado da rodada:** `ENCERRADA` — exclusivamente código e testes locais; E5/E6 e auditoria independente pendentes.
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
- Documentos: [decisão técnica F5](../../docs/frontend/ADR_F5_EMPENHOS_COMPRAS_V1.md), [contrato API F5](../../docs/frontend/F5_API_CONTRACT_V1.md), [matriz F5](../../docs/frontend/F5_TEST_MATRIX_V1.md), [handoff F5→F6](../HANDOFF_F5_F6_20261108.md).

## Pendências
Não executar F6 (despacho, notas, entregas), F7 (contas a receber/fluxo real), F8 (R2/Drive PDFs), E5 homologação funcional nem E6 auditoria por inferência. Não criar títulos, recibos ou contas com base no resultado GANHO, empenho ou compra. F5 usa **saldos quantitativos**, não saldo em dinheiro. LCP/INP em infraestrutura real, a11y/teclado, EXPLAIN volumoso, revisão adversarial, teste de corrida concorrente externo e migração LEGADO permanecem pendentes.

## Encerramento no escopo local
**Evidências locais no SHA `5e3dbaf7e61e2b2c7a703f68f7fb17340521a1e1`:** [F5 Workerd 21/21](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42504656679), [Vitest 29/29 e Chromium 24/24](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42504656779) em 390/768/1280 px, [regressão F1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42504656651), [regressão F2](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42504656640), [regressão F3](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42504656787) e [regressão F4](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42504656652) todas verdes. JS inicial gzip 110.860/122.880 bytes, CSS 7.630/32.768. A [CI geral anterior](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42504656696) passou 165 testes Node, mas falhou no verificador de contexto por 6 erros documentais; estes são corrigidos neste commit. **O novo HEAD deve passar por toda a CI.**

**Veredito:** `F5_IMPLEMENTADA_E_VALIDADA_LOCALMENTE`, `F5_REMOTO=BLOCKED`, `R7_E5_FUNCIONAL=OPEN`, `R7_E6=OPEN`, `PR_MERGED=NO`, `DEPLOY=NO`. A revisão documental posterior deve ter CI verde no seu próprio HEAD; não representa aceite, revisão independente ou HML. Próxima F6 em nova PR draft sobre HEAD F5 comprovadamente verde.
