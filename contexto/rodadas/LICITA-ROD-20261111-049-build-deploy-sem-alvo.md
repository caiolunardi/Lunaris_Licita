# LICITA-ROD-20261111-049 — Build F1/F2 OK; Worker publicado sem target declarado

- **Sistema:** `licita`
- **Data:** 2026-11-11
- **Estado:** `EM_EXECUCAO` (domínio não confirmado, primeiro ADMIN ainda pendente)

## Evidência do operador (PowerShell)

1. `git pull --ff-only` concluiu fast-forward da `main` `6e0e55f..cd030bf`.
2. `npm --prefix web/ui run build`: `tsc --noEmit` OK; Vite Worker e Client OK; `F0_BUDGET_PASS`. Não comprova execução dos novos testes.
3. `npx wrangler deploy`: assets OK (1 novo, 38 já enviados); upload de `lunaris-licita` concluído; Worker startup 3 ms; reconhecidos bindings `env.DB (lunaris-licita-prod)` e `env.ASSETS`, variáveis `APP_ORIGIN=https://licita.lunaris.dev.br`, `LICITA_PROD_F1F2_ENABLED=f1_f2_live`, `LICITA_PROD_F3F7_ENABLED=f3_f7_live`.
4. Versão retornada: `28640a94-b59b-46db-aa92-e4a6835946d6`. **A linha final foi `No targets deployed for lunaris-licita`**. Portanto a associação a `licita.lunaris.dev.br` e o atendimento da versão pelo domínio **não foram comprovados** por esse comando. O `wrangler.jsonc` da main não contém `routes` nem `route`, `workers_dev` e preview desativados.
5. Sem confirmação do JSON de `https://licita.lunaris.dev.br/health` por sessão autenticada. Consulta externa sem credenciais não obteve resposta confirmável; pode estar bloqueada pelo Access. Não interpretar como falha comprovada nem como saúde OK.

## Próxima ação segura

**Abrir `https://licita.lunaris.dev.br/health` na sessão do responsável, já autenticada pelo Cloudflare Access**, e compartilhar somente JSON/erro sem JWT/segredos. Se JSON mostrar `phase=prod_initialization` e `databaseSchema=installed`, o Worker da versão F1/F2 está atendendo a URL e seguimos para conferir `accessConfiguration` e primeiro ADMIN. Se não for JSON ou retornar página anterior, verificar no dashboard Cloudflare: Workers & Pages → `lunaris-licita` → Settings → Domains & Routes se `licita.lunaris.dev.br` aponta ao Worker e está ativo; **não alterar DNS/rota por tentativa antes de confirmar o estado atual**.

Para novos deployments, considerar versionar rota `routes:[{pattern:"licita.lunaris.dev.br",custom_domain:true}]` se o hostname for de fato Custom Domain e não houver CNAME/rota existente incompatível, após constatar painel. Cloudflare confirma que custom domains são configuráveis pelo painel ou Wrangler; não assumir esse formato sem inspecionar a configuração real.

**Estado do banco não mudou**: schema 49 tabelas, migrations 13/13, no último SELECT 0 empresas, 0 usuários e 0 vínculos. Sem `ACCESS_TEAM_DOMAIN`/`ACCESS_AUD` verificados e sem bootstrap/fornecedor real. Não marcar F1/F2 operacionais nem começar a importar legado.

[Rodada 048](LICITA-ROD-20261111-048-f1f2-preparacao-operacional.md) · [Runbook](../../docs/operations/ATIVACAO_D1_PRODUCAO_V1.md).
