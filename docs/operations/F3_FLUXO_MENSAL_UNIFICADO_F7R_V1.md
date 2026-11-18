# Fluxo mensal unificado F3 + F7/F7R — V1 (18/11/2026)

**Estado:** PR candidato; implementação *somente frontend* sobre a main `a4bb6fd`. Não exige migrations, secrets, D1 remoto, R2, reautorização de Google Drive ou novo backend.

## Motivação e objetivo

O gestor homologou a criação de pasta no Drive, a migration M015 e o cadastro de salário recorrente na Lunaris DEV; a regra aparece em **A receber**, mas não aparece em **Financeiro > Fluxo mensal**, pois F3 só consultava compromissos a pagar. Objetivo: um painel conciso para ver entradas, saídas e sobra, em modo projetado e realizado, com três cards, três barras comparativas, próximos itens e atalhos.

## Fonte de dados e isolamento

- **F3:** `GET /api/v1/companies/:empresa/finance/monthly?month=YYYY-MM` (títulos a pagar + regras recorrentes ainda não materializadas, sem duplicar regra e título).
- **F7:** `GET /api/v1/companies/:empresa/cash/overview?month=YYYY-MM` (recebimentos de NFs, créditos confirmados, receitas independentes previstas/confirmadas da M015, baixas e pendências).
- Consultas são apenas GET, com `cache:no-store` e `credentials:same-origin`. O backend mantém Cloudflare Access JWT, sessão R7, escopo da empresa e ACL agregado.
- Se F3 ou F7 falhar, retornar mês distinto ou campos monetários inconsistentes, **não mostrar os números**: erro/empty-state sem fallback silencioso para zero.
- A troca de competência/empresa cancela leituras em andamento e só aplica o par de respostas ao escopo atual.
- A página demo mantém fixtures isoladas, nenhuma chamada a API real.
- O recurso de receitas independentes precisa estar habilitado na Cloudflare (`LICITA_PROD_INCOME_ENABLED=finance_income_v1`), conforme a homologação anterior. Este PR NÃO define essa variável no Git.

## Regras em centavos (projeção versus realização)

| Métrica | Fonte e regra |
| --- | --- |
| Entradas **projetadas** | F7 `receivable.creditedInMonthCent` + `receivable.expectedDueInMonthCent`. A segunda parcela já contém salários, aluguéis, outras receitas independentes e NFs *pendentes* do mês. |
| Saídas **projetadas** | F3 `monthly.totalConhecidoCent`, que soma títulos da competência (inclusive já pagos) e previsões de recorrências ainda não materializadas, sem duplicar título e regra. |
| Sobra **projetada** | Entradas projetadas − saídas projetadas. **Não é saldo em conta.** |
| Entradas **realizadas** | F7 `receivable.creditedInMonthCent`: somente créditos confirmados no mês; salário ainda em PREVISÃO não entra aqui. |
| Saídas **realizadas** | F7 `payable.paidInMonthCent`: baixas válidas e efetivamente pagas no mês. |
| Resultado **realizado** | Entradas realizadas − saídas realizadas, sem incluir saldo bancário anterior nem reserva. |

- Receitas materializadas e já confirmadas deixam de integrar a soma de valores pendentes no F7, preservando contagem única.
- Não adicionar de novo as receitas F7R por `GET /income`: o F7 `cash/overview` já as inclui após M015/flag; consulta duplicada inflaria entradas.
- Valores são inteiros em centavos, verificados por `BigInt` para operação aritmética, com overflow recusado. Também verificar que total F3 bate exatamente com a soma das linhas F3.
- Entradas vencidas em meses anteriores **não** entram automaticamente no total projetado do mês escolhido; precisam ser tratadas como atrasadas. Baixas/créditos confirmados em um mês contam no mês de sua data efetiva, mesmo se a competência original era outra.
- Se houver itens pendentes de conferência, data desconhecida ou valor inseguro, marcar **Estimativa parcial** e explicar o motivo. Projeção nunca autoriza gasto/compromisso ou registra depósito.

## UX prevista

Na rota **Financeiro > Fluxo mensal**:
1. Seletor de competência e botão **Atualizar** já conhecidos.
2. Botões **Projetado | Realizado**, com estado `aria-pressed`.
3. Cards Entradas, Saídas e Sobra/Déficit, com valores em reais e notas explicativas.
4. Gráfico de barras horizontal, com três rótulos e três valores legíveis em texto; cores, mas não cor exclusiva como canal de informação.
5. Indicadores compactos de créditos e pagamentos confirmados no mês.
6. Até três **próximos lançamentos** a receber e a pagar da lista de pendentes F7 (não representam todos os itens do mês; não chamar de ranking global).
7. Atalhos para receitas/NFs, contas a pagar e recorrências. Sem tabela gigante e sem alterar rotas.
8. Layout responsivo e redução de movimentos respeitada; não altera o conjunto de temas nem a sidebar. LUX integral continua ao final da frente funcional.

## Testes e implantação

- Testes de cálculo `web/ui/src/finance/month-flow.test.ts`: recorrência prevista, confirmada, baixas, saldo negativo, overflow, inconsistência da competência, lacunas e filtros de futuros.
- Testes UI `FlowMonthDashboard.test.tsx` + atualização de `FinancePage.test.tsx`: chamadas GET nas duas fontes da empresa, salário sintético previsto, toggle, falha fechada e demonstração offline.
- Executar **somente no clone**: `node tools/f3-unified-monthly-check.mjs`. Inclui Node F7R regressão, TypeScript, Vitest e build com budget. Esperado: `F3_F7_MONTHLY_ALL_GATES_PASS`.
- **Sem merge/deploy antes dos gates.** Depois do aceite: squash merge na main, `git pull --ff-only origin main`, build, `npx wrangler deploy`, verificar target e cache, confirmar na Lunaris DEV que salário previsto aparece na visão Projetado mas não no Realizado, e verificar isolamento da empresa operacional.
- Sem migração M015 nova; **não reaplicar 0015**. Sem mudança em F9/Gabi nem início de F11 durante a rodada.

## Limitações conscientes

O painel mostra o **fluxo conhecido por competência**, não conciliação bancária; não calcula saldo inicial, depósitos bancários automáticos, reserva ou disponibilidade para gasto. Títulos de competência diferente pagos no mês aparecem no *realizado*, mas não são incorporados à previsão originalmente planejada deste mês. Recebimentos atrasados e pagamentos retroativos podem fazer Realizado superar Projetado; isso é uma diferença legítima dos referenciais, não erro matemático. O F7 fornece uma lista limitada de pendentes para o resumo visual (três exibidos), não um ranking exaustivo de maiores despesas.
