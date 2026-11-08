# API F6 V1 — envios e notas fiscais (apenas Workerd/D1 local)

Prefixo: /api/v1/companies/:companyId/fulfillment. A empresa da URL exige vínculo ativo/role/ACL e nunca sobrepõe o principal do JWT. Todas as rotas retornam 503 fora de host local + F1/F6 flags + D1; nenhuma rota foi publicada em produção.

| Método | Caminho | Contrato |
| --- | --- | --- |
| GET/HEAD | /shipments?limit=25&q=termo&after=id | Lista com paginação cursor, empenho, rastreio, situação, datas e origem |
| GET/HEAD | /shipments/:id | Ficha integral {item,items}, origem compra por item, aceite/recusa e motivos |
| GET/HEAD | /invoices?limit=25&q=termo&after=id | Lista com número/série, valor, emissão, empenho, versão e origem |
| GET/HEAD | /invoices/:id | {item,items,parcelas,selo,retificacoes}; negar se filho/conta bloqueados |
| GET/HEAD | /commitments/:id/available-to-ship | EMPENHO, COMPRA_ITEM de compra confirmada, quantidade total, já usada, restante |
| GET/HEAD | /commitments/:id/available-to-invoice | EMPENHO, EMPENHO_ITEM, quantidade e valor, saldo ainda faturável |
| POST | /shipments | {intentId,parentId,expectedParentVersion,items:[{parentItemId,quantidadeMil}]}; pai EMPENHO; filhos COMPRA_ITEM; R7 |
| POST | /invoices | {intentId,parentId,expectedParentVersion,items:[{parentItemId,quantidadeMil,valorUnitCent}],parcelasCent:[...]}; R7 cria contas_receber |
| POST | /shipments/:id/acceptances | {intentId,envioId,envioItemId,expectedVersion,quantidadeAceitaMil,quantidadeRecusadaMil,motivoRecusa}; R7 aceita totais |
| PATCH | /shipments/:id/metadata | {intentId,expectedVersion,situacao,transportadora,codigoRastreio,urlRastreio,dataDespacho,previsaoEntrega,dataEntrega,recebedor,enderecoEntrega,observacoes}; CAS+journal+audit |
| PATCH | /invoices/:id/metadata | {intentId,expectedVersion,numero,serie,chaveAcesso,emissao,protocolo,apresentadaEm,observacoes}; somente antes de selo |
| POST | /invoices/:id/confirm | {intentId,notaFiscalId,expectedVersion}; conciliação nota/itens/parcelas com selo R7 |
| POST | /invoices/:id/rectify | {intentId,notaFiscalOriginalId,expectedVersion,motivo,items:[{empenhoItemId,quantidadeMil,valorUnitCent}],parcelasCent:[...]}; ADMIN, nota selada, sem crédito |

Somente centavos e milésimos inteiros. Até 20 linhas e 12 parcelas em criação, consulta de detalhe até 100 linhas. POST normal 201, replay 200, PATCH 200, erros 400/401/403/404/405/409/413/415/503 e cache no-store. Dados LEGADO não se tornam NATIVO. Não envia NF-e/SEFAZ, PDF ou pagamento; F7 gerencia recebimentos efetivos das contas já criadas.
