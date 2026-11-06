# Lunaris Licita

**Estado:** bootstrap Cloudflare integrado na `main` pela PR #1; CI de `main` aprovada, **sem deploy nem migração operacional verificados**.

- [START_HERE](START_HERE.md): mapa do aplicativo e histórico.
- [STATUS](STATUS.md): checkpoint vigente.
- [Instruções de deploy](docs/DEPLOY_CLOUDFLARE.md).
- [Continuidade](contexto/CONTINUIDADE.md).

O aplicativo antigo Apps Script foi preservado em `historico/apps-script-v0.7.0/`, com os próprios blobs Git originais. Não é compilado, importado ou executado pelo novo Worker.

A aplicação nova está em `web/`, com configuração `wrangler.jsonc` na **raiz do repositório** para que a tela do Cloudflare use `npx wrangler deploy` sem comando adicional.

Testes locais: `npm run check`. Deploy apenas após revisão, integração e política Cloudflare Access específica. O login Google é configurado no Cloudflare, não neste código. Não versionar credenciais ou dados financeiros.
