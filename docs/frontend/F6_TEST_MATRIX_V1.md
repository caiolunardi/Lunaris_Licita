# Matriz de testes F6 — validar CI no HEAD final

Fontes: web/integration/f6-miniflare.test.mjs, web/ui/src/fulfillment/types.test.ts, web/ui/tests/e2e/f6.spec.ts, .github/workflows/f6-fulfillment.yml, e regressões F0–F5 / CI raiz / verificador context/v1.

| Invariante | Prova |
| --- | --- |
| Fail-closed | 503 sem D1/flags e no host público ainda que haja flags sintéticas |
| JWT/tenant/papel | 401 inválido/expirado; 403 outro tenant; CONSULTA sem escrita; ADMIN retificação |
| Empenho/compra | Remessas derivadas de COMPRA_ITEM, origem empreendida correta; saldo e múltiplos envios |
| Quantidade | Excedente negado sem resíduos, recusa com motivo, aceite acumulado por item e CAS |
| Nota de venda | NF emitida antes de envio, itens e parcelas em centavos fechando 100%; sem recebimentos automáticos |
| Selo | Conciliação imutável, edição posterior de identificação rejeitada |
| Retificação | Apenas ADMIN; preserva NF original e substitui via registros novos; bloqueia se crédito |
| Idempotência | Replay idêntico não duplica; alteração de conteúdo usa conflito 409 |
| ACL | Pai/filho/contas bloqueadas impedem detalhe; filtro da lista por tenant; sem parciais |
| Entrada HTTP | Origin, JSON/MIME, tamanho, campos privilegiados e cursor protegido |
| React | 390/768/1280, criação e leitura, accept/recusa, nota, selo, troca de empresa, nenhuma persistência comercial |
| Regressão | Todos F0–F5, bundle gzip JS 122880 / CSS 32768, CI geral e contexto 0 erros |

E5 funcional remota e E6 auditoria independente continuam em aberto. Pendente obter evidências de execução no SHA final, revisão de segurança/a11y externa, EXPLAIN volume e testes de concorrência entre Workers reais.

## Evidências locais
SHA funcional c86d32a2a52697c98ddcab4792b754f153403955: [F6 Workerd 18/18](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104343), [UI Chromium 28/28, TypeScript e orçamento](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104394), [CI raiz/contexto](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42510104327), regressões F1–F5, todos SUCCESS. JS inicial 120939/122880 bytes gzip (margem pequena para F7), CSS 7718/32768. Validar também o HEAD documental final.


## Regressões acrescentadas na rodada 091

- **Origem de compra e fornecedor:** ensaio Workerd/D1 com duas compras confirmadas do mesmo item empenhado, fornecedores e números de pedido distintos; saldo expedível separado, criação de remessa a partir do segundo `compra_item_id`, resposta de ficha com compra/fornecedor corretos e bloqueio interempresa.
- **UI Envios:** `shipmentSource` é diferente para compras distintas; identificador mantém fallback quando o pedido não tem número; tabela de criação e ficha mostram `Compra / fornecedor` com rótulos acessíveis por linha.
- **Paginação F6:** aceitar `nextCursor`, carregar páginas posteriores a 50 sem duplicar opções, rejeitar listas inválidas; teste React com segundo empenho apenas na página seguinte.
- **Troca rápida de empenho:** uma resposta antiga não deve sobrescrever `available` e linhas da seleção mais recente; teste React com requisição atrasada.
- **Status:** regressões foram **adicionadas em branch**, sem resultado de execução atestado até o operador rodar Vitest, Vite/TypeScript e Workerd/Miniflare do novo HEAD. Não confundir com 65/65 e 39/39 PASS do checkpoint anterior. [Rodada 091](../../contexto/rodadas/LICITA-ROD-20261116-091-f6-origem-compra-paginacao.md).


## Fechamento F6 — novos cenários da rodada 094

1. Editar **apenas** a quantidade aceita numa remessa que já tem quantidade recusada e motivo: POST precisa manter `quantidadeRecusadaMil` e `motivoRecusa` originais, nunca zerá-los por padrão.
2. Limpar intencionalmente um campo não restaura silenciosamente o total antigo: validação deve impedir a confirmação inválida.
3. `ENTREGUE` só é permitido quando todas as linhas têm a quantidade enviada totalmente classificada em aceita+recusada e uma data de entrega; um resultado com rejeição motivada **pode estar totalmente conferido sem estar integralmente aceito**.
4. E2E de demonstração inspeciona estados parcial/completo, registra recusa e aceita em conjunto, salva data e transita para `ENTREGUE` sem qualquer chamada bancária.
5. Nota interna F6 oferece navegação para `A receber` (F7) **sem criar POST de crédito**; o frontend não trata parcela como dinheiro já depositado.
6. As provas locais de F6/F7 existentes continuam obrigatórias: JWT/Access, ACL filho/tenant, saldos e limite, idempotência, CAS e consistência das parcelas. **Não declarar novas provas verdes até executar Vitest/build/Miniflare/Playwright do HEAD.** [Rodada 094](../../contexto/rodadas/LICITA-ROD-20261116-094-f6-fechamento-aceites-handoff-f7.md).
