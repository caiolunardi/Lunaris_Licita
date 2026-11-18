# LICITA-ROD-20261118-117 — F11 correção de PK globais entre empresas

- **ID:** `LICITA-ROD-20261118-117`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Corte:** `2026-11-18`


**PR:** #67 (branch `feat/f11-rebase-main-m016-20261118`); **estado:** CORREÇÃO CANDIDATA, SEM EXECUÇÃO NODE/D1 DO NOVO COMMIT.
**Origem:** retorno real do PowerShell Windows 5.1, Node 24.18.0, em 18/11/2026.

## Evidência recebida do gestor (commit anterior)
- `F11_PREFLIGHT_PASS`, 18/18 unitários PASS.
- Miniflare/D1 M001–M016: 3/4 testes PASS. O quarto (470 linhas/1.414 statements) falhou após ~59 s em `R4: REPLACE nao pode substituir historico: SQLITE_CONSTRAINT_TRIGGER`.
- Gate interrompeu após Miniflare: regressões F7R, F1, TypeScript, Vitest/build e contexto NÃO EXECUTADAS naquela tentativa.

## Diagnóstico e correção
O importador original transportava IDs brutos (`o1`, `l1`, etc.) como chaves primárias de tabelas de domínio do D1. Embora as FKs sejam compostas por `empresa_id`, as PKs das tabelas são globais. Na suíte, a primeira empresa já tinha cadastrado `o1` e a segunda reutilizou o mesmo ID; isso é uma explicação técnica consistente com a falha observada. Não há rastreio de instrução individual no log que prove qual INSERT acionou o trigger.

**Remediação F11 v2:** `web/src/r7/legacy-import-plan.mjs` agora gera `f11_<sha256(companyId,aba,idOrigem)>` determinístico e estável entre snapshots, sem compartilhar PK global entre empresas ou abas. Aplica o mesmo mapa a FKs diretas, escopos compostos e auto-FKs; corrige `titulo_baixas.titulo_id` e `migracao_referencias.id_destino`. Mantém `legado_linhas.id_origem`, JSON dos 350 campos, `migracao_referencias.id_origem_estavel` e URLs dos anexos com IDs originais. `id_destino` agora contém a PK efetiva do D1. Versão do mapeamento no lote: `f11-legacy-v2-tenant-ids`.

## Evidência isolada pós-correção, SEM D1
- Ensaio V8 de 21 abas/21 linhas em duas empresas: planos válidos, FKs e pagamentos coerentes, IDs D1 distintos, histórico original preservado, `fingerprint` da fonte igual e `lotId` diferente.
- Ensaio V8 em ambas as empresas com 470 linhas: 1.414 SQL por empresa; 450 notificações cada; 0 issues e 0 IDs de notificações compartilhados.
- Inseridos teste unitário de identidade estável e não-colisão e asserts de integridade cruzada no teste Miniflare de 470 linhas.
- Hash utilizado nesse ensaio isolado é determinístico **simulado**, e não SHA-256 criptográfico; a execução real Node usa `crypto.subtle`.

## Gate obrigatório antes de aprovar PR
`node tools/f11-homologacao-check.mjs` no checkout atualizado da branch. Exigir **19/19 (ou mais) testes Node F11**, **4/4 Miniflare F11**, regressões M015/F7R e F1, UI TypeScript/Vitest/build, contexto e `F11_LOCAL_ALL_GATES_PASS`. Se falhar, manter draft. Mesmo com PASS local, orçamento real Cloudflare e migração operacional exigem avaliação própria. NÃO executar M016 em PROD, merge, deploy, env vars ou importação real nesta rodada.

## Evidência nova do Windows — 18/11/2026

O operador repetiu `node tools/f11-homologacao-check.mjs` no commit `930904c`: **19/19 F11 unitários, 4/4 Miniflare M001–M016 (470 registros), 3/3 M015, 4/4 F1 e 110/110 Vitest**, TypeScript, Vite Worker+Client e `F0_BUDGET_PASS`. O teste de carga durou 59,57 s em Miniflare, não equivalendo à execução em Cloudflare remota. O validador canônico global encerrou com **257 inconsistências documentais**, impedindo o gate final. Estas evidências foram fornecidas pelo responsável no PowerShell e não são prova de execução independente desta sessão.
