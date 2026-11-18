# LICITA-ROD-20261118-113 — Receitas mensais e comprovantes F7R/F7X

**Data:** 18/11/2026. **Status:** código em branch isolada, nenhuma mudança na produção.

## Homologação anterior
- O gestor confirmou end-to-end F8 — pasta `Lunaris DEV` criada no painel Configurações, selecionada automaticamente e visível em seu Drive.
- Necessidade adicional antes de F11: salário, aluguel, receitas recorrentes e eventuais; holerites e evidências em cada competência; comprovantes para despesas e recebimentos.

## Decisões e arquivos
- Receita pessoal não é `contas_receber` comercial com NF/Empenho; preservar modelos F3/F7 anteriores.
- M015 nova: `fluxo_receita_regras`, `fluxo_receita_lancamentos`, `fluxo_receita_eventos`, `financeiro_anexos`, todas com empresa_id e FK composta, append-only de eventos/documentos.
- Worker: `web/ui/worker/f7-independent-income.mjs`, `f7-finance-evidence.mjs`, novo roteamento em index; reuso de ACL da F8.
- Frontend: `IncomePanel.tsx` e `FinancialEvidence.tsx`; integrado a `CashPage.tsx` e `FinancePage.tsx`, CSS responsivo mínimo.
- Resumo F7 considera receitas previstas e confirmadas, com eliminação de duplicidade regra/competência, sem somar previsão ao dinheiro recebido.
- Testes: `web/tests/f7-independent-income.test.mjs`, `web/integration/f7-independent-income-d1.test.mjs` (M001–M015, FK, concorrência, ledger) e `web/ui/src/cash/IncomePanel.test.tsx`, mais regressão F8.
- Script gate único sem rede remota: `node tools/f7-income-evidence-check.mjs`.
- **Proteção:** `LICITA_PROD_INCOME_ENABLED=finance_income_v1` NOT SET in Git; requer migration auditada M015 antes do enable em Cloudflare. Sem tocar em D1 PROD, R2, uploads F8 gerais, F9/Gabi ou importação F11.

## Próximo operador
1. Rodar gates locais na branch e corrigir qualquer falha. Antes de deploy, revisar SQL, idempotência/ACL, registros sintéticos e isolamento.
2. Merge por squash apenas após PASS; D1 backup e migration produtiva M015 em janela controlada, verificação FK/integridade. Nenhuma operação remota executada nesta rodada.
3. Ativar variável finance_income_v1 só após migration e deploy. Testar salário fictício na Lunaris DEV com anexo PDF sintético e confirmar que a empresa real da esposa não o vê.
4. Homologar todos os módulos financeiros e em seguida retomar F11.

[Runbook operacional](../../docs/operations/F7_RECEITAS_RECORRENTES_COMPROVANTES_V1.md).

## Execução local reportada pelo gestor (18/11/2026)
- `node tools/f7-income-evidence-check.mjs` no Windows PowerShell 5.1, Node v24.18.0, checkout do PR #65 em `666b59d`.
- **PASS** preflight PROD OFF, **5/5** testes unitários F7R, **3/3** testes Miniflare/D1 M015, **16/16** testes de regressão F8 (total **24/24** Node).
- `tsc --noEmit` interrompeu o gate com **3 erros exclusivamente de frontend**: `IncomePanel.test.tsx` linha 95–96, mock `vi.fn(async(url:string)=>...)` tipado com um argumento mas verificação consultava `init`; `IncomePanel.tsx` import `CalendarDays` não utilizado.
- **Correções publicadas na branch do PR #65** (commits `1bc229b`, `4a69601`): mock recebe `init?:RequestInit`; import não utilizado removido. Não houve mudança em schema/API/produção por causa dessa correção.
- **Retestar o gate completo**; o usuário ainda **não** reportou PASS de TypeScript, React/Vitest e build após estas correções. **Não promover PR, migrar D1 ou ativar feature flag até PASS.**
