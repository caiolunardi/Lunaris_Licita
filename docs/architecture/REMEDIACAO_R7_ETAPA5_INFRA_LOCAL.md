# R7 — Etapa 5 de 6: preparação de infraestrutura e bloqueios externos

Data: 07/11/2026. Rodada: LICITA-ROD-20261107-020. PR: [#19](https://github.com/caiolunardi/Lunaris_Licita/pull/19), draft, baseada na R6.

## Veredito

**E5 local preparada e testada; homologação externa BLOQUEADA.** A etapa 5 ainda não está encerrada em ambiente real e a E6 final não está autorizada por este resultado. [GitHub Actions 42415890124](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42415890124) = SUCCESS no SHA 7b72ebb029e62e2d029d1e8ba4f464a1d926dd4e. O checkpoint documental posterior deverá ter CI própria.

A PR #19 permanece draft; não houve merge, deploy, secrets reais, DNS/Access, D1 HML/PROD, R2/Drive/backup, planilhas ou Apps Script reais alterados. O Worker publicado continua bootstrap, sem bindings D1/R2. **READY_PARA_D1_REMOTO=NO e zero contratos APROVADO_E2E.**

## Implementação local

1. OAuth do Drive em web/src/r7/drive-oauth-e5.mjs: refresh token offline próprio, separado do Google usado como provedor de login no Cloudflare Access. Chamada HTTPS POST a oauth2.googleapis.com/token; valida access_token, Bearer, expiração e escopo Drive; sem log de credenciais ou retry automático em erro. OAuth do login NÃO autoriza operações no Drive automaticamente.
2. Preflight em web/src/r7/runtime-e5.mjs: valida estrutura das bindings D1/R2, emissor/audiência Access, origem HTTPS, pasta do Drive, segredo distinto de backup e provedor HTTPS independente. Retorna sempre externalEvidenceVerified=false e readyForRemoteD1=false, pois configuração não comprova funcionamento externo.
3. Composição E5 de adaptadores Drive/backup a partir de token recém-renovado e credenciais separadas; apenas testes injetando respostas sintéticas, sem conexão com contas reais.
4. Configuração tests/wrangler-e5-dryrun.jsonc com D1 UUID zerado e bucket fictício, distinta da configuração publicada. Entrypoint web/src/r7/e5-bundle-probe.mjs sempre devolve HTTP 503. O script tools/check-e5-static.mjs confirma que bootstrap, Wrangler principal e proteção contra secrets permanecem intactos.
5. CI técnica: 129 testes Node (119 anteriores + 10 E5), 130 HTTP Workerd e 351 SQLite, migrations 0001–0013 somente locais. Wrangler D1 --local verde. **Wrangler deploy --dry-run** compilou bundle candidato (~204 KiB) e encerrou sem publicação, sem token de Cloudflare, sem alterar serviço remoto.

## Bloqueios para homologação

- **Workers Builds Cloudflare:** check independente falha no SHA c22fb7fe1547feb2f99586ac68fcbe03a452789e, embora GitHub Actions do mesmo SHA esteja verde. GitHub informa apenas [build 37075e30](https://dash.cloudflare.com/09ad7e248022291c478341825459526c/workers/services/view/lunaris-licita/production/builds/37075e30-67b7-479f-9387-7653c585feed), sem descrição do erro. **Causa desconhecida; é preciso obter o log no painel Cloudflare.** Verificar Branch control, produção versus preview e comando de builds; não assumir causa.
- **D1/R2 HML:** banco HML relatado anteriormente como vazio, mas UUID, bindings, aplicação de migrations, rollback e isolamento real não revalidados. Nenhuma migração remota foi autorizada ou executada.
- **Google Drive:** falta consentimento OAuth offline para Drive, refresh token/escopo e pasta isolada reais, com testes de upload e read-back. Não reaproveitar automaticamente OAuth do Cloudflare Access.
- **Backup independente:** não há segundo provedor contratado/provisionado nem teste de restauração externa independente. Mock HTTPS não prova independência física.
- **Cloudflare Access:** falta homologar rotas alternativas, JWT/JWKS/rotação/revogação, autorização real por empresa, isolamento de preview e workers.dev, testes E2E com dados inteiramente sintéticos e plano de rollback.
- **E6:** auditoria adversarial independente da pilha só pode receber aceite final após resolver estes bloqueios; parecer preliminar pode ser preparado, não proclamado aprovado.

## Handoff

[Runbook de homologação E5](../operations/R7_E5_HML_GATES.md). Não refazer E1–E4 nem publicar o candidato sintético. Retomar na PR #19 com diagnóstico de Workers Builds e plano de HML sob autorização específica. Política 24 meses + 30 dias segue sem exclusão R2. Migração INTEGRAL de todos os dados e anexos históricos segue obrigatória somente como última fase após aplicativo completo e homologado.
