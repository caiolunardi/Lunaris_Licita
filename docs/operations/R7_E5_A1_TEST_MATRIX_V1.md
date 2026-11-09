# A1 — matriz de teste e limites de evidência

| Área | Prova local | Esperado |
| --- | --- | --- |
| Flags e host | `web/tests/r7-e5-a1-gate.test.mjs` | `licita.lunaris.dev.br`, host vizinho, HTTP, porta não padrão e variáveis incorretas resultam em gate fechado |
| Autenticidade | `web/integration/e5-a1-hml-miniflare.test.mjs` | JWT RS256 sintético válido, forjado, expirado, nbf, iss, aud inválido; 401 |
| Session | `e5-a1-hml-miniflare.test.mjs` | revogação por SHA256 do token próprio; uso posterior 401 |
| Empresas | `e5-a1-hml-miniflare.test.mjs` | operador em empresa A, consulta em B, usuário B sem empresa A: 200/403 |
| F2 sintético | `e5-a1-hml-miniflare.test.mjs` | `TESTE - ` somente, campos privados vazios, POST 201, GET 200, hash idempotência 200/409, CAS concorrente 200/409 |
| Anti-bypass | `e5-a1-hml-miniflare.test.mjs` | APIs F3–F10, rotas canário, paths inválidos e produção resultam em 503; CSRF 403 |
| Regressão | `web/integration/f1-miniflare.test.mjs`, `f2-miniflare.test.mjs` | sem alteração dos fluxos locais F1/F2 |
| Bundle/manifest | `tests/wrangler-a1-hml-dryrun.jsonc` | `--dry-run` sucesso, nome distinto de produção/HML real, DB dummy e nenhuma rota pública |
| Contexto | `node tools/verify-context.mjs . context.config.json` | rodada 035 registrada, `errors=0` |
| Cloudflare real | execução supervisionada no HML, **não realizada aqui** | Access permitida/negada, bindings HML, JWT/tenant e rollback 503 atestados |

**Nota:** os cenários locais usam JWKS assinado **sinteticamente** via `a1-test-entry.mjs`; esse arquivo não aparece no candidato real nem no Wrangler dry-run. A integração remota usará JWKS da equipe Cloudflare Access, nunca a chave de teste.

Gates: `A1_CODE=LOCAL`, `A1_HML_REMOTE=PENDING`, `E5_R7_REMOTE=PENDING`, `E6=PENDING`, `PROD=BLOCKED`. [Runbook](R7_E5_A1_HML_RUNBOOK_V1.md).
