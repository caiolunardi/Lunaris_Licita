# LICITA-ROD-20261120-132 — F11D: primeiro incremento de reconciliação documental

- **ID:** `LICITA-ROD-20261120-132`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Corte:** `2026-11-20`
- **Base:** PR #70 / `e1a08e8ec7bb0262c2288af0f4f90da74b52d44c`
- **Branch:** `feat/f11d-reconciliacao-anexos-20261120`
- **Mudanças:** implementação candidata; **sem evidência de execução Node/Miniflare/Cloudflare neste SHA**.

## Evidência Windows recebida (20/11/2026)

Execução real informada pelo gestor na branch F11D, HEAD `50173f2407553770888c2068a7e312dbcd2e71b2`: `node tools/f11d-local-check.mjs`.

- `F11D Node`: **8/8 PASS** (JWT, flags, owner, PDF inválido, associação D1 em mock).
- `F11B D1`: **5/5 PASS** (BEGIN, autenticação, lotes, FINISH e RELEASE com vínculo correto).
- TypeScript `tsc --noEmit`: **PASS**.
- Build Vite Worker/client: **PASS**; `F0_BUDGET_PASS` (JS inicial 73.227 de 122.880 bytes gzip; JS total 189.209 de 245.760 bytes gzip).
- Verificador de contexto: **FAIL, uma regressão editorial:** `F11_CONTEXT_REGRESSION STATUS.md: uninstantiated template`. A causa foi o rótulo de link em maiúsculas `F11D (texto maiúsculo entre colchetes)` no checkpoint anterior, que a regra canônica trata como placeholder; substituído por rótulo normalizado em commit posterior ao log.
- Portanto, **não afirmar `F11D_LOCAL_SCOPED_GATES_PASS` antes de executar novamente o delta de contexto no novo commit**. Os 245 erros totais são débito histórico (baseline 245) e não significam aprovação global.
- Sem upload real, deploy, flags, migration, BEGIN ou escrita remota. Próxima prova focalizada: `node tools/f11-context-delta-check.mjs` após `git pull --ff-only`, sem necessidade de repetir o D1 e o build que passaram no código funcional idêntico.

## Entrega em código
1. `web/ui/worker/f11-document-reconciliation.mjs`: endpoints opt-in `GET legacy-attachments/list`, `GET /progress`, `POST /upload`; bloqueio de tenant, exigência de `CONFERENCIA`, vínculo ADMIN Cloudflare Access com operador exato, 3 papéis mapeados por `migracao_referencias` do mesmo lote, PDF limitado a 8 MiB e assinatura inicial, SHA-256 do arquivo, reutilização de `driveUpload()` que rele e valida cópia no Drive corporativo, reserva de intent antes do efeito externo, `D1.batch` atômico para documento/versão/localização/ator/vínculo e estado `VERIFICADO`.
2. `web/ui/worker/index.mjs`: roteamento explícito antes de F1-F9. Não altera permissões ordinárias ou desbloqueia empresa.
3. `web/ui/src/tools/F11AttachmentPanel.tsx` e `LegacyMigrationPanel.tsx`: interface de conferência no contexto `CONFERENCIA`, seleção explícita da referência e do PDF, rótulo de negócio + ID de origem, progresso e parada segura em intenção incerta.
4. `web/src/r7/legacy-import-release.mjs`: endurecido para exigir também vínculo tipado do mesmo owner e origem legada, além de SHA/bytes e localização verificada. Regressão acrescentada ao teste `f11-batches-d1.test.mjs`.
5. `web/tests/f11-document-reconciliation.test.mjs`: testes Node candidatos: ACL, flags desativadas, Cross-tenant, assinatura JWT, estado da empresa, MIME/hash e associação D1. `tools/f11d-local-check.mjs`: gate unificado local, sem remotos.

## Limites da entrega — cuidado operacional
- **Evidência local no SHA `50173f2`**: 8/8 Node, 5/5 D1, TypeScript/build/budget PASS. Delta contextual falhou por rótulo de link e requer reteste focalizado; não equivale a homologação remota nem libera deploy.
- O upload usa Drive de empresa já configurada, sob flags F8 e F11 separadas que continuam **AUSENTES na PROD**. O flag novo previsto é `LICITA_PROD_F11_ATTACHMENT_RECONCILE_ENABLED=f11_documents_once`.
- Um intent `PENDENTE` criado antes da cópia externa **bloqueia novas tentativas automaticamente**. `progress` revela intenções indecisas; neste incremento a reconciliação pós-falha externa requer análise manual do Drive, não repetir upload e não executar RELEASE. **Recuperação automática pós-upload externo ainda será desenvolvida/testada antes do cutover**.
- UI de RELEASE continua separada e ainda sem botão; `F11B RELEASE` existe no Worker sob flag específica. Não liberar empresa antes de 17/17, revisões financeiras 0, comprovantes e auditoria.
- Worker Free CPU de ~93 NEXT, JWT HTTP Cloudflare com dados sintéticos, backup/restauração, HML Drive e autorização de cutover ainda PENDENTES. M016/M017 0/4 em D1 PROD. Nenhuma migração/deploy/flag/merge ocorreu.

## Próxima prova local
No Windows com a branch sincronizada e Node/Python já instalados:
```powershell
node tools/f11d-local-check.mjs
```
O gate composto foi executado no SHA `50173f2` e falhou somente na verificação de contexto; após o reparo documental, reexecutar `node tools/f11-context-delta-check.mjs` para fechar a evidência focalizada. Depois ampliar testes de interrupção/recuperação. Sem dados reais na HML.
