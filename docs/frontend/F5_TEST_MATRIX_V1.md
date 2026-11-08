# Matriz de provas F5 — empenhos e compras

**Suíte:** `node --test web/integration/f5-miniflare.test.mjs`; workflow `.github/workflows/f5-commercial.yml`. Banco sintético inicializado com migrations 0001–0013 em Workerd/Miniflare e JWT RS256 de teste.

| Requisito | Caso/asserção |
| --- | --- |
| Fail-closed local | Sem D1/flags retorna 503; host público retorna 503 mesmo sob flags de teste |
| Autenticação e tenant | Token inválido/forjado/ausente/expirado 401; usuário de E2 não enxerga E1; CONSULTA lê sem poder escrever |
| Disponibilidade de licitação | Somente itens GANHO; duas linhas vencedoras e uma PERDIDA excluída; saldos de 6000 e 2000 milésimos |
| Empenhos parciais | Primeiro empenho consome 4000; segundo consome 2000 do mesmo item + 1000 do outro; soma exata sem exceder ganho |
| Limite transacional | Terceiro empenho de 1 milésimo sobre linha esgotada rejeitado 409, sem lançamento parcial |
| Proveniência/autorização | Item perdido, fora da licitação, outro tenant, campos privilegiados rejeitados; origem LEGADO protegida |
| Idempotência do empenho | Replay de intent idêntica reconhecido, payload divergente 409, nenhum empenho duplicado |
| Empenhos GET e cursors | Lista paginada, detalhe com itens, empresa e filtros ACL preservados |
| Compra e fornecedor | Compra exige fornecedor ativo de E1; fornecedor inativo, inexistente ou de E2 recusado |
| Compras fracionadas | Compra 2500 + compra 1500 do mesmo empenho 4000; tentativa de mais 1 rejeitada, sem título/boleto |
| Replay de fornecedor corrigido R7 | Após PATCH de custos em `compras` que muda `operacao_id`, repetir `CRIAR_PURCHASE` com outra `fornecedorId` e mesma intent dá **409 `idempotency_conflict`**, não 200 |
| Custos comerciais | PATCH frete 3000 cent + outros 250 cent, condição, data e previsão, versão CAS incrementada, 1 journal+auditoria, nenhum `titulos_pagar`; replay sem duplicar |
| Custo inválido | Data civil impossível, valores negativos, float, empresa e fornecedor injetados, Origin errado recusados; zero aceito |
| ACL granular | Bloqueio de EMPENHO oculta ficha/lista/saldo; bloqueio de EMPENHO_ITEM impede revelar ficha completa, mesmo com CONSULTA |
| HTTP | Content-Type, CSRF/Origin, tamanho, filtros e verbos não reconhecidos recusados |

**Frontend:** `web/ui/tests/e2e/f5.spec.ts`, Chromium 390/768/1280: demonstração E1, 1 empenho pré-cadastrado, criação de novo empenho sobre quantidade restante, criação de compra com fornecedor E1, alteração de frete e custos, ausência de boleto, troca para E2 somente leitura, sem localStorage de dados empresariais e reload sem persistência; API pública 503.

**Gates:** TypeScript estrito, Vitest, 120 KiB JS inicial gzip/32 KiB CSS, regressões F0–F4, CI raiz e verificador context/v1. Os números dos testes e SHAs finais devem ser gravados na rodada 028 **após** execução; não antecipar `ENCERRADA` antes de CI verde no HEAD. Sem homologação remota, auditoria E6, a11y/LCP/INP reais ou EXPLAIN de grande volume.
