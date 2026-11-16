# LICITA-ROD-20261116-082 — F4: precificação e rentabilidade por item

- Data: 2026-11-16 (America/Sao_Paulo).
- Repositório canônico: `caiolunardi/Lunaris_Licita`, branch `main`.
- SHA do último commit de código/contrato funcional antes dos registros de continuidade: `dacc0cf54feafc27eac2e647c3ccd8e70be15d9c`.
- Estado: **IMPLEMENTAÇÃO INCORPORADA NA MAIN; TESTES FUNCIONAIS PASSARAM; CORREÇÃO TS NA MAIN; DEPLOY PROD AUTORIZADO, BUILD PENDENTE**.
- Ambiente remoto: **nenhum deploy, migration ou comando D1 remoto executado nesta rodada até o registro desta autorização**.

## Objetivo retomado

O responsável pediu que custo de aquisição, tributos e demais encargos fossem informados dentro do contexto da licitação, para analisar se o preço de cada item é economicamente viável. A F9 já tinha calculadora/cotações, mas sem fluxo integrado à ficha do item F4.

## Decisão técnica

Reutilizar o motor compartilhado `web/ui/worker/f9-price-math.mjs` e a tabela `cotacoes_precos`, cujo DDL 0001 já possui `licitacao_id`, `item_licitacao_id`, snapshots JSON, versão da fórmula, campos de custo/preço/lucro, vínculo de origem e triggers append-only. **Nenhuma migration ou tabela paralela é necessária.**

A fórmula v1 do F9 (`saleFeeBps` agregado) permanece com seu comportamento histórico. A fórmula v2 usada pelo F4 recebe separadamente:
- custo unitário de aquisição;
- despesas extras totais (frete, seguro, embalagem e outros);
- tributos não recuperáveis da compra (valor total em centavos);
- tributos estimados sobre a venda (`taxBps`) e comissões/outras taxas (`otherFeeBps`);
- margem-alvo;
- preço de proposta/venda unitário opcional.

As taxas são informadas pelo operador em basis points (100 = 1,00%). Não há motor fiscal nem alíquotas presumidas; o sistema orienta confirmar a alíquota efetiva com a contabilidade, considerando regime, produto/serviço e UF. Tributos e demais taxas são arredondados separadamente para cima. O preço mínimo só é aceito depois de provar a margem-alvo após arredondamentos.

## Implementação incorporada

### Worker/API F4

Novo endpoint:
- `GET /api/v1/companies/:companyId/licitacoes/:licitacaoId/items/:itemId/pricing` — lista até 50 snapshots mais recentes do item e sinaliza `hasMore`.
- `POST .../pricing` — valida payload estrito, recalcula no Worker, grava snapshot `PRECIFICACAO_ITEM_F4` em `cotacoes_precos`, vinculado ao tenant, licitação e item.

Segurança e integridade:
- autenticação Access + sessão ativa + papel;
- ACL negativa de `LICITACAO`, `LICITACAO_ITEM` e `COTACAO`;
- verificação da relação item↔licitação e tenant;
- idempotência por `intentId` e hash;
- D1.batch atômico com cotação, operação/journal e evento de auditoria;
- registro append-only, sem UPDATE/DELETE;
- nenhum empenho, compra, título, nota fiscal, recebível ou saldo criado.

### Frontend F4

- Cada item nativo tem ação **Precificar**.
- A tela usa quantidade ganha e preço final como valores iniciais quando o item já foi marcado GANHO; nos demais casos, usa quantidade prevista e preço de proposta.
- Formulário com custo unitário, despesas extras totais, tributos não recuperáveis da compra, tributos estimados sobre a venda, comissões/taxas, margem-alvo, preço unitário, fornecedor e referência do orçamento.
- Resultado exibe custo total, preço mínimo, preço considerado, receita, tributos, taxas, lucro estimado, margem e markup.
- Cada salvamento cria novo snapshot no histórico do item; nunca altera o resultado GANHO/PERDIDO ou o preço real do processo.
- Requisições de histórico cancelam chamadas obsoletas; layout responsivo incluído.
- A experiência demonstrativa salva apenas no estado da sessão, sem API ou persistência.

### Testes/documentação acrescentados

- `web/integration/f9-price-math.test.mjs`: cobertura da fórmula v2 e preservação da v1.
- `web/integration/f4-miniflare.test.mjs`: 20 cenários; incluídos vínculo de cotação, tenant, ACL COTACAO, idempotência, journal/auditoria, append-only e ausência de lançamentos financeiros.
- `web/ui/src/tenders/pricing.test.ts`: parser e cálculo da UI.
- `web/ui/tests/e2e/f4.spec.ts`: fluxo de precificação adicionado aos três tamanhos 390/768/1280.
- Contrato F4, ADR F4, ADR F9, matriz de testes e workflow atualizados.

## Provas locais executadas pelo operador (16/11/2026)

- `npm --prefix web/ui test`: **62/62 PASS**, 15 arquivos.
- `node --test web/integration/f9-price-math.test.mjs web/integration/f4-miniflare.test.mjs`: **29/29 PASS** (20 F4/Miniflare + 9 matemática F9/F4).
- `npm run build:visual`: falhou em dois TS2367 nas linhas 616 e 621 de `TenderPage.tsx`. O bloco genérico já usa `formScreen && screen !== "pricing"`; portanto os ramos `screen === "pricing"` do título e do botão eram inalcançáveis. Correção removida e commitada na main em `beaf0d3ee1c75e62413e133a980dfef39420145e`. **Ainda falta repetir build após puxar a correção.**
- Playwright: os 3 casos 390/768/1280 não chegaram a executar porque falta `chromium_headless_shell-1254`. Não é falha de teste funcional. Instalar navegador com `cd web/ui; npx playwright install chromium` e repetir.
- Nenhum deploy, migration ou comando D1 remoto foi executado.

## Autorização de publicação incremental (16/11/2026)

O responsável autorizou explicitamente publicar a F4 na produção `https://licita.lunaris.dev.br`. A `main` atual em `17b7fae` contém a correção dos dois TS2367 em `TenderPage.tsx` (commit `beaf0d3`) e quatro commits à frente do clone registrado em `5679af5`; a comparação confirma que nenhum desses quatro commits altera o lockfile local. **Antes de publicar:** sincronizar `main` e executar `npm run build:visual`; somente com build PASS executar `npm run deploy` na raiz. O deploy deve usar `wrangler.jsonc` raiz, Worker `lunaris-licita` e D1 `lunaris-licita-prod`. Não aplicar migrations, bootstrap, SQL remoto, importação de legado ou mudanças de secrets/bindings. A inspeção visual será manual no navegador real após deploy. Playwright/Chromium 390/768/1280 fica pendente para homologação consolidada; não declarar E2E aprovado. O assistente não dispõe de uma sessão Wrangler/Cloudflare autenticada para executar o comando no computador do operador; o comando de publicação precisa ser executado no PowerShell local.

## Próximos passos

1. `git pull --ff-only` para obter a correção `beaf0d3`.
2. `npm run build:visual` e confirmar TypeScript/Vite/bundle PASS.
3. `cd web/ui; npx playwright install chromium`; depois voltar à raiz e executar `npm --prefix web/ui run test:e2e -- --project=chromium --grep "F4 licitações"`.
4. Conferir `git status -sb` e preservar/revisar o `web/ui/package-lock.json` regenerado localmente; não descartar a alteração.
5. Após build e E2E passarem, fazer prova visual local/HML da tela F4 com item sintético; **não usar a licitação real de produção para ensaio de custos fictícios**.
6. Só depois avaliar deploy, mediante autorização explícita. Retomar F5–F10; R7 E5 funcional, E6 auditoria independente e migração do legado permanecem reservados para o final.
