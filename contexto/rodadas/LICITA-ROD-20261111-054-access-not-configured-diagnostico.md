# LICITA-ROD-20261111-054 — Identity sem tracking retorna access_not_configured

- **Data:** 2026-11-11
- **Estado:** EM_EXECUCAO (diagnóstico, nenhuma alteração em produção)
- **Ambiente:** Worker `lunaris-licita`, D1 `lunaris-licita-prod`

## Prova do operador

Navegador Brave abriu **URL exata**, sem query: `https://licita.lunaris.dev.br/api/v1/setup/identity`. Resposta observada: `{"error":"access_not_configured"}`. Assim, o `not_found` anterior estava associado ao `?utm_source=chatgpt.com`, mas **a validação de configuração do Access de fato ainda falha**. A rota alcança o handler F1, mas o código aborta em `validConfiguration(env)` antes de ler o header de JWT.

Os nomes `ACCESS_TEAM_DOMAIN` e `ACCESS_AUD` foram inseridos por `wrangler secret put` e listados em `wrangler secret list` (rodada 052), mas `/health` ainda apontou `accessConfiguration=missing` na rodada 053.

## Exigência literal do código (revisão no GitHub main)

Em `web/src/r7/security.mjs`:

```js
const ALLOWED_TEAM = /^https:\/\/[a-z0-9][a-z0-9-]*\.cloudflareaccess\.com$/;
const team = text(env?.ACCESS_TEAM_DOMAIN).replace(/\/$/, "");
const aud = text(env?.ACCESS_AUD);
if (!ALLOWED_TEAM.test(team) || !aud || aud.length > 256) {
  throw new SecurityError("access_not_configured", 503);
}
```

`web/ui/worker/f1-identity.mjs` aplica a mesma validação de presença/formato no campo não sensível `accessConfiguration` de `/health`. Assim o erro significa **(a) configuração ainda não chegou ao Worker/versão que atende o domínio ou (b) Team Domain fora do formato ou (c) AUD vazio/com mais de 256 chars**. Não há evidência suficiente para atribuir uma única causa.

## Próxima ação não destrutiva

Solicitar `npx wrangler deployments status` na raiz do checkout, para identificar versão ativa após os `secret put`. Não compartilhar valores de secrets, issuer, subject nem JWT. Se versão/secret aparentemente corretos, verificar localmente no painel ou reinserir `ACCESS_TEAM_DOMAIN` com **URL `https://<team>.cloudflareaccess.com` completa, sem espaços ou aspas** (Cloudflare Zero Trust pode exibir somente o host, que precisa do `https://` no valor de nosso código). `ACCESS_AUD` é a audience tag da aplicação Access do Worker. `secret put` publica versão; reabrir /health após. Se ainda missing, inspecionar vinculação da versão ao hostname, evitando mudanças simultâneas no ambiente.

**Não executar bootstrap ADMIN ainda.** D1 schema 49 tabelas/13 migrations já confirmado. Nenhuma mudança de código ou banco nesta rodada.
