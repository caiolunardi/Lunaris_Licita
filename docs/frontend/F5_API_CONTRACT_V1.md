# API F5 V1 — Empenhos e compras (contrato local e gate de produção autenticado)

**Prefixo:** `/api/v1/companies/:companyId/commercial`. O backend deriva ator da identidade Cloudflare Access JWT RS256/JWKS, sessão R7 ativa, vínculo e papel no D1 e ACL negativa por entidade. `GET/HEAD` ADMIN/OPERADOR/CONSULTA, `POST/PATCH` ADMIN/OPERADOR. Sem DELETE nem alteração de registros históricos.

| Verbo | Caminho | Parâmetros e contrato |
| --- | --- | --- |
| GET/HEAD | `/commitments?limit=25&q=termo&after=ID` | `{items,nextCursor,limit}` com `numero,situacao,licitacao_id,licitacao_numero,orgao_nome,versao,origem_dado`. Limit 1..50 e cursor apenas em registro ACL-visível do mesmo tenant/filtro |
| GET/HEAD | `/commitments/:id` | `{item,items}` com empenho e seus itens (origem licitação), inteiros em milésimos/centavos; ACL de todas as entidades e descendentes |
| GET/HEAD | `/tenders/:id/available` | `{parent,items:[{id,quantidade_ganha_mil,allocated_mil,remaining_mil,valor_final_unit_cent,...}]}`. Somente itens GANHO, `remaining_mil=ganho - soma(empenhos confirmados)` |
| POST | `/commitments` | `{intentId,parentId,expectedParentVersion,numero,items:[{parentItemId,quantidadeMil,valorUnitCent}]}`, 1–20 itens. Delegado integralmente ao R7 `createCommitment`; retorna `empenhoId,itens[],intentId,replayed`. Origem licitação NATIVO aberta, item GANHO, CAS, quantidades R7 |
| GET/HEAD | `/purchases?limit=25&q=termo&after=ID` | `{items,nextCursor,limit}` com `numero` (alias de `numero_pedido`), `empenho_id,empenho_numero,fornecedor_nome,fornecedor_id,versao,situacao` |
| GET/HEAD | `/purchases/:id` | `{item,items}` com compra/fornecedor/controles de custos, `compra_itens` e origem de cada item; ficha integral ou negada por ACL |
| GET/HEAD | `/commitments/:id/available` | `{parent,items:[{id,quantidade_mil,allocated_mil,remaining_mil,valor_unit_cent,...}]}`. `remaining_mil=empenhado - soma(compras confirmadas)` |
| POST | `/purchases` | `{intentId,parentId,expectedParentVersion,numero,fornecedorId,items:[{parentItemId,quantidadeMil,valorUnitCent}]}`, 1–20 itens. Exige fornecedor ativo do mesmo tenant, empenho confirmado NATIVO, CAS; delegado a `createPurchase` R7, com fornecedor **incluído no hash de idempotência**. Retorna `compraId,itens[],intentId,replayed` |
| PATCH | `/purchases/:id` | `{intentId,expectedVersion,freteCent,outrosCustosCent,condicaoPagamento,dataCompra,previsaoDespacho,previsaoEntrega}`. Campos monetários inteiros >=0 e <=MAX_SAFE_INTEGER, soma segura; datas `YYYY-MM-DD` reais ou null; condição trim até 300 caracteres ou null. Compra CONFIRMADA/NATIVO/sem expedição; `D1.batch` CAS+journal+audit. **Não gera contas a pagar** |

### Regras de integridade
- Unidades fracionárias em milésimos inteiros e valor monetário em centavos inteiros; `valorUnitCent>0` em novas linhas, `quantidadeMil>0`, limites naturais dos triggers R7 W5.
- A listagem faz filtro de ACL por documento e pais; a ficha exige permissão por pai+item+descendente. Cursor inválido/fora do filtro/tenant não existe para a consulta (400). Consulta de saldo exige a mesma ACL e falha em estados quantitativos inconsistentes; não mostra subtotal mascarando linha restrita.
- Sem conversão automática de vitória em empenho, de compra em boleto, de custo em pagamento, nem de remessa em NF. O somatório apresentado na interface é **valor dos itens do documento, não saldo bancário nem contas a pagar**.
- Resultado de `POST` 201 em criação, 200 em replay reconhecido; `PATCH` 200; 400 dados inválidos, 401 JWT, 403 papel/empresa, 404 entidade ACL/ausente, 405 verbo não previsto, 409 quantidade/CAS/idempotência, 413 payload >8192 bytes, 415 MIME incorreto, 503 gate/desconexão; `Cache-Control: private,no-store`, `Origin=APP_ORIGIN` em comandos.
- **Defeito R7 remediado:** `hashIntent("CRIAR_PURCHASE")` agora inclui `fornecedorId`. Isso impede reenvio com outro fornecedor mesmo se `compras.operacao_id` já foi atualizado pelo comando de custos; alteração pontual no próprio `web/src/r7/commercial-steps.mjs`. Cobertura obrigatória na suíte F5.

**Gates local-only:** hostname local, `F1_RUNTIME_ENABLED=F5_RUNTIME_ENABLED=test_local_only`, D1 local, token JWT testado; Worker publicado não possui F5 habilitada e responde 503. Não dar deploy, merge, binding D1/R2 remoto nem migrations sem aprovação específica.

## Estado operacional atualizado — 16/11/2026

O texto `local-only` acima descreve o contrato de laboratório de 08/11. O código atual `a2RuntimeMode` permite os handlers F3–F7 em produção com domínio oficial, D1, validação F1/Access e `LICITA_PROD_F3F7_ENABLED=f3_f7_live`, desde que não haja flags HML. O formulário F5 consome a lista de licitações F4 com `situacao_participacao` e a lista de empenhos F5 com `situacao`; essas respostas não são intercambiáveis. A entrada em produção permanece **sem homologação operacional F5** nesta rodada. [Registro](../../contexto/rodadas/LICITA-ROD-20261116-084-f5-seletor-origem.md).
