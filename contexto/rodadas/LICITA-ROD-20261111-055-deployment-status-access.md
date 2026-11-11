# LICITA-ROD-20261111-055 — Versão ativa do Worker confirmada; erro Access permanece

- Data: 2026-11-11
- Estado: EM_EXECUCAO — corrigir formato de ACCESS_TEAM_DOMAIN, validar health/JWT

## Evidência recebida do operador
Executou `npx wrangler deployments status` na raiz do repositório:
- Created: `2026-11-11T22:55:43.851Z` (19h55:43 BRT).
- Version(s): `(100%) 6ffb3179-5578-4b02-b763-481aba030919`
- Author/source: conta Cloudflare / `Unknown (deployment)`.

Isso **confirma uma versão ativa 100%** depois da publicação inicial `28640a94-...`. Não é possível saber apenas pelo status quais valores ou nomes de secrets a versão executada possui; o teste do código em `/health` continua sendo a prova efetiva. O usuário já comprovou `npx wrangler secret list` com `ACCESS_TEAM_DOMAIN` e `ACCESS_AUD` presentes; screenshots de `/health` e `/api/v1/setup/identity` ainda apontaram `accessConfiguration=missing` e `access_not_configured`.

## Diagnóstico objetivo e próxima intervenção
`web/src/r7/security.mjs` aplica:
`/^https:\/\/[a-z0-9][a-z0-9-]*\.cloudflareaccess\.com$/` ao Team Domain (removendo no máximo 1 barra final) e exige `ACCESS_AUD` não vazio de até 256 caracteres. A causa mais provável após secret put é que `ACCESS_TEAM_DOMAIN` tenha sido colado apenas como hostname, sem `https://`, ou possua espaços/aspas; não há prova suficiente para afirmar essa hipótese como fato. Não reconfigurar AUD às cegas.

**Próxima ação segura:** localizar team domain em Cloudflare Zero Trust; no PowerShell `npx wrangler secret put ACCESS_TEAM_DOMAIN`, fornecer URL **completa** `https://<seu-time>.cloudflareaccess.com`, sem aspas, espaços, caminhos/query e evitando prefixo duplicado. O secret put publica nova versão. Reabrir `https://licita.lunaris.dev.br/health` digitada sem query, verificar `accessConfiguration:present`. Se persistir missing, investigar versão realmente servida e eventual formato/AUD com diagnóstico sem expor valores. Quando present, abrir `/api/v1/setup/identity` sem query, protegida por Cloudflare Access, compartilhar apenas status de sucesso/erro (sem `issuer`, `subject` ou JWT). Criar primeiro ADMIN+empresa somente após JWT validado.

**Não mexer em** D1 PROD (49 tabelas, 13/13 migrations), DNS, HML, migração de legado, OAuth ou código da UI. Não há novo deploy de código nem escrita D1 pelo agente nessa rodada.
