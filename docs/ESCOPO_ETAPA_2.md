# Escopo da etapa 2 — fluxo operacional

Caio autorizou “pode implementar a etapa 2 (fluxo operacional)” após conferir a etapa 1. Esta entrega corresponde ao segundo bloco da conversa, abrangendo as fases técnicas 2–4 do plano anterior: licitação, empenho, compra, envio e NF, com cadastros e vínculo de boletos.

## Escolhas da entrega

- App 0.2.0, mantendo o esquema 1 (18 abas/294 campos) e os dados/IDs da etapa 1.
- Empenho ligado à licitação e seus itens ganhos. Um empenho por compra/envio/NF, com vários documentos por empenho.
- Cadastro/edição de órgãos e fornecedores, contatos e indicação de ativo.
- Rascunho, confirmação, edição com versão/revisão e cancelamento administrativo permitido somente sem fatos dependentes incompatíveis.
- Itens em fichas, com limites de quantidades em milésimos e valores em centavos. Snapshot de descrição, produto e endereço no documento.
- Envio parcial, rastreio, aceite, recusa e ocorrência. Remessa de troca/devolução ainda exige desenho específico; a recusa não libera estoque fictício para outra remessa.
- NF de venda registrada externamente, inclusive antes do envio. Parcelas revisadas geram as contas a receber; lançamento de crédito fica para a etapa 3.
- Boletos novos ou existentes vinculáveis a uma compra, preservando nominal/pagamento/arquivo. Compra não gera boleto fictício.
- Documentos por link HTTPS ou upload recuperável em ficha já salva. Pasta de documentos configurável; na ausência dela, usar a pasta de boletos já configurada, sem criar pasta arbitrária.
- Sem geração de proposta/template fiscal, cálculo automático de dias úteis, integração bancária ou entrada genérica por marketplace.

Estas escolhas concretizam o escopo autorizado e estão sujeitas ao uso/homologação. Não correspondem a respostas explícitas de Caio a cada pendência antiga.

## Contrato de gravação

Cada salvamento possui um único ID e plano persistido antes dos efeitos. Atualizações de cabeçalho, itens e parcelas são recuperáveis; dados alterados fora do plano exigem revisão. Registro com gravação incompleta aparece em conferência e não alimenta os totais confirmados. Uma pendência bloqueia novo salvamento operacional até consulta/retomada, evitando usar saldos de uma escrita parcial.

Itens retirados de uma ficha só podem ser removidos quando não existem referências; a versão anterior permanece no histórico do pedido. Parcelas substituídas são canceladas com motivo, preservadas na base e nunca apagadas quando houver movimentos. Documentos principais não têm exclusão física.

## Aceite

Um processo com dois itens, resultado parcial, dois empenhos, compras em fornecedores distintos, dois envios parciais, recusa e NF parcial antes do envio. Dois boletos da mesma compra não duplicam a despesa. Interrupções após cabeçalho, item, parcela ou arquivo são retomadas com o mesmo pedido. Corrigir ficha antiga não sobrescreve uma versão nova. Cancelamento não elimina entrega, pagamento ou crédito.

A etapa 2 será entregue com código completo, instruções de atualização e relatório distinguindo serviços simulados de execução real no Google.
