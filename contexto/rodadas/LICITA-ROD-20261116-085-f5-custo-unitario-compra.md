# LICITA-ROD-20261116-085 — F5: exigir custo unitário real da compra (sem herdar venda)

- **ID:** `LICITA-ROD-20261116-085`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PREPARADA`


- Data: 16/11/2026, America/Sao_Paulo.
- Repo canônico: `caiolunardi/Lunaris_Licita`.
- Base: `main` em `bd5f363344086bb6814c66b71910f45a37ec90a3`.
- Branch: `fix/f5-custo-compra-explicito-20261116`.
- Estado: **PATCH PREPARADO; BUILD, TESTES, MERGE E DEPLOY PENDENTES**.
- Nenhuma migration, SQL remoto, edição de documentos, Cloudflare, D1 ou Access executada neste patch.

## Evidência e achado financeiro

O operador criou em produção o empenho nº `908080` vinculado à licitação nº `123456789`, seguido de compra nº `534534543` com fornecedor ativo `Anagato Informática`. A interface retornou confirmação R7 para ambos e os exibiu em listagens. A compra, **antes da confirmação**, mostrava `3.200,00` por unidade por herdar o preço unitário do empenho, o qual representa **valor de venda ao órgão**. A análise F4 registrada pelo usuário estimava `2.500,00` por unidade como custo de aquisição. Não há prova do preço efetivamente gravado na compra, nem da quantidade confirmada ou persistência após F5.

Rastreio da origem: `web/ui/worker/f5-commercial.mjs#commitmentAvailable` retorna `empenho_itens.valor_unit_cent`; `web/ui/src/commercial/types.ts#blankLine` preenche `price` a partir de `valor_unit_cent`; `CommercialPage` aplicava o mesmo default para `commitments` e `purchases`. Isso induz o registro do **preço de venda como custo do fornecedor** em compras.

## Decisão e alteração de código

- No formulário **Empenhos**, manter preenchimento inicial do preço unitário da licitação ganhadora (preço comercial de venda).
- No formulário **Compras**, iniciar sempre com **custo unitário em branco**, para exigir o preço real informado ou confirmado pelo fornecedor. Não preencher automaticamente com preço da venda, nem com uma estimativa da F4 (esta pode divergir da cotação efetiva).
- Apresentar cabeçalho e texto explicativo, diferenciando custo de compra de preço do empenho, inclusive no nome acessível do campo.
- Bloquear a submissão enquanto não existir custo unitário informado, usando a validação já existente da UI e do backend R7; não alterar o R7, limites de quantidade, ACL ou a política de append-only.
- Atualizar Vitest para distinguir defaults F5 por tipo e Playwright para exigir custo preenchido antes da compra; E2E executável apenas com Chromium instalado.
- Não recalcular nem alterar documentos históricos, snapshots da F4 ou quantias já confirmadas.

## Evidências de teste pendentes

No clone Windows da branch:

1. `npm --prefix web/ui test`
2. `npm --prefix web/ui run build`
3. `node --test web/integration/f5-miniflare.test.mjs` com Miniflare e `LICITA_PYTHON` configurados, se necessário para regressão.
4. `npm --prefix web/ui run test:e2e -- --project=chromium --grep "F5:"` quando navegador instalado. Não declarar PASS antes da execução.

## Próxima prova produtiva sem nova escrita fictícia

Após integração e deploy aprovado, abrir formulário `Registrar compra` em produção e verificar que preço do fornecedor está vazio e a confirmação exige preenchimento. Antes disso, abrir **ficha da compra nº 534534543**, recarregar a página e conferir valor unitário e quantidades de `compra_itens`; sem confirmação do valor real, não considerar esse documento como custo financeiro confiável. Se houver valor errado, definir retificação auditável/funcional específica; **não executar UPDATE/DELETE manual no D1 PROD**. Se os documentos forem apenas simulação, identificá-los explicitamente como tal, pois a criação em produção não se desfaz automaticamente.

## Limites

Os 86 testes da rodada F5 anterior (65 Vitest + 21 Miniflare) e o deploy `bbf7c839` são evidências do **código anterior** a esta correção. A promoção desta branch requer provas próprias; não usar o sucesso do frontend anterior como teste do novo formulário. A F5 continua em homologação operacional, sem aceite final de escrita/preços/saldos pós-recarga.

## Adendo — clareza dos valores na ficha F5

A interface da ficha passa a identificar o custo unitário e o custo total dos itens da compra como valores pagos ao fornecedor, enquanto o empenho mostra preço unitário de venda e total de venda ao órgão. A suíte Playwright agora verifica a semântica da ficha de compra, além de exigir custo unitário explícito no cadastro. **Alterações estritamente de frontend, sem regravação histórica.** As provas de Vitest, TypeScript/Vite, Miniflare e Chromium no HEAD atualizado continuam pendentes; este adendo não altera os gates anteriores.

## Evidência complementar — ficha F5 e análise F4 apresentadas pelo operador

Capturas do responsável na sessão PROD `Lunaris DEV` exibem a ficha da **compra 534534543**, vinculada ao empenho **908080** e fornecedor **Anagato Informática**, com **4 UN**, **R$ 3.200,00 por unidade** e **total dos itens R$ 12.800,00**, situação CONFIRMADA. Isso comprova os valores retornados pela ficha da compra, mas não comprova por si só um novo `Ctrl+F5` ou o custo efetivamente acordado com o fornecedor. O campo financeiro da compra ainda reflete o preço de venda ao órgão, que foi indevidamente herdado do empenho.

O responsável também mostrou a calculadora F4 do mesmo item com **custo de aquisição preenchido em R$ 2.000,00/unidade**, quantidade 4, **custo estimado R$ 8.000,00**, preço de venda R$ 3.200,00/unidade e lucro estimado R$ 4.800,00, com tributos e adicionais zerados. A captura mostra `Salvar análise no histórico`, mas não comprova que a análise foi salva. **F4 é simulação/snapshot de precificação (tabela `cotacoes_precos`); não é o custo efetivamente registrado em `compra_itens`.** Não afirmar que o preço real de fornecedor é R$ 2.000,00 sem confirmação.

**Lacuna adicional ao patch do PR #44:** a correção de `blankLine` evita novas compras com custo herdado, mas **não retifica esta compra já confirmada**. A ação `PATCH /purchases/:id` atual permite apenas frete, outros custos, condições e datas; não aceita `valor_unit_cent` de `compra_itens`. É necessário fluxo próprio de retificação rastreável com autorização, motivo e valores anterior/novo, idempotência/CAS, journal/auditoria, revisão de vínculos financeiros/expedição e testes adversariais. Não usar UPDATE/DELETE manual no D1 PROD nem sincronização retroativa automática baseada em análise F4.

## Esclarecimento do operador — dados inteiramente fictícios

O responsável esclareceu, após as capturas da compra, que a **Anagato Informática não existe** e que os preços de **R$ 2.000,00 (simulação F4)** e **R$ 3.200,00 (compra F5)** foram usados **exclusivamente para exercitar o sistema**. O empenho 908080 e a compra 534534543 integram esse cenário de ensaio operacional da empresa Lunaris DEV, **não um negócio com fornecedor real**. Não interpretar a diferença R$ 8.000,00 versus R$ 12.800,00 como prejuízo, dívida ou erro a ser acertado com fornecedor.

**Decisão de continuidade:** preservar o registro como evidência técnica do fluxo, sem reprecificar ou retificar esse caso fictício como operação real. A pendência P243 permanece **melhoria geral futura**: retificação auditável de custo para compras genuínas que precisem de correção, sem bloquear a finalização preventiva do PR #44. Para a F6, nunca criar remessa, nota fiscal, recebível ou crédito *real* a partir desse conjunto fictício; testes sintéticos devem usar D1 local/HML. O D1 PROD mantém os registros fictícios até que exista um procedimento auditável de identificação e saneamento dos dados de ensaio, com backup e critérios explícitos; nenhuma limpeza/SQL/remoto é autorizada por este esclarecimento.

A captura também mostrou `Salvar análise no histórico`, mas não comprovou que uma precificação F4 foi persistida. A distinção entre simulação F4, custo da compra F5 e emissão fiscal F6 continua necessária na interface.
