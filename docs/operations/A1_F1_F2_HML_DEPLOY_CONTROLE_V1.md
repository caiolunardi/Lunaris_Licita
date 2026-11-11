# A1 — F1/F2 funcionais em um Worker HML: publicação controlada, testes e reversão

**Status:** IMPLEMENTAÇÃO CANDIDATA, **NÃO PUBLICADA / NÃO HOMOLOGADA REMOTAMENTE**.  
**Data:** 10/11/2026 UTC (09/11 em São Paulo).  
**Branch privada:** `feat/a1-ui-hml-20261110` (base `prep/a1-hml-20261109`).  
**Ambiente alvo único:** Worker `lunaris-licita-hml`, hostname `https://licita-hml.lunaris.dev.br`.  
**Ambiente proibido:** Worker de produção `lunaris-licita`, `wrangler.jsonc` da raiz, D1 produtivo, R2 produtivo, Apps Script/Sheets reais, GitHub Actions privado sem cota.

## 1. Objetivo de aceite funcional

Não repetir F0–F10 visual. Esta rodada integra **o React F1/F2** à **API A1 com JWT Cloudflare Access real**, D1 HML com schema 0013, vínculo efetivo de empresa e CRUD persistente de órgãos/fornecedores fictícios, respeitando papéis ADMIN/OPERADOR/CONSULTA e isolamento. Todo módulo F3–F10/Gabi segue 503 ou sem navegação no HML. Uma interface bonita sem POST/GET persistente **não** equivale a A1 homologada.

Candidato único `web/src/hml/a1-ui-entry.mjs`:
- `/identidade`, `/orgaos`, `/fornecedores`: SPA React servida por `env.ASSETS`; `/` redireciona à identidade;
- `/api/v1/*`: handler de F1/F2 já testado localmente, acrescido de uma rota read-only `/api/v1/a1/bootstrap-identity` que valida o JWT e retorna apenas issuer/sub/exp da identidade autenticada, sem conceder acesso;
- `/assets/*`: somente assets válidos, mediados pelo Worker; origem HML exata obrigatória; *não* servir SPA como conteúdo JavaScript;
- host alternativo `workers.dev` sob Access continua obrigatório; mesmo após Access, o candidato responde 503 nele. No HML, `/financeiro`, `/licitacoes`, `/api/v1/companies/.../tenders`, `/__hml/*` e F3–F10 respondem 503.

A F2 em homologação aceita apenas nome `TESTE - ...`; demais campos ficam vazios e ocultos no formulário. API revalida isso, papel, JWT, Origin, CAS de versão, idempotência e auditoria; nenhuma importação legado.

## 2. Pré-requisitos já registrados (não repetir)

- Infra HML dedicada, Access All traffic, Google com casos Allow e Block reais, D1 `DB`, R2 `R2`, 13 migrations e 49 tabelas, canários D1/R2 com rollback 503: evidências históricas da rodada 020.
- Seis variáveis HML presentes no dashboard: `APP_ORIGIN`, `A1_HML_ORIGIN`, `A1_HML_STAGE`, `A1_HML_ENABLED`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`. O AUD precisa ser validado com o JWT da aplicação efetiva no hostname HML; **não copiar valores para Git**.
- Dump D1 HML local `.wrangler/a1-prebootstrap.sql` exportado, 206233 bytes, SHA256 `74E8A2A74490EA1541B2D93CCCD8E10CBA8B5355036595407FB19FC0E3182B4C`; restauração em SQLite Node memória **PASS**: 49 tabelas, FK 0, quick_check ok.
- **Pendente de aceite do operador:** confirmar segunda cópia independente, privada e protegida do dump (fora do mesmo disco) **antes de qualquer INSERT remoto**. A restauração remota D1 não foi testada.

### Evidência local recente (10/11/2026, sem deploy)

Na branch PR #39, o operador executou os quatro testes novos: **8/8 PASS**. `npm --prefix web/ui run check` passou TypeScript, Vitest **50/50** em 12 arquivos e build Vite **LABORATÓRIO PADRÃO** com `F0_BUDGET_PASS`. Na mesma execução o verificador de contexto identificou cinco falhas **editoriais** na rodada 040 e ponteiro de `STATUS.md`; corrigidos no Git. O sucesso dessas suítes **não** valida a saída compilada para o manifesto HML, o dry-run, o Workerd/JWKS real nem escrita D1. Primeiro repetir o verificador de contexto após `git pull --ff-only`; depois seguir ao gate de build HML.

## 3. Gate LOCAL — testes em Windows, sem Python nem Cloudflare

No PowerShell (`C:\Users\olive\Lunaris_Licita`), trazer **somente** esta branch de implementação, não a main:

```powershell
git fetch origin
git switch feat/a1-ui-hml-20261110
git pull --ff-only
node --test web/tests/r7-e5-a1-ui-entry.test.mjs web/tests/r7-e5-a1-ui-manifest.test.mjs web/tests/r7-e5-a1-ui-preflight.test.mjs web/tests/r7-e5-a1-bootstrap.test.mjs web/tests/r7-e5-a1-gate.test.mjs
node tools/verify-context.mjs . context.config.json
npm --prefix web/ui ci --no-audit --no-fund
npm --prefix web/ui run check
```

Os testes Workerd `web/integration/e5-a1-hml-miniflare.test.mjs` dependem de `miniflare` e Python para particionar a DDL, não disponíveis necessariamente neste Windows; rodar em Linux sanitizado e auditado quando possível, **sem alterar workflows privados nem vazar domínio/dados para repositório público**. Suíte F1/F2 da CI pública anterior 507/507 pertence ao código anterior; **não considerar esta branch nova CI verde sem execução**.

## 4. Gate build/manifesto HML — absolutamente sem deploy

O manifesto versionado `wrangler.hml.jsonc` é *placeholder fail-closed* e não deve ser publicado. O `wrangler.jsonc` da raiz aponta à **produção visual**, nunca executar `npx wrangler deploy` dali.

No root, a ferramenta gera **somente arquivo local ignorado** `web/ui/.wrangler/a1-hml.jsonc` usando o UUID do D1 HML já verificado no Cloudflare (não escrever o valor na documentação ou em PR):

```powershell
node tools/a1-hml-ui-manifest.mjs --d1-id=<UUID_D1_HML>
node tools/a1-hml-ui-manifest.mjs --verify
cd web/ui
$env:CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH=".wrangler/a1-hml.jsonc"
npm run build
cd ../..
node tools/a1-hml-ui-preflight.mjs
```

**Não executar o bloco com `<UUID_D1_HML>` literal**: substituir pelo identificador real do banco HML validado localmente. Esse UUID nunca deve entrar em Git. `CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH` escolhe a configuração do plugin Cloudflare Vite. O build gera `web/ui/.wrangler/deploy/config.json` apontando ao manifest dentro de `dist/`. O preflight confere **o config compilado**, incluindo `name=HML`, `DB=HML`, `R2=HML`, `keep_vars=true`, `assets.run_worker_first=true`, sem routes/vars novas, caminhos dentro de dist, bundle/SPA presentes. Se o plugin gerar estrutura diferente, **parar e corrigir no Git, jamais desativar a checagem**.

Somente se tudo passar, a partir de **`web/ui`** e **apenas para inspecionar o bundle**, executar:

```powershell
npx wrangler deploy --dry-run
```

O log deve referir exclusivamente `lunaris-licita-hml`, o D1 e R2 HML, e nenhuma publicação/rota pública. `--dry-run` não publica. **Não rodar `npx wrangler deploy` sem `--dry-run` no root, em qualquer circunstância.**

O dashboard HML contém seis variáveis: **`keep_vars=true`** evita que o deploy sobrescreva seus valores. O manifesto não inclui `vars`, AUDs, tokens ou e-mails. `assets.run_worker_first=true` impede bypass do Worker para assets/SPA. Para a nova versão, confirmar no painel que o custom domain HML, a proteção Access All traffic e a desativação de previews continuam vinculados; o candidato pode intencionalmente negar o `workers.dev` alternativo.

### Preflight e dry-run: APROVADOS pelo operador, 10/11/2026

O novo preflight de `vars`/`triggers` (estritamente ausentes ou `{}`) passou **1/1**; o manifesto gerado passou com `A1_HML_BUILD_PREFLIGHT_OK`. Em `web/ui`, `npx wrangler deploy --dry-run` usou `dist/worker/wrangler.json` redirecionado e reportou binding D1 HML, R2 HML e ASSETS (40 arquivos). **Sem publicação nesta prova.** O Worker de destino, `keep_vars`, origens e flags foram conferidos pelo preflight (a saída do dry-run não imprime todos esses campos).

## 5. Gate REMOTO — publicação HML exige autorização e rollback preparados

**Somente após** teste local + dry-run com nome/bindings e configuração atual comprovados, backup protegido, rollback `web/src/hml/index.mjs` e aceite humano da mudança HML:

- Publicar da pasta `web/ui` com `npx wrangler deploy` apontando ao **manifest gerado auditado** (nunca ao `wrangler.jsonc` produtivo nem `wrangler.hml.jsonc` dummy). **Não executar sem GO específico.**
- Testar `https://licita-hml.lunaris.dev.br/api/v1/a1/bootstrap-identity` pelo navegador Google já autorizado. `200` com `verified=true` atesta que a combinação issuer/audience/JWKS realmente verificou o JWT para o HML. `401` aponta possível AUD inválido ou token inválido e **bloqueia o bootstrap**; `503` aponta gate/configuração ou JWKS, investigar sem copiar JWT. A rota só mostra issuer/sub/exp, sem senha, e não libera papéis.
- Antes do bootstrap, `/api/v1/me` deve responder `403` (JWT válido, **sem vínculo D1**). Não gerar ADMIN por e-mail nem autorizar pelo domínio Google.
- O gerador local `node --experimental-sqlite tools/a1-hml-bootstrap.mjs` solicita issuer/sub verificados **diretamente no console privado**, nunca no Git/chat; valida dump, identidade, esquema e apenas então cria o SQL local ignorado `.wrangler/a1-bootstrap.sql` para **três empresas fictícias**, **um operador** e três papéis. Não executa SQL remoto.
- **Separado e sob autorização da escrita no D1 HML exclusivamente**, revisar o SQL local, confirmar cópia independente, query read-only de D1 vazio e destino correto antes de executar `npx wrangler d1 execute lunaris-licita-hml --remote --file=.wrangler/a1-bootstrap.sql`. Não repetir se estado incerto e não aplicar migration 0013 novamente.
- Revalidar UI `/identidade`: perfil F1 e 3 empresas, ACL ADMIN/OPERADOR/CONSULTA, troca de empresa sem vazamento. UI `/orgaos` e `/fornecedores`: criar `TESTE - Fornecedor A1`, receber sucesso, recarregar e achar o registro no D1 HML, editar com CAS, desativar, consultar inativos, verificar persistência; perfil CONSULTA não grava; empresa diferente não vê registros; Origin inválido e JWT adulterado negados; F3–F10/other paths 503.
- Revogação `/api/v1/session/logout` por SHA/token atual; não confundir com logout da sessão Cloudflare Google.
- Monitorar logs redigidos (sem tokens/PII), auditoria `operacoes`/`eventos_auditoria`, rollback e prova de restauração do snapshot inicial quando apropriado. **NÃO colocar tokens, URL de dump assinada, SQL de bootstrap nem e-mails pessoais em comentários GitHub.**

## 6. Reversão

Manter a versão publicada **anterior** da HML (`web/src/hml/index.mjs`, 503 sempre) acessível ao rollback por Cloudflare dashboard. O rollback é **apenas HML**, mantendo bindings e Access; `/api/v1/me`, `/orgaos` e `/api/v1/a1/bootstrap-identity` precisam ficar 503. Antes de qualquer rollback ou deploy que sobrescreva o binding ASSETS, inspecionar a versão de destino e se o comportamento 503 é mantido; o atalho do dashboard pode restaurar variáveis/bindings antigos — confirmar a configuração depois da reversão. **Não desfazer D1 remoto automaticamente**; restaurar dados somente com plano e aprovação específicos.

## 7. Critérios finais de aceite

- `A1_CODIGO=PREPARADO` apenas após commits/PR;
- `A1_LOCAL=PASS` apenas após testes/compilação/dry-run do SHA;
- `A1_HML_REMOTE=PASS` somente após UI+API reais no mesmo host, JWT verificável e negações, bootstrap sintético e CRUD persistente por papéis e empresa, logs/rollback e restore evidenciados;
- `E5_R7=ABERTA`, `E6=ABERTA`, `PRODUCAO=VISUAL`, `MIGRACAO_LEGADO=PENDENTE`, mesmo após A1.

Referências: [runbook A1 original](R7_E5_A1_HML_RUNBOOK_V1.md), [matriz](R7_E5_A1_TEST_MATRIX_V1.md), [plano de preparação](R7_E5_A1_PREPARACAO_HML_20261109.md), [rodada 039](../../contexto/rodadas/LICITA-ROD-20261109-039-a1-preparacao-hml.md).

## Evento de deploy e controle de observabilidade (10/11/2026)

O primeiro deploy real HML enviou 38 assets e `lunaris-licita-hml` na versão `a13bfeaf-15b3-42d9-802a-cb9119c06f73` mas terminou `No targets deployed`. Registrar e comprovar no dashboard a associação do custom domain, a versão ativa e Access All traffic; não presumir ausência ou presença de roteamento. O WARNING mostrou seis vars do dashboard omitidas na config local (keep_vars=true; precisa verificar preservação) e observability/logs true→false.

Para **o próximo deploy somente**, o gerador de manifesto `tools/a1-hml-ui-manifest.mjs` passou a exigir observability e logs enabled, e o preflight compilado rejeita configuração que os desabilite. **O patch não está na versão Cloudflare já enviada; antes de republicar, regenerar manifesto/build/preflight/dry-run do SHA atual e confirmar domínio e Access.** Esta mudança não substitui o gate de guarda de backup off-device antes de qualquer bootstrap SQL.

## Atalho seguro de verificação após patch JWT/logs (10/11/2026)

Executar em `C:\\Users\\olive\\Lunaris_Licita`, na branch `feat/a1-ui-hml-20261110`:

```powershell
git pull --ff-only
node tools/a1-hml-predeploy-check.mjs
```

O script lê o ID D1 HML do manifesto local já conferido, valida destino e guardas, executa `node --test` (inclusive JWT logging sem PII), verify-context, regenera manifest com `observability.enabled=true/logs.enabled=true`, build Vite HML, preflight e `npx --no-install wrangler deploy --dry-run` de `web/ui`. **NÃO publica.** Exige `A1_HML_PREDEPLOY_PASS` no fim. Não instalar Python nem reexecutar migrations. Prova não executada ainda no SHA novo. O próximo deploy HML deve ser ato supervisionado e separado, conferindo o domínio e Access; produção proibida.
