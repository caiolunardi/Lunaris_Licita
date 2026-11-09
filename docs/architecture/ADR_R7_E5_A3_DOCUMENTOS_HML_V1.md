# ADR — A3.1: documentos F8 em HML sintética, sem deploy

**Corte:** 08/11/2026, America/Sao_Paulo. Base de código: A2 PR #35, SHA 4a4f9d3. Incremento A3.1 **somente candidato; testes ainda não executados**.

## Decisões
1. O candidato A3 reusa F8 (arquivos e versões) e A2 (financeiro) em uma nova entrada web/src/hml/a3-candidate.mjs. O Worker HML publicado continua web/src/hml/index.mjs, retornando hml_not_ready/503; os dois manifests Wrangler versionados continuam intactos.
2. O gate web/ui/worker/a3-runtime-gate.mjs exige host HTTPS HML exato, D1 + R2, A1/A2 válidos e três flags A3 explícitas. A2 recebe uma visão do env sem R2, preservando seu próprio isolamento. Produção não aceita o runtime A3.
3. Antes de observar registros, JWT Cloudflare Access, sessão, tenant e papel são verificados. Empresa, registros comerciais, documentos e versões devem ser sintéticos. São recusados LEGADO, destino Drive já registrado e transferências documentais. Não se copiam nem se importam dados reais.
4. POST de arquivo exige Origin exata, X-Lunaris-Synthetic-Only confirmado, intenção a3-test-..., filename TESTE - ..., MIME/Tamanho/SHA-256 válidos. Essa sinalização **não prova** que os bytes estejam isentos de PII; usar apenas PDFs ou arquivos de demonstração totalmente fictícios.
5. O fluxo F8 existente faz R2.put e read-back com SHA/tamanho antes do D1.batch, preserva versões e ACL de donos/ancestrais e não expõe chaves R2. O upload R2 incerto gera necessidade de conciliação; nenhum delete físico automático é permitido.
6. Archive-copy, archive-attempts, Drive OAuth real, backup independente, restore, cron, Gmail e Gemini não são habilitados nesta etapa. A política de 24 meses nunca autoriza remoção física sem provas externas.
7. A3.2 será a integração de Drive e backup independentes, teste de bytes/restauração e falhas parciais. E5 remoto 58/58, E6 independente, IAM em HML e A4 migrador idempotente permanecem condicionantes.

## Provas preparadas, não executadas
- web/tests/r7-e5-a3-gate.test.mjs: gates, URLs/flags, segregação da bucket e payloads de teste.
- web/integration/e5-a3-hml-miniflare.test.mjs: JWT, D1 0001–0013, R2 local, hash, idempotência, segregação e A2 sem R2.
- docs/operations/R7_E5_A3_HML_RUNBOOK_V1.md: comandos Windows, limites e retomada.

**Estado formal:** A3_1_CODIGO=PREPARADO; A3_1_TESTES=NOT_RUN; A3_REMOTE=OPEN; DRIVE_BACKUP=OPEN; A2_CI_COMPLETA=OPEN; R7_E5/E6=OPEN; MIGRACAO_REAL=NO; MAIN/PROD/WORKER_HML_PUBLICADO=INTACTOS.

## Verificação parcial recebida em 09/11/2026

O responsável executou no Windows o check de sintaxe de `a3-candidate.mjs` (sem erro) e os testes de gate `r7-e5-a3-gate.test.mjs` (**5/5 PASS, 0 FAIL**). A bateria de integração Workerd/D1/R2 não foi executada nessa captura. O `verify-context.mjs` inicialmente acusou 11 erros no registro da rodada; o código não foi alterado na correção dos metadados.
