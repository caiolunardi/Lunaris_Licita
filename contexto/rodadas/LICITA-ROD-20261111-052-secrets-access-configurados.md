# LICITA-ROD-20261111-052 — Secrets Cloudflare Access cadastrados no Worker produtivo

- **Data:** 2026-11-11
- **Estado:** `EM_EXECUCAO` (primeiro login JWT/ADMIN pendentes)
- **Ambiente:** Worker `lunaris-licita`, D1 `lunaris-licita-prod`

## Evidência do operador

No PowerShell, a partir de `C:\Users\olive\Lunaris_Licita`, operador executou:
- `npx wrangler secret put ACCESS_TEAM_DOMAIN` → `Success! Uploaded secret ACCESS_TEAM_DOMAIN`
- `npx wrangler secret put ACCESS_AUD` → `Success! Uploaded secret ACCESS_AUD`
- `npx wrangler secret list` → lista com exatamente `ACCESS_AUD` e `ACCESS_TEAM_DOMAIN`, ambos `secret_text`.

Os valores reais foram inseridos interativamente e não foram enviados ao chat nem ao repositório; não replicar segredos aqui. `wrangler secret put` pode publicar uma nova versão do Worker.

## Estado e caveats

- Antes: `/health` do domínio oficial exibia `phase=prod_initialization`, `databaseSchema=installed`, `accessConfiguration=missing`, `firstAdministrator=missing`, `ready=false` (rodada 050).
- **Agora:** nomes dos dois secrets confirmados no Worker. `accessConfiguration=present` **ainda não foi testado**; o endpoint verifica também formato dos valores.
- O AUD veio da aplicação `lunaris-licita - Cloudflare Workers` conforme navegação do responsável. A aplicação usa destino Worker production/preview URLs. A documentação Cloudflare (Workers/Cloudflare Access, atualização 02/11/2026) informa que proteger um Worker pode abranger todos seus domínios, incluindo custom domains. Não criar Access app adicional antes de validar login real.
- A configuração do segredo **não prova** validação JWT, assinatura/issuer/audience ou o cadastro de um administrador.
- O banco D1 já tinha 13/13 migrations, 49 tabelas, e última verificação 0 empresas/usuários/vínculos.

## Próximo passo objetivo

1. Abrir `https://licita.lunaris.dev.br/health` e conferir `accessConfiguration=present`; `firstAdministrator=missing` esperado.
2. No navegador autenticado via Access, abrir `https://licita.lunaris.dev.br/api/v1/setup/identity`. Esperado HTTP 200 `verified:true` com `issuer`/`subject` da sessão — **não divulgar esses identificadores nem o JWT no chat ou repositório**. Informar apenas sucesso/status ou código de erro. Se 401/403/503, diagnosticar Access/JWKS/origem/audience sem reconfiguração aleatória.
3. Somente após validação JWT: gerar localmente `.wrangler/prod-bootstrap.sql` pelo CLI `node --experimental-sqlite tools/prod-bootstrap.mjs` com issuer/subject próprios. Revisar e executar uma vez no D1 produtivo vazio. Testar primeira empresa/ADMIN e fornecedor persistente na UI.
4. Não repetir migrations, DNS ou deploy sem evidência; manter HML separado, legado e auditoria geral para depois.

[Runbook](../../docs/operations/ATIVACAO_D1_PRODUCAO_V1.md).
