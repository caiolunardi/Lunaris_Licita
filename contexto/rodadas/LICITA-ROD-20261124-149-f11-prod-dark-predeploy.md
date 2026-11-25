## Correção das 31 regressões estruturais de Context — 24/11/2026

**Evidência recebida (scanner v2 Windows):** `lastNestedStep=CONTEXT_DIFFERENTIAL`, `CONTEXT_REGRESSION`, `PROCESS_EXIT_FAILURE`, e `F11_CONTEXT_SNAPSHOT` com `baselineErrors=245`, `currentErrors=275`, `newErrors=31`. HTTP Workerd e módulos anteriores da F11D passaram; `F11D_LOCAL_SCOPED_GATES_PASS` não foi emitido.

O revisor inspecionou **o verificador canônico `tools/verify-context.mjs`, o verificador diferencial `tools/f11-context-delta-check.mjs`, a configuração `context.config.json` e os documentos afetados**. Identificou as 31 violações por suas regras existentes, sem modificar os validadores nem a base imutável `adbd583302395581d41ac14154883bd80920d82f`:

- **24 erros:** seis rodadas R137–R142 estavam indexadas, porém sem os quatro metadados formais (`ID`, `Sistema`, `Protocolo`, `Estado da rodada`): 6×4. Foi acrescentado o cabeçalho canônico a cada rodada; estados R137–R141 `RELATORIO_RECEBIDO` e R142 `ENCERRADA`, mantendo os detalhes e evidências históricas no corpo.
- **3 erros:** `Estado da rodada` usava valores não admitidos: R147 `SUPERADA_SEM_EXECUCAO` → `SUBSTITUIDA`; R148 `ENCERRADA_P0_READONLY` → `ENCERRADA`; R149 `BLOQUEADA_F11D_LOCAL_GATES` → `BLOQUEADA`. Os valores técnicos detalhados foram preservados no campo separado `Detalhe operacional do estado`.
- **4 erros novos:** o validador `badTemplate` interpreta rótulos `[RNNN]` de links como placeholders nas fontes `START_HERE.md`, `STATUS.md`, `contexto/CONTINUIDADE.md` e `contexto/RODADAS.md`. Todos os links curtos desse formato foram renomeados para `[rodada RNNN]` (mantidos seus destinos); a mesma normalização foi aplicada em AGENTS/PENDENCIAS, embora essas duas fontes já possuíssem débitos históricos de placeholders antes do commit-base.

**Condição de aceitação:** a soma é 24+3+4 = **31 correções correspondentes** às categorias detectadas. Isso é uma inferência verificável pelo código e pelos documentos, **não um PASS do executor**. O teste diferencial real Windows (`node tools/f11-context-delta-check.mjs`) ainda deve confirmar `newErrors=0` e `F11_CONTEXT_DELTA_PASS`. Os **245 erros históricos do baseline não foram apagados nem dispensados**, e não se deve declarar `CANONICAL_FULL_PASS` se houver dívida legada.

**Próxima única ação:** `git pull --ff-only`; `node tools/f11-context-delta-check.mjs`. Não repetir a suíte F11D longa, R148, Wrangler dry-run ou deploy até receber a evidência. O pré-deploy produtivo R149 ainda está bloqueado; DB PROD, HML, D1 H1C, D1 R142, flags, migrations M016–M018 e Worker permanecem sem alterações neste reparo de contexto.

---

## Diagnóstico v1 recebido e scanner v2 publicado — 24/11/2026

**Log real Windows:** após `git pull --ff-only` até `4334b9f`, operador executou `node tools/f11-r149-failure-diagnose.mjs`, produzindo `status=PRIVATE_LOG_SCANNED`, `phase=F11D_INTEGRATION`, `stage=F11D_NESTED_LOCAL_SUITE`, marcadores `F11D_HTTP_LOCAL_PREFLIGHT_PASS`, `F11D_HTTP_WORKERD_LOCAL_PASS`, `F11D_COMMIT_REGRESSION_RECHECK`, `F11D_LOCAL_PREFLIGHT_PASS`. `failedNames=[]`, `tapCounts={}`. O scanner v1 relatou categorias `D1_SQL_ERROR`, `TYPECHECK_ERROR`, `CONTEXT_REGRESSION`, `EXIT_NONZERO`, mas **elas não são diagnósticos causais**: o detector de D1 encontrava `D1_BATCH` em textos de teste, e o TypeScript detectava o comando `tsc --noEmit` mesmo quando bem-sucedido. Não corrigir migrations ou Context sem evidência específica.

**Correção do diagnóstico, não do integrador:** `tools/f11-r149-failure-diagnose.mjs` agora identifica último subprocesso do `f11d-local-check.mjs` entre `DOCUMENT_AND_DRIVE_TESTS`, `D1_BATCH_INTEGRATION`, `TYPESCRIPT`, `FRONTEND_BUILD`, `CONTEXT_DIFFERENTIAL`; limita códigos de erro à última seção e decodifica apenas números do snapshot Context. Nunca imprime nomes de tests, paths, e-mails, JWTs ou log bruto; nenhuma API externa. `tools/f11-r149-failure-diagnose.test.mjs` acrescenta 5 testes sintéticos, simulados por V8 com **5/5 PASS** no revisor; **execução real Node Windows pendente**.

**Próximo comando:** `git pull --ff-only` seguido somente de `node tools/f11-r149-failure-diagnose.mjs`; enviar linhas `F11_R149_DIAG*`. Não reexecutar `tools/f11-r149-prod-dark-predeploy.ps1` até conhecer a causa. Predeploy R149, UI check, Wrangler dry-run, backup D1 PROD, deploy e migrations continuam BLOQUEADOS.

---

- **ID:** `LICITA-ROD-20261124-149`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `BLOQUEADA`
- **Detalhe operacional do estado:** `BLOQUEADA_F11D_LOCAL_GATES`

## Retorno Windows — R149 interrompida em F11D (24/11/2026)

**Log recebido:** operador Windows PowerShell 5.1 sincronizou o commit `acce779` e executou `tools/f11-r149-prod-dark-predeploy.ps1`. Foram confirmados:
- `F11_R149_STATIC_PROD_LOCK_PASS`: Worker, D1, CPU 60000 e F11 hard-lock 503;
- `F11_R149_F11_UNIT_TESTS_PASS`: testes locais de trava e parser R148;
- `F11_R149_HALTED: gate inconclusivo; nao fazer deploy` e `F11_R149_PHASE F11D_LOCAL_GATES`.

A saída disponibilizada **não permite distinguir** se a falha foi no teste HTTP Workerd/Miniflare, em um gate filho F11D, na configuração local ou no wrapper PowerShell. O script R149 já preserva stdout/stderr detalhados em `%LOCALAPPDATA%\LunarisLicita\R149\predeploy-*.log` e não os publica. Nenhum marcador posterior de UI build, Wrangler dry-run ou versão de Worker foi emitido; não declarar essas fases como aprovadas. **R149 permanece BLOQUEADA**, sem deploy, migrations ou escrita D1 realizada pelo executor.

Criado `tools/f11-r149-failure-diagnose.mjs` para **somente ler o último log privado R149** e emitir uma linha sanitizada `F11_R149_DIAG`, incluindo estágio atingido, marcadores F11D, títulos de testes apenas quando não têm padrões sensíveis, categorias de falha e contagens TAP. Não envia nem imprime o log bruto, não reexecuta testes, não chama Cloudflare e não grava dados.

**Próximo comando único após pull:** `node tools/f11-r149-failure-diagnose.mjs`; enviar somente as linhas `F11_R149_DIAG*`. Com essa evidência corrigir o defeito pontual, sem repetir R148 nem acionar deploy. Se o scanner for insuficiente, solicitar trecho local seguro ou upload do log privado para inspeção controlada.

---

# R149 — Pré-publicação escura no Worker de produção (F11 ainda bloqueada)

**Data:** 24/11/2026  
**Destino pretendido:** Worker existente `lunaris-licita`, domínio `licita.lunaris.dev.br`  
**PR:** [#71 — draft](https://github.com/caiolunardi/Lunaris_Licita/pull/71), branch `feat/f11d-reconciliacao-anexos-20261120`  
**Situação:** apenas código de gate de pré-deploy preparado; **nenhum deploy, backup, migrations ou alteração de PROD executados nesta rodada**.

## Evidência operacional R148 recebida do gestor

PowerShell Windows após `git pull --ff-only` até HEAD `e7bebc7` executou `tools/f11-r148-prod-dark-release-readonly.ps1` e recebeu:

- `F11_R148_LOCAL_GATES_PASS`: **17/17** testes sintéticos de bloqueio F11 + parser.
- `F11_R148_PROD_DB_IDENTITY_PASS`: D1 PROD e HML separados e identidade PROD coincidente com `wrangler.jsonc`.
- `F11_R148_PROD_F11_SCHEMA_READ`: **0 de 4** tabelas F11 M016/M017 no PROD — **não executar BEGIN** ou PREVIEW até migrations controladas.
- `F11_R148_PROD_OPERATOR_OCCUPANCY`: **1 empresa**, **1 ativa**, **0 ocupadas**, **0 registros operacionais** nas 23 tabelas verificadas para operadora. Isso é **candidata** à migração, não autorização automática, nem prova de que tabelas fora da seleção estejam vazias.
- `F11_R148_MIGRATION_DESTINATION_CANDIDATE`: pré-condição de ocupação satisfeita para subset verificado; confirmar novamente imediatamente antes de BEGIN real.
- `F11_R148_PRODUCTION_DARK_DEPLOY_ASSESSMENT_READY`, `F11_R148_NO_REMOTE_WRITE`: 2 SELECT remotos, D1 list e nenhuma gravação/deploy.

**R148 P0 aprovado no escopo de leitura.** Schema F11 ausente é esperado antes das migrations e não impede *deploy de código escuro* que mantém endpoints F11 sempre HTTP 503.

## R149 — gate composto sem publicação

Novo `tools/f11-r149-prod-dark-predeploy.ps1`:
1. Verifica branch específica limpa e SHA válido, `wrangler.jsonc` PROD com nome/D1 UUID exatos, CPU 60000, `keep_vars=true`, `workers_dev=false`, `preview_urls=false`, sem flags F11 no Git; confere `F11_PRODUCTION_ROUTES_LOCKED=true` e chamada da trava antes de handlers no entrypoint.
2. Reexecuta localmente 17 testes R148: `node --test web/tests/f11-prod-release-gate.test.mjs tools/f11-r148-prod-readonly-parser.test.mjs`.
3. Executa `node tools/f11d-http-local-check.mjs` (**gates HTTP/D1 locais do F11D com dados fictícios; pode ser demorado**).
4. Executa `npm.cmd --prefix web/ui run check`: TypeScript, testes Vitest e build/budget do frontend.
5. Executa `wrangler deploy --dry-run --config=wrangler.jsonc --outdir=<pasta-privada>`, **compilação local sem upload**, e exige que o bundle contenha `f11_production_release_locked`. Documentação oficial: https://developers.cloudflare.com/workers/wrangler/commands/workers/ .
6. Consulta `wrangler deployments status --name lunaris-licita --json` **somente leitura**, sanitiza com parser validado da R144 e registra UUIDs da(s) versão(ões) ativa(s) e porcentagens **somente** no journal privado `%LOCALAPPDATA%\LunarisLicita\R149\predeploy-*.json`, útil para reversão. Não cola versão/contas/segredos no chat.
7. Grava stdout dos testes e do Wrangler **somente em log privado LOCALAPPDATA**, com marcadores de fase seguros. Não cria ou limpa bancos, não exporta SQL, não executa cron, não faz deploy nem altera flags.

**Comando de execução no Windows, após sincronizar a branch:**

```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-r149-prod-dark-predeploy.ps1
```

Critérios esperados: `F11_R149_STATIC_PROD_LOCK_PASS`, `F11_R149_F11_UNIT_TESTS_PASS`, `F11_R149_F11D_INTEGRATION_PASS`, `F11_R149_UI_BUILD_AND_TESTS_PASS`, `F11_R149_WRANGLER_DRYRUN_PASS`, `F11_R149_BUNDLED_F11_LOCK_PASS`, `F11_R149_ACTIVE_PROD_VERSION_SAVED_PRIVATE`, `F11_R149_PROD_BACKUP_PENDING`, `F11_R149_NO_REMOTE_WRITE`. **Não dizer PASS sem log Windows.** Em `F11_R149_HALTED` parar; não improvisar `wrangler deploy`.

## Bloqueios para a primeira publicação PROD

- **D1 PROD backup:** antes de qualquer implantação produtiva, exportar e validar backup remoto `lunaris-licita-prod` para pasta privada com SHA256, consistência e plano de recuperação. `wrangler d1 export --remote` pode afetar disponibilidade temporariamente; executar em janela adequada, por autorização específica. Não usar backup anterior da HML (R141/R142) como backup de PROD. Fontes: https://developers.cloudflare.com/d1/wrangler-commands/ ; https://developers.cloudflare.com/d1/reference/time-travel/ .
- **Deploy/rollback:** após gates PASS + backup, preparar comando de deploy explícito para **Worker PROD existente** e comparação de versão/health F1–F9, com URL/identidade exatas e retomada sob evidência. `wrangler deploy` muda 100% do tráfego; se regressão, usar rollback à versão anterior somente após confirmar identidade e preservar D1. Fonte: https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/ .
- **F11 escura:** bloqueio compilado em `web/ui/worker/f11-prod-release-gate.mjs` responde sempre 503 nas rotas F11, **independente de `keep_vars`**. Nenhuma migration M016–M018, BEGIN, NEXT, uploads, flags, Google Drive real ou empresa inativa no primeiro deploy.
- **Importação futura:** etapa posterior exige backup atualizado, migrations aditivas revistas, autenticação Google Access, 486 linhas/93 NEXT reais + 17 PDFs reconciliados, e confirmação de RELEASE. A empresa atual é candidata vazia, mas o sistema **não foi migrado**.

**D1 preservados:** `lunaris-licita-hml`, R142 com cópia de backup HML e D1 H1C vazio criado R146; nenhum Worker LAB novo será criado, nenhum banco será apagado sem autorização.
