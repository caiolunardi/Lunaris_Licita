# Contrato F4 V1 — Licitações e itens (Workerd local e produção com gate)

**Runtime:** testes locais usam `test_local_only`; produção é permitida somente pelo gate A1/A2 em `https://licita.lunaris.dev.br`, com binding D1 produtivo e autenticação/ACL Access. Não confundir este contrato com a configuração isolada `web/ui/wrangler.jsonc`.

**Prefixo:** `/api/v1/companies/:companyId/licitacoes`; companyId vem da rota, nunca do payload. Workerd com JWT Cloudflare Access RS256/JWKS, sessão ativa e empresa/papel; `GET/HEAD` permite ADMIN/OPERADOR/CONSULTA, mutação somente ADMIN/OPERADOR; reabertura apenas ADMIN. ACL negativa por `LICITACAO`, `LICITACAO_ITEM`, `COTACAO`, `DOCUMENTO` e `EMPENHO`. Não gravar JWT no browser. Nenhuma rota de DELETE.

| Método | Rota | Entrada/saída |
| --- | --- | --- |
| GET/HEAD | `/` com `?limit=25&after=ID&q=prefixo&year=2027&state=active` | `{items,nextCursor,limit}`. Limit 1..50; `state=active,all,cancelled`; busca por número normalizado prefixado ou trecho do objeto; cursor só de registro do mesmo filtro/tenant e visível sob ACL |
| GET/HEAD | `/:id` | `{item,items,cycles,documents,commitments}`. Ficha integral ou negada; acima do limite de filhos retorna 409; sem bytes PDF |
| POST | `/` | `intentId,orgaoId,numero,ano` e `modalidade,objeto,portal,urlProcesso,limitePropostaEm,inicioDisputaEm,decisaoParticipacao,situacaoParticipacao,responsavelTexto,observacoes`. Cria registro de órgão ativo, normalizado, com versão 1 |
| PATCH | `/:id` | `intentId,expectedVersion` + os mesmos metadados opcionais, **sem** identidade `orgaoId,numero,ano`; CAS; bloqueia LEGADO/ciclo fechado |
| POST | `/:id/items` | `intentId,numeroItem,lote,descricaoExigida,unidade,quantidadePrevistaMil,valorPropostaUnitCent,produtoOfertado,marcaOfertada,modeloOfertado,observacoes`. Registra item PENDENTE com unicidade R4; não cria empenho |
| PATCH | `/:id/items/:itemId` | Campos acima + `expectedVersion`; item PENDENTE de origem NATIVO, sem empenho e ciclo aberto; não aceita campo `resultado`/prêmio |
| GET | `/:id/items/:itemId/pricing` | `{items,hasMore}`; histórico de snapshots imutáveis `COTACAO`, filtrado por empresa/licitação/item e sujeito a ACL do pai, item e cotação |
| POST | `/:id/items/:itemId/pricing` | Novo payload: `intentId,descricao?,fornecedorTexto?,referenciaTexto?,quantityMil,costUnitCent,extraCostCent,purchaseTaxPpm,taxBps,otherFeeBps,targetMarginBps,saleUnitCent?`. Compatibilidade: o Worker ainda aceita `purchaseTaxCent` no lugar de `purchaseTaxPpm` para entradas legadas v2; os dois campos não podem coexistir. Recalcula no Worker e salva snapshot append-only em `cotacoes_precos`, vinculado a licitação/item, com journal e auditoria; não cria venda ou título financeiro |
| POST | `/:id/items/:itemId/award` | Reutiliza R7 `decideAwardItem`: `intentId,expectedVersion,resultado` = `GANHO`/`PERDIDO`/`CANCELADO`. GANHO exige `quantidadeGanhaMil>0`, `valorFinalUnitCent>0`; sem GANHO ambos nulos. Resultado ganho parcial pode ser menor que previsto |
| POST | `/:id/cycle/close` | Reutiliza R7 `closeCommercialCycle`: `intentId,expectedVersion,motivo` (6..2000). Bloqueia escrita após fechar |
| POST | `/:id/cycle/:cycleId/reopen` | Reutiliza R7 `reopenCommercialCycle`: `intentId,expectedVersion,motivo`; ADMIN, história não apagada |
| POST | `/:id/documents` | `intentId,documentoId,papel` = `EDITAL`/`PROPOSTA`; **somente vínculo de metadado documental existente** com owner ACL autorizado, sem upload/download |

### Domínio e formatos
- `numero`: texto 1..100, `ano` inteiro 1900..9999, `orgaoId` deve apontar a órgão ativo no tenant; R4 preserva identidade natural e histórico. `modalidade`, `objeto`, `observacoes` limitados e sem caracteres de controle.
- Datas opcionalmente `null` ou ISO UTC `YYYY-MM-DDTHH:mm:ss.sssZ`. `urlProcesso` opcional HTTPS sem credenciais embutidas.
- Quantidade milésimos `Number.isSafeInteger(q)&&q>0`; valor centavos inteiro. Não mandar número decimal monetário; converter no cliente com validação estrita.
- Resultados parciais existem **somente por item**. A F4 não gera empenho e não transforma proposta/resultado em receita ou saldo.
- Precificação do item usa centavos, milésimos e fórmula v3 para novas análises. `purchaseTaxPpm` usa 1.000.000 = 100% e precisão de 0,0001 ponto percentual; o Worker calcula `purchaseTaxCent = ceil(baseCostCent × purchaseTaxPpm / 1.000.000)`, sendo `baseCostCent = ceil(costUnitCent × quantityMil / 1000)`. A base é somente o total da mercadoria; `extraCostCent` (frete, seguro, embalagem e outros) é somado depois. Para compatibilidade, o Worker aceita o payload histórico v2 com `purchaseTaxCent` fixo, mas rejeita o envio simultâneo dos dois campos; snapshots v2 existentes não são reprocessados. Tributos estimados sobre a venda (`taxBps`) e comissões/outras taxas (`otherFeeBps`) continuam percentuais separados sobre a receita; créditos tributários recuperáveis não entram como custo. O usuário informa alíquota efetiva; não há apuração tributária automática. Esses percentuais de venda e margem usam basis points (100 = 1,00%; 600 = 6,00%) e `taxBps + otherFeeBps + targetMarginBps` deve ser menor que 10000. Se `saleUnitCent` for nulo/omitido, o preço considerado será o mínimo calculado. Cada salvamento é snapshot histórico imutável em `cotacoes_precos`, com `licitacao_id` e `item_licitacao_id`; nenhuma cotação altera resultado, empenho, conta a pagar/receber ou saldo. A lista mostra as 50 mais recentes e informa se há mais.
- Escritas F4 usam D1.batch entidade+operacao+journal auditoria, hash da intenção; resultado e ciclo usam journal CAS R7. Respostas não replay tipicamente 200/201; replay 200 com `replayed:true`, sem novo evento. Não reutilizar novo `intentId` ao repetir uma resposta incerta.

### Segurança e HTTP
- 400 campo/ano/filtro/cursor/preço inválido ou margem inviável (`invalid_pricing`, `margin_unachievable`); 401 identidade ausente/expirada; 403 sem empresa/papel; 404 entidade ou vínculo bloqueados; 405 verbo ausente; 409 CAS/idempotência/conflito R4, preço fora do limite (`price_overflow`), replay divergente (`quote_conflict`), ciclo ou agregado de filhos acima do limite; 413 >8192 bytes; 415 MIME não JSON; 503 sem ambiente.
- Content-Type application/json, `Origin=APP_ORIGIN` para POST/PATCH, `Cache-Control: private,no-store`, sem CORS. As listas não retornam ACL por item. Detalhe recusa exibição parcial de itens, documentos e empenhos quando há bloqueio.
- Flag/teste: hostname `licita.local.test`, `localhost` ou `127.0.0.1`; `F1_RUNTIME_ENABLED=F4_RUNTIME_ENABLED=test_local_only` e D1 no Workerd. O manifest da Cloudflare versionado **não** permite flag/bindings remotos. Não fazer deploy.

### Contratos futuros fora desta API
F5: emissão de empenhos e itens vinculados, compras e fornecedores; F6: remessas, notas e entregas; F7: recebíveis e dashboard; F8: anexos bytes/Drive/backup. E5/E6: homologação financeira/documental e auditoria remota independentes.
