# ADR F1/002 — BFF same-origin e isolamento de sessão

- **Corte:** 2026-11-08
- **Estado:** implementado em branch, Workerd/D1 local validado; não homologado remotamente
- **Antecedentes:** PR #19 R7, PR #20 plano e PR #21 F0

## Decisão
Manter front-end React/Vite do F0 e criar camada BFF tipada/limitada a identidade em `web/ui/worker/f1-identity.mjs`, sem serviço paralelo e sem introduzir Next.js, Supabase ou cookies de autenticação inventados. Reusar diretamente `web/src/r7/security.mjs` e `web/src/r7/iam.mjs` para JWT Cloudflare Access, RBAC por empresa, revogação de sessão e journal. `web/ui/worker/test-local-entry.mjs` injeta chave JWKS exclusivamente sintética em Workerd local, nunca deve virar entrypoint público.

API de identidade **não autoriza finanças**; não cria `GET /api/v1/companies/:id/summary` nem CRUD comercial na F1. O backend aceita somente leitura de perfil/empresas/contexto e comando de logout local. 401/403 por sessão/empresa, 503 sem flags/DB, 404 para todo recurso não implementado. Nunca aceitar identidade do browser por header, query, atributo DOM ou fixture.

## Navegação e desempenho
A rota `/identidade` e painel visual são chunks lazy. `useIdentity` só busca dados quando a página abre e não consulta API na landing F0, evitando waterfall desnecessário. Empresa fica em memória; toda mudança aborta fetch antigo, oculta contexto anterior e confere autorização **no servidor** antes de exibir novo papel. O status de preview tem origem `fixture` e não equivale à sessão válida do Cloudflare.

Otimizações não podem criar cache multiempresa, permissões optimistas ou acesso condicionado apenas a botões. JS/CSS continuam sob budgets F0; métricas de navegador real/ambiente final permanecem gate futuro.

## Segurança e governança
O Worker F0/F1 do laboratório não contém bindings ou `F1_RUNTIME_ENABLED` no `web/ui/wrangler.jsonc`, logo falha fechado. O código também exige que o hostname seja `licita.local.test`, `localhost` ou `127.0.0.1` antes de verificar qualquer JWT; domínio real/`workers.dev` retorna 503 mesmo com a flag de teste. Promover a API depois de E5/E6 exigirá decisão/implementação explícita, não apenas mudança de variável. O Worker de produção `web/src/index.js`, Worker HML 503 e migrations 0001–0013 não são alterados. Não executar deploy/merge por conta de aprovação local.

JWT é uma credencial do Access validada por assinatura RS256, issuer, audience, exp e JWKS no servidor. Uma sessão pode ser revogada por hash no D1 na R7, mas o encerramento SSO/IdP externo depende de integração e revisão autônomas. Atrasos e erros de conexão mostram `indisponível`, não concedem acesso.

**Aceite:** CI verde no SHA final, testes de isolamento e revogação, a11y/teclado/contraste, revisão independente de trust boundaries e aprovação do responsável; R7 E5/E6 são processos separados que permanecem bloqueantes para publicação.
