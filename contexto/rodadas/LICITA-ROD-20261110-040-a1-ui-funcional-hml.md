# LICITA-ROD-20261110-040 — A1 F1/F2: ligação funcional React + Worker HML

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261110-040`
- **Estado da rodada:** `EM_EXECUCAO`
- **Corte:** 2026-11-10, America/Sao_Paulo
- **Âncora:** Licita-Round: LICITA-ROD-20261110-040.

**Estado operacional:** `IMPLEMENTADA_EM_BRANCH / TESTES_NODE_UI_PASS / BUILD_HML_NAO_VALIDADO / HML_NAO_PUBLICADA`.  
**Data (UTC):** 10/11/2026.  
**Repositório privado:** `caiolunardi/Lunaris_Licita`.  
**Branch:** `feat/a1-ui-hml-20261110`. **PR privada #39 (draft):** https://github.com/caiolunardi/Lunaris_Licita/pull/39 (base #38, sem merge).  
**Base:** `prep/a1-hml-20261109`, A1 preparação rodada 039 e PR privada #38 (draft). Esta implementação **não** depende de refazer F0–F10.

## Objetivo, escopo e decisões

O responsável autorizou avançar para deixar as telas F1/F2 **realmente funcionais**, não apenas HTML/React visual. Infra e backup HML já foram provados anteriormente: Access All traffic (Allow/Block), HML D1 49 tabelas/0013 com canário read-only e rollback, R2 sintético com cleanup e rollback, seis variáveis HML configuradas, dump SQL exportado (206233 bytes; SHA256 `74E8A2A74490EA1541B2D93CCCD8E10CBA8B5355036595407FB19FC0E3182B4C`) e restauração Node em memória (`SHA256_OK=true`, 49 tabelas, quick_check ok, FK_ERRORS 0).

**Trabalho neste incremento GitHub (não deploy):**
- Novo `web/src/hml/a1-ui-entry.mjs`: Worker e React no mesmo HML origin, SPA mediada por binding `ASSETS` worker-first, API F1/F2 existentes, 503 para hosts/rotas não A1 e F3–F10; `workers.dev` não é nova superfície funcional;
- `web/src/hml/a1-candidate.mjs`: GET read-only `/api/v1/a1/bootstrap-identity` que exige JWT Access assinado e token não revogado, retorna apenas issuer/sub/exp; **não** autoconcede ADMIN;
- `web/ui/src/App.tsx`, `identity/IdentityPage.tsx`, `identity/session.ts`, `catalog/CatalogPage.tsx`: HML só mostra F1/F2, labels corretas, cadastros reais D1 e prefixo `TESTE - `; outros campos ficam ocultos na HML e API bloqueia PII;
- `tools/a1-hml-ui-manifest.mjs`: gera config HML local sob `web/ui/.wrangler/` ignorado, UUID D1 informado pelo operador, R2 HML, `keep_vars=true`, `assets.run_worker_first=true`, sem configurar segredos/rotas/produção;
- `tools/a1-hml-ui-preflight.mjs`: valida configuração Vite gerada e bundle/SPA HML offline, fail closed se nome/DB/R2/vars/URLs divergirem;
- `tools/a1-hml-bootstrap.mjs`: gerador local interativo de SQL apenas sintético, fixando o hash de backup validado, exigindo issuer/sub de JWT verificado, rodando validação e INSERT em SQLite na memória primeiro; nunca grava D1 remoto. Três empresas fictícias e 1 operador para exercitar os três papéis;
- testes negativos/positivos novos `web/tests/r7-e5-a1-ui-{entry,manifest,preflight}.test.mjs`, `web/tests/r7-e5-a1-bootstrap.test.mjs`, regressão `web/integration/e5-a1-hml-miniflare.test.mjs`;
- [Runbook operacional](../../docs/operations/A1_F1_F2_HML_DEPLOY_CONTROLE_V1.md).

## Gates e limites de evidência

- **PASS anterior:** A1 baseline candidato no laboratório público sanitizado 507/507 em PR #12 **antes deste incremento**. Não transferir esse status de teste para a branch nova.
- **PASS confirmado pelo operador no Windows para a branch #39:** `node --test web/tests/r7-e5-a1-ui-entry.test.mjs web/tests/r7-e5-a1-ui-manifest.test.mjs web/tests/r7-e5-a1-ui-preflight.test.mjs web/tests/r7-e5-a1-bootstrap.test.mjs` — **8/8 PASS**, zero falhas; `npm --prefix web/ui run check` — TypeScript sem erros, Vitest **50/50** em 12 arquivos, `vite build` do manifesto **padrão laboratório** concluiu 42 módulos Worker e 1603 cliente, `F0_BUDGET_PASS` (JS inicial 72415/122880 bytes gzip, JS total 168376/245760, CSS 10797/32768). **NÃO confundir build padrão com build da configuração HML.** Nenhum runner privado devido à cota de cobrança.
- **PENDENTE:** build com manifesto **específico HML**, preflight do output gerado e Wrangler `--dry-run`. O teste de integração Miniflare ampliado ainda não foi executado nesta branch e depende de Python no particionamento DDL do próprio teste; não exigir instalação de Python do usuário.
- **CONTEXTO EM CORREÇÃO:** o primeiro `node tools/verify-context.mjs . context.config.json` reportou **5 erros editoriais** nesta rodada (ID/Sistema/Protocolo/Estado não instanciados e `STATUS.md` ainda apontando à rodada 039). Cabeçalho e ponteiro foram corrigidos neste commit; aguarda uma nova execução do verificador no Windows para registrar `PASS`. Isso não desqualifica os 8 testes Node nem os 50 Vitest, mas bloqueia aceite editorial até passar.
- **PENDENTE:** prova end-to-end real de JWKS/AUD, Access e CRUD via frontend, bootstrap D1 sintético, segunda cópia protegida do backup fora da máquina e GO explícito para deploy HML/SQL. **Nenhum remoto alterado neste incremento.**
- **BLOQUEADO:** merge automático PRs #37/#38, produção, D1/R2 produtivo, migrations, Drive/Gemini/email, histórico legado, dados reais, R7 E5 funcional/E6 e A2–A6.
- **Rollback:** `web/src/hml/index.mjs` 503; snapshot D1 pré-bootstrap não deve ser aplicado automaticamente; consulta/snapshot/restore separados.

**Revisão do plano de publicação:** documentação oficial Cloudflare confirma que `CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH` é aceito pelo Vite, `keep_vars=true` preserva variáveis do painel e `assets.run_worker_first=true` força passagem pelo Worker antes de servir SPA. Isso é revisão documental, **não** prova do build HML nem confirmação do comportamento remoto.

## Continuidade e próxima execução

Seguir [handoff A1 UI](../HANDOFF_A1_UI_HML_20261110.md) e [runbook](../../docs/operations/A1_F1_F2_HML_DEPLOY_CONTROLE_V1.md). Conferir versão do checkout, testar Node/UI offline e validar output Vite. Só depois inspecionar DNS/Access e pedir aprovação da operação **HML exclusivamente**. Nunca usar `npx wrangler deploy` na raiz; não copiar valores reais para Git ou laboratório público. **Conclusão da rodada = código em PR, não A1 remoto funcional.**

## Execução real do build HML — compilação PASS, pré-flight BLOQUEADO (10/11/2026 local, 00h)

O operador executou `git pull --ff-only` até `e498698`, `node tools/verify-context.mjs . context.config.json` com **ok=true, 38 rodadas, 46 arquivos, 0 erros**; gerou `web/ui/.wrangler/a1-hml.jsonc` apontando ao D1 HML previamente verificado, `--verify` retornou `A1_HML_MANIFEST_LOCAL_OK`. Com `CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH=.wrangler/a1-hml.jsonc`, `npm run build` compilou **11 módulos Worker** (index.js 38,42kB / gzip 10,13kB) e **1603 módulos client**, `F0_BUDGET_PASS`. A divergência está no **preflight** do arquivo `web/ui/dist/worker/wrangler.json` gerado, e não no TypeScript/build. `node tools/a1-hml-ui-preflight.mjs` retornou **`A1_HML_PREFLIGHT_BLOQUEADO: build/manifest divergente`**; `throw` interrompeu o bloco PowerShell. **Nenhum deploy / SQL remotos.**

A origem do mismatch ainda não é conhecida; pode ser preservação/reescrita do `keep_vars`, `assets.*`, `d1_databases` ou outra chave pelo Vite. **Não reduzir requisitos de segurança nem inferir campo divergente sem evidência.** A PR #39 recebeu alteração **diagnóstica apenas**, no `tools/a1-hml-ui-preflight.mjs` (commit `41d21784f4e291f7cd92471b14eb81ffcd02ca8c`), para relatar **somente nomes dos campos divergentes, nunca valores privados**, preservando todas as verificações. Próxima ação do operador: `git pull --ff-only` na branch e, sem repetir build, `node tools/a1-hml-ui-preflight.mjs` no root; retornar apenas a lista de campos bloqueantes. Então corrigir o problema específico do manifesto/artefato. **Não fazer `wrangler deploy --dry-run` nem deploy real enquanto o preflight falhar.**

## Diagnóstico `vars`/`triggers` e remediação preservando fail-closed (10/11/2026)

Após atualizar o preflight diagnóstico, o operador executou `node tools/a1-hml-ui-preflight.mjs` (sem recompilar), obtendo **`A1_HML_PREFLIGHT_BLOQUEADO (campos: vars, triggers)`**. Não houve evidência do conteúdo desses campos: **não afirmar como fato que ambos estão vazios antes do novo teste**. A Cloudflare/Vite pode serializar `vars: {}` e `triggers: {}` como defaults. A documentação oficial Wrangler confirma que `keep_vars: true` preserva variáveis do dashboard; a página Cron Triggers distingue `triggers` ausente de `triggers: {crons: []}`, que **remove agendamentos existentes**.

Remediação na PR #39:
- `tools/a1-hml-ui-preflight.mjs`: aceitar `vars` e `triggers` **somente ausentes OU objetos próprios JSON literalmente vazios `{}`**, permanecendo proibidos valores, `crons: []`, `crons: [..]`, formatos array/null e propriedades adicionais. Nenhuma outra guarda foi removida; comparações exatas de Worker HML, DB, R2, `keep_vars=true` e `assets.run_worker_first=true` permanecem.
- `web/tests/r7-e5-a1-ui-preflight.test.mjs`: regressões positivas de `{}` e negativas de variáveis não vazias, cron definido ou esvaziado por `crons: []`.

**Estado após correção:** código no repositório, **testes da correção ainda não executados pelo operador; preflight do artefato local HML ainda não comprovado PASS; dry-run e deploy NÃO executados**. Próximo: `git pull --ff-only`, `node --test web/tests/r7-e5-a1-ui-preflight.test.mjs`, `node tools/a1-hml-ui-preflight.mjs`; somente com PASS, `cd web/ui` e `npx wrangler deploy --dry-run` (sem deploy real). Se continuar bloqueado, reportar apenas os nomes de campos, sem copiar configuração/AUD/segredos.

## Gate local A1 — preflight compilado e Wrangler dry-run APROVADOS (10/11/2026 local)

Evidências recebidas do responsável no Windows PowerShell, branch privada `feat/a1-ui-hml-20261110`, checkout após `git pull --ff-only` até `7cc19b6`:
- `node --test web/tests/r7-e5-a1-ui-preflight.test.mjs`: **1/1 PASS**, zero falhas.
- `node tools/a1-hml-ui-preflight.mjs`: **`A1_HML_BUILD_PREFLIGHT_OK (OFFLINE, NAO DEPLOYED)`**; manifesto compilado reconhecido como HML com D1/R2 HML, `keep_vars`, `assets.run_worker_first`; **a falha anterior vars/triggers foi resolvida no teste do artefato real**.
- `npx wrangler deploy --dry-run`, executado **dentro de `web/ui`**, Wrangler **4.158.0**, confirmou configuração redirecionada `dist\\worker\\wrangler.json` por `.wrangler\\deploy\\config.json`, 40 arquivos de assets, `env.DB (lunaris-licita-hml)`, `env.R2 (lunaris-licita-hml-anexos)`, `env.ASSETS`, terminando `--dry-run: exiting now.`.
- A saída do Wrangler **não imprime explicitamente o Worker `name`, `keep_vars` ou flags de host**; esses campos foram validados pelo preflight do manifesto gerado. A execução do dry-run comprova apenas simulação local do upload, **não** confirmação de configuração efetiva remota, Access/AUD/JWKS, rotas, rollback nem ausência de alterações externas futuras.
- **Veredito:** `A1_PREDEPLOY_LOCAL=PASS`, `A1_HML_REMOTE=NAO_EXECUTADA`, `D1_BOOTSTRAP=NAO_EXECUTADO`, `R7_E5_E6=ABERTAS`; produção intocada. Gate seguinte: autorização operacional para publicar **somente `lunaris-licita-hml`**, mantendo Access All traffic, variáveis do dashboard via `keep_vars=true`, custom domain existente e rollback 503 da versão anterior. Depois observar status de `/api/v1/a1/bootstrap-identity` para conferir AUD real; **não executar INSERT** antes de confirmar segunda cópia protegida do dump fora do computador.

## Evento de deploy HML — upload confirmado, associação de tráfego pendente de prova (10/11/2026)

Operador executou `npx wrangler deploy` dentro de `web/ui`, Wrangler 4.158.0, usando config compilada redirecionada `dist/worker/wrangler.json`. Enviou 38 assets de 40 totais; bindings listados: `DB -> lunaris-licita-hml`, `R2 -> lunaris-licita-hml-anexos`, `ASSETS`. Final:
```text
Uploaded lunaris-licita-hml
No targets deployed for lunaris-licita-hml
Current Version ID: a13bfeaf-15b3-42d9-802a-cb9119c06f73
```

**Veredito:** nova versão Worker HML enviada. `No targets deployed` não comprova que o domínio HML esteja associado ou que a versão esteja servindo tráfego; não prova, por si só, remoção de domínio já existente. **A1_REMOTE_E2E=PENDENTE** até testar a superfície real.

O WARNING do Wrangler, aceito com `yes`, apontou `assets.binding=ASSETS` adicionado, `compatibility_date` de 2026-11-08 para 2026-11-09, `workers_dev:true` para `false`, seis `vars` do dashboard omitidas da config gerada, campo `migrations_dir` omitido e **observability/logs `enabled:true` para `false`**. O preflight conferiu `keep_vars=true`, que segundo a documentação Cloudflare deve preservar dashboard vars; **a preservação efetiva não foi verificada**. Não repetir valores do AUD, tokens ou links assinados nos registros. O drift de logs exige inspeção e remediação controlada antes da auditoria.

**Próximo passo SOMENTE LEITURA:** dashboard Cloudflare Workers & Pages > `lunaris-licita-hml` > Deployments (ver versão ativa), Settings > Domains & Routes (ver hostname `licita-hml.lunaris.dev.br` e proteção Access All traffic), Settings > Variables (confirmar presença dos seis nomes, sem expor valores), Observability (confirmar logs). Só depois acessar `/identidade` com browser já autorizado. Nenhum INSERT/bootstrap, migrations ou deploy adicional enquanto incerto. Dados produtivos e legado intocados; backup SQLite export/restauro local PASS, segunda cópia protegida fora do computador ainda pendente.

## Remediação preventiva de observabilidade no código (10/11/2026)

O WARNING do primeiro upload mostrou que `observability` e `logs` poderiam passar de `true` para `false`. Para **futuro deploy apenas**, a PR #39 foi atualizada: `tools/a1-hml-ui-manifest.mjs` agora emite `observability:{enabled:true,logs:{enabled:true}}` (estado que o CLI descreveu como configuração remota anterior); `tools/a1-hml-ui-preflight.mjs` exige esses dois campos no arquivo compilado; testes positivos e negativos de manifest/preflight atualizados. **Nenhum novo deploy ou mudança Cloudflare ocorreu com essa alteração de código.** Os testes desta remediação e novo build gerado ainda não foram executados pelo operador; caso seja necessário um novo deploy, refazer gerador, build, preflight, dry-run do SHA antes de publicar, somente após conferir domínios/vars/Access. O upload existente permanece sob a configuração anterior até evidência remota.

## Prova visual do domínio HML pós-deploy e bloqueio atual F1 (10/11/2026)

O responsável anexou duas capturas: (1) navegador em `https://licita-hml.lunaris.dev.br/identidade` exibindo **React A1 real servido remotamente** (sidebar só Identidade e acesso, Órgãos, Fornecedores; barra “Homologação A1”; footer D1 HML somente sintéticos). Portanto a associação do domínio **está funcional e a UI está servindo a versão A1**; a frase `No targets deployed` no Wrangler não implicou indisponibilidade do hostname existente. (2) painel Cloudflare > Worker `lunaris-licita-hml` > `Domains` mostra `licita-hml.lunaris.dev.br` ligado à zona `lunaris.dev.br` em `Custom Domains and Routes`, e `workers.dev` Production e Preview desativados na tela. Não há prova nesta captura do JWT, policy Access Allow/Block, versão ativa exata, nem vars/logs preservados.

A **F1 ainda NÃO funcional**: UI mostra **“Backend de identidade indisponível”** e **“Serviço de identidade indisponível”**, com nenhuma empresa/autorização exibida. Pela implementação `web/ui/src/identity/session.ts`, estado `unavailable` é compatível com resposta HTTP 5xx, falha de rede ou contrato JSON inválido em `/api/v1/me`; o status exato **não foi observado**. Não interpretar como simples ausência de vínculo no D1: backend F1 retorna `403` para usuário não cadastrado, o que deveria levar ao estado `denied` no frontend. O gate de host/flags é suficiente para servir a SPA, então apenas essa parte está funcionando.

**Próxima prova read-only para separar causa:** abrir `https://licita-hml.lunaris.dev.br/api/v1/a1/bootstrap-identity` no MESMO navegador autenticado; registrar apenas **status HTTP**, campo `error` OU se `verified:true`, sem divulgar `subject`/JWT/issuer/endereço de usuário. A rota exige JWT Access real e consulta revogação de token no D1, mas **não cria usuário, empresa nem permissão**. Resultados 401 (JWT/AUD/header), 503 (JWKS/DB/gate), 200 (JWT validado, prosseguir vínculo sintético só após backup independente), 403 (restrição). Se status 200, verificar `/api/v1/me` 403 esperado antes do bootstrap. Não executar SQL nem novo deploy para este diagnóstico. A presença das seis runtime vars e observabilidade ainda precisa inspeção separada no dashboard.

## Diagnóstico do HTTP 503 na rota de bootstrap — query adicionada pelo chat (10/11/2026)

O usuário abriu o link fornecido pelo ChatGPT no navegador e registrou console HTTP **503** com corpo `{"error":"hml_not_ready"}`. A captura mostra a URL **`/api/v1/a1/bootstrap-identity?utm_source=chatgpt.com`**, com query de rastreamento acrescentada ao link. O código vigente em `web/src/hml/a1-candidate.mjs` rejeita `url.search` nessa rota explicitamente (`if(url.search||!["GET","HEAD"].includes(...)) return blocked(request)`), e `blocked()` retorna exatamente HTTP 503/`hml_not_ready`. Portanto **o 503 desse teste é explicado pelo query string e não constitui evidência de AUD/JWKS/JWT inválido**. A página `/identidade` continua exibindo serviço indisponível, problema independente ainda sem classificação HTTP.

**Próxima prova read-only:** executar `fetch('/api/v1/a1/bootstrap-identity',{credentials:'same-origin',cache:'no-store'})` e `fetch('/api/v1/me',{credentials:'same-origin',cache:'no-store'})` diretamente no console do navegador no próprio domínio. Reportar apenas código HTTP e campo `error`, ou booleano `verified`, sem expor `issuer`, `subject`, e-mail, headers ou JWT. Nenhum código, variáveis, Worker ou D1 alterados neste diagnóstico. Não publicar novamente nem executar bootstrap enquanto identidade não estiver comprovada e backup independente não estiver confirmado.

## Segundo diagnóstico — teste JavaScript bloqueado por CSP da própria resposta JSON (10/11/2026)

Na captura do console, o responsável tentou executar a função read-only `testarA1()` para GET de `/api/v1/a1/bootstrap-identity` e `/api/v1/me`, estando ainda na página JSON da rota `bootstrap-identity?utm_source=chatgpt.com`. O navegador mostrou `Connecting to 'https://licita-hml.lunaris.dev.br/api/v1/a1/bootstrap-identity' violates the following Content Security Policy directive: "default-src 'none'"`, `Fetch API cannot load ... Refused to connect` e `TypeError: Failed to fetch`. A API tem `content-security-policy: default-src 'none'; frame-ancestors 'none'` para respostas JSON; portanto **o teste fetch foi bloqueado no browser antes de enviar a requisição, sem exercitar JWT, DB nem identidade**. O warning do navegador sobre colar código no DevTools não indica problema da aplicação.

**Próximo teste mais simples e seguro:** digitar **manualmente na barra de endereços** `https://licita-hml.lunaris.dev.br/api/v1/a1/bootstrap-identity` sem query/utm, em sessão já autorizada. Reportar somente `verified:true` ou valor `error`; não compartilhar `subject`, `issuer`, JWT ou JSON completo. **Não relaxar CSP.** Não há novo deploy nem gravação D1 neste diagnóstico. A1 login/HML E2E continua pendente.

## F1 HML — GET sem query chegou à autenticação; HTTP 503 identity_unavailable (10/11/2026)

Captura do operador agora demonstra URL exata `https://licita-hml.lunaris.dev.br/api/v1/a1/bootstrap-identity` **sem query string**, corpo `{"error":"identity_unavailable"}` e Console **GET 503**. O caminho `hml_not_ready` anterior foi superado; o gateway A1 aceita host, flags e D1 binding estrutural para a rota. Isso **NÃO atesta JWT nem consulta D1 efetiva**.

Leitura do código `web/src/hml/a1-candidate.mjs` e `web/src/r7/security.mjs`: na rota, `identity_unavailable` pode representar (a) `SecurityError(503)` por `ACCESS_TEAM_DOMAIN`/`ACCESS_AUD` não configurados ou falha de leitura JWKS (`/cdn-cgi/access/certs`), (b) falha inesperada no `fetch` externo ou na consulta `assertSessionActive` do D1, ou (c) outra exceção 503. Header JWT ausente, assinatura/audience errada em fluxo normal geralmente causariam **401**; mera falta de usuário no D1 só é consultada por `/api/v1/me` e normalmente geraria **403**. Portanto **não atribuir o 503 a um AUD errado ou a ausência de vínculo sem provas**.

Próximo gate read-only priorizado: no Cloudflare Dashboard `Workers & Pages > lunaris-licita-hml > Settings > Variables and Secrets`, confirmar **somente a existência dos nomes** `ACCESS_TEAM_DOMAIN` e `ACCESS_AUD` além dos quatro `A1_HML_ENABLED`, `A1_HML_STAGE`, `A1_HML_ORIGIN`, `APP_ORIGIN` pós-deploy. **Nunca expor valores, JWT, AUD, subject ou variáveis nos screenshots**; operador pode informar “6 presentes” ou “faltam nomes X”. Ver também estado de observability/logs no painel antes de instrumentar a API. Se todas presentes, próximo passo investigar acesso JWKS e D1 com diagnóstico seguro no Worker/log sem divulgar token. Nenhum redeploy/SQL nesta etapa; cópia de backup off-device ainda pendente.

## Confirmação de seis nomes de variáveis após deploy HML (10/11/2026)

O responsável enviou captura de `Workers & Pages > lunaris-licita-hml > Runtime variables and secrets > Production`, na qual estão presentes os **seis nomes esperados**: `A1_HML_ENABLED`, `A1_HML_ORIGIN`, `A1_HML_STAGE`, `ACCESS_AUD`, `ACCESS_TEAM_DOMAIN`, `APP_ORIGIN`. Isso refuta o risco de **remoção dos nomes** das vars mostrado no diff do deploy. **Não comprova os valores, a atualização da versão ativa, a audiência JWT real nem que esses valores chegaram sem erro ao código Worker.** Não registrar secrets ou AUD na documentação.

O GET sem query `/api/v1/a1/bootstrap-identity` continua HTTP 503 `identity_unavailable`. Próximo diagnóstico read-only: verificar observability/logs e a obtenção do JWKS público `/cdn-cgi/access/certs` do `ACCESS_TEAM_DOMAIN` sem divulgar conteúdo do token. Possíveis causas continuam configuração inválida dos valores, fetch de JWKS e a consulta de revogação D1; não editar AUD às cegas, não executar bootstrap SQL nem novo deploy.

## JWKS público da equipe Cloudflare Access — acessível pelo navegador (10/11/2026)

O operador acessou manualmente `https://morning-sound-8dad.cloudflareaccess.com/cdn-cgi/access/certs` e apresentou captura com JSON `keys` incluindo chaves RSA RS256 assinantes e `public_certs`. O `404` mostrado no DevTools corresponde apenas à requisição acessória de `/favicon.ico`, não à consulta JWKS. **Prova: endpoint de JWKS publicamente acessível NO NAVEGADOR**. Isso não comprova egress/fetch executado pelo Worker nem validação criptográfica, audiência, assinatura ou consulta de revogação no D1. GET bootstrap sem query permanece 503 `identity_unavailable`.

Próxima verificação sem mutação, mais informativa: abrir **manualmente sem query** `https://licita-hml.lunaris.dev.br/api/v1/me`, informar somente **status HTTP e campo `error`**, sem imprimir informações de perfil, cabeçalhos, token ou subject. Diferente do bootstrap que mascara todo SecurityError 503 como `identity_unavailable`, o handler F1 em `web/ui/worker/f1-identity.mjs` retorna códigos sanitizados para `access_not_configured`, `access_keys_unavailable`, `access_keys_invalid`, `access_token_required`, `invalid_token`, `forbidden` e falhas inesperadas `identity_unavailable`. 403 com `forbidden` pode ser resultado esperado de usuário válido ainda sem bootstrap D1. Não alterar AUD/vars no escuro nem executar outro deploy/SQL antes da evidência.

## Solicitação de promoção main/produção e impedimento técnico comprovado (10/11/2026)

O responsável solicitou promover diretamente para `main` e publicar em produção como solução para o HTTP 503 de `/api/v1/me`. Foi realizada uma inspeção no GitHub **sem merge nem deploy**:
- PR #37 draft A0: 74 arquivos, `a0-consolidacao-20261109` → `main`; PR #38 draft A1 prep depende da #37; PR #39 draft A1 UI depende da #38. Comparação `main...feat/a1-ui-hml-20261110` identificou **181 commits à frente, 92 arquivos**, incluindo Workflows/Workers de A2/A3 ainda não homologados, não apenas F1/F2.
- `main/wrangler.jsonc` e a branch #39 mantêm `name=lunaris-licita`, `main=./web/ui/worker/index.mjs` (Worker visual F0–F10). Apenas fazer merge da branch **não troca** o entrypoint de produção para o A1 nem resolve o erro de autenticação remoto.
- `web/src/hml/a1-ui-entry.mjs` exige rigidamente `https://licita-hml.lunaris.dev.br` e `web/ui/worker/a1-runtime-gate.mjs` exige runtime flags exclusivas de HML. Publicar essa entrada no domínio produtivo sem reengenharia de configuração causaria **503 fail-closed**, não ativação.
- A API HML real `/api/v1/me` e `/api/v1/a1/bootstrap-identity` retornaram **503 `identity_unavailable`**; essa falha é independente da branch GitHub; não se justifica levar uma falha conhecida de autenticação a usuários reais. Backup independente off-device, ACL/JWT real e F1/F2 E2E ainda não comprovados.

**Decisão operacional nesta rodada:** preservar `main`/Worker de produção, não efetuar merge das três PRs nem deploy de produção com erro conhecido. Não é revogação da intenção do responsável; é bloqueio técnico de promoção por não possuir candidato de produção apto. Um release funcional exigirá configuração/identidade produtivas distintas, validação de regras de autorização, backup, rollback e testes end-to-end.

**Remediação de diagnóstico já aplicada SOMENTE na PR #39:** `web/src/r7/security.mjs` agora classifica a falha de conexão/fetch à JWKS como `SecurityError("access_keys_unavailable",503)` em vez de exceção genérica mascarada como `identity_unavailable`; não expõe URL de erro, JWT ou segredo. Dois testes unitários foram adicionados em `web/tests/r7-e5-a1-jwks-network.test.mjs` para rejeição de rede e HTTP não-ok. **Testes ainda não executados, nenhuma versão nova publicada**. Essa correção é de **diagnóstico**, não prova nem solução de raiz do 503. Próximo: teste Node isolado e, se PASS, posterior prova HML controlada após verificação de logs/Access; jamais deploy da HML entry no Worker produtivo.

## Novas provas Node e diagnóstico por estágio — 10/11/2026

Operador executou `git pull --ff-only` na branch `feat/a1-ui-hml-20261110`, avançando de `7cc19b6` até `028bbde`, e executou `node --test web/tests/r7-e5-a1-jwks-network.test.mjs`. **Resultado literal: 2/2 PASS, 0 fail**, com teste de rejeição de `fetch` e resposta HTTP não-ok da JWKS, ambos mapeados para `SecurityError(access_keys_unavailable,503)`. Isso comprova classificação **local**, não conectividade real do HML Worker, e não altera a versão Cloudflare ativa `a13bfeaf-15b3-42d9-802a-cb9119c06f73`.

A fim de tornar o próximo teste remoto determinante sem expor dados, a PR #39 recebeu `web/src/hml/a1-candidate.mjs` com **único log padronizado** `A1_HML_AUTH_DIAG <stage> <code>` nos erros da rota read-only `/api/v1/a1/bootstrap-identity`. Os únicos estágios são `jwt` (configuração/headers/JWKS/assinatura) e `session_revocation` (consulta de revogação JWT no D1); códigos limitados à lista fechada sem token, AUD, issuer, subject, email, request, stack nem mensagem de exceção. Respostas HTTP permanecem iguais, nenhum grant, INSERT ou mudança da guarda de host. Teste sintético novo `web/tests/r7-e5-a1-auth-stage.test.mjs` cobre ausência de JWT 401 e falha inesperada no D1 503, incluindo ausência de dados sensíveis no log. **Teste novo ainda não executado e código diagnóstico NÃO implantado.**

Para gerar logs remotos após teste/rebuild, o manifesto local HML da PR já contém `observability.enabled=true` e `observability.logs.enabled=true` (não foi usado no upload inicial). Próximo gate: testar `node --test web/tests/r7-e5-a1-auth-stage.test.mjs` mais regressões de config, regenerar manifest local ignorado, rebuild HML, preflight e dry-run; somente depois um deploy controlado HML pode ativar logs. A Cloudflare disponibiliza Real-time Logs/Live ou `wrangler tail lunaris-licita-hml`. Se retornar 503, logs padronizados indicam estágio sem divulgar credenciais; não compartilhar raw tail. **Produção e main intocadas; promoção para produção continua BLOQUEADA por falta de autenticação funcional e config produtiva.**

## Predeploy em comando único, sem comandos repetitivos (10/11/2026)

Preparado `tools/a1-hml-predeploy-check.mjs` na branch privada #39 para a próxima execução no Windows: valida manifest local já existente HML (nome Worker, entry, DB/R2/ASSETS HML, flags/sem rotas/segredos), executa Node tests A1 incluindo novos testes de estágio/JWKS, verificador de contexto, **regenera apenas o manifesto local ignorado** incluindo observability/logs true, compila React/Worker HML com variável de configuração Vite, executa preflight da configuração compilada e `npx --no-install wrangler deploy --dry-run` **SOMENTE**. Não chama `wrangler deploy` sem `--dry-run`, não grava D1, não publica versão, não imprime UUID, AUD, tokens ou valores sensíveis. A preparação lê o identificador HML do manifesto local anterior (sem hardcode do UUID no Git). O script e testes novos ainda **não foram executados pelo operador**. Requer apenas `git pull --ff-only` + `node tools/a1-hml-predeploy-check.mjs`, a partir da pasta raiz. Se reprovar qualquer gate, parar e investigar antes de nova publicação.

**Próximo pós-predeploy, separado e supervisionado:** revisar o output antes de publicar **somente** no HML. Depois consultar o endpoint de bootstrap e o Live Logs/real-time `wrangler tail lunaris-licita-hml`, reportando apenas `A1_HML_AUTH_DIAG <stage> <code>` sem compartilhar logs brutos. Produção permanece fora do escopo da PR.

## Predeploy do patch de diagnóstico HML aprovado em Windows (10/11/2026, 20h local)

Operador executou git pull ff-only na branch privada até 00d8681 e `node tools/a1-hml-predeploy-check.mjs`. Resultado: 14 testes Node / 14 PASS / 0 FAIL (inclui testes de estágio JWT/D1 e JWKS); verify-context PASS (38 rodadas, 46 arquivos, 0 erros); build HML Worker 11 módulos/client 1603; F0_BUDGET_PASS; A1_HML_BUILD_PREFLIGHT_OK; Wrangler 4.158.0 --dry-run PASS de web/ui com 40 assets e bindings exclusivos env.DB (lunaris-licita-hml), env.R2 (lunaris-licita-hml-anexos), env.ASSETS. Última linha `A1_HML_PREDEPLOY_PASS: SEM DEPLOY REAL, SEM D1 SQL, SEM PRODUCAO`. Aviso Node DEP0190 por shell:true não bloqueou teste; registrar manutenção futura.

**Estado:** predeploy PASS, novo código de diagnóstico por logs sanitizados A1_HML_AUTH_DIAG ainda **NÃO implantado**; 503 identity_unavailable remoto sem causa identificada. Próximo gate: publicação controlada somente no Worker HML, conferir warnings e preservação de variáveis/logs/Access/domínio, depois repetir GET bootstrap e observar log apenas de estágio/código, sem token, issuer, subject ou AUD. D1 SQL, main e produção continuam intocados; não declarar A1 E2E concluída.
