# LICITA-ROD-20261116-095 — F7: preparar entrada operacional a partir da F6 existente

- **ID:** `LICITA-ROD-20261116-095`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PREPARADA`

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

Frontend F3/F7 e testes adicionados em branch, com PR próprio. **Sem execução de Vitest, build, Playwright ou Miniflare deste HEAD**, sem deploy, sem D1 PROD, sem migrations e sem alterações de segredos/permissões. O material é preparação real para os testes seguintes, não certificado de produção.
