- **ID:** `LICITA-ROD-20261124-148`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`
- **Detalhe operacional do estado:** `ENCERRADA_P0_READONLY`

# R148 — F11: publicar diretamente no Worker existente de produção

**Data:** 24/11/2026  
**Mudança de direção aprovada pelo gestor:** abandonar H1C-P1B/P1C (novo Worker de laboratório) e preparar **deploy direto no Worker produtivo existente** `lunaris-licita` / `licita.lunaris.dev.br`. Não criar outro Worker, não vincular o D1 H1C ao Worker PROD, não usar o D1 R142 e não apagar nenhum banco existente. **Ainda não houve deploy, migration, alteração de flags ou BEGIN** nesta rodada de preparação.

## Realidade confirmada no repositório

- O entrypoint ativo `web/ui/worker/index.mjs` já contém os handlers F11 original, F11B (lotes retomáveis) e F11D (reconciliação documental). Um novo Worker LAB não é necessário para o deploy de código.
- `wrangler.jsonc` define Worker `lunaris-licita`, D1 `lunaris-licita-prod` (UUID conhecido, deve ser checado), domínio via Dashboard, `workers_dev=false`, `preview_urls=false`, `keep_vars=true` e `limits.cpu_ms=60000`. A configuração `keep_vars` exige atenção porque flags existentes no Dashboard não necessariamente constam no Git.
- Rotas F11B só abrem sob origem PROD, JWT Cloudflare Access, empresa e e-mail operador específicos, flags temporárias `LICITA_*`, fingerprint aprovado e outros requisitos. `BEGIN` só permite destino com **zero dados operacionais** e marca empresa **inativa** até reconciliação/release; não lançar numa empresa já utilizada com cadastros.
- Anexos reais: 17 referências históricas e 486 registros no snapshot privado anteriormente auditado; URLs não são bytes/Drive comprovados. Não executar `BEGIN` enquanto não houver caminho demonstrado de reconciliação, Drive real, migrações e aprovação de release.
- M016/M017/M018 existem no Git, mas não existe resultado recente de presença remota em D1 PROD; a R129 documentou **zero das 4 tabelas F11**. Reavaliar primeiro apenas com SELECT, sem supor que a situação não mudou.
- O PR #71 continua **draft**, baseado em `ops/f11c-precutover-20261120` e possui dezenas de arquivos; um deploy direto de branch incorpora esse delta. Antes de publicar, conferir testes, código, bundle, status de versões, backup PROD e plano de reversão. **Não iniciar deploy automaticamente por passar no preflight.**

## Implementação de segurança para deploy escuro diretamente em PROD

1. `web/ui/worker/f11-prod-release-gate.mjs` define `F11_PRODUCTION_ROUTES_LOCKED=true` em **código** (não variável Cloudflare). `f11ProdReleaseGate(request)` retorna HTTP 503 para rotas `legacy-import`, `legacy-import-batch`, `legacy-attachments`, independentemente de `keep_vars`, issuer, company, origin ou método. Os endpoints F1–F9 não sofrem bloqueio desse gate.
2. `web/ui/worker/index.mjs` chama a trava **antes** de `requestEnvironment` e de qualquer handler. O bloqueio dura até uma mudança de código/revisão/novo deploy explicitamente aprovados; não pode ser levantado apenas ligando flags no Dashboard.
3. `web/tests/f11-prod-release-gate.test.mjs`: 7 testes sintéticos de rotas F11 bloqueadas e rotas F1–F9 não abrangidas. Novo teste ainda **não executado no Windows**.
4. `tools/f11-r148-prod-readonly-parser.mjs` e `.test.mjs`: 10 testes sintéticos do parser de resultados D1: identidade PROD/HML, presença das quatro tabelas F11, ocupação agregada do tenant da operadora. Não exibir e-mail, ID da empresa, UUID ou dados da planilha.
5. `tools/f11-r148-prod-dark-release-readonly.ps1`: **único comando a executar agora**, PowerShell 5.1: valida branch/estado limpo, CPU 60000, D1 PROD, flags F11 ausentes no `wrangler.jsonc`, trava F11 compilada; exige 17 testes locais PASS; em seguida faz **somente** `wrangler d1 list --json` e **dois SELECTs remotos** (4 tabelas F11 no `sqlite_master`; ocupação da empresa ligada ao e-mail autorizado em tabelas operacionais existentes). Saída sanitizada: contagem de empresas ativas/ocupadas e total de registros, sem nomes/IDs. **Não faz DDL, DML, export, migração, worker deploy ou envio de dados**.

```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-r148-prod-dark-release-readonly.ps1
```

**Esperados:** `F11_R148_LOCAL_GATES_PASS`, `F11_R148_PROD_DB_IDENTITY_PASS`, `F11_R148_PROD_F11_SCHEMA_READ`, `F11_R148_PROD_OPERATOR_OCCUPANCY`, `F11_R148_PRODUCTION_DARK_DEPLOY_ASSESSMENT_READY`, `F11_R148_NO_REMOTE_WRITE`. Se `HALTED`, enviar somente fase/status para diagnosticar, **não partir para deploy**.

## Caminho de produção sem Worker de laboratório

**P0 — gate leitura e local (agora):** conferir inventário D1 PROD, ausência/presença das quatro tabelas F11, destino operacional e bloqueio de rotas. Estado pendente até Windows retornar.

**P1 — primeira publicação PROD apenas com F11 trancada:** após P0 PASS, revisar PR/código e executar gates atuais de backend/frontend (`node tools/f11d-http-local-check.mjs`, `npm --prefix web/ui run check`/build, syntax e dry-run Wrangler), fazer **backup PROD verificável** e registrar versão atualmente publicada para rollback. Publicar o Worker existente com os mesmos bindings/rotas/vars e CPU 60 s. Não ligar flags, não migrar D1 nem iniciar `BEGIN`. Após publicar, verificar health, login, F1–F9 e F11=503; diante de regressão, reverter versão sem alterar o banco. O dry-run do Wrangler é local e não publica. Fontes: https://developers.cloudflare.com/workers/wrangler/commands/workers/ e https://developers.cloudflare.com/d1/reference/time-travel/ .

**P2 — M016–M018 e PREVIEW em PROD:** exige backup D1 e análise de migrations aditivas, schema diff, dados reais existentes, cron/e-mails e JWT Access. Aplica migrations **somente com autorização específica** e checkpoint de reversibilidade, não como efeito colateral de deploy. PREVIEW somente após explicitamente liberar versão de código da F11 e configurar usuário/empresa corretos; operações devem permanecer sem escrita até confirmação. Nenhum `BEGIN` automático.

**P3 — importação real e liberação:** só no destino vazio autorizado, fingerprint do snapshot privado conferido, 486 registros em 93 NEXT com checkpoints e observabilidade, 17 PDFs efetivamente copiados/validados por SHA, conferência financeira e release com aprovação humana. Fluxo é sobre a PROD; não criar novos recursos para laboratório. Não inferir que CPU 60 s de limite prova throughput real; avaliar telemetria nas primeiras operações controladas e abortar com reconciliação em caso de falha.

## Recursos existentes preservados

- D1 H1C criado em R146 `lunaris-licita-f11-h1c-20261124-84cbed7b`: **não será usado no plano direto**, permanece vazio e preservado até autorização futura para exclusão. NÃO repetir R146-P1A.
- D1 R142 `lunaris-licita-r142-restore-20261123-2566ac5a` contém backup da HML e continua privado/intocado.
- D1 HML e D1 PROD ficam sem alterações nesta R148 de preparo.
- `wrangler.f11-h1c.lab.jsonc` e `web/src/h1c/index.mjs` permanecem históricos e inertes; nenhum Worker LAB será provisionado.

**Veredito desta rodada:** `DIRECT_PROD_DARK_RELEASE_CANDIDATE_NEEDS_WINDOWS_READONLY_PREFLIGHT_AND_PROD_BACKUP`. A preferência por produção direta foi acolhida. Não interpretar esta preferência como autorização para executar migrations, ativar email/flags, importar registros reais ou excluir bancos.

## Fechamento R148-P0 — log Windows aprovado em 24/11/2026

Gestor sincronizou a branch até `e7bebc7` e executou `tools/f11-r148-prod-dark-release-readonly.ps1`. Saídas `F11_R148_LOCAL_GATES_PASS` (17 testes), `PROD_DB_IDENTITY_PASS` (HML distinto), `PROD_F11_SCHEMA_READ` (0/4), `PROD_OPERATOR_OCCUPANCY` (1 empresa da operadora, 1 ativa, 0 ocupadas, 0 registros operacionais nas tabelas consultadas), `MIGRATION_DESTINATION_CANDIDATE`, `PRODUCTION_DARK_DEPLOY_ASSESSMENT_READY` e `NO_REMOTE_WRITE`.

**Veredito R148-P0:** `READ_ONLY_PROD_AUDIT_PASS`, com F11 schema ainda AUSENTE. A empresa é candidata ao destino, não garantia de elegibilidade futura nem confirmação de que todo o PROD esteja vazio. Nenhum Worker, banco, migration, flag, e-mail ou D1 H1C foi modificado por este gate.

**Próximo checkpoint:** [R149 — build, regressões e Wrangler dry-run](LICITA-ROD-20261124-149-f11-prod-dark-predeploy.md), exclusivamente sem deploy; depois backup D1 PROD verificável e aprovação de publicação do Worker PROD com F11 permanentemente em HTTP 503 na primeira release.
