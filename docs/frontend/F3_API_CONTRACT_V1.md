# Contrato F3 V1 — contas a pagar e recorrências (local-only)

**Origem:** `/api/v1/companies/:companyId/finance`. PR #24 draft. F3 trabalha na mesma unidade `centavos (INTEGER)` dos contratos R7, sem float na escrita. Todas as rotas exigem JWT Access e sessão ativa + vínculo por empresa. Leitura: ADMIN/OPERADOR/CONSULTA; escrita: ADMIN/OPERADOR. ACL negativa por título, baixa e recorrência prevalece também sobre ADMIN.

| Método | Rota | Contrato |
|---|---|---|
| GET/HEAD | `/titles?month=YYYY-MM&state=active&limit=25&after=ID&q=texto` | Lista com `items,nextCursor,limit`; estados active, paid, all, cancelled; limite 1–50. Filtro de competência por vencimento; negativo ACL excluído |
| GET/HEAD | `/titles/:id` | `{item,payments:[...]}`; histórico append-only completo ou acesso negado, nunca parcial |
| POST | `/titles` | Cria título `DIVERSO` avulso com `beneficiario,categoriaDespesa`, ou `FORNECEDOR` com `fornecedorNome`/`fornecedorId` e sem compra obrigatória. Exige `intentId,tipo,valorCent,vencimento`; descrição e observações opcionais |
| POST | `/titles/:id/payments` | R7 `recordPayment`: `intentId,expectedVersion,dataPagamento,valorPagoCent,comprovanteDocumentoId?` |
| POST | `/titles/:id/payments/:baixaId/undo` | R7 `undoPayment`: `intentId,expectedVersion,motivo`; preserva baixa original |
| POST | `/titles/:id/revise` | R7 `reviseTitle`: valor/vencimento futuros + motivo, CAS; não altera título recorrente |
| POST | `/titles/:id/cancel` | R7 `cancelTitle`: CAS+motivo, sem exclusão física |
| POST | `/titles/:id/notes` | R7 `updateTitleObservation`: CAS+observações |
| GET/HEAD | `/recurrences?state=active&limit=25&after=ID&q=texto` | Lista de regras e versões; active/all/ended, paginação cursor até 50 |
| GET/HEAD | `/recurrences/:id` | `{item,revisions:[...]}` sem apagar revisões |
| POST | `/recurrences` | Regra: `intentId,beneficiario,categoriaDespesa,valorCent,diaVencimento,primeiroVencimento`, descrição opcional |
| POST | `/recurrences/:id/materialize` | R7 `materializeRecurrence`: `intentId,expectedVersion,competencia`; apenas mês atual/futuro; sem emissão duplicada |
| POST | `/recurrences/:id/revise-value` | R7 `reviseRecurringAmount`: `intentId,expectedVersion,vigenteAPartir,valorNovoCent,motivo` |
| POST | `/recurrences/:id/end-after` | R7 `setRecurringLastMonth`: `intentId,expectedVersion,fimDepois,motivo` |
| GET | `/monthly?month=YYYY-MM` | R7 `monthlyCommitmentPreview`: `competencia,totalConhecidoCent,completo,incompletos,linhas,regraDuplicadaNoTotal:false`; acesso agregado fail-closed quando ACL negativa existe |

**Estados de erro:** 400 payload/filtro, 401 sessão/JWT, 403 ACL/papel/agregado bloqueado, 404 registro inacessível, 405 verbo, 409 CAS/idempotência/conferência/contrato, 413 tamanho, 415 MIME, 503 infraestrutura. `Cache-Control: no-store`, `Vary: cf-access-jwt-assertion`; não habilitar CORS. Roteador só em hostname local com ambas flags de teste e DB D1 local. Sem bindings nem flags no manifest versionado. Toda rota comercial não cadastrada permanece 404/405/503.

**Proteções de interpretação:** `totalConhecidoCent` representa compromissos nominais materializados ou previstos, não dinheiro pago, saldo bancário nem receitas. Se `completo=false`, o total conhecido **é parcial** e não deve ser exibido como total geral. Uma regra sem título é previsão; ao materializar, só o título é contabilizado. LEGADO inconferido aparece como pendência, não zero.

**Diferido:** upload/vínculo de bytes PDF de boleto e comprovantes via R2; agendador de materialização automática; autenticação remota/SSO, créditos/receitas, saldo de caixa F7. E5/E6 permanecem frente independente.

**Regra adicional:** cursor inacessível, de outro filtro ou com ACL negativa retorna 400 `invalid_cursor`. Com reajuste de recorrência vigente em mês posterior e título do mês anterior ainda não materializado, a prévia antiga poderia usar indevidamente o valor atual da regra. O BFF F3 responde **409 `monthly_revision_requires_historical_reconciliation`** até uma reconciliação temporal correta, nunca um total falso.
