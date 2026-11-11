# Handoff — A1 F1/F2 UI+API em HML, execução remota ainda bloqueada

**Data:** 10/11/2026 UTC. **Branch:** `feat/a1-ui-hml-20261110`. **Base:** `prep/a1-hml-20261109` (PR #38 draft), por sua vez empilhada sobre A0 PR #37 ainda draft. **PR privada:** [#39](https://github.com/caiolunardi/Lunaris_Licita/pull/39) draft, sem merge. **Rodada:** 040, `IMPLEMENTADA_EM_BRANCH / TESTES_PENDENTES`.

## Onde paramos

A1 tinha APIs F1/F2 somente candidatas locais e telas React apenas visuais, sem UI servida no HML. Neste branch foi implementado o Worker `web/src/hml/a1-ui-entry.mjs` integrando SPA React, F1/F2 D1/JWT e bloqueio de F3–F10, além de `/api/v1/a1/bootstrap-identity` read-only para testar AUD/JWKS e obter subject autenticado sem copiar token. Interface oculta demo/PII no HML; todas as gravações comerciais exigem `TESTE - ...`. Novo gerador de manifesto local exclusivamente HML com `keep_vars`, preflight fail-closed do config compilado e assistente SQL sintético offline. **O operador executou no Windows 8/8 testes Node da nova branch e 50/50 testes UI (12 arquivos), com typecheck e build laboratório PASS; não é prova de build HML nem Miniflare E2E.** O verificador de contexto inicialmente falhou (5 erros de campos da rodada 040 e STATUS apontando 039), corrigidos posteriormente em branch, mas o `node tools/verify-context.mjs` precisa ser reexecutado após `git pull --ff-only`. Nenhum deploy, D1 remoto, migração, alteração Access, R2/Drive real ou dados legados.

Infra HML e Access foram testadas antes, não repetir. Dump D1 exportado e restauro Node em memória aprovado; **segunda cópia independente protegida não confirmada**.

## Retomar sem improviso

1. [Runbook operativo A1 UI](../docs/operations/A1_F1_F2_HML_DEPLOY_CONTROLE_V1.md), focar gates local/unit/UI, `node tools/verify-context.mjs . context.config.json`, build HML e `--dry-run`, antes de deploy.
2. Rejeitar todo output que tenta publicar `lunaris-licita` (produção), `wrangler.jsonc` da raiz, ID D1 zero, rota pública ou F3–F10. Não copiar variáveis de Access do painel para o Git.
3. Validar o AUD emitido realmente para `licita-hml.lunaris.dev.br` via `/api/v1/a1/bootstrap-identity` depois da publicação HML controlada. Se 401, corrigir AUD em dashboard, não usar token/PII no chat. Sem vínculo, `/api/v1/me` 403 é esperado.
4. Após cópia independente do dump e autorização de escrita especificamente HML, gerar SQL offline com issuer/sub autenticados e aplicá-lo apenas em D1 HML uma vez; testar UI F1 empresas/papéis e F2 persistência, ACL, CAS, inativos, negações e rollback 503.
5. Manter PR em draft enquanto sem CI deste SHA, Cloudflare E2E, rollback e prova de restauração remota. E5/E6 continuam ABERTAS; A2 não iniciar antes de A1 homologada.

## Fios técnicos

- `web/ui/.wrangler/a1-hml.jsonc` e `web/ui/.wrangler/deploy/config.json` são locais, ignorados pelo Git; o Vite plugin aceita `CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH`; Wrangler segue `.wrangler/deploy/config.json` quando `deploy` é chamado **de `web/ui`**.
- Testes na branch: `web/tests/r7-e5-a1-ui-entry.test.mjs`, `r7-e5-a1-ui-manifest.test.mjs`, `r7-e5-a1-ui-preflight.test.mjs`, `r7-e5-a1-bootstrap.test.mjs`; e `web/integration/e5-a1-hml-miniflare.test.mjs` (Python/Miniflare no runner Linux).
- O backup A1 SQL e seu hash podem ser usados somente para verificação na máquina do operador, não versionar dump, URL R2 temporária assinada ou JWT.

## Atualização — build HML (10/11/2026 local)

Operador concluiu verificação de contexto com 0 erros, manifesto local HML PASS e build Vite HML PASS (11 Worker / 1603 cliente); `F0_BUDGET_PASS`. O preflight da configuração gerada `web/ui/dist/worker/wrangler.json` bloqueou por campo ainda não identificado. Patch na PR #39 para **diagnóstico por nome de campo sem valores** (commit `41d21784f4e291f7cd92471b14eb81ffcd02ca8c`); próximo `git pull --ff-only`; `node tools/a1-hml-ui-preflight.mjs` no root sem recompilar, trazendo nomes divergentes. Corrigir só o campo, sem enfraquecer guardas; **não dry-run/deploy** antes de PASS. Nenhuma mudança Cloudflare remota.

## Correção do preflight após o diagnóstico de campos (10/11/2026)

Resultado recebido `A1_HML_PREFLIGHT_BLOQUEADO (campos: vars, triggers)`. A PR #39 agora permite `vars` e `triggers` ausentes ou objetos JSON vazios, recusando propriedade extra ou `crons:[]` (sua aplicação ao Worker poderia remover Cron Triggers existentes). Testes unitários foram ampliados. Pendente prova pelo operador: atualizar branch, executar `node --test web/tests/r7-e5-a1-ui-preflight.test.mjs` e `node tools/a1-hml-ui-preflight.mjs`. Somente se ambos passarem, inspecionar o `wrangler deploy --dry-run` do build HML a partir de `web/ui`. Não publicar em nenhuma hipótese antes da revisão de dry-run, Access/AUD e cópia de segurança independente.

## Predeploy aprovado pelo operador — 10/11/2026

Regressão específica de preflight 1/1 PASS, `A1_HML_BUILD_PREFLIGHT_OK` e `wrangler deploy --dry-run` PASS da pasta `web/ui`, Wrangler 4.158.0 apontando `dist/worker/wrangler.json`; 40 assets, DB/R2 exclusivamente HML e `ASSETS`. **Nenhum deploy efetivo.** Não repetir verificações anteriores. A1_LOCAL=PASS, A1_REMOTE=PENDING. Próximo ato é publicação controlada do Worker HML com verificação pós-deploy de Access custom domain e AUD/JWKS, plano de rollback à versão 503 anterior. Segunda cópia protegida off-device do D1 ainda não confirmada; não fazer INSERT/bootstrap antes dela. R7 E5/E6 e migração de legado continuam pendentes.

## Deploy HML realizado (10/11/2026)

Upload Worker `lunaris-licita-hml` e 38 assets PASS, version `a13bfeaf-15b3-42d9-802a-cb9119c06f73`. `No targets deployed` exige confirmar target/domínio existente e versão ativa; não significa necessariamente que o domínio já vinculado foi apagado. Warning vars dashboard omitidas, keep_vars=true no config compilado mas retenção a comprovar; observability/logs true→false exige inspeção. Próximo: dashboard Deployments, Settings Domains & Routes/Access All traffic, Runtime variables (nomes apenas), Observability antes de smoke JWT; sem SQL/bootstrap até backup off-device, sem novo deploy no escuro.

## Alteração posterior ao upload, ainda não publicada

O código na PR #39 foi corrigido para preservar `observability.enabled=true` e `observability.logs.enabled=true` no manifesto gerado localmente; preflight e testes validam campos. Este código é **posterior** ao upload do Worker `a13bfeaf-15b3-42d9-802a-cb9119c06f73`; portanto a versão Cloudflare pode continuar com logs disabled. Não comparar a versão publicada à HEAD da PR sem notar o delta. Primeiro conferir dashboard/read-only; se for necessário republicar, refazer manifest/build/preflight/dry-run atualizados, sem mexer no Wrangler de produção.

## HML visual confirmado, F1 ainda indisponível (10/11/2026)

Duas capturas: SPA A1 em `licita-hml.lunaris.dev.br/identidade` online, sidebar F1/F2 e mensagem “Backend de identidade indisponível”; Cloudflare Domains confirma custom domain no Worker HML e production/preview workers.dev desativados. `No targets deployed` não bloqueou domínio já configurado. JWT/Access, vars e observabilidade continuam sem confirmação pós-deploy. Próximo diagnóstico seguro: abrir GET `/api/v1/a1/bootstrap-identity` no mesmo browser autorizado, reportar só status e `error` ou `verified:true`, ocultando JWT/subject/issuer; depois entender `/api/v1/me`. F1 e F2 não aprovadas E2E. Não fazer bootstrap/SQL sem cópia independente do dump.

## Pedido de promoção produção e patch JWKS diagnóstico (10/11/2026)

O usuário pediu merge para main e deploy produção. **Nenhum executado:** #37/#38/#39 em draft, diferença main→#39 181 commits/92 arquivos inclusive A2/A3; prod `wrangler.jsonc` aponta `web/ui/worker/index.mjs` e A1 HML entry exige domínio HML. HML auth `identity_unavailable` 503 ainda não esclarecido. Alteração segura SOMENTE na PR #39: `web/src/r7/security.mjs` converte erro de rede na obtenção JWKS para `SecurityError('access_keys_unavailable',503)`; testes adicionados `web/tests/r7-e5-a1-jwks-network.test.mjs` (fetch reject/HTTP não-ok). Não testados nem publicados; não declarar 503 resolvido. Próximo: testar patch Node, depois HML diagnóstico, sem produção até gates funcionais e isolamento de release.

## JWKS 2/2 PASS e tracing HML seguro adicionado, não publicado (10/11/2026)

Operador confirmou regressão `web/tests/r7-e5-a1-jwks-network.test.mjs` 2/2 pass. PR #39 agora instrumenta apenas falhas de bootstrap com log `A1_HML_AUTH_DIAG stage code`, sem token/claims/stack/valores env; estágios JWT versus D1 revocation. Teste `web/tests/r7-e5-a1-auth-stage.test.mjs` pendente no Windows. Version ID Cloudflare não mudou; verificar código com Node, regenerar manifest HML local para trazer observability/logs true, rebuild/preflight/dry-run **antes** de qualquer nova publicação HML. Após deploy HML, acompanhar apenas log padronizado via Live Logs ou Wrangler tail para isolar o 503. Não produzir logs com JWT/PII; não promover main ou D1.

## Predeploy encapsulado (10/11/2026)

Ferramenta `tools/a1-hml-predeploy-check.mjs` no branch PR #39 substitui passos Windows manuais: testa JWT/network/stage e contratos A1, verify-context, reutiliza UUID do manifesto local antigo após validar nome/bindings, regenera manifesto para incluir logs, build Vite HML, preflight e Wrangler `--dry-run` exclusivamente. Não publica nem executa D1 remoto. Próxima ação do operador: `git pull --ff-only` e `node tools/a1-hml-predeploy-check.mjs` na raiz, compartilhar sucesso/falha (não imprimir raw JWT/log). **Somente após PASS** deliberar novo deploy do HML para diagnóstico, nunca produção.

## JWKS egress bloqueado — pin temporária HML preparada (10/11/2026)

Log do Worker em homologação confirmou `A1_HML_AUTH_DIAG jwt access_keys_unavailable`, antes do D1. Não se sabe se o `fetch` lançou exceção ou retornou HTTP não-2xx. Chaves públicas JWKS são acessíveis no browser; `ctx.access` não é solução direta para Static Assets. Nova PR #39: HML-only `ACCESS_JWKS_PIN` com JSON `{expiresAt,keys}` estrito, 7 dias máximo, usado apenas no erro remoto, mas JWT continua com assinatura RS256/AUD/issuer/exp e D1 revogação. `tools/a1-hml-jwks-pin.mjs` gera pin pública expira em 6 dias em arquivo ignorado; `web/tests/r7-e5-a1-jwks-pin.test.mjs` com 6 casos foi incluído no predeploy. NÃO executado/implantado. Próximo: `git pull`+predeploy, gerar pin, cadastrar Secret só HML, novo deploy HML se passes, validar bootstrap, só então D1 sintético após backup independente. Pin temporária não é solução de produção; rotação Cloudflare ~6 semanas.


## Atualização decisiva — bootstrap REMOTO HML gravado (10/11/2026 BRT)

Operador concluiu SQL remoto único `.wrangler/a1-bootstrap.sql` contra `lunaris-licita-hml`, Wrangler reportou 3 queries, 15 linhas escritas e bookmark, sem erro. SELECT imediato pós-execução: empresas 3, usuarios 1, usuarios_empresas 3, orgaos 0, fornecedores 0. **NUNCA repetir bootstrap.** Infra HML Access/RS256 JWT verificado, backup off-device declarado. Agora validar frontend F1 3 empresas/admin-operador-consulta e F2 criar/editar/desativar registros exclusivamente `TESTE - ...`, reload/persistência, isolamento por empresa, CONSULTA read-only, falhas negativas, logs e rollback. Não publicar outro Worker só para testar: começar pela interface. JWKS pin expira 16/11 e é contingência proibida em produção. PR #39 ainda draft, A2/produção não promovidas.
