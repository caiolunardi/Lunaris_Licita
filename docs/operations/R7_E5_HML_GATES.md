# E5 — Runbook de homologação, sem operações externas da E5 executadas

Estado atual: PREPARADA LOCAL / HOMOLOGAÇÃO EXTERNA BLOQUEADA. Todos os passos seguintes dependem de autorização humana específica; nenhum foi executado em provedores reais nesta etapa.

## 1. Diagnóstico do Cloudflare Workers Builds

No painel Cloudflare, abrir Workers & Pages > lunaris-licita > Builds / Settings > Build. Conferir o build 37075e30-67b7-479f-9387-7653c585feed e registrar **mensagem de erro literal, comando, etapa, branch, SHA e horário**. O check GitHub só registra FAILURE e URL, não o motivo.

Em Settings > Build > Branch control, verificar se a produção aponta para main e se Preview Builds / builds de outras branches estão ativos. Não confundir a desativação de preview_urls no Wrangler com a configuração de builds de preview. Não alterar comandos/builds sem aprovação; não tentar corrigir às cegas.

Referência: https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/ .

## 2. Bundle offline já validado

GitHub Actions 42415890124 (SUCCESS) executou checks Node/SQLite/Workerd, migrations D1 local, guardas estáticas e Wrangler deploy --dry-run com configuração sintética. O arquivo tests/wrangler-e5-dryrun.jsonc tem nome de candidato distinto, UUID D1 de zeros e bucket inexistente; nunca copiá-lo para produção ou executá-lo sem --dry-run.

## 3. Homologação Cloudflare separada

Depois de autorização: separar hostname, Worker e bindings HML; validar o banco lunaris-licita-hml vazio por prova independente; preparar D1 e R2 HML isolados, backups do estado inicial, plano de rollback e testes com dados estritamente fictícios. Proteger hostname e todas as rotas pelo Cloudflare Access com allow-list por e-mail exata, sem bypass, PIN alternativo ou URL de preview desprotegida. Testar JWT assinado e revogado, emissor/audience, tenants, ações sensíveis e concorrência.

## 4. OAuth de Drive NÃO é o login do Cloudflare

Para transferência para Drive é preciso consentimento próprio com scope Drive mínimo (preferencialmente drive.file), acesso offline e refresh token. O refresh token é liberado no fluxo de consentimento apropriado e pode exigir nova autorização; não inventar nem reutilizar o token do IdP Cloudflare como permissão de Drive.

Nomes esperados para futuro ambiente HML: DRIVE_OAUTH_CLIENT_ID, DRIVE_OAUTH_CLIENT_SECRET, DRIVE_OAUTH_REFRESH_TOKEN, DRIVE_ARCHIVE_FOLDER_ID, ACCESS_TEAM_DOMAIN, ACCESS_AUD, APP_ORIGIN. Variáveis secretas devem ser protegidas como secrets e nunca versionadas. Atenção: Cloudflare documenta que wrangler secret put pode criar versão e implantar imediatamente; não executar este comando agora.

Referências: https://developers.google.com/identity/protocols/oauth2/web-server e https://developers.cloudflare.com/workers/configuration/secrets/.

## 5. Backup verdadeiramente independente

Definir provedor/conta/domínio de falha distintos de Google Drive e Cloudflare e comprovar isolamento operacional, controle de acesso, política de retenção, custo e restauração. Contrato E4: BACKUP_ARCHIVE_ORIGIN, BACKUP_ARCHIVE_TOKEN, BACKUP_FAILURE_DOMAIN e HTTPS PUT/GET /v1/objects/{empresa}/{versao}/{sha}. Testar corrupção, indisponibilidade, falha parcial, retomada supervisionada e comparação SHA/tamanho.

## 6. Gate E6 e migração final

Antes do aceite E6: logs Workers Builds diagnosticados e build aplicável verde; HML real testado; D1/R2/Access e Drive+backup verificados em condições reais com dados sintéticos; restore efetivo; eventos e plano de rollback registrados por SHA. Não apagar R2. Não migrar legado enquanto app novo não estiver completo e homologado. READY_PARA_D1_REMOTO=NO até novo mandato específico.

## 7. D1 HML — desdobramento de inventário (07/11)

Novo [runbook específico D1](R7_E5_D1_HML_PREPARACAO.md), ferramenta `node tools/d1-hml-preflight.mjs` e regressões com drift/erro/objeto inesperado. Em tela fornecida pelo responsável, Preview Builds foram desativados e produção permaneceu na branch main com `npx wrangler deploy`; log histórico de preview identificou bloco `previews` ausente (não é erro do schema). O estado remoto `lunaris-licita-hml` continua pendente de leitura atual. Consultar somente metadata e validar backup/bookmark antes de solicitar autorização para executar migrations remotas; CI e Worker público continuam sem bindings reais.

## Atualização vigente — esquema D1 HML 13/13 pronto, E5 externa PENDENTE (07/11/2026)

O operador apresentou captura de `SUCESSO | 0013 | 49 tabelas | FK OK | quick_check OK` no `lunaris-licita-hml`, encerrando **0001–0013**. Não executar novamente `--apply`, `wrangler d1 execute --remote --file`, reset ou seed com dados reais. O estado pós-check veio do próprio executor, documentado por screenshot; ainda não é uma auditoria externa do banco.

**Primeiro passo executável de E5 agora:** no painel Cloudflare, examinar somente em leitura o histórico de **Workers Builds** e obter **mensagem de erro integral, branch, SHA, comando, status e horário**. Não mudar branches, preview, bindings, variables, tokens ou políticas sem diagnóstico e autorização específica. A branch `main` e o Worker público devem ficar intocados. Depois, em fase separada e aprovada, preparar **Worker/hostname HML próprio**, Access sem bypass, bindings D1 HML e R2 HML isolados, OAuth Drive independente do Access e provedor de backup realmente independente, seguidos por teste de gravação/leitura/restore de **dados exclusivamente sintéticos** e evidências de revogação/concorrência/rollback. Nenhuma credencial nem dado real deve ser colado em chat/commit.

**E5 não está concluída; E6 ainda bloqueada.** `READY_PARA_D1_REMOTO=NO` continua valendo para release/produção; `0 APROVADO_E2E` externos. As seções originais abaixo preservam o planejamento histórico anterior às migrations HML.


## Diagnóstico do log de preview (07/11/2026) — erro identificado

Log enviado pelo operador para o build `37075e30-67b7-479f-9387-7653c585feed`: `bun install` instalou 35 pacotes, executou `npx wrangler preview` (21:14:05Z) e encerrou às 21:14:13Z por **ausência de `previews` em `wrangler.jsonc`**. GitHub associou esse build ao SHA `c22fb7f...`; o próprio log não mostra branch/SHA. É erro de execução de Preview, **não falha de SQL ou do D1**, nem evidência de falha do deploy de produção.

No projeto a configuração versionada deliberadamente tem `workers_dev:false` e `preview_urls:false`, mas **isso não altera por si só a opção Cloudflare > Settings > Build > Branch control > Enable Preview Builds**. A captura anterior já indicava Preview Builds desligado; conferir **estado atual** por nova leitura no dashboard, produção=`main`, comando produtivo `npx wrangler deploy` e build mais recente (sem clicar em Retry/Deploy). Referências: https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/ e https://developers.cloudflare.com/workers/previews/configuration/ . **Não adicionar `previews: {}`, não ativar Preview Builds e não alterar Workers Builds por inferência.** Se Preview Builds continuar desligado e o erro for de um build anterior, o diagnóstico fica resolvido e não exige correção de código. Em seguida, E5 avança ao planejamento isolado de Worker/hostname HML e R2, ainda sem publicar, editar bindings ou reutilizar recursos produtivos. Seguem pendentes testes reais E2E, Drive OAuth próprio, backup independente e E6.

## Continuação E5 — candidato Worker HML separado, somente offline

Foi criada configuração `wrangler.hml.jsonc` com Worker `lunaris-licita-hml`, D1 UUID fictício e R2 não provisionado; entrypoint devolve 503 sem conectar serviços; CI inclui testes adversariais e `--dry-run`, sem deploy. **Nenhuma alteração foi feita nas configurações Cloudflare, domínio, secrets ou bindings reais.** Procedimento e critérios em [R7_E5_HML_WORKER_OFFLINE.md](R7_E5_HML_WORKER_OFFLINE.md). Após CI verde, próximo trabalho é preparar provisionamento **separado** do Worker HML e R2 HML, com proteção Access antes de qualquer rota pública; isso requer uma autorização operacional própria. Não repetir migrations, não integrar PR na main nem adicionar previews.

## Primeiro provisionamento externo E5 — R2 privado, sem Worker

A operação inicial aprovada foi documentada em [R7_E5_R2_HML_PROVISIONAMENTO.md](R7_E5_R2_HML_PROVISIONAMENTO.md). **Nome proposto** `lunaris-licita-hml-anexos`; nenhum recurso foi criado diretamente por este agente por falta de acesso administrativo Cloudflare. O operador cria no painel e comprova o bucket **privado**, sem `r2.dev`, domínio, token ou dados reais. Se houver exigência de contratação/cobrança, interromper e revisar. Não alterar o R2 placeholder da config HML nem conectar o D1 HML ao Worker produtivo. Só depois da evidência R2 passar aos gates de Access/hostname/Worker HML.


## Evidência posterior — bucket criado pelo operador (07/11/2026)

A captura da aba **Settings** confirma o nome `lunaris-licita-hml-anexos`, **nenhum custom domain atribuído** e **Public Development URL disabled**. Portanto o gate de existência + ausência de exposição pública direta foi **comprovado visualmente**. Não há prova independente da quantidade de objetos, classe/placement, permissões ou custo; não presumir esses itens. **Não habilitar Enable**. O próximo passo é [Access de HML antes do Worker](R7_E5_ACCESS_HML_PREPARACAO.md), sem tocar em produção/legado ou modificar os placeholders de `wrangler.hml.jsonc`.
