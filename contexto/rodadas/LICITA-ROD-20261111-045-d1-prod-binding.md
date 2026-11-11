# LICITA-ROD-20261111-045 — Binding do D1 PROD confirmado na main

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261111-045`
- **Estado:** `EM_EXECUCAO`
- **Corte:** 2026-11-11

## Evidência
O responsável executou `npx wrangler d1 create lunaris-licita-prod` e informou o UUID `8f844480-af15-4917-9d48-1a0b40e9f7ec`. A estrutura original com 13 migrations e 49 tabelas de domínio está versionada. Não reutilizar `lunaris-licita-hml` (`27baeb94-1561-4737-85b0-96c86c92e4bd`), que permanece independente e com dados de testes.

## Implementação
- `wrangler.jsonc` de `main` recebe `d1_databases:[{binding:"DB",database_name:"lunaris-licita-prod",database_id:"8f844480-af15-4917-9d48-1a0b40e9f7ec",migrations_dir:"migrations"}]`, `keep_vars:true`, `APP_ORIGIN` e flags de runtime F1/F2 e F3–F7.
- Commit da configuração: `9003cdfcba034dbf2071765eeb4ee50962010bcb`.
- Não adicionou R2, token, AUD, issuer, JWT ou dados pessoais ao Git.
- [Runbook](../../docs/operations/ATIVACAO_D1_PRODUCAO_V1.md) atualizado. `git pull --ff-only` é necessário na estação antes de executar migrations.

## Estado operacional real
- `PROD_D1_CREATED=YES` conforme resultado fornecido pelo operador.
- `PROD_D1_BOUND_IN_MAIN=YES`.
- `REMOTE_MIGRATIONS_0001_0013=AGUARDANDO_OPERADOR`.
- `FIRST_ADMIN=NAO_CRIADO`.
- `WORKER_PROD_DEPLOY_UPDATED=NAO_VERIFICADO`.
- `F1_F7_PROD_READY=NO`.

## Próximo passo
Na raiz do checkout `main` atualizado, executar `npx wrangler d1 migrations apply lunaris-licita-prod --remote`. Checar resultado e integridade antes do bootstrap real; não repetir migrations já aplicadas manualmente. Continuar com `GET /api/v1/setup/identity` (JWT próprio) e `tools/prod-bootstrap.mjs` após Worker/Access; só então validar um fornecedor real persistente no D1 produtivo. Sem migrar legado nesta etapa. Auditoria abrangente ao final.
