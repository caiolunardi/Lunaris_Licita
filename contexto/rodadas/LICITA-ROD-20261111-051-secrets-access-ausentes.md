# LICITA-ROD-20261111-051 — Cloudflare Access: nenhum secret no Worker PROD

- **Data:** 2026-11-11
- **Estado:** `EM_EXECUCAO` (configuração Cloudflare Access pendente)

## Nova evidência direta

Operador executou na raiz `C:\\Users\\olive\\Lunaris_Licita` o comando `npx wrangler secret list`, obtendo **`[]`**. Portanto, no Worker alvo da configuração Wrangler `lunaris-licita`, não há secrets cadastrados nesse momento.

O endpoint público `https://licita.lunaris.dev.br/health` já foi comprovado na rodada 050 com `phase=prod_initialization`, `databaseSchema=installed`, `accessConfiguration=missing`, `firstAdministrator=missing`, `ready=false`. Em conjunto, as evidências mostram que **o Worker e D1 PROD estão conectados, mas faltam os secrets Access necessários à verificação JWT**. Esse resultado não prova que a proteção de borda Cloudflare Access esteja ausente; não confundir ambos os níveis.

## Próximos passos sem divulgar valores

1. Localizar Team domain da organização em Cloudflare Zero Trust > Settings > Team name and domain. O código `web/src/r7/security.mjs` exige `ACCESS_TEAM_DOMAIN` com formato **`https://<team>.cloudflareaccess.com`**.
2. Localizar a aplicação Access existente para `licita.lunaris.dev.br` em Zero Trust > Access controls > Applications, Edit > Additional settings > **Application Audience (AUD) Tag**.
3. Na raiz do checkout versionado com `wrangler.jsonc`, executar interativamente `npx wrangler secret put ACCESS_TEAM_DOMAIN`, preencher somente no prompt; depois `npx wrangler secret put ACCESS_AUD`, preencher somente no prompt. Esses comandos geram uma versão e deploy por secret. Não incluir valores em `wrangler.jsonc`, Git, chat ou prints. Não executar contra o HML.
4. Verificar `npx wrangler secret list` mostra ambos os NOMES e `/health` indica `accessConfiguration=present`. Isso **não comprova JWT**; depois acessar `/api/v1/setup/identity` com sessão Access real e usar o `issuer/subject` localmente para executar `tools/prod-bootstrap.mjs` e inicializar primeiro ADMIN+empresa. Por fim conferir CRUD fornecedor persistente.

**Não repetir:** migrations D1 (13/13), domínio, rota, banco ou trabalho visual. Sem novos commits de código nesta rodada, apenas contexto.
