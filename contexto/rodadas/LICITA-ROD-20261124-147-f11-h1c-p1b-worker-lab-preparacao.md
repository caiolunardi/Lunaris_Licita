> **ALTERAÇÃO DE DIRETRIZ — 24/11/2026:** o gestor determinou **nenhum Worker/ambiente de laboratório novo** e pediu preparação de publicação direta no Worker PROD `lunaris-licita`. Este plano P1B de criar Worker LAB foi **SUPERADO/ABANDONADO, SEM EXECUÇÃO REMOTA**. O D1 vazio criado em R146 será preservado e não vinculado, nem excluído sem autorização. O planejamento operacional vigente é [R148 — Deploy escuro direto em PROD](LICITA-ROD-20261124-148-f11-producao-direta-dark-deploy.md). A autorização anterior para apenas um D1 não foi estendida à criação/implantação de Worker LAB.

- **ID:** `LICITA-ROD-20261124-147`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `SUBSTITUIDA`
- **Detalhe operacional do estado:** `SUPERADA_SEM_EXECUCAO`

# R147 — H1C-P1B: preparação do Worker de laboratório sem acesso público

**Data:** 24/11/2026  
**Estado de autorização:** `P1B_WORKER_CREATION_DEPLOY_NOT_AUTHORIZED`  
**PR:** [#71 — draft](https://github.com/caiolunardi/Lunaris_Licita/pull/71), `feat/f11d-reconciliacao-anexos-20261120`.

## Base aprovada e recursos existentes

A R146-P1A foi executada uma vez na sessão Wrangler do operador Windows com **25/25 testes PASS**, inventário de PROD/HML/R142 isolados, criação de único D1 Cloudflare LAB e `SELECT` confirmando zero tabelas da aplicação. Nome do novo D1: **`lunaris-licita-f11-h1c-20261124-84cbed7b`**. A identificação UUID está exclusivamente no journal privado do Windows, não no Git. Não repetir P1A; preservar ambos os D1 temporários (R142 e H1C).

O `wrangler.f11-h1c.lab.jsonc` permanece com UUID fictício e `web/src/h1c/index.mjs` retorna HTTP 503. **Não há Worker LAB criado/publicado, acesso Cloudflare Access, host público ou migrations no D1 novo.**

## Próximo objetivo P1B

Separar uma configuração de *preparação local* que use o UUID do **D1 H1C existente** extraído do journal, sem copiar esse UUID para arquivos Git. Testar que o bundle do Worker de laboratório é bloqueado (HTTP 503 para qualquer caminho/método), não tem rotas públicas, `workers_dev=false`, `preview_urls=false`, secrets, vars ou integrações externas, e que o binding DB não pode ser PROD, HML ou R142.

### Plano para preparar o executável (offline)

1. Guardas locais devem ler `%LOCALAPPDATA%\LunarisLicita\H1C\d1-create-state.json`, exigir `stage=VERIFIED_EMPTY`, `databaseEmptyVerified=true`, nome exato e UUID válido. **Nunca imprimir ou commitar o journal**.
2. Fazer `wrangler d1 list --json` **somente leitura** para conferir UUID LAB contra o journal, e as identidades de PROD/HML/R142. Qualquer divergência bloqueia avanço.
3. Gerar **temporariamente**, somente em pasta privada `LOCALAPPDATA`, um arquivo de configuração LAB derivado da configuração base, substituindo unicamente `database_name` e `database_id` pelo recurso já criado. Não editar `wrangler.jsonc`, `wrangler.hml.jsonc` nem o LAB placeholder versionado.
4. Fazer build/lint/testes sintéticos locais; opcionalmente `wrangler deploy --dry-run --config <arquivo-privotemporario>` com credenciais Cloudflare retiradas do subprocesso para garantir que nenhum Worker seja implantado. A opção `--dry-run` não concede autorização de implantação.
5. Exigir teste de resposta 503, ausência de `assets` e nome de Worker LAB `lunaris-licita-f11-h1c-lab`, sem rotas, triggers, `workers_dev` ou previews. CPU `60000` ms.
6. Realizar revisão humana do risco de exposição antes de qualquer deploy. **Não** criar/publicar o Worker nesta rodada sem autorização explícita.

### Gate P1B remoto — ainda não autorizado

A criação/deploy do Worker LAB será solicitada separadamente após o gate offline. Caso autorizada, será **um único Worker novo de nome estrito**, sem routes, `workers_dev=false`, `preview_urls=false`, com app fail-closed 503 e D1 LAB já criado; sem migrations/SQL/anexos/Google Drive/Access ou alterações de PROD/HML/R142. Caso seja necessário um endpoint para testes posteriores, a autorização da **P1C** exigirá configurar proteção Cloudflare Access previamente e ambiente de teste distinto de `licita.lunaris.dev.br`.

A P1B, mesmo quando implantada, **não prova CPU real**: um Worker inacessível publicamente não consegue realizar as 93 requisições `NEXT`. A P2 exige sua própria autorização, autenticação, medição `cpuTimeMs` do Worker e dados 100% sintéticos. Retenção/remoção de LAB requer autorização posterior.

## Proibições preservadas

- Não executar `tools/f11-h1c-p1a-create-empty-d1.ps1` novamente e não limpar journals.
- Não migrar M016–M018 em PROD/HML, nem alterar D1 R142, empresa real, autenticação, domínio ou dados do legado.
- Não criar Worker, deploy, Access, endpoint, preview, R2 ou Drive sem nova aprovação.
- Não versionar UUID/journal/segredos de conta e não modificar configurações produtivas.
