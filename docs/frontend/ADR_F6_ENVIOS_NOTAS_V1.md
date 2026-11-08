# ADR F6 — Envios, entregas e notas de venda

**Corte:** 08/11/2026. **Implementação:** [PR #27](https://github.com/caiolunardi/Lunaris_Licita/pull/27) draft, empilhada sobre F5 #26 no SHA 3dfbd87a6bd513ad08d3a0d808a9527f31f3c4bf; somente Workerd/D1 local sintético. F6 não libera HML nem produção.

## Decisões técnicas
1. Fatia vertical React/Vite lazy com Worker BFF versionado e D1 local, não só componente visual. Roteamento em /envios e /notas-fiscais; nenhuma informação comercial no localStorage.
2. A remessa tem pai EMPENHO e linhas COMPRA_ITEM de compras CONFIRMADAS; a nota de VENDA tem pai EMPENHO e linhas EMPENHO_ITEM. As guardas de soma quantitativa R7 W5 (migration 0006) impedem remeter acima do comprado e faturar acima do empenhado, inclusive com múltiplos documentos. Não duplicar regra no React.
3. Criar remessa pelo R7 createShipment (situação DESPACHADO), com aceite/recusa total acumulado por item via registerDeliveryAcceptance. Motivo para recusa; ENTREGUE exige data e todos os itens decididos (aceitos+recusados = enviados); recusa não é recebimento nem retorno de valores.
4. Nota de venda criada pelo R7 createSalesInvoice pode anteceder entrega. Valores inteiros (quantidade milésima × preço centavos, arredondamento HALF_UP por linha); a criação insere nota, itens e contas_receber por parcela na mesma transação. F7 deve trabalhar esses mesmos recebíveis, não reapresentá-los como novos. Não criar recebimentos nem saldo bancário em F6.
5. Conciliação via confirmInvoiceAmounts verifica igualdade entre nota, itens e parcelas e grava selo imutável. Retificação via rectifySealedInvoice somente ADMIN cria nota substituta/parcelas, cancela a original, preserva histórico e exige que créditos anteriores inexistam. Edição de identificação fiscal só antes do selo.
6. JWT Cloudflare Access RS256/JWKS, sessão não revogada, empresa e papel verificados no servidor, ACL negativa por pai/filhos/parcelas mesmo para ADMIN, Origin igual ao APP_ORIGIN em mutações, JSON 8 KiB, CAS, idempotência e D1.batch/journal/auditoria. Listas até 25/max50; detalhe até 100 filhos, depois fail-closed.
7. Falha segura: sem hostname local E flags F1/F6 test_local_only E DB responde 503. Sem flags ou binding no Wrangler, workers_dev=false, preview_urls=false. Sem SEFAZ, Drive/R2, PDFs, dados reais, migração, deploy nem merge.
8. Achado de revisão de contrato: antigo web/src/r7/http.mjs usa SCOPES shipment parentId tipo COMPRA embora createShipment tome EMPENHO. A F6 confere EMPENHO e cada COMPRA_ITEM, com pais/itens; registrar correção do router antigo para E5/E6 antes de qualquer ativação remota.
9. Revisão de acessibilidade/teclado, perf real, concorrência externa, casos LEGADO não conferidos e auditoria independente ficam pendentes para gate de release. R7 E5 funcional e E6 não bloqueiam a construção local.

Referências: [contrato F6](F6_API_CONTRACT_V1.md), [matriz de provas](F6_TEST_MATRIX_V1.md), [rodada 029](../../contexto/rodadas/LICITA-ROD-20261108-029-f6-envios-notas.md) e [handoff F6→F7](../../contexto/HANDOFF_F6_F7_20261108.md).
