# LICITA-ROD-20261116-091 — F6: origem rastreável da remessa e paginação de empenhos

- **ID:** `LICITA-ROD-20261116-091`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `EM_EXECUCAO`

## Objetivo operacional

Prosseguir com a **F6 Envios**, sem refazer UI/Worker/R7 já implementados e sem reabrir a F5 aceita. Uma mesma linha licitada de um empenho pode ser adquirida em duas ou mais compras com fornecedores diferentes. O saldo expedível F6 já era calculado individualmente por `compra_item_id`, porém a interface exibia apenas `numero_item` e descrição do produto. Isso tornava duas linhas da mesma licitação visualmente indistinguíveis, com risco de registrar a remessa sobre a compra errada.

Além disso, o seletor de empenhos em F6 consultava somente a primeira página de 50 registros confirmados e ignorava `nextCursor`, deixando os demais inacessíveis para expedição e faturamento.

## Implementação na branch `feat/f6-origem-compra-rastreavel-20261116`

1. **Worker F6:** `shipmentLines` agora fornece `numero_pedido` e `fornecedor_nome` na ficha, preservando joins por empresa, cadeia de autorização `EMPENHO → COMPRA → COMPRA_ITEM → ENVIO_ITEM` e bloqueios ACL. A resposta `available-to-ship` já continha essas informações; sem migration, schema, alteração de preços ou permissões.
2. **Frontend Envios:** criação e ficha mostram a coluna **Compra / fornecedor**, inclusive quando o mesmo item licitado aparece em mais de uma compra. Os nomes acessíveis para quantidade, aceite e recusa incluem a compra e o ID da linha, para remover ambiguidade. Há fallback para referência de compra quando o pedido não tem número.
3. **Empenhos de origem:** nova paginação com botão `Carregar mais empenhos`, `nextCursor`, deduplicação de opções e validação estrita do contrato; não limita a escolha aos 50 primeiros. O sistema continua filtrando somente `NATIVO` e `CONFIRMADO`.
4. **Concorrência de UI:** `sourceSeq` impede que uma resposta atrasada de outro empenho substitua o saldo/linhas já escolhidos; limpar a seleção ou voltar à lista invalida requisições antigas.
5. **Fixtures e testes:** a demonstração sintética recebe compra/fornecedor de origem. Testes Vitest cobrem o identificador do fornecedor e validação das páginas; dois testes React cobrem carregamento da segunda página, duas compras para o mesmo item e resposta atrasada. Playwright F6 verifica origem na criação e na ficha. Um cenário Workerd/D1 adicional cria segundo fornecedor + compra para o mesmo empenho e verifica origem, expedição e isolamento tenant.

## Evidência disponível e limites

- Código e regressões **versionados na branch**, não executados neste ambiente. **Não declarar PASS de Vitest, typecheck/build, Miniflare ou Playwright na nova branch até executar os comandos**. Os resultados 65/65 Vitest e 39/39 F5+F6 Workerd da rodada 089 são do HEAD anterior.
- Nenhuma alteração no banco D1, migrações 0001–0013, bindings, secrets, autenticação Access, contas a receber, emissão fiscal, Cloudflare, legado ou arquivos pessoais.
- **Nenhum dado fictício novo foi criado em produção**. O teste adicional Workerd utiliza somente fixtures no Miniflare/D1 efêmero.
- A F6 continua distinguindo nota fiscal **interna** de NF-e externa, e registros sintéticos anteriores não devem gerar remessa real ou créditos.

## Gate prático de promoção

No clone Windows, preservando `web/ui/package-lock.json` modificado localmente:

```powershell
git fetch origin
git switch --track origin/feat/f6-origem-compra-rastreavel-20261116
npm --prefix web/ui test
npm --prefix web/ui run build
node --test web/integration/f6-miniflare.test.mjs
```

O último comando requer o `LICITA_PYTHON` anteriormente configurado, no mesmo terminal. Se os testes passarem, integrar o PR à `main`, publicar o Worker pelo fluxo normal e inspecionar `/envios` **sem criar nova remessa fictícia em produção**. Em caso de falha, corrigir a branch e repetir apenas os testes afetados.

## Próxima evolução F6

Após a origem da remessa validada: ciclo de rastreio/metadados, aceite/recusa cumulativos e estados; notas internas com parcelas e conciliação, tudo com dados sintéticos locais/HML e permissões R7 preservadas. E5/E6 e saneamento dos dados fictícios de produção permanecem no gate final.

## Execução local comprovada — retorno do operador em 16/11/2026

O operador forneceu saída completa do PowerShell, no clone `D:\Projetos\Lunaris_Licita`, após `git fetch origin` e `git switch --track origin/feat/f6-origem-compra-rastreavel-20261116`. O `web/ui/package-lock.json` permanece modificado localmente e não foi substituído no remoto.

- `npm --prefix web/ui test`: **16/16 arquivos, 69/69 testes PASS**, 0 falhas, 0 ignorados. Inclui `FulfillmentPage.test.tsx` com 2 testes e `fulfillment/types.test.ts` com 5.
- `npm --prefix web/ui run build`: **TypeScript `tsc --noEmit`, Vite worker/client e `F0_BUDGET_PASS`**. Total JS gzip 174725/245760; CSS gzip 11092/32768.
- `node --test web/integration/f6-miniflare.test.mjs`: **19/19 testes PASS**, sem falha ou skip. O novo teste **“F6 identifica duas compras e fornecedores distintos do mesmo item”** passou. Os demais abrangem Access JWT, tenant, ACL, saldos quantitativos, remessas parciais, aceite/recusa, metadados, notas internas, parcelas, CAS, conciliação e retificação.
- **Não executado neste retorno:** Playwright/Chromium da nova branch; deploy Cloudflare; inspeção de produção do novo código; escrita PROD F6. Os registros fictícios do D1 PROD não foram alterados.

**Conclusão da execução local:** testes unitários/UI e integração F6 aprovados e build aprovado. Liberada integração Git da PR #46, com publicação e smoke visual somente após merge. Resultados anteriores da rodada 089 (65/39) ficam superados por estes novos resultados na branch para o escopo correspondente.
