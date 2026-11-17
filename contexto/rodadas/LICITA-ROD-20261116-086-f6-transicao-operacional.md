# LICITA-ROD-20261116-086 — F6: transição para operação real, identificação de venda e limite fiscal

- **ID:** `LICITA-ROD-20261116-086`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PREPARADA`


- Data: 16/11/2026, America/Sao_Paulo.
- Repositório canônico: `caiolunardi/Lunaris_Licita`.
- Base da branch: `main` no checkpoint da rodada 085 (`bd5f363`).
- Branch: `feat/f6-transicao-operacional-20261116`.
- Estado: PATCH DE UX E REGRESSÃO PREPARADO; TESTES, MERGE, DEPLOY E PROVA REMOTA PENDENTES.
- Nenhuma escrita em D1, migração, edição financeira, Cloudflare, R2, secrets ou anexos nesta rodada.

## Diagnóstico confirmado por código

A F6 não precisa ser recriada. Existem `web/ui/worker/f6-fulfillment.mjs`, `web/ui/src/fulfillment/FulfillmentPage.tsx`, contratos, testes locais e o roteador de produção em `web/ui/worker/index.mjs`. O `a2RuntimeMode` possui caminho `prod` para F3–F7, condicionado ao F1 Access, D1 e `LICITA_PROD_F3F7_ENABLED=f3_f7_live`. A configuração `wrangler.jsonc` inclui a variável; **isso não prova funcionamento/implantação atual em Cloudflare**, que precisa ser validado no navegador autenticado.

- Envios: origem EMPENHO confirmado com linhas de COMPRA_ITEM confirmado, permitindo despacho fracionado e aceite/recusa cumulativos.
- Notas internas de venda: origem EMPENHO_ITEM com `valor_unit_cent` comercial (preço de venda ao órgão), não custo do fornecedor; parcelas criam contas a receber no D1, não recebimentos.
- A plataforma **não emite NF-e na SEFAZ**. A ação `Registrar nota fiscal` cria registro/parcelas internos; os metadados oficiais devem ser informados posteriormente a partir do documento emitido externamente. O selo R7 atual concilia valores e parcelas; não substitui prova de emissão fiscal.
- O fluxo de compra F5 e o documento 534534543 ainda têm custo/quantidade pós-recarga não verificados, conforme rodada 085; não gerar operações reais derivadas desse documento antes da conferência.

## Patch desta rodada

1. Removido o qualificador enganoso `F6 local` do cabeçalho quando a aplicação é usada no domínio autenticado.
2. Mensagem pós-aceite/recusa passa a indicar D1 autorizado, sem afirmar execução exclusivamente local.
3. Cadastro de nota destaca a diferença entre registro interno e emissão de NF-e, orientando o preenchimento dos dados fiscais da nota externa antes da conciliação.
4. O preço unitário da nota passa a ser rotulado como **Preço de venda ao órgão (R$)**.
5. A suíte Playwright F6 passa a verificar o aviso e o rótulo no formulário.

## Gate para continuidade operacional

- Validar `npm --prefix web/ui test`, `npm --prefix web/ui run build`, `node --test web/integration/f6-miniflare.test.mjs` e Playwright Chromium F6 quando disponível; não declarar PASS até executar no HEAD correto.
- Conferir a F5, incluindo o custo gravado da compra histórica, antes de usá-la como base de uma remessa.
- Após merge/deploy autorizado e build, abrir `/envios` e `/notas-fiscais` na sessão produtiva, conferir leitura, empresa ativa, lista e formulários **sem criar documentos fiscais, remessas, recebíveis ou eventos fictícios**.
- Provar com dados verdadeiros e autorização específica os ciclos envio, aceite/recusa, NF externa, conciliação e parcelas; não confundir nota interna com NF-e emitida ou recebimento bancário.
- Preservar `web/ui/package-lock.json` alterado no clone do operador. A implementação integral E5/E6 e migração do legado continuam para a etapa final.

## Arquivos-chave

`web/ui/src/fulfillment/FulfillmentPage.tsx`, `web/ui/tests/e2e/f6.spec.ts`, `web/ui/worker/f6-fulfillment.mjs`, `web/ui/worker/a2-runtime-gate.mjs`, `docs/frontend/F6_API_CONTRACT_V1.md`, `docs/frontend/F6_TEST_MATRIX_V1.md`.

## Esclarecimento do responsável sobre os registros F5 usados no teste

O fornecedor **Anagato Informática é fictício** (nome inspirado no gato do responsável). O empenho 908080, a compra 534534543 e os valores de aquisição R$ 2.000,00 (simulação F4) e R$ 3.200,00 (gravado na compra F5) integram um **cenário fictício de ensaio em produção**, não um pedido verdadeiro. Esses registros servem como evidência técnica do encadeamento F4→F5, mas **não devem originar remessas reais, NF-e, contas a receber ou fluxo de caixa verdadeiro na F6**. O cenário deve ser classificado/saneado por processo auditável futuro; não fazer SQL direto nem considerar a divergência de preço uma dívida comercial real. Para escrever novas provas F6 usar apenas D1 local/HML com fixture sintética. O PR F5 #44 continua necessário para prevenir que custos de compras futuras herdem preços de venda.

## Complemento de segurança semântica

A interface de detalhe da nota interna também exibe que status e conciliação não comprovam emissão de NF-e na SEFAZ. O texto do formulário orienta registrar os dados externos sem prometer bloqueio técnico de conciliação quando metadados fiscais não foram informados. O Playwright agora verifica o aviso na ficha e, após selecionar o empenho, a coluna de preço comercial (não custo do fornecedor). Sem alteração de backend/SQL/Access/Cloudflare ou do registro de teste existente.
