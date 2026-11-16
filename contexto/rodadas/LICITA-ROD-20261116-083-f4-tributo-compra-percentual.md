# LICITA-ROD-20261116-083 — F4: tributo de compra por percentual

- Data: 2026-11-16 (America/Sao_Paulo).
- Repositório canônico: `caiolunardi/Lunaris_Licita`.
- Base: `main` em `568ec672056204792227d2acc518630b6167c2c8`.
- Branch: `fix/f4-tributo-compra-percentual-v3`.
- Commit funcional: `df986126abdd5e86091bba8c7402da0c7b81cde2`.
- PR: [#42 — F4 tributo de compra por percentual](https://github.com/caiolunardi/Lunaris_Licita/pull/42), **DRAFT**, sem merge.
- Estado: **ENTREGA INCREMENTAL PUBLICADA E INSPECIONADA VISUALMENTE EM PRODUÇÃO; ACEITE AUTOMATIZADO E2E PENDENTE**.
- Produção/D1: Worker `lunaris-licita` publicado manualmente pelo responsável na versão `7fe99e7b-b2e1-4dc7-b12e-0db99b898a7f` (100%); bindings para D1 PROD preservados. Não houve migration, bootstrap ou SQL remoto nesta entrega.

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

## Evidências de implantação recebidas e classificação do aceite (16/11/2026)

- **Vitest:** 15 arquivos, 64/64 testes aprovados, zero falhas no commit `63e527c` da PR #42.
- **Node + Workerd/Miniflare:** 32/32 testes aprovados, incluindo V3, compatibilidade V2/V1, snapshot e integridade.
- **Build Windows:** `npm run build:visual` aprovado com TypeScript, Vite e `F0_BUDGET_PASS` após regeneração **local** do lockfile incompleto.
- **Cloudflare:** `npx wrangler deploy --config wrangler.jsonc` no computador de casa; `npx wrangler deployments status --name lunaris-licita` exibiu versão `7fe99e7b-b2e1-4dc7-b12e-0db99b898a7f` ativa a 100%.
- **Prova visual de produção:** formulário exibe tributo de compra `(%)`, prévia R$10.000 × 4% = R$400, rótulo explícito `Resultado da fórmula V3`; com quantidade 4, custo unitário R$2.500, frete R$100, venda unitária R$3.200, tributo sobre venda 5% e margem 10%, resultado R$10.500 de custo, R$3.088,24 mínimo/un e R$1.660 lucro estimado. Capturas fornecidas pelo operador.
- **Limite:** capturas e tests sintéticos não comprovam gravação da análise no D1 PROD, ACL negativa real ou efeitos financeiros completos. Não inserir teste fictício na produção.

## Pendências técnicas mantidas sem reabrir a implementação F4

- Playwright Chromium 390/768/1280 não chegou a executar no primeiro computador por binário `chromium_headless_shell-1254` ausente. Expressão de preço mínimo do teste corrigida neste incremento antes do aceite automatizado; executar em clone com navegador instalado.
- `web/ui/package-lock.json` do repositório está incompleto para `npm ci` em clone limpo. O operador regenerou **localmente** no segundo computador usando `npm --prefix web/ui install --include=optional`, mas o arquivo não foi versionado neste PR. Promover em correção independente, preservando conteúdo local exato, sem inferir integridades ou versões.
- O PR #42 ainda precisa ser integrado à `main` para impedir desvio entre código implantado e repositório; **nenhum novo deploy da `main` antiga**.
- R7 E5/E6 funcional, auditoria adversarial, migração de legado e testes externos ficam no cronograma de homologação final.

## Validação local pendente

Executar no clone Windows após obter a branch:

1. `npm --prefix web/ui test`
2. `node --test web/integration/f9-price-math.test.mjs web/integration/f4-miniflare.test.mjs`
3. `npm run build:visual`
4. Se Chromium estiver instalado: `npm --prefix web/ui run test:e2e -- --project=chromium --grep "F4 licitações"`

O assistente não executou essas suítes neste ambiente; não declarar aprovação até receber os resultados. Se houver falha, corrigir antes do merge.

## Próximo passo

Revisar o PR #42, executar as quatro validações locais e inspecionar a prévia/resultado na F4 com dados sintéticos. A versão operacional foi publicada, e a integração do código à main é autorizada pelo responsável na retomada para F5, mantendo os débitos técnicos identificados.

## Fechamento editorial pós-merge — 16/11/2026

- O registro inicial acima conserva o estado **DRAFT**, sem publicação, no momento de criação da PR; não o interpretar como estado atual.
- PR [#42](https://github.com/caiolunardi/Lunaris_Licita/pull/42) passou a Ready for Review e foi **integrada à main** pelo merge commit `76422dcec8f749cedef5239749ac488521c2ee96`.
- Entrega F4 V3 **encerrada no escopo incremental**: versão produtiva `7fe99e7b-b2e1-4dc7-b12e-0db99b898a7f` confirmada com 100% e prints da fórmula V3; testes anteriores 64 Vitest + 32 Node/Workerd, build/budget aprovado.
- **Débitos remanescentes explicitamente não homologados**: Playwright Chromium 390/768/1280 sobre o HEAD final, lockfile regenerado localmente mas ainda não promovido à main, escrita real de snapshots/ACL adversarial remota. Não executar testes sintéticos no D1 PROD.
- A frente F5 prossegue em branch própria `fix/f5-parent-selector-prod-20261116`; nenhuma necessidade de reabrir F4 para desenvolvê-la.
