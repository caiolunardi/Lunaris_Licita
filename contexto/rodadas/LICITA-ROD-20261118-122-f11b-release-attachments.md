# LICITA-ROD-20261118-122 — F11B: gate local aprovado e reparo do RELEASE

- **ID:** `LICITA-ROD-20261118-122`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PREPARADA`
- **Corte:** `2026-11-18`
- **PRs:** #68 F11B, SHA homologado `5536929a9a60be341abdbd507607b77f4ada1694`; reparo operacional em branch separada `fix/f11b-release-audit-20261118`, PR empilhado sobre #68.

## Evidência local recebida em 18/11/2026

Operador rodou `node tools/f11-batches-check.mjs` após `git pull --ff-only`. Confirma:
- **F11_BATCHES_LOCAL_SCOPED_GATES_PASS** e **F11_LOCAL_SCOPED_GATES_PASS** no SHA `5536929`;
- typecheck inicial e após testes aprovados; 4/4 M017 Miniflare; 25/25 Node; 4/4 F11 D1 original; 3/3 M015 financeiro; 4/4 F1 IAM; 110/110 Vitest, 24 arquivos; Worker/client build e `F0_BUDGET_PASS`;
- Context delta base 245 erros, HEAD 244 erros, **0 novos**; Context global permanece não aprovado por dívida histórica de 244 avisos;
- `DEP0190` é warning de processo com `shell:true`, não falha no gate.
- Nenhum teste validou o tempo CPU Free na Cloudflare; nenhum anexo foi transferido.

## Problema de liberação identificado após homologação

`verifyImport(db,company,plan)` em `web/ui/worker/f11-legacy-import.mjs` contava `legado_anexos_pendentes` com `estado='PENDENTE'`; entretanto a API F11B exigia `estado='VERIFICADO'` + `documento_versao_id` para liberar empresa. Ao concluir cópia de qualquer anexo, `verifyImport` passava de `true` para `false` e a empresa não poderia ser liberada, mesmo com tudo íntegro.

**Correção candidata (não executada no Windows no novo SHA):**
1. `verifyImport` concilia **quantidade total** de referências de anexos importadas, independentemente do estado posterior. Não confunde contagem histórica com estado do workflow.
2. Em `legacy-import-release.mjs`, nova conferência específica de RELEASE exige para cada anexo: `VERIFICADO`, versão tipada, `estado_integridade='VERIFICADO'`, SHA e tamanho conhecidos, localização verificada em R2 ou Drive, hash e tamanho coincidentes. Não basta marcar a referência `VERIFICADO` ou registrar somente URL externa.
3. Teste Miniflare adicional verifica que `verifyImport` permanece verdadeiro após atualização para `VERIFICADO`, e que a liberação é bloqueada até haver localização com hash/tamanho coincidentes; somente então a transação libera job, lote e empresa e preserva as FKs.
4. A localização usada no teste é **fictícia**, criada no D1 local: não comprova bytes efetivos no R2/Drive. Uma etapa futura precisa baixar/verificar os bytes, gravar hash/tamanho auditáveis, e confrontar amostras.

## Bloqueios mantidos

- **NÃO** fazer deploy, merge, alteração de flags Cloudflare, migração M017 remota, importação real ou alterações em Google Sheets/Drive.
- Ainda falta CPU Free/Workerd NEXT (plano recalculado 89 vezes), ensaio de API com JWT Access assinado, integração real de anexos e política de pagamentos ambíguos `paymentsReview>0`.
- Testar `node tools/f11-batches-check.mjs` na branch de reparo após pull, exigir novo `F11_BATCHES_LOCAL_SCOPED_GATES_PASS`; depois submeter revisão independente e estratégia de corte controlado com backup.
