# LICITA-ROD-20261116-082 — F4: precificação e rentabilidade por item

- Data: 2026-11-16 (America/Sao_Paulo).
- Repositório canônico: `caiolunardi/Lunaris_Licita`, branch `main`.
- SHA do último commit de código/contrato funcional antes dos registros de continuidade: `5306776e79516b56477ce0a4b6134bd421318f07`.
- Estado: **IMPLEMENTAÇÃO INCORPORADA NA MAIN; TESTES PÓS-IMPLEMENTAÇÃO E DEPLOY PENDENTES**.
- Ambiente remoto: **nenhum deploy, migration ou comando D1 remoto executado nesta rodada**.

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

## Provas ainda não executadas

Os testes anteriores informados pelo responsável (build visual e 57/57 Vitest) foram executados **antes** desta implementação e não validam os arquivos desta rodada. Após o pull, executar:
1. `npm run build:visual`
2. `npm --prefix web/ui test`
3. `node --test web/integration/f9-price-math.test.mjs web/integration/f4-miniflare.test.mjs`
4. `npm --prefix web/ui run test:e2e -- --project=chromium` (se a configuração local do Playwright oferecer o projeto Chromium).

Qualquer falha deve ser corrigida antes de deploy. O F4 continua protegido pelos gates de runtime; não publicar o Worker ou executar D1 remoto até as provas locais passarem e haver autorização explícita.

## Próximos passos

1. Operador sincroniza `main` no clone `D:\Projetos\Lunaris_Licita` e executa as provas acima.
2. Corrigir qualquer erro de TypeScript, Vitest, Workerd/D1 ou Playwright.
3. Conferir e incorporar o `web/ui/package-lock.json` que o operador regenerou localmente para reparar dependências opcionais multiplataforma (ainda não alterado no remoto).
4. Após build e testes, fazer prova visual local/HML da tela F4 com item sintético; **não usar a licitação real de produção para ensaio de custos fictícios**.
5. Retomar homologação F4 e depois F5–F10. R7 E5 funcional, E6 auditoria independente e migração do legado permanecem reservados para o final.
