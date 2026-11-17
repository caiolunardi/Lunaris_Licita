# LICITA-ROD-20261116-098 — F8, D1/R2: gate de produção controlado e integração funcional preparada

- **ID:** `LICITA-ROD-20261116-098`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PREPARADA`
- **Corte de decisão:** 16/11/2026, America/Sao_Paulo.
- **Branch:** `feat/f8-r2-gate-ativacao-controlada-20261117`.
- **Natureza:** implementação funcional, regressões preparadas e runbook; sem ativar serviços remotos.

## Situação anterior verificada

A F8 já estava implementada em `web/ui/worker/f8-files.mjs`, `f8-version-stream.mjs`, `web/src/r7/document-stream-e4.mjs`, `DocumentsPage.tsx` e `web/integration/f8-miniflare.test.mjs`. Seus fluxos cobrem upload binário (8 MiB máximo), R2 private put/get, hash SHA-256 antes do D1, versões append-only, journal/idempotência/CAS, vínculo ao processo ou título, download com ACL de empresa/owner/ancestrais e avaliação de guarda.

**Bloqueador real:** `a3F8RuntimeMode` só autorizava local/HML sintética e `wrangler.jsonc` PROD **não dispõe do binding R2**. Ainda havia mensagens fixas de "R2 local", mesmo no navegador autenticado. O deploy funcional F6/F7 `1d236fe2` estava confirmado 100% pelo operador na rodada 097, mas não habilitou F8.

## Incremento implementado nesta branch

1. Novo `web/ui/worker/f8-prod-runtime-gate.mjs`: gate **fail-closed** que exige host HTTPS exato, D1+R2, flags F1/F2 e F3–F7, `APP_ORIGIN`, nome declarado do bucket privado PROD e flag `LICITA_PROD_F8_ENABLED` com valores exclusivamente `f8_r2_read_only` ou `f8_r2_write_live`. Bloqueia config HML, JWKS pin, bypass R7, Drive/backup fake e bucket diferente. **Default sem flag ou binding: F8 503.**
2. BFF `f8-files.mjs` mantém A3 local/HML e acrescenta este gate PROD. Novo `GET/HEAD /files/capabilities` exige JWT/sessão/vínculo, responde modo e status conservador de capacidade. Operações POST em `prod_read` dão 503 **sem gravar**; bytes de upload com tamanho conhecido são drenados de forma limitada para evitar reset de stream Workerd. Mesmo em `prod_write`, todas as verificações JWT/ACL, Origin, R2 SHA/read-back, D1 journal/versão e retenção anteriores são preservadas. A operação `archive-copy` é **sempre 503 em PROD**, mesmo com adaptadores de teste injetados. `R2.delete` permanece ausente.
3. UI F8: exige capacidade autenticada `writeEnabled:true` para liberar "Anexar documento"; se F8 estiver inativa/read-only, **não oferece gravação**. Textos de disponibilidade refletem R2 privado, modo somente leitura e serviços Drive/backup desabilitados. **Sem refatoração cosmética**, conforme decisão LUX pós-funcional da rodada 097.
4. Regressões versionadas: `web/tests/f8-prod-runtime-gate.test.mjs`, dois novos cenários na integração `f8-miniflare.test.mjs` (capabilities local e produção **SIMULADA com D1/R2 Miniflare**, inclusive upload/versionamento read/write/ACL/arquivo), `types.test.ts` para contrato da UI e novo `DocumentsPage.test.tsx` com três cenários de fail-closed. Retestar também F6/F7 após novos bindings PROD.
5. **Operação pelo navegador da HML A3:** a interface passa a respeitar a declaração sintética obrigatória `x-lunaris-synthetic-only: confirmed`, prefixo de intenção `a3-test-` e nome `TESTE - ...`. Isso corrige uma incompatibilidade entre o backend HML candidato e a UI, sem permitir uploads reais por engano na homologação. O servidor continua exigindo empresa e bytes totalmente fictícios, e `web/ui/src/documents/DocumentsPage.test.tsx` rejeita nomes de arquivos não sintéticos antes do POST.
6. Runbook `docs/operations/F8_PROD_R2_ACTIVATION_V1.md` com sequência: provas locais → verificar/provisionar bucket exclusivo `lunaris-licita-docs-prod` → PR operacional de binding R2 em `wrangler.jsonc` e flag **read-only** → deploy/smoke autenticado → autorização posterior de **escrita**. A criação do bucket é decisão operacional do gestor, não é feita implicitamente por deploy de código.

## Limites e riscos explicitamente abertos

- **Nenhuma alteração em `wrangler.jsonc`, D1 PROD, bucket R2 real, migrations, contas, Access/secrets, F7 financeiro ou domínio.** Um merge desta branch não habilita F8 automaticamente.
- Os testes do novo HEAD ainda **não foram executados**; não registrar PASS de Node/Vitest/build/Miniflare/Playwright até saída do operador. Resultados anteriores F8/R7 do laboratório e F6/F7 75/37/4 são históricos de outros commits.
- O rótulo de bucket `LICITA_PROD_F8_BUCKET` **não prova a identidade física do binding**: a bucket privada exclusiva deve ser confirmada no painel/config e mantida sem endpoint público.
- Objetivo de **10 GB operacionais** ainda não é quota automática; implementar medição, alerta, política de custos e reação ao limite antes de adoção volumosa.
- Sem antivirus/AV, backup externo independente com restauração comprovada, OAuth Drive, cópia após temporalidade, overlay 30 dias, exclusão R2, importação de anexos LEGADO ou prova E5/E6 independente. Nunca alegar que isso está operante.
- A escrita em produção só pode ser habilitada por liberação humana posterior e com documentos verdadeiros autorizados; ensaios devem ficar local/HML. O usuário já possui compras/fornecedores fictícios na PROD (P244), que não podem justificar novos anexos financeiros reais.
- A norma LUX v1.0 é a fase final de auditoria ampla de frontend; autorização, acessibilidade essencial, integridade e prevenção de perda de dados continuam exigidas agora.

## Gate para PR / promoção

No Windows `D:\Projetos\Lunaris_Licita`, preservar `web/ui/package-lock.json` modificado:

```powershell
git fetch origin
git switch --track origin/feat/f8-r2-gate-ativacao-controlada-20261117
npm --prefix web/ui test
npm --prefix web/ui run build
$env:LICITA_PYTHON = (& py -3 -c "import sys; print(sys.executable)").Trim()
node --test web/tests/f8-prod-runtime-gate.test.mjs web/tests/r7-e5-a3-gate.test.mjs
node --test web/integration/f8-miniflare.test.mjs
node --test web/integration/f6-miniflare.test.mjs web/integration/f7-miniflare.test.mjs
npm --prefix web/ui run test:e2e -- f8.spec.ts
```

Playwright deve ser executado se Chromium estiver disponível; registrar indisponibilidade como pendência, não PASS. Após testes verdes, integrar PR de código; **não alterar bucket/flags/provisionamento sem novo gate**. Retomar pelo runbook F8 para preparar a ativação real.
