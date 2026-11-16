# LICITA-ROD-20261116-083 — F4: tributo de compra por percentual

- Data: 2026-11-16 (America/Sao_Paulo).
- Repositório canônico: `caiolunardi/Lunaris_Licita`.
- Base: `main` em `568ec672056204792227d2acc518630b6167c2c8`.
- Branch: `fix/f4-tributo-compra-percentual-v3`.
- Commit funcional: `df986126abdd5e86091bba8c7402da0c7b81cde2`.
- PR: [#42 — F4 tributo de compra por percentual](https://github.com/caiolunardi/Lunaris_Licita/pull/42), **DRAFT**, sem merge.
- Estado: **IMPLEMENTAÇÃO PROPOSTA; TESTES LOCAIS PENDENTES; NÃO PUBLICADA**.
- Produção/D1: nenhum deploy, migration, SQL remoto, bootstrap ou alteração de configuração executados.

## Decisão aprovada

Substituir na precificação F4 o campo monetário de tributos não recuperáveis na compra por percentual, com até quatro casas decimais. A alíquota incide somente sobre o valor total da mercadoria:

`baseCostCent = ceil(costUnitCent × quantityMil / 1000)`

`purchaseTaxCent = ceil(baseCostCent × purchaseTaxPpm / 1.000.000)`

- `purchaseTaxPpm`: escala 1.000.000 = 100%; 1 unidade representa 0,0001 ponto percentual.
- Exemplo: 0,1250% = 1.250 unidades.
- Frete, seguro, embalagem e outros custos permanecem em `extraCostCent`, adicionados depois e fora da base percentual.
- O valor calculado em centavos é exibido em reais como prévia e no resultado da análise.
- O arredondamento do tributo para cima evita subestimar o custo por frações de centavo.

## Compatibilidade e integridade

- Fórmula F4 v3 para novas análises.
- O Worker continua aceitando `purchaseTaxCent` fixo como payload legado da fórmula v2; rejeita o envio simultâneo de `purchaseTaxCent` e `purchaseTaxPpm`.
- Snapshots v2 existentes não são alterados, recalculados ou migrados.
- Fórmula v1 legada do F9 permanece inalterada.
- O histórico segue append-only em `cotacoes_precos`, com vínculo ao item/licitação, idempotência, journal, auditoria e ACL.
- Nenhuma migration ou tabela nova é necessária.
- A análise continua estimativa; não cria proposta, empenho, compra, título, nota fiscal, recebível ou saldo.

## Arquivos alterados

- `web/ui/src/tenders/pricing.ts`: parser de quatro casas, conversão e prévia.
- `web/ui/src/tenders/TenderPage.tsx`: campo percentual, prévia em reais e discriminação da alíquota no resultado.
- `web/ui/worker/f9-price-math.mjs`: cálculo v3 com BigInt, preservando v1/v2.
- `web/ui/worker/f4-tenders.mjs`: contrato compatível v2/v3.
- Testes Vitest, Node/Worker D1 sintético e Playwright F4 atualizados.
- ADRs F4/F9, contrato API e matriz de testes atualizados.

## Validação local pendente

Executar no clone Windows após obter a branch:

1. `npm --prefix web/ui test`
2. `node --test web/integration/f9-price-math.test.mjs web/integration/f4-miniflare.test.mjs`
3. `npm run build:visual`
4. Se Chromium estiver instalado: `npm --prefix web/ui run test:e2e -- --project=chromium --grep "F4 licitações"`

O assistente não executou essas suítes neste ambiente; não declarar aprovação até receber os resultados. Se houver falha, corrigir antes do merge.

## Próximo passo

Revisar o PR #42, executar as quatro validações locais e inspecionar a prévia/resultado na F4 com dados sintéticos. Só depois decidir merge e eventual deploy; esta rodada não autoriza publicação em produção.
