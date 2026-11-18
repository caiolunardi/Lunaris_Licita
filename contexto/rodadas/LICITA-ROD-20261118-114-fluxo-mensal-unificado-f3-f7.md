# LICITA-ROD-20261118-114 — Fluxo mensal F3 + F7R unificado

**Data:** 18/11/2026. **Situação:** candidato à homologação; branch `feat/fluxo-mensal-unificado-f7r-20261118`, sem merge ou deploy neste momento.

## Base verificada e solicitação

- F8: gestor homologou criação/seleção da pasta Google Drive da Lunaris DEV.
- PR #65 F7R/F7X já integrado na main `a4bb6fd`. Gestor executou **backup D1 PROD**, aplicou **M015 (16 comandos)**, `PRAGMA quick_check = ok` e `foreign_key_check` sem violações, fez build/deploy; habilitou `LICITA_PROD_INCOME_ENABLED=finance_income_v1`.
- Captura de 18/11: cadastro de uma **receita recorrente de salário** persistido e exibido em A receber com previsão do mês na empresa DEV. O **Fluxo mensal F3** mostrava R$ 0,00 de saídas, mas NÃO considerava entradas. O gestor pediu resumo **enxuto, com gráfico didático** de entradas, saídas e quanto sobra, separando projetado/realizado, antes de F11.
- Não versionar capturas, nomes de empregador ou valor pessoal no documento de contexto.

## Implementação candidata (nenhum SQL nem alteração remota)

- `web/ui/src/finance/month-flow.ts`: função pura `unifyMonthFlow` junta F3 `/finance/monthly` e F7 `/cash/overview` sob **mesma empresa e mês**. F3 inclui títulos/regra materializados ou previstos; F7 contém receituários independentes, créditos e pagamentos, sem reconstruir os lançamentos.
- Projeção: entradas = créditos confirmados no mês + previsões de entrada no mês; saídas = F3 compromissos do mês; resultado = diferença. Realizado: créditos confirmados no mês - baixas efetivas no mês. Dinheiro previsto não é saldo em banco.
- Contas em centavos por `BigInt` e fail closed para overflow, mês divergente, falta de contrato ou somatório F3 incorreto. Marcar estimativa parcial com pendências, sem substituir erro com zero.
- `web/ui/src/finance/FlowMonthDashboard.tsx`: 3 cards, toggle Projetado/Realizado, gráfico de barras horizontal com texto, até três pendências de cada lado e atalhos. Sem biblioteca externa. Redução de movimento, contraste e layout responsivo no CSS.
- `web/ui/src/finance/FinancePage.tsx`: ler duas APIs existentes em paralelo e validar contrato, respeitar requestGeneration e abort para trocar mês/empresa; demo apenas com fixtures; não mexe no D1 nem cria endpoint novo.
- Testes em `month-flow.test.ts`, `FlowMonthDashboard.test.tsx`, `FinancePage.test.tsx` (testa fonte falhando, dados não cruzados, salário previsto vs realizado).
- Gate `node tools/f3-unified-monthly-check.mjs` (Node F7R + TS/Vitest/build/budget), sem Cloudflare remoto. **Pendente execução real no Windows.**

## Cuidados e limites

- Não reaplicar M015; não reconfigurar OAuth, secrets, Gmail ou Cloudflare Access.
- Algumas baixas podem corresponder a títulos de outra competência; aparecem no Realizado do mês do pagamento, não na projeção originalmente lançada.
- Saldo de banco, reserva e gastos autorizáveis ficam fora do painel. Top 3 é amostra de próximos itens, não ranking exaustivo.
- Fluxo de homologação após gate: PR e merge; build + deploy; smoke em DEV com receita recorrente em Projetado e confirmada em Realizado; checar separado empresa operadora. F11 permanece pendente.

[Runbook](../../docs/operations/F3_FLUXO_MENSAL_UNIFICADO_F7R_V1.md).

## Resultado verificável dos testes

**GATES HOMOLOGADOS LOCALMENTE (18/11/2026, Windows PowerShell 5.1):** o gestor executou `node tools/f3-unified-monthly-check.mjs` no HEAD `46f6c9d` do PR #66, encerrando com `F3_F7_MONTHLY_ALL_GATES_PASS`. Preflight seguro `F3_F7_MONTH_PREFLIGHT_PASS`; regressão F7R Node **5/5**; TypeScript `tsc --noEmit` PASS; Vitest **24 arquivos/110 testes PASS** (inclui 8 cálculos do mês, 4 testes do painel consolidado e proteção contra troca de tenant); Vite client+Worker PASS; `F0_BUDGET_PASS` (JS inicial gzip 73.198 B/122.880, CSS total gzip 12.578 B/32.768). Avisos benignos: sugestão de otimização de jsdom e DeprecationWarning DEP0190 do shell no Windows; nenhum teste falhou. **Gate local aprovado, homologação real no navegador e deploy ainda pendentes.** 
