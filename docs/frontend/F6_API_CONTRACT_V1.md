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

## Adendo de ativação incremental (16/11/2026 — rodadas 086/087)

O título e a abertura deste contrato documentam o escopo **local de 08/11**. O código atual da `main` já roteia F6 em `web/ui/worker/index.mjs` e possui gate `a2RuntimeMode(...,"F6")` para `prod` com Access, D1, sessão, empresa/papel e `LICITA_PROD_F3F7_ENABLED=f3_f7_live`. Isso **não constitui prova de homologação F6 remota**: consultar o Worker implantado e executar testes antes de declarar funcionalidade aceita.

`POST /invoices` cria somente uma **nota de venda interna**, itens e parcelas de contas a receber; não emite NF-e/SEFAZ, não envia dados ao órgão, não gera crédito bancário. O selo de `POST /invoices/:id/confirm` verifica consistência monetária e parcelas, **não autenticidade fiscal nem emissão externa**. Na UI, os itens da nota mostram o preço de venda do empenho (não custo de compra do fornecedor). A F6 não pode gerar efeitos reais a partir das fixtures PROD `Anagato Informática`, empenho 908080 e compra 534534543, declaradas fictícias. Usar ambiente local/HML para ensaios de escrita. [Rodada 087](../../contexto/rodadas/LICITA-ROD-20261116-087-integracao-f5-inicio-f6.md).


## Atualização F6 — origem individual da remessa (rodada 091)

O endpoint `GET /commitments/:id/available-to-ship` já expõe por `COMPRA_ITEM` `compra_id`, `numero_pedido`, `fornecedor_nome`, `quantidade_mil`, `allocated_mil` e `remaining_mil`. Cada linha de origem permanece identificada por seu próprio `id` de compra-item, mesmo quando duas compras diferentes fornecem o mesmo `numero_item` do empenho. O frontend deve mostrar a **compra e o fornecedor** para impedir seleção equivocada.

A ficha `GET /shipments/:id` passa a incluir `numero_pedido` e `fornecedor_nome` em **cada linha** de `items[]`, obtidos por joins com `compras` e `fornecedores` restritos à empresa, respeitando a cadeia ACL pré-existente. Não acrescenta campos editáveis, não altera contratos POST, não cria novas permissões nem muda saldos. O seletor de empenhos da UI F6 agora percorre `GET /commercial/commitments?limit=50&after=<cursor>` até o usuário encontrar a origem desejada, aceitando somente `NATIVO`/`CONFIRMADO`. Resultados de origem fora de ordem não podem substituir a seleção corrente. Testes atuais da branch ficam sujeitos a execução antes da promoção. [Rodada 091](../../contexto/rodadas/LICITA-ROD-20261116-091-f6-origem-compra-paginacao.md).


## Correção de fluxo cumulativo (rodada 094)

A API `POST /shipments/:id/acceptances` recebe **totais cumulativos por linha** (`quantidadeAceitaMil`, `quantidadeRecusadaMil` e `motivoRecusa`), não incrementos. O cliente deve preservar a quantidade recusada e o motivo previamente gravados quando só a quantidade aceita for alterada, e vice-versa; reabrir a ficha sincroniza a versão lida e descarta rascunhos antigos.

`PATCH /shipments/:id/metadata` só conclui `ENTREGUE` com `dataEntrega` e todas as linhas quantitativamente **conferidas** (`aceita + recusada = enviada`). **Recusa não é aceite**, e o estado de conferência completa não confirma crédito, pagamento ou recebimento do órgão. O Worker continua responsável pelo bloqueio CAS/D1; a UI adiciona uma explicação e desabilita `ENTREGUE` quando a conferência é incompleta.

A nota fiscal F6 continua **registro interno**, sem emissão SEFAZ. A interface oferece navegação até a rota F7 `/contas-receber`, que lê parcelas já criadas pela F6, sem criar novo registro nem crédito. Os resultados novos estão **pendentes de execução** até o operador testar o HEAD desta branch. [Rodada 094](../../contexto/rodadas/LICITA-ROD-20261116-094-f6-fechamento-aceites-handoff-f7.md).
