# Etapa 3 — financeiro e acabamento

Autorização de Caio em 08/10/2026: “Pode ir para a etapa 3 (Financeiro e acabamento)”. Pedido adicional: comentar todos os códigos no GitHub para facilitar auditoria.

## Entrega

- Área 7: parcelas, créditos parciais/integral, retenção confirmada, comprovante, estorno integral documentado e cobrança interna.
- Ajuste justificado de vencimento; data vazia é sem previsão, nunca atraso presumido.
- Consolidação por parcela, NF, empenho e licitação; visão geral com entradas do período, boletos abertos e pagos, pendências e prazos locais.
- Encerrar/reabrir a venda por decisão humana; pagamento do fornecedor continua separado.
- Guias e FAQ, navegação por abas/sidebar, formulários claros, foco e telas menores.
- Comentários de responsabilidade, regras, entradas e efeitos nos fontes de produção e testes. JSON válido não aceita comentários: manifesto/package são explicados no guia de auditoria.

## Escolhas aplicadas

Valores em centavos. Saldo = bruto − créditos líquidos de estorno − retenções confirmadas líquidas de estorno. Retenção prevista só informa a projeção.

Estorno corrige o registro inteiro, copiando os valores e a data civil do original; CriadoEm registra quando a correção foi feita. Não representa devolução bancária. Correção parcial: estornar e cadastrar o valor correto. Apenas um estorno por original; ambos permanecem.

Não receber além do saldo, usar data futura ou repetir uma referência externa ativa na mesma conta de destino. Referência externa é opcional, mas deve identificar o crédito, não uma descrição genérica.

Gravações usam identidade, trava, ID/hash de pedido, revisão e plano retomável. Intervenção manual fora do plano durante uma pendência impede retomada automática. Pendência suspende os indicadores consolidados e novas gravações.

Encerramento exige resultados definidos, pelo menos um empenho confirmado, documentos confirmados, entrega aceita e faturada completas da demanda empenhada, contas liquidadas e ausência de ocorrências abertas/rascunhos. Quantidade ganha ainda sem empenho é aviso para revisão humana, sem criar demanda fictícia; após encerrar, novos empenhos exigem reabrir. Boletos abertos não impedem encerrar a venda e continuam destacados. Antes de alterar operação ou estornar crédito de venda encerrada, reabrir com motivo. Situação de pagamento do fornecedor é calculada separadamente, conservadora diante de documentação ou valores desconhecidos.

Antecedência local padrão de cinco dias, configurável pelos campos já documentados; sem acionadores/mensagens externas. Não calcula regras fiscais, conciliação bancária, prazo jurídico ou lucro final.

## Limites preservados

18 abas e 294 campos do esquema 1. Não ampliar marketplace, documentos multiempenho, remessa de substituição, emissão fiscal, pagamentos parciais de boleto ou integração bancária.

Homologação Google exige projeto/implantação e cópia acessíveis; o relatório distinguirá testes locais e verificações efetivamente executadas. Nenhuma migração/limpeza ou escrita na base real está incluída na publicação do código.
