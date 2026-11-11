# LICITA-ROD-20261111-048 — F1/F2 operacionais: diagnósticos, isolamento e publicação preparada

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Data:** 2026-11-11
- **Estado:** `EM_EXECUCAO` (desenvolvimento incorporado; ativação remota/ADMIN pendentes)

## Escopo e decisão do responsável

O D1 PROD possui 13/13 migrations e 49 tabelas, com 0 empresas, 0 usuários e 0 vínculos, confirmados pelo operador. F0–F10 visuais já estão concluídas. O responsável autorizou avançar para entregar **F1/F2 realmente funcionais** na `main`, mantendo a auditoria abrangente para o final. Não iniciar nova fase visual, não repetir migrations, não importar legado.

## Implementação realizada diretamente na main

1. `web/ui/worker/f1-identity.mjs`: `GET /health` agora informa apenas indicadores não sensíveis do ambiente produtivo: `databaseSchema` (49 tabelas), `accessConfiguration` (presença/formato do par `ACCESS_TEAM_DOMAIN`/`ACCESS_AUD`), `firstAdministrator` (vínculo ADMIN ativo) e `ready` agregado. Não revela identificadores pessoais/credenciais. `ready` não substitui prova transacional. O endpoint `GET /api/v1/setup/identity` existente ainda exige JWT Access verificado e não cria qualquer privilégio.
2. `web/ui/src/identity/preview-mode.ts`, `IdentityPage.tsx` e `App.tsx`: demonstrações de identidade e dashboard fictício disponíveis apenas no laboratório local; produção, quando sem empresa validada, apresenta estado de acesso necessário. HML mantém estados específicos.
3. `web/ui/src/catalog/CatalogPage.tsx`: órgãos/fornecedores reais começam com lista vazia, não com fixture, enquanto a consulta D1 é realizada. CRUD do Worker segue autenticado e ligado ao banco.
4. `tools/check-hml-isolation.mjs`, `tools/check-e5-static.mjs`, `tools/audit-e5-runtime-readiness.mjs` e `.github/workflows/quality.yml`: atualizar verificações obsoletas que exigiam produção sem DB, mantendo a base HML placeholder independente. A verificação de E5 agora diferencia `prod_configured_unverified` de `visual_only` e **não afirma operacionalidade remota**. Workflow deixou de exigir `--expect-visual-only` após conexão do D1 real.
5. Testes de contrato atualizados em `web/tests/bootstrap.test.mjs`, `web/tests/r7-e5-a1-gate.test.mjs`, `web/tests/r7-hml-d1-readonly-canary.test.mjs`, `web/tests/r7-e5-activation-readiness.test.mjs`; adicionados `web/tests/prod-health.test.mjs`, `web/ui/src/identity/preview-mode.test.ts` e teste de estado real no `web/ui/src/catalog/CatalogPage.test.tsx`.
6. `web/ui/worker/index.mjs` teve comentário de fase atualizado, não houve alteração de rotas ou de operações financeiras; `docs/operations/ATIVACAO_D1_PRODUCAO_V1.md` inclui fluxo direto de deploy + health + Access + bootstrap ADM + fornecedor persistido.

## Estado comprovado e limitações

- `CODE_IN_MAIN=YES`.
- `D1_PROD_SCHEMA=49_TABLES_13_MIGRATIONS` — evidência do operador nas rodadas 046/047.
- `FIRST_ADMIN=NO`; `EMPRESAS=0`, `USUARIOS=0`, `VINCULOS=0` na última consulta.
- `ACCESS_TEAM_DOMAIN`/`ACCESS_AUD` no Worker: **não verificados** nesta execução.
- `DEPLOY_SHA_AT_CLOUDFLARE`: **não verificado**; não houve acesso remoto do assistente à conta Cloudflare.
- `NEW_TESTS_EXECUTED`: **não**; testes foram incluídos no GitHub mas não executados em CI/local pelo agente neste turno.
- `F1_F2_OPERATIONAL=NO` até prova de login e persistência real no PROD.
- D1 HML isolado; dados legados intocados; F3–F7 têm handlers, mas operação produtiva de ponta a ponta ainda não comprovada.

## Próxima ação (mínimo de intervenção humana)

Na raiz local, `git pull --ff-only`, `npm --prefix web/ui run build`, se sucesso `npx wrangler deploy` para o Worker `lunaris-licita`. Em navegador autenticado no Access, abrir `https://licita.lunaris.dev.br/health`; relatar **somente** campos não sensíveis e erro se houver. Se `accessConfiguration=missing`, configurar `ACCESS_TEAM_DOMAIN` e `ACCESS_AUD` como secrets do Worker (sem revelar valores no chat ou Git). Quando validado o JWT em `/api/v1/setup/identity`, usar dados somente no CLI local `tools/prod-bootstrap.mjs` para criar primeira empresa/ADMIN em SQL versionado fora do Git, aplicar uma vez no D1 PROD vazio e provar fornecedor persistido. Depois partir diretamente para F3 financeiro, sem reabrir design nem auditoria completa.

[Procedimento atualizado](../../docs/operations/ATIVACAO_D1_PRODUCAO_V1.md).
