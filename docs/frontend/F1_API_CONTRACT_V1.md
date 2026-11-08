# Contrato F1 — identidade, empresas e sessão V1

**Estado:** API_LOCAL_VERIFICADA somente no Workerd/Miniflare com D1 sintético. **NÃO publicada.** PR #22, rodada 023. Prefixo `/api/v1` (não é a rota privada `/r7`).

## Superfície
| Método | Rota | Resposta em 200 | Política |
|---|---|---|---|
| GET | `/me` | `{user:{id,name,email},session:{expiresAt}}` | JWT válido, sessão não revogada, usuário D1 ativo |
| GET | `/companies` | `{companies:[{id,name,role}]}` | Apenas membership ativo + empresa ativa + papel válido (até 100) |
| GET | `/companies/:id/context` | `{company:{id,name,role},profile:{id,name},permissions:{canRead,canWrite,canApprove}}` | `requireCompanyRole(...,"read")` na empresa escolhida, a cada requisição |
| POST | `/session/logout` | `{revoked:true}` | `Origin` exato, JSON com `companyId` e `intentId`, membership, revogação R7 por hash SHA-256 e journal |

Todos os GETs suportam HEAD; nenhuma operação comercial foi exposta. POST fora de logout, API desconhecida e verbos impróprios retornam 404/405. Nenhum dado de negócio é retornado por identidade. O cliente só utiliza `fetch` same-origin (nunca envia nem armazena JWT); Cloudflare Access é o emissor autenticado na borda, e a API confirma a assinatura e issuer/audience/exp.

## Modo falha segura
- Em qualquer hostname diferente de `licita.local.test`, `localhost` e `127.0.0.1`, **ou** sem binding D1 **ou** sem `F1_RUNTIME_ENABLED=test_local_only`, todas as rotas F1 respondem **503 `f1_not_enabled`**. A flag nunca é versionada em Wrangler, nem deve ser usada em deployment real.
- Sem JWT, assinatura/issuer/audience inválidos ou expiração/revogação: 401; usuário D1 inexistente/inativo ou empresa não autorizada: 403; serviços inacessíveis: 503; conflito de revogação: 409 quando previsto pela R7. Erros sem SQL ou stack.
- `Cache-Control: private, no-store`, `Vary: cf-access-jwt-assertion`, `X-Frame-Options: DENY`; sem CORS liberado; logout com `Origin` estritamente vinculado a `APP_ORIGIN`.
- Logout apenas do JWT atual no D1: **não representa o encerramento de sessão Google/Cloudflare Access**. No cliente é exibida ressalva e estado inativo após confirmação. O desenho SSO completo fica para gate E5/E6.
- O cliente limpa imediatamente contexto quando seleciona outra empresa, aborta a requisição anterior e descarta respostas atrasadas por geração. Não usa localStorage para empresa, sessão, JWT ou informações comerciais; exceção histórica F0: preferência de tema.

## Evidências
`web/integration/f1-miniflare.test.mjs`: 13 casos em Workerd real com 13 migrations SQLite D1 local, token RSA sintético e testes de 401/403, papel, empresa inativa, spoofing, ausência de vínculo, logout R7 sem segredo em claro, falha fechada e método proibido. `web/ui/src/identity/session.test.tsx`: cache/concorrência sem fuga. `web/ui/tests/e2e/f1.spec.ts`: acesso indisponível no preview por padrão, simulações rotuladas, navegação sem reload, sem storage e bloqueio de APIs.

**Próximo:** F2 cadastros autorizados e endpoints reais com paginação, versões/CAS e ACL, sempre mantendo o Worker PROD e HML separados até a homologação externa.
