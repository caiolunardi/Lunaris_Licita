# R7 — Matriz honesta dos 58 contratos funcionais

- **Rodada:** `LICITA-ROD-20261107-020`.
- **Fonte:** [contratos V1](CONTRATOS_TESTES_RELACIONAIS_V1.md), 43 rejeicoes e 15 fluxos positivos.
- **Estado:** `R7_EM_IMPLEMENTACAO` — nenhuma linha autorizada como `APROVADO_E2E`.
- **Conceito:** `PARCIAL_LOCAL` indica somente prova em SQL/Node sintético, **não** cumprimento completo; `PENDENTE` não foi demonstrado na R7 atual. Os 283 testes anteriores de DDL não são 283 contratos de serviço.
- **Protocolo:** revisar caso por caso em Worker real testável com D1/R2 locais, falhas, papéis, concorrência, índices, retries e reauditoria independente antes de D1 remoto.

| ID | Critério negativo/positivo | Estado R7 | Evidência/lacuna |
| --- | --- | --- | --- |
| FK01 | Inserir item de empenho de uma licitação diferente do empenho, apesar de ambos os IDs existirem | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FK02 | Inserir item de compra ligado a um empenho diferente da compra | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FK03 | Inserir item de envio de compra associada a outro empenho | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FK04 | Inserir item de NF de outro empenho | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FK05 | Associar órgão/fornecedor/documento de outra empresa ao registro atual | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FK06 | Excluir órgão ou fornecedor que já possui registros comerciais | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| Q01 | Ganhar mais unidades do que as previstas | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| Q02 | Empenhar quantidade total acima da ganha em documentos confirmados | PENDENTE | Não há ainda serviço de empenho com disputa transacional de quantidades |
| Q03 | Comprar quantidade confirmada maior que a empenhada | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| Q04 | Enviar mais unidades do que foram compradas ou remeter item de compra rascunho | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| Q05 | Registrar aceite + recusa acima da quantidade enviada ou recusa sem motivo | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| Q06 | Faturar mais unidades que a demanda empenhada, inclusive em duas NFs concorrentes | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| Q07 | Alterar características/preço de item já comprometido sem cumprir regra de proteção | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| Q08 | Confirmar NF de valor diferente da soma dos itens ou parcelas | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FIN01 | Duplicar número de parcela dentro da mesma NF | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FIN02 | Creditar mais que o saldo bruto disponível somando dinheiro + retenções | PARCIAL_LOCAL | W1/W5: predicado de saldo no INSERT real; falta concorrencia HTTP D1 |
| FIN03 | Estornar recebimento de outra parcela, do tipo ESTORNO, ou repetir estorno | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FIN04 | Estorno com data civil ou valor diferente do original | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FIN05 | Lançar retenção **prevista** como crédito recebido | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FIN06 | Dar baixa em título cancelado, dar baixa duas vezes ou desfazer baixa inexistente | PARCIAL_LOCAL | R1–R5: CHECK/guardas; falta API de baixa e desfazimento |
| FIN07 | Tratar desfazer boleto como transferência bancária negativa | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FIN08 | Trocar status/valor de boleto no frontend sem revisão vigente | PARCIAL_LOCAL | W4: CAS provado somente em observacao de titulo, nao em todas operacoes |
| FIN09 | Receber em processo comercial encerrado sem reabertura e motivo | PARCIAL_LOCAL | W5: credito condicional bloqueia licitacao encerrada; faltam outros casos |
| REC01 | Gerar duas vezes a mesma competência após baixa, cancelamento ou retomada | PARCIAL_LOCAL | R1–R6: UNIQUE da competencia; servico materializador completo pendente |
| REC02 | Dia 31 em fevereiro deriva para março ou fixa dia 28 para meses seguintes | PARCIAL_LOCAL | W3: funcao de calendario 29–31 testada; sem materializacao |
| REC03 | Mudar valor reescrevendo mês atual, passado, pago ou cancelado | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| REC04 | Encerrar antes de competência futura já paga; recriar título cancelado por encerramento | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| REC05 | Somar valor da regra mensal e valor do título no mesmo total | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| DOC01 | Vínculo documental sem dono, com 2 donos ou ID de entidade inexistente | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| DOC02 | Vincular documento de outra empresa ao título; tornar 2 documentos ativos no mesmo papel | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| DOC03 | Marcar upload como válido após falha R2 ou sem confirmar bytes/hash | PARCIAL_LOCAL | W7: hash real em bytes sinteticos; falta upload R2/atestado D1 |
| DOC04 | Substituir comprovante apagando versão anterior | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| DOC05 | Arquivar com 23 meses, boleto fornecedor aberto, saldo a receber ou bloqueio legal | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| DOC06 | Apagar R2 antes de confirmar leitura/hash no Drive, backup e sobreposição de 30 dias | PARCIAL_LOCAL | W7: expurgo bloqueado; falta backup/Drive e 24m+30d testados |
| DOC07 | Arquivar conta DIVERSO sem licitação por política de encerramento da licitação | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| ACC01 | Usuário autenticado por Google, mas sem permissão para a empresa/entidade/ação | PARCIAL_LOCAL | W6: JWT assinado e matriz de papeis local; sem testes HTTP Worker real |
| ACC02 | Cliente muda empresa_id/ator_id no corpo para acessar outro registro | PARCIAL_LOCAL | W6: autor/empresa derivados do servidor em dois comandos; endpoints restantes pendentes |
| OPR01 | Mesmo operacao_id e hash diferentes ou mesmo pedido duplicado | PARCIAL_LOCAL | W1/W4: idempotencia com journal em dois comandos; restam operacoes |
| OPR02 | Confirmação de e-mail incerta provoca reenvio automático no mesmo horário | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| MIG01 | Planilha tem ID duplicado/ausente, fórmula, data inválida ou URL sem acesso e importador descarta linha | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| MIG02 | Importação repetida duplica recorrência, baixa, estorno ou versão de anexo | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| MIG03 | Documento em Drive histórico não é acessível no novo aplicativo e é contado como migrado | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| MIG04 | Perda de 1 registro/anexo de 350 campos gera relatório de 100% migrado | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK01 | Licitação parcialmente ganha com 2 empenhos, compras e entregas parciais, NF antes da entrega | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK02 | NF com duas parcelas e crédito parcial + retenção confirmada que liquidam o saldo corretamente | PARCIAL_LOCAL | W5: credito+retencao condicional em SQL local; nao homologado de ponta a ponta |
| OK03 | Estorno integral corrige o **período civil original**, preservando o original no diário | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK04 | Título fornecedor com valor efetivo de pagamento diferente do nominal | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK05 | Título DIVERSO avulso **sem boleto/anexo**, pago depois com comprovante | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK06 | Recorrência com primeiro mês de arquivo opcional e outros meses sem anexos copiados | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK07 | Recorrência dia 29/30/31, fevereiro bissexto, virada dezembro/janeiro e reexecução do agendador | PARCIAL_LOCAL | W3: calendario 29–31/leap; geracao completa e retentativa pendentes |
| OK08 | Boleto fornecedor permanece aberto após encerramento **comercial**, mas bloqueia arquivo histórico | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK09 | Nota fiscal de compra do fornecedor é vinculada à **compra**; NF de venda fica com a **NF** do órgão | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK10 | Usuário só de consulta acessa documentos permitidos sem escrever | PARCIAL_LOCAL | W6: papel CONSULTA negado para escrita em teste isolado; sem rotas |
| OK11 | Legado pago sem data/valor efetivo conhecido é preservado sem atribuição de 0 nem pagamento fabricado | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK12 | Anexo histórico com várias versões preservadas e transição R2 → Drive sem alterar documento_id | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK13 | Reimportação do mesmo snapshot não gera segunda operação nem arquivo duplicado | PARCIAL_LOCAL | W1/W4: operacao idempotente unitario; sem replay real simultaneo |
| OK14 | Redefinição de período não altera datas civis nem vencimentos por fuso | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK15 | Processo reaberto com motivo e encerrado novamente recebe **novo** marco de 24 meses | PENDENTE | Sem teste integrado do Worker especifico para este contrato |

## Contagem e gate

- **58 contratos distintos** presentes na fonte: **15 parciais locais** e **43 pendentes**; **zero aceites E2E**. A contagem é de contratos, não de testes unitários. 
- **W1–W7:** W1 tem trigger para referência ativa e SQL para crédito; W4 tem CAS e journaling de observação; W6 valida JWT e vínculo; W3 tem somente calendário; W5 tem somente um comando financeiro; W7 tem verificação R2 sintética e expurgo desligado; W2 está parcialmente guardado na DDL prévia. Nenhuma obrigação W1–W7 está inteiramente encerrada.
- O bootstrap `web/src/index.js` não importa módulos R7 e nenhuma nova rota operacional foi publicada. D1 HML permanece vazio e sem migrations aplicadas.
- Para aprovação: completar as 58 linhas com **teste negativo e positivo do fluxo real**, incluindo testes de cliente HTTP no runtime workerd/D1/R2, testes de concorrência, auditoria dos permissivos e plano de rollback/backup. O momento de migrar dados reais permanece a última fase do app homologado.
