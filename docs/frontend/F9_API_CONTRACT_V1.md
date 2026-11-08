# API F9 V1 — calculadora, notificações e administração (test_local_only)

Prefixo `/api/v1/companies/:companyId/tools`. Host licita.local.test, localhost ou 127.0.0.1; `F1_RUNTIME_ENABLED=F9_RUNTIME_ENABLED=test_local_only` e D1 local obrigatórios. JWT Cloudflare Access RS256/JWKS, sessão não revogada, empresa e papel, ACL negativa. POST/PATCH exigem Origin exata, Content-Type application/json, body <=8192 bytes, idempotência por `intentId`. 200 leitura/cálculo/replay/PATCH; 201 criação efetiva; 400,401,403,404,405,409,413,415,503 em falhas. Cache private,no-store e nosniff.

| Verbo | Rota | Papel | Efeito e contrato |
| --- | --- | --- | --- |
| POST | /pricing | CONSULTA, OPERADOR, ADMIN | `{quantityMil,costUnitCent,extraCostCent,saleFeeBps,targetMarginBps,saleUnitCent?}` → `{calculation,saved:false,estimate:true}`; BigInt, sem D1 write |
| GET | /quotes?limit=25&after= | CONSULTA, OPERADOR, ADMIN | `{items,nextCursor,limit}`; ACL da cotação e pais licitação/item, até 50/página, 5000 lidos |
| GET | /quotes/:id | CONSULTA, OPERADOR, ADMIN | ficha histórica somente se autorizada |
| POST | /quotes | OPERADOR, ADMIN | `{intentId,descricao,fornecedorTexto?,referenciaTexto?,...pricing}` → D1 `cotacoes_precos`, diário e auditoria; versão fórmula 1, nada financeiro real |
| GET | /settings | ADMIN | `{items,defaults}`; só duas chaves de apresentação; sem segredo |
| PATCH | /settings | ADMIN | `{intentId,key,value,expectedValue}`; CAS de chave e valor, audita; allowlist estrita |
| GET | /notifications | ADMIN | `{preference,recipients,history,dispatchEnabled:false,providerConfigured:false,cronEnabled:false}` |
| PATCH | /notifications/schedule | ADMIN | `{intentId,expectedVersion,days,times,quantityProximos}`; 1–7 dias, 1–3 horários HH:MM distintos, 1–50 contas, `ativo=0`/remetente NULL |
| POST | /notifications/recipients | ADMIN | `{intentId,email}`; cria destinatário normalizado, sem envio |
| POST | /notifications/recipients/:id | ADMIN | `{intentId,expectedVersion,motivo}`; desativa via CAS, nunca elimina histórico |
| GET | /notifications/preview | ADMIN | `{today,items,count,totalCent,message,sent:false,sendAuthorized:false}`; só contas abertas futuras, nativas conferidas, ACL; nenhuma reserva de outbox |
| GET | /members | ADMIN | `{items}`; membros, e-mail, papel, ativo, versão, limit 200 |
| POST | /members/:id/revoke | ADMIN | `{intentId,expectedVersion,motivo,confirmUserId}`; somente OPERADOR/CONSULTA; bloqueia self e ADMIN, serviço R7 CAS/auditoria |
| GET | /restrictions?limit=&after= | ADMIN | `{items,nextCursor}`; restrições negativas filtradas por ACL do recurso, máximo 50/página |
| GET | /restrictions/targets?type=LICITACAO | ADMIN | `{items:[{id,label}],type}`; também TITULO_PAGAR; seletor de registros autorizados, máximo 200 |
| POST | /restrictions | ADMIN | `{intentId,targetUserId,tipoEntidade,entidadeId,acao,motivo}`; R7 `blockEntityForUser`, append-only, sem ALLOW |
| GET | /audit?scope=events&limit=20&before= | ADMIN | `{items,nextCursor,scope}`; também operations, paginação rowid, sem conteúdos privados; agregados falham com negativa ACL |

**Invariantes:** cálculos não alteram contas a pagar ou receber, créditos, notas ou banco. Cotação salva é cenário, não recebimento. Dias/horários cadastrados não autorizam SMTP/API e-mail, sem cron. Usuário CONSULTA pode calcular mas não gravar. ADMIN não concede acessos novos nesta etapa nem revoga outro ADMIN. Todas as operações estão vinculadas a empresa/ator/intent e sujeitas a D1 local. Nenhuma API de configuração expõe OAuth, Drive real, e-mail externo, credencial ou rota de produção.

[decisão F9](ADR_F9_FERRAMENTAS_ADMIN_V1.md) · [provas](F9_TEST_MATRIX_V1.md) · [guia UX](F9_USABILIDADE_INICIANTES_V1.md) · [handoff F9→F10](../../contexto/HANDOFF_F9_F10_20261108.md).
