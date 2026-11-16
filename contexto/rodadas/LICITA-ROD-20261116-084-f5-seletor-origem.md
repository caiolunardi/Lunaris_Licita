# LICITA-ROD-20261116-084 — F5: origem real da licitação no formulário de empenho

- Data: 16/11/2026, America/Sao_Paulo.
- Base: `main` commit `76422dcec8f749cedef5239749ac488521c2ee96` (merge PR #42 F4).
- Branch: `fix/f5-parent-selector-prod-20261116`.
- Estado: **CÓDIGO E TESTE DE REGRESSÃO PREPARADOS, SEM EXECUÇÃO LOCAL/DEPLOY**.
- Nenhuma migration, D1, Cloudflare, R2 ou segredo alterado.

## Achado reproduzível por inspeção de contrato

Na F5, `CommercialPage.start()` chama `GET /api/v1/companies/:id/licitacoes?limit=50&state=active` para listar origens de empenho. `web/ui/worker/f4-tenders.mjs#TENDER_COLUMNS` devolve `situacao_participacao`, não `situacao`. Entretanto, a UI aplicava `isRecord` (validador de documentos F5 que exige `situacao`) e rejeitava toda licitação real como `invalid_option`. A demo F5 não exerce a mesma integração.

## Correção isolada

- `parseParentOption` em `web/ui/src/commercial/types.ts` respeita estados F4 (`situacao_participacao`) e F5 (`situacao`) separadamente.
- `CommercialPage.start()` usa o parser ao preparar opções de origem. Listagem/detalhe F5 continua com o validador próprio.
- `web/ui/src/commercial/types.test.ts` ganhou regressão com objetos baseados no contrato de ambas APIs, rejeitando formato invertido, versão inválida e origem adulterada.
- Somente frontend, teste e comentários/documentação. Sem alteração de autorização ou operações D1.

## Próximos gates

1. Executar `npm --prefix web/ui test`, `npm --prefix web/ui run build` e `node --test web/integration/f5-miniflare.test.mjs` no clone da branch. Não declarar PASS antes de execução. O `web/ui/package-lock.json` da main segue incompleto e pode precisar de regeneração local, guardando as alterações para promoção separada.
2. Opcional para homologação visual completa: `npm --prefix web/ui run test:e2e -- --project=chromium --grep "F5:"` com Playwright Chromium instalado.
3. Após CI/revisão: integrar PR, compilar, publicar e confirmar versão do Worker. Nenhum deploy automático.
4. Em produção, consultar `/empenhos`, `/compras`, abrir `Registrar empenho`, conferir processo real e saldo; **não confirmar qualquer registro fictício**. Com um empenho legítimo, validar persistência, fornecedor ativo, compra e custos, sem gerar boleto/pagamento automaticamente.

R7 E5/E6, auditoria adversarial, documentos externos e migração do legado seguem fora do aceite desta rodada.

## Evidências recebidas — 16/11/2026, clone Windows 11/PowerShell 5.1

- Branch de teste: `fix/f5-parent-selector-prod-20261116` no HEAD funcional `53393bd54da28eca14a84464073f3ea764e5b881` (checkout após `git fetch`).
- `npm --prefix web/ui test`: **15 arquivos, 65/65 testes PASS**, incluindo novo teste `parseParentOption` da F5.
- `npm --prefix web/ui run build`: **PASS**, TypeScript sem erro, build Vite de Worker e client, `F0_BUDGET_PASS` (inicial 72.570/122.880, JS total 173.905/245.760, lazy máximo 13.767/40.960 e CSS 11.092/32.768 bytes gzip).
- Primeira tentativa de `node --test web/integration/f5-miniflare.test.mjs`: não executou por ausência de `miniflare` na raiz. Após `npm install --no-save --no-package-lock miniflare@4.20260730.0`, segunda tentativa bloqueou no `before()` por alias `python` da Microsoft Store; todos os testes foram contabilizados como falhos, mas não chegaram aos contratos.
- O operador informou `py -3 --version` = Python 3.12.0 e ajustou `LICITA_PYTHON` para o executável descoberto por `py -3 -c "import sys; print(sys.executable)"`.
- Após configurar Python, `node --test web/integration/f5-miniflare.test.mjs`: **21/21 PASS, 0 falhas**, duração ~23,1 s. Provas incluem JWT, ACL negativa/tenant, ganho parcial, empenhos/compras fracionados, idempotência, limites e custos CAS/journal.
- **Total comprovado:** 86 testes PASS (65 Vitest + 21 Workerd/Miniflare), build PASS. A versão testada é o código funcional da PR antes deste adendo documental.
- **Ainda não executado nesta rodada:** Playwright F5 390/768/1280, CI do HEAD documental, `verify-context` completo e provas de gravação produtiva. `web/ui/package-lock.json` segue modificado **localmente** no computador do operador, sem commit/merge; preservar.

**Próximo gate:** integração à main e deploy explícito somente após conferir o HEAD final, depois inspeção de `Registrar empenho` com licitação real sem criar registro fictício.

## Prova visual produtiva pós-merge — 16/11/2026

- PR [#43](https://github.com/caiolunardi/Lunaris_Licita/pull/43) mesclado à `main` pelo commit `888fc419075b3f72b88969f041eee34b60838429`.
- O operador atualizou clone Windows com `git switch main; git pull --ff-only`; HEAD `888fc41`. O arquivo `web/ui/package-lock.json` continua modificado localmente, sem perda.
- `npm run build:visual`: TypeScript/Vite/budget **PASS** (F0_BUDGET_PASS).
- `npx wrangler deploy --config wrangler.jsonc`: compilação já gerada foi publicada, sem alteração D1/migrations/segredos; versão Cloudflare `bbf7c839-bc3a-4412-ad63-9cd2d8686422`. `npx wrangler deployments status --name lunaris-licita` confirma **100%** desta versão.
- Capturas do navegador **produtivo** `/empenhos`, sessão válida, empresa ativa `Lunaris DEV`, fonte "D1 autorizado". O formulário **Registrar empenho** abre e mostra licitação real `123456789` com órgão Instituto de Matemática e Estatística da USP, sem erro de contrato F4/F5.
- Ao selecionar a licitação, a API apresentou item 1 `ar condicionado split 9000 btu`, ganho **4 UN**, já empenhado **0**, disponível **4**, valor unitário **R$ 3.200,00**, versão de origem 1. Total indicado R$ 0,00 e botão `Registrar empenho` desabilitado enquanto quantidade é zero. Isso **confirma leitura da origem/saldo em produção** e funcionamento do seletor.
- **Nenhuma gravação** de empenho ou compra foi feita. Não declarar homologação de escrita produtiva, consumo de saldo, persistência, custo de compras, baixa financeira ou F5 integral. O documento/licitacao exibido pode ser de testes; não utilizá-lo para lançamento fictício no D1 PROD.
- **Próximo aceite operacional F5:** inspecionar `/compras` em leitura; se houver empenho e compra legítimos, executar registro explícito e validar saldos/persistência após F5, sem dados artificiais. Testes sintéticos permanecem limitados a D1 local/HML. E2E Chromium e lockfile continuam pendentes.


## Prova de escrita F5 em produção (capturas do operador, 16/11/2026)

- A UI autenticada da empresa `Lunaris DEV` exibiu confirmação R7 após o cadastro explícito do empenho nº `908080`, ID `fc22e4b5-f302-43c8-91c9-6797e20b981`, vinculado à licitação nº `123456789`. O documento apareceu na lista de empenhos com situação `CONFIRMADO`.
- Na tela `Registrar compra`, a origem nº `908080` apresentou item 1 `ar condicionado split 9000 btu`, quantidade empenhada 4 UN, já comprada 0 e disponível 4. O fornecedor ativo escolhido foi `Anagato Informática`. Antes da confirmação, a UI mostrava **R$ 3.200,00 por unidade**, valor herdado do empenho.
- A UI exibiu confirmação R7 da compra nº `534534543`, ID `d40fc047-a928-4eb0-9f59-12bf0dcd2324`; a lista de compras mostrou situação `CONFIRMADA`, empenho nº `908080` e o fornecedor escolhido.
- Essas capturas são **evidência de criação e leitura na interface produtiva**. Ainda não há prova de persistência após F5/reload, de custo efetivamente gravado, da quantidade de compra confirmada, do decremento posterior do saldo nem de edição de custos e prazos. Não declarar homologação F5 completa.
- **Achado financeiro F5:** `blankLine` em `web/ui/src/commercial/types.ts` usa `row.valor_unit_cent ?? row.valor_final_unit_cent`. Para `kind=purchases`, a API disponível retorna `empenho_itens.valor_unit_cent` (valor de venda ao órgão), copiado como **preço da compra ao fornecedor**, que é conceito distinto. Preço de aquisição estimado na F4 havia sido R$ 2.500,00 por unidade, não os R$ 3.200,00 do empenho. Não se sabe qual preço o operador efetivamente confirmou na compra nº `534534543`. Abrir a ficha e conferir antes de tratar o valor como custo contábil.
- Correção planejada: preço da compra inicia em branco e exige preenchimento explícito com custo real do fornecedor, sem alterar documentos já confirmados; testes regressivos e interface devem distinguir custo de compra e preço de venda do empenho.
- Se os documentos registrados forem apenas demonstração, eles permanecem **registros confirmados no D1 PROD** até retificação auditável; não inserir dados fictícios adicionais nem executar SQL destrutivo para apagá-los.

