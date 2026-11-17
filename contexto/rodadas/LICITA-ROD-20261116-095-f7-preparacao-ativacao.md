# LICITA-ROD-20261116-095 — F7: preparar entrada operacional a partir da F6 existente

- **ID:** `LICITA-ROD-20261116-095`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ACEITE_FUNCIONAL_LOCAL_APROVADO; INTEGRAÇÃO_PENDENTE`

## Diagnóstico: a F7 não é módulo vazio

No repositório `main`, a F7 já dispõe de:
- `web/ui/worker/f7-cashflow.mjs`: API D1 `/cash/overview`, `/cash/receivables`, fichas de parcelas, agendamento de vencimento, créditos, estorno e atestados de retenção com JWT/Access, sessão, papel, ACL, CAS/journal/auditoria e limite financeiro R7;
- `web/ui/src/cash/CashPage.tsx`: dashboard, visão conservadora de despesas e entradas, contas a receber, parcelas, vencimento, crédito parcial, retenção atestada e estorno, sem simular integração bancária;
- `web/ui/worker/f7-cashflow-math.mjs`: resumo mensal de títulos, recorrências, recebíveis, créditos reais e riscos de cálculo;
- `web/integration/f7-miniflare.test.mjs`, `web/ui/src/cash/types.test.ts` e `web/ui/tests/e2e/f7.spec.ts`: provas existentes de isolamento, idempotência, competência, saldo, crédito e UX;
- `web/ui/worker/a2-runtime-gate.mjs`: gate para modo local, HML estritamente sintético e PROD com Access/D1/flags exigidos.

O escopo desta PR é **preparar a ativação e homologação funcional**, sem reconstruir Worker, criar migration, duplicar contas a receber ou mudar regras de crédito.

## Correções preparatórias de interface

1. O painel de contas a pagar F3 deixava `A receber: Em construção na F7`, texto obsoleto. Agora indica que as parcelas pertencem à F7 e possui navegação real **Ver parcelas a receber (F7)**; não inventa valor agregado de entrada no resumo F3.
2. O componente `FinancialNotes` da F3 passa a indicar corretamente que o cadastro de parcelas e créditos já existe na F7, mas o saldo do banco é manual e previsão não equivale a depósito.
3. O cabeçalho F7 deixa de anunciar indiscriminadamente `em laboratório` na sessão autenticada e distingue **demonstração / HML / acesso autenticado**, sem afirmar homologação produtiva concluída.
4. Testes React protegem rótulo da sessão de demonstração, rótulo da sessão autenticada e navegação F3 → F7 sem chamadas de escrita.
5. A PR de fechamento F6 (rodada 094) introduz o caminho F6 Notas → F7 A receber, com orientação de que nota interna e conciliação não são crédito bancário.

## Contratos financeiros que não podem ser quebrados

- **F6 nota interna e parcelas** → `contas_receber` → **F7 previsão/agenda**, não caixa disponível. Não criar novo título financeiro duplicado por operação F7.
- `saldo atual` e `reserva` são informados manualmente pelo operador e calculados só na memória da UI. O Worker não recebe nem guarda esses dados.
- Só `recebimentos` ativos autorizados representam crédito informado, com data civil não futura, sem ultrapassar saldo; retenção com atestado não representa depósito. Estorno cria histórico, não devolve dinheiro ao banco.
- Contas a pagar, baixas, recorrências e vencidas anteriores entram uma única vez na projeção conservadora; dívidas sem valor conferido bloqueiam folga fictícia.
- JWT/ACL multiempresa prevalece em consultas, fichas, agregações e mutações; não abrir rotas de fake bypass em PROD.
- **Risco P244:** já existem compras e remessas fictícias da Anagato em D1 PROD. Antes de usar indicadores PROD para gestão real, verificar se outros cadastros fictícios financeiros participam do resumo e estabelecer classificação/saneamento auditável; não mascarar nem apagar por SQL improvisado.

## Plano de ativação F7 (gates)

1. **Provas locais do HEAD F7:** `npm --prefix web/ui test`, `npm --prefix web/ui run build`, `node --test web/integration/f7-miniflare.test.mjs`; após integrar a PR de fechamento F6, rodar F6+F7 juntas. Executar Playwright F7 390/768/1280 quando Chromium estiver disponível.
2. **Contrato F6→F7 no D1 sintético:** criar nota interna com parcelas e conferir que aparece uma vez em `A receber` sem crédito. Informar vencimento versionado, depois simular registro de crédito parcial em data permitida e estorno; os saldos do dashboard devem corresponder aos lançamentos (não ao valor prometido).
3. **ACL/R7/HML:** comprovar contas CONSULTA sem escrita, bloqueios de filhos e agregados, organização multiempresa, replay de intenção, corrida de versão e quantidade monetária. Homologar com entidades exclusivamente `TESTE -` no D1 HML.
4. **UI PROD em leitura:** só após testes e merge/deploy, verificar rotas `/`, `/contas-receber` e `/financeiro` no navegador autenticado, conferindo estados vazios e valores conhecidos. Não gerar depósito/baixa, atestado, estorno ou retenção fictícios no D1 PROD.
5. **Aceite funcional:** separado de R7 E5/E6 independente, de integração bancária, de emissão SEFAZ, de PDF/R2/Drive, de migração do legado e de saneamento P244. Não declarar esses gates concluídos só porque a UI carregou.

## Resultado desta rodada

Frontend F3/F7 e testes adicionados em branch, com PR próprio. **O operador executou integralmente o HEAD reconciliado da PR #48** em 17/11/2026: Vitest 75/75 (18 arquivos), TypeScript/Vite e F0_BUDGET_PASS, F6+F7 Miniflare 37/37, e Chromium Playwright F7 4/4. Sem deploy novo, sem escrita D1 PROD, sem migrations e sem alterações de segredos/permissões. Trata-se de aceite funcional local, não certificado de homologação financeira remota.

## Integração de base F6 para a PR #48 — 17/11/2026

A F6 passou em teste local da branch da PR #47: **72/72 Vitest**, **37/37 integração Workerd/Miniflare (F6 19, F7 18)**, build TypeScript/Vite com **F0_BUDGET_PASS** e **4/4 Playwright F6 Chromium** (390/768/1280 e fail-closed). A PR [#47](https://github.com/caiolunardi/Lunaris_Licita/pull/47) foi integrada à `main` em `8d4eb3e5`. Nenhuma escrita no D1 PROD foi feita.

A branch `feat/f7-preparacao-financeira-20261117` da [PR #48](https://github.com/caiolunardi/Lunaris_Licita/pull/48) foi atualizada por **merge com a main pós-F6**, preservando o histórico Git e reconciliando integralmente os checkpoints das rodadas 094 e 095 em `STATUS.md`, `contexto/CONTINUIDADE.md`, `contexto/PENDENCIAS.md`, `contexto/RODADAS.md` e `START_HERE.md`. O código funcional F6 e o encaminhamento F6→F7 permanecem nessa branch junto das mudanças de frontend F7.

**Importante:** os 72/37/4 testes foram executados na branch da PR #47 e **não atestam o novo HEAD da PR #48**, que incorpora arquivos e testes React F7 novos. Antes de integrar PR #48, executar `npm --prefix web/ui test`, `npm --prefix web/ui run build`, `node --test web/integration/f6-miniflare.test.mjs web/integration/f7-miniflare.test.mjs` e `npm --prefix web/ui run test:e2e -- f7.spec.ts` se o Chromium estiver disponível. Registrar o resultado sem inferir deploy ou aceite de produção.

## Evidência executada no Windows — 17/11/2026 (rodada 095)

O responsável forneceu o log completo do PowerShell no clone `D:\Projetos\Lunaris_Licita`, após `git fetch origin` e `git switch --track origin/feat/f7-preparacao-financeira-20261117`, com `origin/feat/f7-preparacao-financeira-20261117` em `abcd66e` — o HEAD da PR #48 depois de reconciliar F6. `web/ui/package-lock.json` permaneceu `M` localmente e foi preservado.

| Prova | Resultado |
| --- | --- |
| `npm --prefix web/ui test` | **18 arquivos, 75/75 testes PASS**, 0 falhas; inclui 2 novos testes `CashPage.test.tsx` e 1 `FinancePage.test.tsx` |
| `npm --prefix web/ui run build` | **`tsc --noEmit` PASS, Vite Worker/client PASS, `F0_BUDGET_PASS`**; total JS gzip `175320/245760`, CSS gzip `11092/32768` |
| `node --test web/integration/f6-miniflare.test.mjs web/integration/f7-miniflare.test.mjs` | **37/37 PASS** (19 F6, 18 F7), 0 falhas, cancelados ou ignorados |
| `npm --prefix web/ui run test:e2e -- f7.spec.ts` | **4/4 PASS Chromium**, 390/768/1280 px mais contrato fail-closed remoto sem DB/flags |

A suíte F7 confirma, no ambiente sintético: parcelas F6 não geram recebimento duplicado; vencimento e créditos com CAS, intent/journal/auditoria; crédito parcial limitado; retenção somente com atestado verificado; estorno que mantém histórico; projeção conservadora sem dupla contagem; bloqueio de dados financeiros incompletos; isolamento multiempresa e hierarquia de ACL. **Não equivale a operação bancária real, recebimento efetivo ou homologação da F7 no D1 PROD.**

**Conclusão:** PR #48 liberada para merge após esta evidência; deploy e smoke autenticado de leitura F7 ainda pendentes. Nenhum comando D1 remoto, migration, segredo ou alteração financeira produtiva foi executado.
