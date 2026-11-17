# Contrato API F7 V1 — recebíveis e planejamento de caixa

Prefixo local `/api/v1/companies/:companyId/cash`. Contrato apenas Workerd/D1 sintético, migrations 0001–0013. Cloudflare Access JWT RS256/JWKS, sessão ativa, papel e ACL na empresa. Flags F1/F7 test_local_only e hostname local obrigatórios; nenhum binding remoto.

| Verbo | Endpoint | Resultado / validação |
| --- | --- | --- |
| GET/HEAD | /overview?month=YYYY-MM | Resumo {month,today,currentMonth,eligibleForSpendEstimate,payable,receivable,warnings,basis}; recusa agregado com ACL negativa, desconhecidos explicitados, limites 5000 |
| GET/HEAD | /receivables?state=open/settled/all&limit=25&after=id&q=texto | Lista paginada das contas_receber existentes e saldos da view R7, com filtro tenant, NF, empenho e ACL |
| GET/HEAD | /receivables/:id | Ficha {item,events}, histórico RECEBIMENTO/ESTORNO íntegro e hierarquia ACL |
| PATCH | /receivables/:id/schedule | {intentId,expectedVersion,vencimento,motivo}; NATIVO VALIDADO, NF ativa, sem recebimentos; CAS+D1.batch+journal+auditoria |
| POST | /receivables/:id/credits | {intentId,valorRecebidoCent,retencaoConfirmadaCent,dataCredito,contaDestino,referenciaExterna,retencaoAtestadoId}; crédito R7 parcial ou integral, sem saldo superior ao bruto e sem data futura |
| POST | /receivables/:id/credits/:receiptId/reverse | {intentId,motivo}; só movimento da mesma conta/empresa, R7 cria ESTORNO com histórico imutável |
| POST | /receivables/:id/retentions | {intentId,documentoVersaoId,valorConfirmadoCent}; ADMIN e documento/versão verificados, R7 atestado individual; não inventa arquivo |

### Cálculo, rótulos e ausência de banco integrado

- `payable.outstandingToEndCent` inclui títulos abertos até fim do mês inclusive vencidos antes, somados a recorrências ATIVAS ainda não materializadas da competência; não inclui quitações/desfazimentos ou conta cancelada.
- `payable.paidInMonthCent` é histórico de pagamentos ativos **já efetuados**; não é saída futura a descontar do saldo atual informado.
- `receivable.creditedInMonthCent` contém créditos não estornados e até hoje; `retainedInMonthCent` é outro valor, não entrada em banco.
- `receivable.expectedDueInMonthCent` são valores de parcelas F6 com vencimento previsto no mês e ainda não recebidos. Conta sem vencimento mantém saldo total mas não recebe uma data fictícia.
- O servidor não recebe saldo atual digitado/reserva/limite de gasto. Essa fórmula de projeção ocorre apenas em memória React e exige a confirmação explícita de despesas. Não há confirmação automática de extrato bancário.
- Centavos inteiros, datas civis, limites de 50 itens por página, 500 históricos por ficha e 5000 linhas por agregação. Erros 400/401/403/404/405/409/413/415/503; cache privado no-store. POST normal 201, replay 200, PATCH 200.

R7 E5 funcional e E6 auditoria independente: ABERTAS e fora da F7 local. F8 será integração documental; nenhum arquivo ou crédito real importado.


## Atualização de escopo de ativação — rodada 095 (16/11/2026)

O parágrafo inicial acima conserva o marco histórico **local/sintético**. A implementação mais recente em `web/ui/worker/f7-cashflow.mjs` usa `a2RuntimeMode(request,env,"F7")`, capaz de selecionar o modo PROD **somente** com `APP_ORIGIN`, Access/JWT/ACL/empresa, D1 e flags `LICITA_PROD_F3F7_ENABLED=f3_f7_live` e sem mistura de bindings sintéticos. Isso **não substitui prova de deploy/homologação financeira produtiva**. As mutações PROD devem refletir operações comerciais genuínas e evidências de extrato, nunca dados de teste do D1 PROD.

A criação de `notas_fiscais` internas e `contas_receber` por F6 é anterior à F7: F7 **consulta as parcelas existentes**, permite editar vencimento com journal e registrar movimentos de crédito/retenção/estorno autorizados; não cria duplicata de nota nem de parcela. F6 passa a fornecer um caminho de navegação para `/contas-receber` (PR de fechamento F6), sem side effect financeiro. A interface F3 passa a encaminhar o usuário para a F7 e elimina o rótulo `Em construção na F7`; o cabeçalho da F7 distingue demonstração, HML e acesso autenticado, sem prometer conta bancária conectada.

A moeda disponível para gasto requer saldo atual informado **manualmente**, confirmação de despesas e a exclusão explícita de valores prometidos por órgãos. Retenções e previsões **não são depósitos**. [Rodada 095](../../contexto/rodadas/LICITA-ROD-20261116-095-f7-preparacao-ativacao.md).
