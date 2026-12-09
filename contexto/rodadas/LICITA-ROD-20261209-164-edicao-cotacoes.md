# R161C — Edição e exclusão de cotações

- **ID:** `LICITA-ROD-20261209-164`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `EM_EXECUCAO`
- **Detalhe operacional do estado:** `R161C_IMPLEMENTED_CI_PENDING`
- **Branch:** `feat/r161c-cotacoes-20261209` (baseline `feb37be`)
- **Autoridade:** gestor autorizou implementação em branch e homologação CI; não autorizou operação produtiva.

## Contrato

As quatro ações são Visualizar, Editar, Histórico e Excluir (sem duplicação). Excluir é lógico e reversível pelo filtro Ver excluídas. A edição recupera os dados da cotação e recalcula no motor oficial v3; versões anteriores podem ser recuperadas na calculadora e salvas como nova revisão. A fórmula e resultados anteriores permanecem intactos.

A tabela original `cotacoes_precos` continua append-only. A M021 cria `cotacao_revisoes`, com snapshots, ação, ator, operação e revisão sequencial; a raiz mantém seu ID e ACL. O estado vigente é derivado da última revisão. A gravação de operação, snapshot e auditoria ocorre no mesmo batch D1. A unicidade e os triggers rejeitam revisões concorrentes, transições inválidas, update, delete e REPLACE de eventos. A entrada é recalculada no servidor.

Decisão conservadora: somente cotações avulsas NATIVO/VALIDADO e sem vínculo a licitação, item, outra cotação ou documento podem ser revisadas/excluídas/restauradas. Cotações vinculadas e legadas continuam consultáveis; não sobrescrever dados comerciais. Isso evita divergência entre snapshots F9 e consumidores do registro original. A evolução dos vínculos requer revisão própria dos contratos. Cotações antigas sem linhas nomeadas recuperam totais conhecidos com aviso; imposto fixo v2 exige percentual explicitamente revisto.

## Evidências de implementação

- `migrations/0021_cotacao_revisoes.sql`
- `web/ui/worker/f9-tools.mjs`
- `web/ui/src/tools/PricingTool.tsx`, `types.ts`, CSS
- `web/integration/f9-miniflare.test.mjs`: fluxo, concorrência, idempotência, proteção de vínculos, isolamento e preservação
- `web/ui/src/tools/types.test.ts`: recuperação v1/v2/v3
- `web/ui/tests/e2e/f9.spec.ts`: editar, cancelar, histórico, excluir, restaurar; navegação por grupos atualizada
- Commits de implementação: `f5c14c2`, `c670ff7`, `1313a91`.

## Homologação

| Gate | Estado |
|---|---|
| Código e migration em branch | Implementados |
| F9 Worker/Miniflare e motor | Pendente CI |
| UI/typecheck/build | Pendente CI |
| Chromium | Pendente CI |
| Regressões gerais e Context | Pendentes |
| Revisão de backup/restore e implantação M021 | Pendente |
| Produção | Inalterada nesta rodada |

Executar manualmente, selecionando a branch da R161C, os workflows [F9](https://github.com/caiolunardi/Lunaris_Licita/actions/workflows/f9-tools.yml) e [F0 UI](https://github.com/caiolunardi/Lunaris_Licita/actions/workflows/f0-ui.yml). Não executar workflows de publicação. Não declarar PASS até conferir os logs. A supervisão não possui acionamento direto de novos workflows neste ambiente.

## Publicação

M021 precisa de preflight, backup verificável, ensaio de restauração e autorização específica antes de aplicação remota. Aplicar migration antes do Worker novo, mantendo o deploy protegido. A versão anterior do Worker não interpreta os snapshots; em rollback, pausar operações de cotações até restabelecer uma versão compatível, sem apagar revisões. O ledger produtivo registrado continua em M020. Não houve merge, deploy ou acesso a dados reais. R162 continua planejada após a regularização e homologação operacional.
