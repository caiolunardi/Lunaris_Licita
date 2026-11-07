# R7 — Matriz honesta dos 58 contratos funcionais

- **Rodada:** `LICITA-ROD-20261107-020`.
- **Fonte:** [contratos V1](CONTRATOS_TESTES_RELACIONAIS_V1.md), 43 rejeicoes e 15 fluxos positivos.
- **Estado:** `R7_EM_IMPLEMENTACAO` — nenhuma linha autorizada como `APROVADO_E2E`.
- **Conceito:** `PARCIAL_LOCAL` indica somente prova em SQL/Node sintético, **não** cumprimento completo; `PENDENTE` não foi demonstrado na R7 atual. Os 283 testes anteriores de DDL não são 283 contratos de serviço.
- **Protocolo:** revisar caso por caso em Worker real testável com D1/R2 locais, falhas, papéis, concorrência, índices, retries e reauditoria independente antes de D1 remoto.

| ID | Critério negativo/positivo | Estado R7 | Evidência/lacuna |
| --- | --- | --- | --- |
| FK01 | Inserir item de empenho de uma licitação diferente do empenho, apesar de ambos os IDs existirem | PARCIAL_LOCAL | SQLite FK composta no modelo; falta fluxo HTTP específico por entidade |
| FK02 | Inserir item de compra ligado a um empenho diferente da compra | PARCIAL_LOCAL | SQLite FK composta no modelo; falta fluxo HTTP de compra completo |
| FK03 | Inserir item de envio de compra associada a outro empenho | PARCIAL_LOCAL | SQLite FK composta no modelo; falta fluxo HTTP de remessa completo |
| FK04 | Inserir item de NF de outro empenho | PARCIAL_LOCAL | SQLite FK composta no modelo; falta confirmação completa NF via Worker |
| FK05 | Associar órgão/fornecedor/documento de outra empresa ao registro atual | PARCIAL_LOCAL | FK composta empresa + consulta JWT de empresa em Workerd local; faltam rotas de todos donos |
| FK06 | Excluir órgão ou fornecedor que já possui registros comerciais | PARCIAL_LOCAL | FK RESTRICT validada no SQLite; falta serviço de exclusão |
| Q01 | Ganhar mais unidades do que as previstas | PARCIAL_LOCAL | CHECK de quantidade ganha versus prevista, exercitado nas regressões locais; API de resultado pendente |
| Q02 | Empenhar quantidade total acima da ganha em documentos confirmados | PARCIAL_LOCAL | 0006 triggers e 18 ensaios de quantidades; falta comando Worker para empenhos |
| Q03 | Comprar quantidade confirmada maior que a empenhada | PARCIAL_LOCAL | 0006 compra confirmada vs empenho, positivo e negativo; falta Worker completo |
| Q04 | Enviar mais unidades do que foram compradas ou remeter item de compra rascunho | PARCIAL_LOCAL | 0006 despacho vs compra confirmada, entregas parciais; falta Worker completo |
| Q05 | Registrar aceite + recusa acima da quantidade enviada ou recusa sem motivo | PARCIAL_LOCAL | CHECK recebido/recusado e motivo em SQLite; falta serviço de aceite |
| Q06 | Faturar mais unidades que a demanda empenhada, inclusive em duas NFs concorrentes | PARCIAL_LOCAL | 0006 NF emitida vs empenho e NF antes de entrega; falta Worker completo |
| Q07 | Alterar características/preço de item já comprometido sem cumprir regra de proteção | PARCIAL_LOCAL | 0006 bloqueia redução de empenho comprometido; revisão/snapshot Worker pendente |
| Q08 | Confirmar NF de valor diferente da soma dos itens ou parcelas | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FIN01 | Duplicar número de parcela dentro da mesma NF | PARCIAL_LOCAL | UNIQUE de parcela no banco; falta endpoint NF |
| FIN02 | Creditar mais que o saldo bruto disponível somando dinheiro + retenções | PARCIAL_LOCAL | W1/W5: predicado de saldo no INSERT real; falta concorrencia HTTP D1 |
| FIN03 | Estornar recebimento de outra parcela, do tipo ESTORNO, ou repetir estorno | PARCIAL_LOCAL | Workerd local de estorno e duplicata; Drive/banco real ausentes |
| FIN04 | Estorno com data civil ou valor diferente do original | PARCIAL_LOCAL | Workerd copia data e valores originais; integrações externas pendentes |
| FIN05 | Lançar retenção **prevista** como crédito recebido | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| FIN06 | Dar baixa em título cancelado, dar baixa duas vezes ou desfazer baixa inexistente | PARCIAL_LOCAL | R1–R5: CHECK/guardas; falta API de baixa e desfazimento |
| FIN07 | Tratar desfazer boleto como transferência bancária negativa | PARCIAL_LOCAL | Workerd desfazimento não grava ESTORNO bancário; projeções finais pendentes |
| FIN08 | Trocar status/valor de boleto no frontend sem revisão vigente | PARCIAL_LOCAL | W4: CAS provado somente em observacao de titulo, nao em todas operacoes |
| FIN09 | Receber em processo comercial encerrado sem reabertura e motivo | PARCIAL_LOCAL | W5: credito condicional bloqueia licitacao encerrada; faltam outros casos |
| REC01 | Gerar duas vezes a mesma competência após baixa, cancelamento ou retomada | PARCIAL_LOCAL | R1–R6: UNIQUE da competencia; servico materializador completo pendente |
| REC02 | Dia 31 em fevereiro deriva para março ou fixa dia 28 para meses seguintes | PARCIAL_LOCAL | W3: funcao de calendario 29–31 testada; sem materializacao |
| REC03 | Mudar valor reescrevendo mês atual, passado, pago ou cancelado | PARCIAL_LOCAL | Node verifica revisão/versão antiga; revisão transacional completa pendente |
| REC04 | Encerrar antes de competência futura já paga; recriar título cancelado por encerramento | PARCIAL_LOCAL | Node impede regra encerrada e competência histórica; mudança de término pendente |
| REC05 | Somar valor da regra mensal e valor do título no mesmo total | PARCIAL_LOCAL | Título deriva valor da regra sem duplicar modelo; total financeiro ponta a ponta pendente |
| DOC01 | Vínculo documental sem dono, com 2 donos ou ID de entidade inexistente | PARCIAL_LOCAL | CHECK um dono com FKs no núcleo e extensão; Worker documento completo pendente |
| DOC02 | Vincular documento de outra empresa ao título; tornar 2 documentos ativos no mesmo papel | PARCIAL_LOCAL | FK de documento/empresa e unicidade ativa na R6; API documental pendente |
| DOC03 | Marcar upload como válido após falha R2 ou sem confirmar bytes/hash | PARCIAL_LOCAL | W7: hash real em bytes sinteticos; falta upload R2/atestado D1 |
| DOC04 | Substituir comprovante apagando versão anterior | PARCIAL_LOCAL | R1 versões imutáveis e exclusão protegida no SQLite; cópia real/ACL Drive e Worker pendentes |
| DOC05 | Arquivar com 23 meses, boleto fornecedor aberto, saldo a receber ou bloqueio legal | PARCIAL_LOCAL | Gate local de 24 meses, títulos/saldo/bloqueio; backup e Drive reais pendentes |
| DOC06 | Apagar R2 antes de confirmar leitura/hash no Drive, backup e sobreposição de 30 dias | PARCIAL_LOCAL | W7: expurgo bloqueado; falta backup/Drive e 24m+30d testados |
| DOC07 | Arquivar conta DIVERSO sem licitação por política de encerramento da licitação | PARCIAL_LOCAL | Gate local nega tratamento DIVERSO como licitação; integrações pendentes |
| ACC01 | Usuário autenticado por Google, mas sem permissão para a empresa/entidade/ação | PARCIAL_LOCAL | W6: JWT assinado e matriz de papeis local; sem testes HTTP Worker real |
| ACC02 | Cliente muda empresa_id/ator_id no corpo para acessar outro registro | PARCIAL_LOCAL | W6: autor/empresa derivados do servidor em dois comandos; endpoints restantes pendentes |
| OPR01 | Mesmo operacao_id e hash diferentes ou mesmo pedido duplicado | PARCIAL_LOCAL | W1/W4: idempotencia com journal em dois comandos; restam operacoes |
| OPR02 | Confirmação de e-mail incerta provoca reenvio automático no mesmo horário | PARCIAL_LOCAL | Gate local de outbox INCERTO nega reenvio; journal e serviço de e-mail real pendentes |
| MIG01 | Planilha tem ID duplicado/ausente, fórmula, data inválida ou URL sem acesso e importador descarta linha | PARCIAL_LOCAL | Reconciliador sintético rejeita ID duplicado, fórmula, data ruim e origem inacessível; importador real pendente |
| MIG02 | Importação repetida duplica recorrência, baixa, estorno ou versão de anexo | PARCIAL_LOCAL | Reconciliador rejeita duplicação fonte/destino; importer e hash de todas entidades pendentes |
| MIG03 | Documento em Drive histórico não é acessível no novo aplicativo e é contado como migrado | PARCIAL_LOCAL | Reconciliador rejeita arquivos inacessíveis e versões ausentes; Drive real pendente |
| MIG04 | Perda de 1 registro/anexo de 350 campos gera relatório de 100% migrado | PARCIAL_LOCAL | Reconciliador exige 350 campos e linhas iguais; inventário real pendente |
| OK01 | Licitação parcialmente ganha com 2 empenhos, compras e entregas parciais, NF antes da entrega | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK02 | NF com duas parcelas e crédito parcial + retenção confirmada que liquidam o saldo corretamente | PARCIAL_LOCAL | W5: credito+retencao condicional em SQL local; nao homologado de ponta a ponta |
| OK03 | Estorno integral corrige o **período civil original**, preservando o original no diário | PARCIAL_LOCAL | Workerd valida estorno no período civil original sem reescrever crédito; teste externo pendente |
| OK04 | Título fornecedor com valor efetivo de pagamento diferente do nominal | PARCIAL_LOCAL | Workerd paga valor efetivo diferente de nominal; comprovante real pendente |
| OK05 | Título DIVERSO avulso **sem boleto/anexo**, pago depois com comprovante | PARCIAL_LOCAL | Workerd quita DIVERSO sem boleto obrigatório; comprovante posterior real pendente |
| OK06 | Recorrência com primeiro mês de arquivo opcional e outros meses sem anexos copiados | PARCIAL_LOCAL | Workerd gera recorrência sem anexar PDF; histórico real pendente |
| OK07 | Recorrência dia 29/30/31, fevereiro bissexto, virada dezembro/janeiro e reexecução do agendador | PARCIAL_LOCAL | W3: calendario 29–31/leap; geracao completa e retentativa pendentes |
| OK08 | Boleto fornecedor permanece aberto após encerramento **comercial**, mas bloqueia arquivo histórico | PARCIAL_LOCAL | SQL separa encerramento comercial de títulos e gate local recusa arquivo com boleto aberto; Drive real pendente |
| OK09 | Nota fiscal de compra do fornecedor é vinculada à **compra**; NF de venda fica com a **NF** do órgão | PARCIAL_LOCAL | FK papel/dono do documento e papel de NF fornecedor vinculado a compra no SQLite; API documental pendente |
| OK10 | Usuário só de consulta acessa documentos permitidos sem escrever | PARCIAL_LOCAL | W6: papel CONSULTA negado para escrita em teste isolado; sem rotas |
| OK11 | Legado pago sem data/valor efetivo conhecido é preservado sem atribuição de 0 nem pagamento fabricado | PARCIAL_LOCAL | Regressões R2 preservam alegação LEGADO sem inventar zero; cutover real pendente |
| OK12 | Anexo histórico com várias versões preservadas e transição R2 → Drive sem alterar documento_id | PENDENTE | Sem teste integrado do Worker especifico para este contrato |
| OK13 | Reimportação do mesmo snapshot não gera segunda operação nem arquivo duplicado | PARCIAL_LOCAL | W1/W4: operacao idempotente unitario; sem replay real simultaneo |
| OK14 | Redefinição de período não altera datas civis nem vencimentos por fuso | PARCIAL_LOCAL | Datas civis e calendário recorrente em Node, sem conversão de fuso na competência; teste de períodos UI pendente |
| OK15 | Processo reaberto com motivo e encerrado novamente recebe **novo** marco de 24 meses | PARCIAL_LOCAL | R5 ciclos de reabertura em SQLite; timer retenção/Drive real pendente |

## Contagem e gate

- **58 contratos distintos:** **54 parciais locais**, **4 pendentes**, **zero aprovação E2E completa/externa**. "PARCIAL_LOCAL" não é contrato fechado: um caso com prova de DDL, HTTP Workerd local ou gate sintético ainda exige testes de serviço, concorrência, sistemas externos e aceite humano. O Workerd local integrou JWT, D1, R2 sintético e os comandos financeiros; dados reais ainda não foram tocados.ntes na fonte: **54 parciais locais** e **4 pendentes**; **zero aceites E2E remotos**. A contagem é de contratos, não de testes unitários. O Workerd/Miniflare local passou a executar operações reais de crédito, CAS, quitação, desfazimento, estorno e recorrência, mas isso não demonstra os sistemas externos nem a homologação. 
- **W1–W7:** W1 tem trigger para referência ativa e SQL para crédito; W4 tem CAS e journaling de observação; W6 valida JWT e vínculo; W3 tem somente calendário; W5 tem somente um comando financeiro; W7 tem verificação R2 sintética e expurgo desligado; W2 está parcialmente guardado na DDL prévia. Nenhuma obrigação W1–W7 está inteiramente encerrada.
- O bootstrap `web/src/index.js` não importa módulos R7 e nenhuma nova rota operacional foi publicada. D1 HML permanece vazio e sem migrations aplicadas.
- Para aprovação: completar as 58 linhas com **teste negativo e positivo do fluxo real**, incluindo testes de cliente HTTP no runtime workerd/D1/R2, testes de concorrência, auditoria dos permissivos e plano de rollback/backup. O momento de migrar dados reais permanece a última fase do app homologado.
