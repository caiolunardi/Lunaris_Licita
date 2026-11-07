# E5 — Runbook de homologação, sem operações remotas executadas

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
