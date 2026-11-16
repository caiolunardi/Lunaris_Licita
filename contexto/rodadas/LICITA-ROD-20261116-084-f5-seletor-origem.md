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
