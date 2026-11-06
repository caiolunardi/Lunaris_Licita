# Continuidade — Licita

## Entrada
Abrir AGENTS, START_HERE e STATUS; conferir HEAD/PR e CI. Revisar o [guia de deploy](../docs/DEPLOY_CLOUDFLARE.md) e [pendências](PENDENCIAS.md).

## Estado de preparação
A PR #1 foi integrada à `main` em `fe4af3e8885547dec63e7fdef1987e7d30cf259e`; CI de `main` aprovada em [run 42284586322](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42284586322). Worker `lunaris-licita`, config na raiz, interface em `web/`, histórico Apps Script sob `historico/apps-script-v0.7.0/`. Nenhum D1/R2. Não importar código legado para o bundle.

## Trabalho
Verificar `npm run check`, `node tools/verify-context.mjs . context.config.json`, diff e preservação de blob SHA para cada arquivo movido. Não presumir deploy. Google OAuth integrado como IdP não equivale a política Access aplicada.

## Saída
Prova → rodada → pendências/docs pertinentes → índice → STATUS por último. Falhas devem gerar evento com bloqueio real. Merge da PR #1 realizado mediante autorização humana; revisões futuras exigem prova própria. Criar Access com allow-list exata, depois publicar e testar domínio; migração financeira é fase separada.
