# R161C — Edição e exclusão de cotações

- **ID:** `LICITA-ROD-20261209-164`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Detalhe operacional do estado:** `R161C_DEPLOY_CONFIRMED_BY_MANAGER_PENDING_OPERATOR_SMOKE`
- **Branch:** `feat/r161c-cotacoes-20261209` (baseline `feb37be`)
- **Autoridade:** gestor autorizou implementação, homologação CI e publicação produtiva em 09/12/2026.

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
| F9 Worker/Miniflare e motor | PASS — 20/20 + 11/11 |
| UI/typecheck/build | PASS — 131/131, TypeScript e build |
| Chromium | F9 4/4 PASS; geral 13/44 (31 falhas preexistentes) |
| Regressões gerais | PASS — 380 unitários, 31 suítes/447 integrações; Context global não revalidado |
| Backup/restore produtivo e M021 | PASS (log gestor) |
| Produção | PUBLICADA (log gestor); smoke autenticado pendente |

Executar manualmente, selecionando a branch da R161C, os workflows [F9](https://github.com/caiolunardi/Lunaris_Licita/actions/workflows/f9-tools.yml) e [F0 UI](https://github.com/caiolunardi/Lunaris_Licita/actions/workflows/f0-ui.yml). Não executar workflows de publicação. Não declarar PASS até conferir os logs. A supervisão não possui acionamento direto de novos workflows neste ambiente.

## Publicação

M021 precisa de preflight, backup verificável, ensaio de restauração e autorização específica antes de aplicação remota. Aplicar migration antes do Worker novo, mantendo o deploy protegido. A versão anterior do Worker não interpreta os snapshots; em rollback, pausar operações de cotações até restabelecer uma versão compatível, sem apagar revisões. O ledger produtivo registrado continua em M020. Não houve merge, deploy ou acesso a dados reais. R162 continua planejada após a regularização e homologação operacional.

## Evidência CI — 09/12/2026 (horário de Brasília)

**09/12/2026 — R161C CI ESPECÍFICA APROVADA, SUÍTE GERAL PARCIAL:** SHA `209b555`: F9 Actions 48435919460, motor 11/11 e integração 20/20; F0 Actions 48435972561, TypeScript/build PASS, Vitest 131/131, todos os quatro testes F9 Chromium PASS (três resoluções e API fechada). Suíte Chromium geral 13/44, 31 falhas; baseline `feb37be` Actions 48435751883: 10/44, 34 falhas; os mesmos 31 casos permanecem, três F9 recuperados, nenhuma nova falha observada. Falhas antigas: navegação/seletores, marca de laboratório e Gabi congelada (incluindo 404 vs 503); não declarar aprovação global. Gate final de isolamento F0 foi pulado após falha E2E. Regressões gerais, Context, backup/restore M021 e autorização produtiva ainda pendentes. Nenhum deploy ou migration remota.

- [F9 R161C](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48435919460), job 148774552621.
- [F0 R161C](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48435972561), job 148774739178.
- [F0 baseline](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48435751883), job 148773978424.

Comparação por identidade de testes: F0/F1/F2–F8 (27 casos) e F10 (4 casos) falham em ambas as execuções; as três falhas F9 por resolução no baseline passaram na R161C. A correção da suíte antiga completa não integra o escopo funcional da R161C e permanece dívida de homologação. O teste F9 Chromium é de demonstração sintética; integração Worker/D1 é local com JWT e M021, não smoke autenticado em produção. Não reclassificar a suíte geral como PASS e não remover testes para ocultar falhas.

## Preparação da publicação — autorização do gestor

Em 09/12/2026 o gestor autorizou a publicação da R161C e confirmou uso da R161B pela operadora. A M021 é nova, não confundir com M001–M020. Identificadas quatro suítes com lista de migrations fixada em 20 e o manifesto HML offline sem o hash M021. Atualizados sem alterar as 20 migrations anteriores. A suíte F9 passa a aplicar a sequência completa e o workflow F9 inclui regressões gerais e ensaio de backup. Aguardam evidências de execução; não houve operação remota.

## CI final, integração e recuperação de build Windows

CI [48450418528](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48450418528), SHA `1304e57`: todos os passos PASS; 380 unitários, 447 testes em 31 suítes de integração, M021 e restauração sintética preservaram as tabelas existentes (62→63 no inventário sintético). F9 já incluído no total de integração; não somar as execuções repetidas. Main integrada por fast-forward ao SHA homologado. Na tentativa de publicação na Oliver em 09/12 (10/12 UTC), o `npm ci` da UI falhou por dependências opcionais multiplataforma ausentes do lockfile. Log termina durante build; nenhuma aplicação remota ou publicação comprovada. Lockfile regenerado pelo gestor em diretório temporário sem scripts: 150→231 entradas (incluindo raiz), 81 opcionais adicionadas, nenhuma entrada anterior removida ou modificada, versões e integridades anteriores intactas. A correção não modifica código funcional nem migrations. Instalação e build Windows ainda precisam confirmar sucesso; ledger remoto e backup restaurável continuam obrigatórios antes da M021. Não repetir se houver dúvida sobre resultado remoto.

## Publicação confirmada — evidência operacional

**09/12/2026 — R161C PUBLICADA (log do gestor, 23:25:53 BRT / 10/12 02:25:53 UTC):** commit produtivo `3d7ff5e7e3506fdb502b99f1872135fd620361a6`; Worker `7d70497a-c2a4-45d9-9dc7-795d0d786016` → `5be9bebe-a756-4503-acc8-c110dc60cc3c`. Deploy protegido G1–G12, G5b e G5c PASS; backup produtivo restaurável, SHA-256 `2ba9531bff8e280ca89f18ff94adacbc65d6e08f4cfc348f1a3bd712f5d640a9`; inventário 62→63 tabelas, dados anteriores preservados pelo script, ledger M001–M021, revisões inicialmente 0. Windows: instalação corrigida, 131/131 testes UI, TypeScript/build/budgets/proveniência PASS; Miniflare local instalado na versão do CI `4.20260730.0`. CI geral `48450418528`: 380 unitários e 447 integrações PASS. E2E F9 4/4; 31 falhas gerais preexistentes continuam pendentes (LUX), Context global não revalidado. Evidência produtiva fornecida pelo gestor, não consultada diretamente nesta sessão. Pendente homologação humana de edição/exclusão/restauração de cotação avulsa; não repetir M021 ou deploy. Próxima rodada funcional R162 conforme pré-requisitos do plano. Gabi congelada.

Correção definitiva do lockfile em `3d7ff5e`; o erro inicial de importação Miniflare foi resolvido instalando a dependência local, sem modificar código funcional. A custódia do backup fica na máquina do gestor, fora do Git. Não anexar dump ou credenciais. Não declarar homologação humana concluída sem confirmação da operadora.
