# R157 — Proteção de deploy, exclusão do Worker de laboratório, auditoria da chave Picker, F8 Drive operacional e consolidação

- **ID:** `LICITA-ROD-20261125-157`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`
- **Detalhe operacional do estado:** `F8_OPERACIONAL_DEPLOY_PROTEGIDO_LAB_EXCLUIDO_MAIN_CONSOLIDADA_PICKER_ADEQUADAMENTE_RESTRITA`
- **Branch:** `feat/f11e-docker-migracao-20261124` (a partir de `d0a33b6`; código `a81b6b5` e o commit de contexto desta rodada)

## Mandato

Autorizado pelo gestor (25/11/2026): ativar o F8 Google Drive em produção com a configuração mínima exigida
pelo código (sem ampliar escopo, sem arquivos públicos, sem remigrar os 17 PDFs); excluir somente o Worker
`lunaris-licita-f0-laboratorio` após reconfirmar as condições; auditar as restrições da chave do Drive
Picker só por interface oficial (sem imprimir, rotacionar ou alterar); consolidar a branch na `main` sem
force-push e parando se o merge puder disparar deploy automático não aprovado; implementar a proteção
fail-closed de deploy produtivo antes de qualquer novo deploy. Proibido: nova importação, reabrir F11,
repetir RELEASE, dados históricos, migrations/ledger, criar recursos, excluir outros recursos, HML/R142/H1C,
documentos públicos, permissões, credenciais, Gabi/cron/notificações, registros fictícios em produção.

## Execução por gates (IDs reais e evidências só no diretório privado `%LOCALAPPDATA%\Lunaris\Licita\F11E\r157`)

- **A — R157_PREFLIGHT_PASS:** conta, D1 `lunaris-licita-prod` (UUID conferido), versão ativa `a6c3c1fe`
  100%, `estado --modo encerrado` 17/17, backups R155/R156 e PDFs preservados presentes, workflows do
  GitHub somente `workflow_dispatch`. Inventário inicial somente leitura (`prod-r157.mjs inventario`):
  60 tabelas, 1.765 linhas, 18 migrations (última 0018), empresa ativa, job `LIBERADO`, 486 registros,
  39 títulos, 11 baixas, 17 documentos (17 localizações DRIVE verificadas), 67 operações. Nenhum export novo.
- **B — R157_DEPLOY_GUARD_PASS:** `tools/deploy/prod-deploy.mjs` + `prod-deploy-policy.json`
  (preflight/dry-run/deploy, G1–G12, relatório sanitizado com versão anterior e comando de rollback).
  `web/tests/prod-deploy-guard.test.mjs` 12/12 (10 negativos obrigatórios, todos provando zero chamadas de
  publicação). Execuções reais: recusa `CONFIG_DE_LABORATORIO`, `PREFLIGHT_APROVADO`, `DRY_RUN_APROVADO`
  em `a81b6b5`. Documentado que não impede comandos Wrangler arbitrários
  ([doc](../../docs/operations/DEPLOY_PRODUCAO_PROTEGIDO.md)).
- **C — R157_LAB_WORKER_REMOVED_PASS:** condições iguais às da R156 (1 versão `303a127e`, 0 bindings,
  1 deployment, workers.dev/preview desligados, sem rotas, nenhum service binding de produção apontando
  para ele). Excluído às 22:49 BRT de diretório neutro vazio com `--name` explícito. Depois: laboratório
  404, produção `a6c3c1fe` 100%, domínio 302 Access. **Incidente da R156 resolvido.**
- **D — R157_PICKER_KEY_AUDIT_PASS (ADEQUADAMENTE RESTRITA, complemento pt13u, 26/11 ~00:10 BRT):** o gestor inspecionou pessoalmente o Google Cloud Console (projeto Lunaris Licita) e confirmou por captura de tela, sem fornecer o valor da chave: nome «Lunaris Licita — Google Picker HML»; restrição de aplicativo do tipo Sites (HTTP referrer); API autorizada somente Google Picker API; referenciadores `https://docs.google.com/*`, `https://licita-hml.lunaris.dev.br/*` e `https://licita.lunaris.dev.br/*`. Nada foi impresso, rotacionado ou alterado. Distinção: é uma API key pública de navegador (entregue à UI em `/storage/picker-session`), distinta do OAuth Client ID (público), do OAuth Client Secret e dos tokens (secrets). A leitura F8 dos 17 documentos não depende do Picker (ele só escolhe a pasta). Análise no código (`DriveStoragePanel.tsx`, `f8-drive-storage.mjs`, runbook F8):
  - `https://licita.lunaris.dev.br/*`: **necessário** — a página produtiva carrega o script do Picker e chama `setDeveloperKey`; o Referer da origem do app precisa estar autorizado.
  - `https://docs.google.com/*`: **necessário** — o Google Picker roda em iframe nesse host; o runbook já registra essa exigência, alinhada à documentação do Picker.
  - `https://licita-hml.lunaris.dev.br/*`: **necessário enquanto a mesma chave for compartilhada** — a UI trata explicitamente a origem HML, e os candidatos de configuração HML preveem `DRIVE_PICKER_API_KEY`. O nome da chave («Google Picker HML») indica origem no ambiente de homologação, mas a chave também está ligada ao Worker produtivo.
  Recomendações de endurecimento (não executadas nesta rodada): criar chaves distintas PROD e HML; na chave de produção ficar só `https://licita.lunaris.dev.br/*` e `https://docs.google.com/*`; na de HML, só a origem HML e `docs.google.com`; renomear a chave de produção para não sugerir HML. Rotação ou alteração de restrições exige autorização própria. Métricas de uso não foram inspecionadas.
- **E — R157_F8_DRIVE_OPERATIONAL_PASS:**
  - E1: modo `prod_drive` exige apenas `LICITA_PROD_F8_DRIVE_ENABLED=f8_drive_live` além das vars já
    presentes; caminho R2 (`LICITA_PROD_F8_ENABLED`) continua desligado. A flag vai por `--var` do deploy
    protegido (não versionada em `wrangler.jsonc`; `keep_vars`).
  - E2: metadados F11D compatíveis (`origem_dado=NATIVO`, versões/localizações `VERIFICADO`, vínculo ativo
    de dono único). Nenhuma correção de leitura nem de dados foi necessária.
  - E4 (Docker, sem rede): `f8-drive` 10/10 sobre o Worker produtivo com Drive simulado (listagem, abertura
    com SHA, upload sintético com vínculo, versão, idempotência, formato inválido, SHA divergente,
    inexistente, outra empresa, sem vínculo, somente leitura, token inválido/expirado, Drive 503, bytes
    adulterados 409, zero chamadas de permissão, F11 503, F1–F7 OK); `ensaiar-f8` E1–E10 sobre cópia
    descartável do backup R156 (17/17 listados, detalhes, SHA e tamanho; nenhuma escrita; backup e volume
    intactos); suítes unit 341/341, h1a, f11d 41/41 (typecheck, build, Context), legacy-d1, batches-d1,
    f8-drive, guard 12/12, f11e 18/18, context-delta PASS.
  - E5: deploy protegido `DEPLOY_APROVADO` às 23:11 BRT: `a6c3c1fe` → `a3b035d8` (100%), G12 OK.
  - E6 (produção, somente GET/SELECT): `prod-r157.mjs f8` 15/15 — capabilities `prod_drive` com pasta;
    listagem 17 sem duplicatas = banco; detalhe 17/17 sem links do Google; conteúdo pela rota oficial
    17/17 com SHA-256 e tamanho iguais aos PDFs preservados na R156; respostas `private, no-store` e
    `attachment`; inexistente 404; F11 503; banco inalterado. UI de upload disponível para ADMIN
    (`canWrite` + `writeEnabled`), verificada sem criar documentos.
- **F — R157_MAIN_CONSOLIDATED_PASS (APROVADO no complemento pt12u, 25/11 23:5x BRT):** o primeiro ciclo parou antes do merge porque o Cloudflare Workers Builds (app “Cloudflare Workers and Pages”) estava ativo para a `main`. O gestor confirmou pessoalmente no Dashboard que **“Disable builds” está ativado para a branch `main` do Worker `lunaris-licita`** e autorizou a retomada. Reconfirmação somente leitura: os 16 workflows em `.github/workflows` (idênticos em `main` e na branch) têm apenas `workflow_dispatch` (sem `push`, `pull_request`, `schedule` nem `workflow_run`) e só executam `wrangler deploy --dry-run` com token/conta removidos; 2 workflows legados registrados (`ci.yml`, `f2-visual-preview-temporary.yml`) não existem mais na árvore da `main`; a última execução de Actions foi em 09/11; a única integração de deploy visível nos check runs é o Workers Builds (último build na `main` em 18/11, `adbd583`); webhooks do repositório e a tela do Workers Builds não são legíveis pelas ferramentas autorizadas (confirmação do gestor aceita). Fast-forward `adbd583` → `9d2314a` (HEAD da branch; sem force, sem proteção de branch, 0 commits atrás). Depois do push: nenhum check run do Workers Builds e nenhuma execução de Actions no novo HEAD; versão ativa continua `a3b035d8` a 100% (último deployment = deploy protegido da R157); nenhum deploy novo. Equivalência: `main` difere do commit publicado `a81b6b5` apenas em 8 arquivos de Context/documentação (0 em `web/`, `wrangler.jsonc`, `package*.json`, `migrations/`, `tools/deploy/`); dry-run do bundle de `a81b6b5` e de `main` com a mesma config/flags produz `index.js` idêntico (SHA-256 `9b12f1a3f89c5aea…`, 602.186 bytes); o bundle contém `F11_GATE_MODE="ENCERRADO"` (único), `f11_production_routes_locked` e `f8_drive_live`; guard dry-run em `main` `DRY_RUN_APROVADO` (G1–G11) e a proteção, testes, doc e política estão presentes na `main`. A branch F11E foi preservada.
- **G — R157_OPERATIONAL_CONSOLIDATION_PASS:** smoke autenticado com `--exigir-f8` 38/38 (documentos 17
  pela API), `estado --modo encerrado` 17/17, inventário final idêntico ao inicial (60/60 tabelas com
  impressão digital igual, esquema, estado, documentos e migrations iguais). Volume Docker preservado.

## Resultados

Proteção de deploy IMPLEMENTADA (negativos 10/10, total 12/12); Worker de laboratório EXCLUÍDO; Worker
produtivo PRESERVADO (`a3b035d8`); chave Picker ADEQUADAMENTE RESTRITA; F8 OPERACIONAL (17/17 no app, SHA 17/17);
main CONSOLIDADA (`9d2314a`, fast-forward, sem build nem deploy); registros PRESERVADOS; divergência financeira 0; empresa ATIVA; job
LIBERADO; F11 ENCERRADA; banco Docker PRESERVADO; gates 7/7.

## Limites e pendências

- Workers Builds: manter “Disable builds” na `main`; qualquer reativação exige revisar a proteção de deploy (publicação só por `tools/deploy/prod-deploy.mjs`).
- Chave Picker: classificada ADEQUADAMENTE RESTRITA (evidência humana no Console GCP). Endurecimento recomendado, sem alteração agora: separar chaves PROD/HML e retirar o referenciador HML da chave de produção. Rotação ou mudança de restrições só com autorização própria.
- Homologação humana dos fluxos de escrita (uploads legítimos): R158.
- Rollback de código: `wrangler rollback a6c3c1fe-… --name lunaris-licita` (não reverte o banco; requer
  autorização específica).
