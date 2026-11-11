# LICITA-ROD-20261111-058 — JWKS público responde no navegador; diagnóstico de egress F1 implantável

- **Data:** 2026-11-11
- **Estado:** EM_EXECUCAO (código versionado, teste/deploy remoto pendente)
- **Escopo:** Lunaris Licita PROD F1, obtenção JWKS Cloudflare Access

## Nova evidência

O responsável abriu em seu navegador `https://morning-sound-8dad.cloudflareaccess.com/cdn-cgi/access/certs` e confirmou que **apareceu o JSON**; o teste visual anterior da identidade em `https://licita.lunaris.dev.br/api/v1/setup/identity` recebeu `access_keys_unavailable`. Portanto o serviço público de certificados é acessível pelo navegador, mas a chamada do Worker segue inconclusiva: `fetch` pode rejeitar (erro de egress, redirect bloqueado) ou receber HTTP não 2xx. Isso não prova que o Worker consiga acessar o endpoint.

Segundo a documentação atual da Cloudflare, o JWKS remoto deve ser buscado em `https://<team>.cloudflareaccess.com/cdn-cgi/access/certs`; a chave é rotacionada e o token precisa ser validado quanto a RS256, emissor, AUD e expiração. Não usar pin estático em produção.

## Correção diagnóstica de código diretamente na main

- `web/src/r7/security.mjs`: `logProductionJwksFailure(env,reason)` escreve **somente** `console.warn("LICITA_PROD_JWKS_FETCH",reason)` sob `APP_ORIGIN` produtivo, flag F1/F2 produtiva e sem pin. `reason` é estritamente `fetch_rejected` ou `http_<status numérico>`.
- A exceção original de fetch e detalhes de rede não são interpolados; não registra token, equipe, AUD, cabeçalhos, resposta, URL, identidade, DB ou segredos. A mudança **não cria fallback** e preserva fail-closed `access_keys_unavailable`, RS256, claims, cache, HML e proibição do pin produtivo.
- `web/tests/r7-e5-a1-jwks-network.test.mjs`: cenários automatizados de fetch rejeitado/HTTP 403 com asserção de mensagem sanitizada e não autenticação; também confirma ausência de mensagem PROD fora do ambiente certo.
- **Ainda não foi executado build/teste/deploy no computador do responsável nesta rodada.** O código versionado pode ser testado localmente depois de `git pull`.

## Próxima ação objetiva

Na raiz da estação, executar `git pull --ff-only`, `node --test web/tests/r7-e5-a1-jwks-network.test.mjs`; **só se passar** executar `npx wrangler deploy` (sem alterações no schema, UI ou migração). No PowerShell, manter `npx wrangler tail lunaris-licita --format pretty --search LICITA_PROD_JWKS_FETCH` em execução enquanto recarrega URL exata `https://licita.lunaris.dev.br/api/v1/setup/identity` em navegador com sessão Access. Compartilhar **somente a linha** `LICITA_PROD_JWKS_FETCH fetch_rejected` ou `LICITA_PROD_JWKS_FETCH http_<status>`, sem colar todos logs, dados pessoais ou JWT.

Se receber `fetch_rejected`, investigar egress/bloqueio de redirecionamento, nunca desabilitar validação JWT. Se HTTP, avaliar código (403/5xx/30x). Em ambos casos, buscar correção permanente com JWKS remoto e rotação, sem pin de HML no PROD. Assim que JWT for verificado, criar primeiro ADMIN e empresa por `tools/prod-bootstrap.mjs`, validar fornecedor gravado em D1 e prosseguir F3 financeiro.

**Infra atual:** D1 PROD 49 tabelas, 13 migrations aplicadas, secrets Access presentes e formatados, `firstAdministrator=missing`. HML/legado intocados. Não redesenhar telas, refazer banco ou auditar tudo antes do fechamento.
