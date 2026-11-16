# Matriz de prova F4 — licitações

**Suíte de servidor:** `node --test web/integration/f4-miniflare.test.mjs`, em Workerd/Miniflare com D1 local sintético e migrations 0001–0013. CI `.github/workflows/f4-licitacoes.yml`. Não usar `--remote`. O teste tem 20 cenários descritos por `test(` e usa JWT RSA de curta duração, empresas e órgãos fictícios.

| Requisito | Prova |
| --- | --- |
| Porta fechada | Worker sem flag/D1 retorna 503; hostname remoto continua 503 mesmo com flags de teste |
| Autenticação | JWT ausente, forjado ou expirado 401; empresa cruzada 403; CONSULTA só lê |
| Criação segura | Órgão inativo, órgão de outro tenant, campo empresa/ator/origem e URL não HTTPS são recusados |
| Entidade auditada | Normalização de número, `NATIVO/VALIDADO`, operação+journal+auditoria, sem empenhos criados |
| Idempotência | Intent idêntica retorna replay; mesma intent divergente 409; R4 proíbe duplicidade `orgao+ano+numero_normalizado` |
| Lista | Pesquisa, ano, status, cursor paginado e âncora no mesmo tenant/filtro/ACL |
| Edição | Metadados CAS por versão; identidade imutável; LEGADO não editável |
| Item | Quantidade em milésimos e dinheiro em centavos, dois itens, unicidade por lote/número, CAS e veto após resultado |
| Resultado | Um item GANHO apenas parcialmente, outro PERDIDO; prêmio excedente rejeitado; nenhum `empenho` ou `conta_receber` inventado |
| Precificação por item | Custo unitário, despesas extras, alíquota de tributo não recuperável da compra com quatro casas decimais, tributos da venda e demais taxas separados; fórmula v3 e conversão em centavos no Worker; compatibilidade v2, snapshot append-only ligado ao item/licitação, replay, ACL COTACAO, nenhum empenho/recebível criado |
| Documento | Somente vínculo autorizado `EDITAL`/`PROPOSTA` de metadados; outro tenant 404; papel único 409 |
| ACL e ficha | LICITACAO negada oculta lista/ficha e cursor; bloqueio LICITACAO_ITEM impede ficha completa; ADMIN sem bloqueio vê |
| Ciclo | Encerramento R7 com motivo e CAS bloqueia criação; OPERADOR não reabre, ADMIN reabre preservando histórico |
| HTTP e resiliência | Origin errado, MIME, payload >8 KiB, filtros inválidos e DELETE recusados |

**Suíte de interface:** `web/ui/tests/e2e/f4.spec.ts`, Chromium a 390, 768 e 1280 px: sessão demonstrativa, lista, ficha de 2 itens, cadastro de nova licitação, criação de itens, precificação com alíquota de compra de quatro casas, prévia em reais e tributos/taxas de venda separados, histórico, resultado ganho parcial/resultado perdido, ausência de empenhos, encerramento, troca de empresa, papel CONSULTA, ausência de armazenamento comercial, reload e API remota bloqueada. Incluída nos regressivos F0.

**Gates de qualidade:** TypeScript estrito, Vitest, bundle gzip JS inicial <=122880 bytes e CSS <=32768 bytes, CI raiz, F1/F2/F3 e validação de contexto. **Não equivalem** a homologação operacional externa, review adversarial independente, acessibilidade em uso real, EXPLAIN D1 volumoso ou LCP/INP em produção. Os números finais e hashes devem ser registrados na rodada após CI verde.


## Resultado efetivo do checkpoint
**SHA de código e documentação antes do fechamento:** `ade48cc3cbbcc0b8e3f1b80378c73e9a0d06d5ff`. [Workerd/D1 18/18](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42500470189), [UI + Playwright 20/20](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42500470260) e [regressão geral](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42500470266) verdes. JS inicial 101.220/122.880 bytes gzip; CSS 7.410/32.768. O verificador de contexto retornou 25 rodadas e zero erros. **Após este commit documental, testar novamente o HEAD final**. Sem teste externo de produção, auditoria independente ou autorização de publicação.
