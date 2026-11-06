# Contratos de integridade e matriz de testes adversariais — V1

> **Estado:** especificação de testes antes do DDL. **8 ensaios locais de primitivas SQLite passaram** na CI da PR #6 (run 42296433469), com [código reproduzível](../../tests/test_modelo_sqlite_v1.py). São um *spike parcial*, NÃO a execução dos 58 contratos completos nem teste remoto do D1. Os casos abaixo são **critérios para a próxima rodada**. Fontes: [modelo relacional candidato](MODELO_RELACIONAL_CANDIDATO_V1.md), legado de código/testes do Apps Script e [matriz 350/350](MATRIZ_COBERTURA_LEGADO_V1.md).

## Portões mínimos de rejeição (fail-closed)

| ID | Cenário que deve **falhar sem efeito parcial** | Camada exigida |
| --- | --- | --- |
| FK01 | Inserir item de empenho de uma licitação diferente do empenho, apesar de ambos os IDs existirem | FK **composta**, CHECK/transaction |
| FK02 | Inserir item de compra ligado a um empenho diferente da compra | FK composta |
| FK03 | Inserir item de envio de compra associada a outro empenho | FK composta |
| FK04 | Inserir item de NF de outro empenho | FK composta |
| FK05 | Associar órgão/fornecedor/documento de outra empresa ao registro atual | FK composta com empresa + autorização backend |
| FK06 | Excluir órgão ou fornecedor que já possui registros comerciais | FK RESTRICT |
| Q01 | Ganhar mais unidades do que as previstas | CHECK/serviço |
| Q02 | Empenhar quantidade total acima da ganha em documentos confirmados | Serviço transacional com concorrência |
| Q03 | Comprar quantidade confirmada maior que a empenhada | Serviço transacional |
| Q04 | Enviar mais unidades do que foram compradas ou remeter item de compra rascunho | Serviço transacional |
| Q05 | Registrar aceite + recusa acima da quantidade enviada ou recusa sem motivo | CHECK/serviço |
| Q06 | Faturar mais unidades que a demanda empenhada, inclusive em duas NFs concorrentes | Serviço transacional |
| Q07 | Alterar características/preço de item já comprometido sem cumprir regra de proteção | Serviço com snapshot/revisão |
| Q08 | Confirmar NF de valor diferente da soma dos itens ou parcelas | Serviço transacional |
| FIN01 | Duplicar número de parcela dentro da mesma NF | UNIQUE |
| FIN02 | Creditar mais que o saldo bruto disponível somando dinheiro + retenções | Serviço transacional |
| FIN03 | Estornar recebimento de outra parcela, do tipo ESTORNO, ou repetir estorno | FK composta + UNIQUE parcial + serviço |
| FIN04 | Estorno com data civil ou valor diferente do original | Serviço; evento imutável |
| FIN05 | Lançar retenção **prevista** como crédito recebido | DTO/serviço de domínio |
| FIN06 | Dar baixa em título cancelado, dar baixa duas vezes ou desfazer baixa inexistente | Serviço com CAS e UNIQUE de reversão |
| FIN07 | Tratar desfazer boleto como transferência bancária negativa | Teste de projeção financeira |
| FIN08 | Trocar status/valor de boleto no frontend sem revisão vigente | CAS, autorização backend |
| FIN09 | Receber em processo comercial encerrado sem reabertura e motivo | Serviço |
| REC01 | Gerar duas vezes a mesma competência após baixa, cancelamento ou retomada | UNIQUE e idempotência |
| REC02 | Dia 31 em fevereiro deriva para março ou fixa dia 28 para meses seguintes | Calendário civil |
| REC03 | Mudar valor reescrevendo mês atual, passado, pago ou cancelado | Serviço/revisão |
| REC04 | Encerrar antes de competência futura já paga; recriar título cancelado por encerramento | Serviço + UNIQUE |
| REC05 | Somar valor da regra mensal e valor do título no mesmo total | Consulta financeira |
| DOC01 | Vínculo documental sem dono, com 2 donos ou ID de entidade inexistente | CHECK exatamente 1 + 11 FKs |
| DOC02 | Vincular documento de outra empresa ao título; tornar 2 documentos ativos no mesmo papel | FK composta + UNIQUE parcial |
| DOC03 | Marcar upload como válido após falha R2 ou sem confirmar bytes/hash | Outbox/serviço |
| DOC04 | Substituir comprovante apagando versão anterior | FK/imutabilidade |
| DOC05 | Arquivar com 23 meses, boleto fornecedor aberto, saldo a receber ou bloqueio legal | Job de retenção |
| DOC06 | Apagar R2 antes de confirmar leitura/hash no Drive, backup e sobreposição de 30 dias | Job/integração |
| DOC07 | Arquivar conta DIVERSO sem licitação por política de encerramento da licitação | Job deve negar |
| ACC01 | Usuário autenticado por Google, mas sem permissão para a empresa/entidade/ação | Autorização Worker |
| ACC02 | Cliente muda `empresa_id`/`ator_id` no corpo para acessar outro registro | Autorização Worker |
| OPR01 | Mesmo `operacao_id` e hash diferentes ou mesmo pedido duplicado | UNIQUE + operação |
| OPR02 | Confirmação de e-mail incerta provoca reenvio automático no mesmo horário | Outbox/journal |
| MIG01 | Planilha tem ID duplicado/ausente, fórmula, data inválida ou URL sem acesso e importador descarta linha | Quarentena e reconciliação |
| MIG02 | Importação repetida duplica recorrência, baixa, estorno ou versão de anexo | UNIQUE + mapa de origem |
| MIG03 | Documento em Drive histórico não é acessível no novo aplicativo e é contado como migrado | Gate do cutover |
| MIG04 | Perda de 1 registro/anexo de 350 campos gera relatório de 100% migrado | Reconciliação exaustiva |

## Portões positivos obrigatórios

| ID | Cenário legítimo que deve **funcionar** |
| --- | --- |
| OK01 | Licitação parcialmente ganha com 2 empenhos, compras e entregas parciais, NF antes da entrega |
| OK02 | NF com duas parcelas e crédito parcial + retenção confirmada que liquidam o saldo corretamente |
| OK03 | Estorno integral corrige o **período civil original**, preservando o original no diário |
| OK04 | Título fornecedor com valor efetivo de pagamento diferente do nominal |
| OK05 | Título DIVERSO avulso **sem boleto/anexo**, pago depois com comprovante |
| OK06 | Recorrência com primeiro mês de arquivo opcional e outros meses sem anexos copiados |
| OK07 | Recorrência dia 29/30/31, fevereiro bissexto, virada dezembro/janeiro e reexecução do agendador |
| OK08 | Boleto fornecedor permanece aberto após encerramento **comercial**, mas bloqueia arquivo histórico |
| OK09 | Nota fiscal de compra do fornecedor é vinculada à **compra**; NF de venda fica com a **NF** do órgão |
| OK10 | Usuário só de consulta acessa documentos permitidos sem escrever |
| OK11 | Legado pago sem data/valor efetivo conhecido é preservado sem atribuição de `0` nem pagamento fabricado |
| OK12 | Anexo histórico com várias versões preservadas e transição R2 → Drive sem alterar `documento_id` |
| OK13 | Reimportação do mesmo snapshot não gera segunda operação nem arquivo duplicado |
| OK14 | Redefinição de período não altera datas civis nem vencimentos por fuso |
| OK15 | Processo reaberto com motivo e encerrado novamente recebe **novo** marco de 24 meses |

## Testes de infraestrutura e limites

- Executar com **SQLite local** com `PRAGMA foreign_keys=ON` e `PRAGMA foreign_key_check` após fixtures. Conferir `PRAGMA integrity_check`, índices UNIQUE, CHECK e vínculos parentais e escopados.
- Exercitar `db.batch()` e lógica CAS da futura API D1; **não** presumir que um `SELECT` numa requisição e `UPDATE` na seguinte formam transação. Para somatórios concorrentes, planejar guardas/revisões compartilhadas ou serialização explícita e provar ausência de corrida.
- Testar conflitos de mesma referência em empresa diferente, usuário desativado, revisão obsoleta, pedido interrompido após upload R2 e reapresentação do **mesmo arquivo**.
- Testar grandes importações em lotes paginados; respeitar limites D1 vigentes de colunas, tamanho de linha, bound parameters e subrequests. Não guardar base64 e PDF no banco.
- Testar recuperação/restauração de backup sem sobrescrever o acervo de origem.
- A CI de contexto não certifica SQL nem correta contabilidade. Só aprovar DDL com testes específicos positivos e negativos e revisão adversarial independente.

## Riscos ainda não encerrados

1. Compatibilidade de **todos os valores reais** das planilhas não pode ser demonstrada apenas lendo GitHub; será necessário inventário final, quarentena de exceções e comparação origem × destino.
2. FKs compostas com colunas redundantes de escopo exigem DDL revisado e testes de inconsistência; uma FK simples por ID **não atende** a este contrato.
3. Uma tabela `documento_vinculos` com 11 FKs tipadas exige índices parciais/compostos específicos por papel/dono e validação da empresa de cada referência. Se a implementação não provar isso, dividir em tabelas de vínculo por entidade.
4. Estados de estorno de crédito, desfazimento de baixa de boleto e devolução bancária são conceitos **distintos**, nunca sobrecarregar uma tabela com os três sem discriminação.
5. Compromissos de contas avulsas desvinculadas precisam de temporalidade própria antes de qualquer regra automática de exclusão.
6. Confirmar a política de FKs/transações do D1 e detalhes de acesso do Drive perto da implementação; recursos e limites podem mudar.

**Veredito de revisão interna:** `PROPOSTA_CONSISTENTE_COM_RESSALVAS`. O desenho está pronto para ser discutido e derivar DDL experimental local, mas **não é prova de que a modelagem esteja aprovada para produção**. Nenhuma tabela foi criada.
