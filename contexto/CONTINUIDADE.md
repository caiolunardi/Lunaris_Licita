# Continuidade — Licita

## Entrada
Abrir AGENTS, START_HERE e STATUS; conferir HEAD/PR e CI. Revisar o [guia de deploy](../docs/DEPLOY_CLOUDFLARE.md) e [pendências](PENDENCIAS.md).

## Estado de preparação
Branch: `feat/bootstrap-cloudflare-20261106`. Worker `lunaris-licita`, config na raiz, interface em `web/`, histórico Apps Script sob `historico/apps-script-v0.7.0/`. Nenhum D1/R2. Não importar código legado para o bundle.

## Trabalho
Verificar `npm run check`, `node tools/verify-context.mjs . context.config.json`, diff e preservação de blob SHA para cada arquivo movido. Não presumir deploy. Google OAuth integrado como IdP não equivale a política Access aplicada.

## Saída
Prova → rodada → pendências/docs pertinentes → índice → STATUS por último. Falhas devem gerar evento com bloqueio real. Integrar somente após revisão/autorização. Criar Access com allow-list exata, depois publicar e testar domínio; migração financeira é fase separada.
