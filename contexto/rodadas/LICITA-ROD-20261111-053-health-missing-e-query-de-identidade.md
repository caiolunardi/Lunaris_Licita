# LICITA-ROD-20261111-053 — Dois sintomas distintos: health Access missing e rota de identidade com query

- **Data:** 2026-11-11
- **Estado:** EM_EXECUCAO (investigação não destrutiva, sem nova publicação ou alteração de dados)

## Evidência do usuário

Duas capturas de Brave na produção após a inclusão de `ACCESS_TEAM_DOMAIN` e `ACCESS_AUD` no Worker por `npx wrangler secret put`, ambos visíveis no `secret list`.

1. Navegador mostra `https://licita.lunaris.dev.br/health?utm_source=chatgpt.com` devolvendo:
```json
{"status":"ok","phase":"prod_initialization","databaseSchema":"installed","accessConfiguration":"missing","firstAdministrator":"missing","ready":false}
```
Isso comprova que a nova rota de health e D1 PROD com as 49 tabelas seguem acessíveis, mas NÃO comprova que a versão em atendimento possua ou reconheça corretamente as duas variáveis Access. O health exige team domain com formato `https://<team>.cloudflareaccess.com` e AUD não vazio (até 256 caracteres); o endpoint não distingue secret ausente de formato inválido.
2. Navegador abriu **`https://licita.lunaris.dev.br/api/v1/setup/identity?utm_source=chatgpt.com`** e recebeu `{"error":"not_found"}`. Esse resultado **não comprova falha de JWT**: o código `web/ui/worker/f1-identity.mjs` rejeita intencionalmente qualquer `url.search` ANTES da autenticação. O link do chat adicionou `?utm_source=chatgpt.com`.

## Próximos testes sem mudar código

- Digitar/copiar manualmente no campo de endereço (não clicar link do chat) a URL EXATA `https://licita.lunaris.dev.br/api/v1/setup/identity` sem `?` nem `utm_source`; na sessão do próprio usuário, informar apenas HTTP status/código de erro, NÃO compartilhar JWT, issuer ou subject. Um erro `access_not_configured` ou `f1_not_enabled` aponta caminho distinto de `access_token_required`/falha JWKS.
- Rodar na raiz `npx wrangler deployments status` ou `npx wrangler deployments list` (apenas metadados de versões) para identificar qual versão está em execução após `secret put`. Referência Cloudflare Docs Workers Wrangler: `deployments status` mostra estado ativo; `secret put` cria nova versão e a publica normalmente. Não publicar versões antigas ou refazer deploy antes desses diagnósticos.
- Se os dois secrets constam no Worker ativo e `/health` ainda acusa `missing`, revisar **localmente** o formato do team domain: precisa incluir `https://` e terminar exatamente em `.cloudflareaccess.com`, sem barra final extra, espaços ou outro hostname. Também conferir AUD da mesma aplicação Access (Worker `lunaris-licita`). Não colar valores de secrets em prints ou chat.
- Não modificar DNS/rotas, D1, migrations nem criar ADMIN enquanto JWT não for verificado.

**Estado:** F1/F2 pendente; D1 PROD esquema 49 tabelas confirmado; primeiro ADMIN ausente; código da rota de identidade está presente, mas sua chamada com query nunca chegou à autenticação. Sem novos commits de código nesta rodada.
