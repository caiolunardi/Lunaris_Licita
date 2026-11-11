# LICITA-ROD-20261111-059 — Correção definitiva do TypeError na busca JWKS do Worker

- **Data:** 2026-11-11
- **Estado:** `EM_EXECUCAO` (código corrigido em `main`, validação em produção pendente)
- **Escopo:** Worker PROD F1, sem escrita D1/sem alteração nos secrets

## Evidência e causa identificada

O responsável executou com sucesso, antes desta rodada:
- `git pull --ff-only` até `32eab82` (rodada 058).
- `node --test web/tests/r7-e5-a1-jwks-network.test.mjs`: **5/5 testes passaram**.
- `npx wrangler deploy`: upload do `lunaris-licita` com binding `DB (lunaris-licita-prod)`, versão `2e5a64f1-664c-428b-90e5-c189002d5e57`. Embora a CLI tenha dito `No targets deployed`, o domínio foi demonstrado funcional nas rodadas anteriores.
- `npx wrangler tail lunaris-licita --format pretty --search LICITA_PROD_JWKS_FETCH` em sessão de Access real: **`LICITA_PROD_JWKS_FETCH fetch_rejected`**.
- Browser acessa `https://morning-sound-8dad.cloudflareaccess.com/cdn-cgi/access/certs` e vê JSON.

Ao consultar a **documentação oficial do runtime Cloudflare Workers**, foi identificada a causa concreta: o Worker **não implementa `redirect:"error"`** em `RequestInit`; passar `redirect:"error"` gera `TypeError` assim que a requisição é construída, **antes do fetch à rede**. Referência: https://developers.cloudflare.com/workers/runtime-apis/request/ (seção `redirect`). Nosso `web/src/r7/security.mjs`, em `getRemoteKeys`, incluía exatamente essa opção. O diagnóstico anterior `fetch_rejected` ocultava a exceção propositalmente e, portanto, era compatível com esse erro determinístico de API — **não é necessário atribuir a rede da Cloudflare como defeituosa**.

## Correção direta na main

- Em `web/src/r7/security.mjs`, `getRemoteKeys` alterado de `redirect:"error"` para `redirect:"manual"`. `manual` é explicitamente suportado no Workerd.
- **Segurança preservada:** não seguir redirects; a cláusula `if(!response?.ok)` continua recusando qualquer HTTP 3xx/4xx/5xx; JWT ainda requer assinatura RS256 verificada via JWKS, issuer, AUD e expiração. Nenhum token/secret/PII é registrado. Cache em memória e fallback restrito ao HML não foram alterados.
- `web/tests/r7-e5-a1-jwks-network.test.mjs`: acrescentado teste para `redirect:manual` e resposta 302 negada com diagnóstico `http_302`.
- `web/tests/r7-security-domain.test.mjs`: caminho JWT RS256 válido agora também exige que fetch use `redirect:manual`.

**A atualização de código está no GitHub, mas ainda não houve execução dos testes recém-criados nem deploy da versão corrigida pelo usuário.** Não afirmar `verified:true` até prova real.

## Próxima ação direta

No PowerShell, pasta `C:\Users\olive\Lunaris_Licita`:
```powershell
git pull --ff-only
node --test web/tests/r7-e5-a1-jwks-network.test.mjs web/tests/r7-security-domain.test.mjs
if ($LASTEXITCODE -ne 0) { throw "Testes Access falharam: nao publicar." }
npx wrangler deploy
```
Depois digitar no navegador a URL EXATA `https://licita.lunaris.dev.br/api/v1/setup/identity`, sem tracking. **Informar somente `verified:true` ou nome de erro (se houver), nunca `issuer`, `subject` ou JWT.** Se `verified:true`, iniciar bootstrap local do primeiro ADMIN/empresa com o CLI já versionado; se outro erro, diagnosticar a etapa atingida, sem refazer banco ou secrets. Se permanecer `access_keys_unavailable`, usar log sanitizado `LICITA_PROD_JWKS_FETCH` já publicado para detalhar.

**Estado do projeto:** D1 PROD com 49 tabelas e migrations 13/13; `/health` `databaseSchema:installed`, `accessConfiguration:present`, `firstAdministrator:missing`, `ready:false`; HML isolado; Apps Script legado e auditoria ampla ficam ao final. Sem D1 R2/route/secret change nessa rodada.
