# LICITA-ROD-20261108-029 — F6 remessas, entregas e notas fiscais

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261108-029`
- **Estado da rodada:** `ENCERRADA` — código/testes locais somente; E5/E6 e auditoria independente abertas.
- **Corte/fuso:** 2026-11-08, America/Sao_Paulo.
- **PR:** https://github.com/caiolunardi/Lunaris_Licita/pull/27 — draft sobre F5 PR #26 SHA 3dfbd87a6bd513ad08d3a0d808a9527f31f3c4bf.
- **Âncora:** Licita-Round: LICITA-ROD-20261108-029.
- **Escopo:** F6 local vertical, React + Worker + D1 sintético e testes; não produção.

## Implementação versionada
- Worker web/ui/worker/f6-fulfillment.mjs reusa R7 createShipment, registerDeliveryAcceptance, createSalesInvoice, confirmInvoiceAmounts e rectifySealedInvoice; PATCH de metadados com CAS/D1.batch/journal/auditoria.
- Rotas /envios e /notas-fiscais em React lazy, lista, ficha, criação, aceite/recusa, rastreamento, NF, parcelas, selo e retificação ADMIN; prévia por empresa inteiramente fictícia.
- JWT Access/JWKS, empresa ativa, sessão, negativa ACL por pai e filhos, quantidades milésimas e valores inteiros em centavos. Workerd só localhost mais F1/F6 test_local_only e DB local; manifest sem flag nem binding remoto.
- Testes: web/integration/f6-miniflare.test.mjs; web/ui/tests/e2e/f6.spec.ts; web/ui/src/fulfillment/types.test.ts; .github/workflows/f6-fulfillment.yml. Regredir F0–F5.

## Decisões e riscos
- NF F6 já cria parcelas contas_receber; F7 deve operar os registros, não criar parcelas duplicadas. NF não é dinheiro recebido. Retificação somente com selo e ADMIN, sem crédito existente.
- R7 router privado http.mjs mapeia shipment ACL pai como COMPRA, porém createShipment usa EMPENHO; F6 valida EMPENHO e COMPRA_ITEM corretos. Resolver router original sob E5/E6 antes de liberação.
- Dados LEGADO sem conferência não são convertidos automaticamente. R2/Drive/PDF em F8/E5, pagamentos e fluxos reais em F7, auditoria E6 futura.
- Nenhum merge, deploy, migration, D1/R2 remoto, OAuth, Access, domínio, produção ou dados históricos tocados.

## Evidências locais de código — SHA c86d32a2a52697c98ddcab4792b754f153403955
- [F6 Workerd 18/18](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104343) SUCCESS.
- [UI Chromium 28/28, TypeScript e gzip](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104394) SUCCESS, JS 120939/122880 bytes, CSS 7718/32768.
- [regressão F1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104366), [regressão F2](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104424), [regressão F3](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104377), [regressão F4](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104373), [regressão F5](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104382) SUCCESS.
- [CI raiz/contexto do checkpoint de código](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104327) SUCCESS, 165 testes Node + 130 Workerd. Reconfirmar no HEAD documental final.

## Referências de continuidade
- [decisão F6](../../docs/frontend/ADR_F6_ENVIOS_NOTAS_V1.md), [contrato F6](../../docs/frontend/F6_API_CONTRACT_V1.md), [matriz F6](../../docs/frontend/F6_TEST_MATRIX_V1.md), [handoff F6→F7](../HANDOFF_F6_F7_20261108.md).
- R7_E5_FUNCIONAL=OPEN; R7_E6=OPEN; F6_REMOTO=BLOCKED; MERGE=NO; DEPLOY=NO.
- Rodada encerrada estritamente para código e testes locais, sem auditoria independente nem aceite. Antes da F7, confirmar as oito CIs no HEAD documental final.
