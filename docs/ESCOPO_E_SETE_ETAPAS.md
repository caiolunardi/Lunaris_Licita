# Escopo e sete etapas

**Planejamento original preservado.** Os comportamentos entregues estão nos escopos/relatórios das etapas; a versão atual é 0.3.0. Veja [RELATORIO_ETAPA_3.md](RELATORIO_ETAPA_3.md).

**Situação:** proposta funcional para discussão. Os sete nomes de etapa, a plataforma e a preparação automática da planilha são requisitos confirmados. Os detalhes abaixo são a adaptação proposta a partir das fontes consultadas.

## Princípios operacionais

- Um processo tem itens, valores, prazos e documentos vinculados.
- Resultado da disputa, execução do fornecimento e situação financeira são acompanhados separadamente.
- Empenho não é recebimento; compra não é pagamento; envio não é entrega aceita; NF não é dinheiro recebido.
- Os documentos e atos externos são registrados por quem opera. O app não disputa, paga, emite NF ou confirma crédito bancário por conta própria.
- O caso comum exige poucos campos. Campos complementares aparecem no detalhe.
- As etapas podem coexistir: um fornecedor pode cobrar antes da entrega, uma NF pode ser emitida antes do despacho e um processo pode ter execução parcial.

## Visão dos vínculos

| Relação | Cardinalidade proposta |
| --- | --- |
| Órgão → licitações | Um órgão, várias licitações |
| Licitação → itens / empenhos | Vários itens e vários empenhos |
| Empenho → itens empenhados | Uma ou várias linhas, ligadas ao item da licitação |
| Compra → itens comprados / boletos | Uma ou várias linhas; um ou vários boletos |
| Envio → itens enviados | Quantidades vinculadas aos itens de compra |
| Nota fiscal → itens faturados / contas a receber | Uma ou várias linhas; uma ou várias parcelas |
| Conta a receber → recebimentos | Crédito integral ou vários créditos parciais |

O MVP proposto restringe cada compra, envio e NF a um empenho. Quantidades divididas em registros distintos continuam possíveis. Documentos que abrangem múltiplos empenhos e boletos que abrangem múltiplas compras são decisões em aberto.

## 1. Licitação

**Objetivo:** registrar o que será disputado e o que foi ganho.

Entrada mínima: órgão, identificação do processo, modalidade, objeto resumido e itens selecionados. Número/ano, UASG, portal, URL, documentos e datas de proposta/disputa complementam o cadastro.

Cada item guarda descrição exigida, unidade, quantidade prevista, especificações relevantes, referência de preço, produto ofertado, marca/modelo e preço final. Para ar-condicionado, registrar tensão, capacidade em BTU e exigência de instalação nos campos de especificação; não fixar esses atributos como únicos tipos de produto.

Funcionalidades propostas:

- Cadastrar manualmente e localizar processos por órgão, número, situação ou período.
- Anexar ou vincular edital e proposta.
- Registrar decisão de participar e motivo de descarte.
- Registrar custo estimado, frete, outros custos e tributos informados para comparação de preço e margem estimada.
- Registrar resultado por item: pendente, ganho, perdido ou cancelado.
- Preparar dados de uma proposta comercial editável; formato/template e geração de arquivo ficam para decisão.
- Guardar o preço final aprovado sem confundi-lo com preço de referência ou proposta inicial.

Situação da participação: em análise, preparação, aguardando disputa, resultado pendente, ganha, parcialmente ganha, perdida ou cancelada. A situação geral por resultado é derivada dos itens quando houver resultado parcial.

**Saída:** itens ganhos disponíveis para o empenho. Ganhar não gera empenho nem receita automaticamente.

## 2. Empenho

**Objetivo:** transformar a autorização recebida do órgão em compromisso de fornecimento.

Entrada: licitação, número/ano do empenho, datas de emissão e recebimento, itens/quantidades, preço unitário, arquivo e prazo de entrega confirmado.

Funcionalidades propostas:

- Registrar o documento recebido por e-mail manualmente.
- Selecionar itens ganhos e preencher quantidades empenhadas.
- Guardar destinatário, endereço, contato e instruções de entrega.
- Informar o prazo e sua origem: texto do documento, marco de contagem, dias, tipo de contagem e data final confirmada.
- Registrar alteração de prazo com motivo e referência da autorização.
- Permitir vários empenhos para uma licitação sem substituir o anterior.
- Exibir valor do documento e soma dos itens; divergência precisa ser resolvida explicitamente.

Estados: rascunho, confirmado ou cancelado. Compra/entrega/faturamento/recebimento são progressos derivados, não novos significados desse estado.

**Saída:** demanda de compra e prazo de fornecimento. Não contar estoque de toda a empresa nem prometer cálculo jurídico de dias úteis no MVP.

## 3. Compra

**Objetivo:** registrar a aquisição feita fora do app.

Entrada: empenho, fornecedor, data/pedido, itens, quantidades, produto adquirido, preço unitário, frete e condições de pagamento.

Funcionalidades propostas:

- Uma ou várias compras por empenho, inclusive em fornecedores diferentes.
- Comparar produto comprado com o comprometido: modelo, tensão, capacidade e demais especificações.
- Guardar pedido, comprovantes, data prevista de despacho e previsão de chegada.
- Registrar condições: à vista, boleto, parcelado ou outra forma.
- Criar/vincular boletos quando forem recebidos, preservando o app existente.
- Separar custo comprometido da quantia efetivamente paga.
- Mostrar compra sem boleto/vencimento informado como pendência documental/financeira.

Estados: rascunho, confirmada ou cancelada. Preparação e despacho são acompanhados pelos envios.

**Saída:** itens disponíveis para despacho e obrigações de pagamento conhecidas. Salvar uma compra não cria um boleto fictício nem marca pagamento.

## 4. Envio

**Objetivo:** acompanhar o transporte e comprovar a entrega.

Entrada: empenho, itens comprados, quantidades, remetente/transportadora, destinatário, previsão e rastreio.

Funcionalidades propostas:

- Registrar retirada, entrega direta do fornecedor ao órgão ou passagem pela empresa.
- Dividir a entrega em mais de um envio.
- Guardar data efetiva do despacho, previsão, rastreio, conhecimento/comprovante e recebedor.
- Registrar entrega confirmada, quantidades aceitas e recusadas.
- Registrar ocorrências: atraso, avaria, produto incorreto, tensão divergente ou recusa.
- Mostrar o que ainda precisa ser entregue por item.
- Registrar necessidade de troca com descrição e acompanhamento.

Estados: planejado, despachado, entregue ou cancelado. Ocorrência permanece visível separadamente; “entregue” não significa automaticamente aceito.

**Saída:** evidência de entrega e saldo de quantidades. Substituições com remessa adicional, devolução e controle de séries exigem a decisão P08; a primeira versão não deve somar uma troca como nova venda.

## 5. Nota fiscal

**Objetivo:** organizar a NF emitida externamente e o direito de receber.

Entrada: empenho, número/série, emissão, chave quando disponível, arquivo, itens, quantidades, valores e entrega/protocolo ao órgão.

Funcionalidades propostas:

- Registrar NF da empresa ao órgão, distinguindo-a da NF do fornecedor.
- Relacionar itens faturados ao empenho, inclusive faturamento parcial.
- Registrar emissão e apresentação/protocolo; são marcos diferentes.
- Guardar PDF e vínculo ao XML quando houver.
- Informar a condição/prazo de pagamento e sua data-base, sem inferir automaticamente que começa na emissão.
- Criar uma ou várias contas a receber com valores e vencimentos revisados.
- Registrar cancelamento ou correção externa com motivo; não apagar recebimentos associados silenciosamente.

Estados: rascunho, emitida, apresentada ou cancelada. A situação financeira é calculada a partir das contas e recebimentos.

**Saída:** valor a receber e prazo confirmado. A emissão fiscal, regras tributárias e certificados permanecem nos sistemas externos.

## 6. Boleto do fornecedor

**Objetivo:** manter o controle existente e conectar cada obrigação à compra.

Preservar cadastro, upload, fornecedor, valor, vencimento, arquivo, marcação como pago, desfazer marcação, busca e total mensal.

Extensões propostas:

- ID estável para cada boleto, independentemente de linha ou ordenação.
- Vínculo opcional com uma compra e fornecedor cadastrado.
- Exibir processo e empenho relacionados quando houver vínculo.
- Manter boletos antigos sem relação comercial como “sem vínculo”.
- Exibir vencidos, vencimento próximo e pendências de compra.
- Preservar confirmação de pagamento e registrar histórico de mudanças.
- Informar a data real do pagamento e, quando conhecido, o valor efetivo e o comprovante, conservando valor nominal e arquivo original do boleto.
- Permitir cancelamento administrativo documentado, com tratamento que não altere retroativamente o dinheiro pago.

O pagamento integral continua sendo o comportamento inicial. Pagamento parcial, PIX/cartão e rateio entre compras dependem de discussão.

**Saída:** obrigação paga ou ainda aberta. Nenhuma integração bancária ou pagamento real é realizado pelo app.

## 7. Recebimento na conta

**Objetivo:** acompanhar o pagamento do órgão e encerrar corretamente o fornecimento.

Entrada: conta a receber, data real do crédito, valor creditado, conta de destino como referência e comprovante/identificador opcional.

Funcionalidades propostas:

- Listar recebimentos previstos e vencidos.
- Registrar crédito integral ou parcial, sem repetir o valor total da NF.
- Separar dinheiro creditado de retenção confirmada que liquida parte da obrigação.
- Guardar comprovante e registrar contatos de cobrança como histórico interno.
- Corrigir registro por estorno documentado, preservando o original.
- Exibir saldo de cada parcela e consolidação por NF, empenho e processo.
- Encerrar a venda quando entrega e recebimento estiverem completos, com decisão humana e nenhuma pendência bloqueante.
- Mostrar separadamente boleto do fornecedor ainda aberto, mesmo depois de o órgão pagar.

**Saída:** crédito verificado manualmente e saldo atualizado. “Sem previsão” deve continuar distinto de “vencido”.

## Painel geral e indicadores

| Indicador | Significado proposto |
| --- | --- |
| Aguardando empenho | Itens ganhos sem demanda empenhada correspondente |
| Prazo de entrega próximo | Empenhos confirmados com saldo de entrega e data próxima |
| Compra sem pagamento documentado | Compra confirmada cujo conjunto de boletos/condições está incompleto |
| A pagar | Boletos não pagos e não cancelados, contados uma única vez |
| A receber | Saldo bruto ainda não liquidado das contas válidas |
| Recebimento previsto | Projeção informada, distinguindo retenção prevista de confirmada |
| Crédito recebido no período | Entradas registradas menos estornos, pela data real |
| Ocorrências abertas | Envios com recusa, troca ou atraso ainda sem solução |

Pode haver um **saldo bancário informado manualmente**, sempre com data da atualização e rótulo explícito. Sem conta financeira completa e todos os movimentos registrados, o app não deve apresentar isso como saldo bancário conciliado ou caixa disponível calculado.

## Controles de quantidades, valores e encerramento

- Quantidade empenhada não deve exceder a quantidade ganha sem justificativa revisada.
- Quantidade comprada destinada ao empenho não deve exceder o saldo da demanda sem decisão explícita.
- Quantidade enviada não deve exceder o saldo comprado; quantidade aceita/recusada não deve exceder a enviada.
- Quantidade faturada não deve exceder a empenhada. Emissão antes do despacho é permitida quando a operação o exige.
- Valores monetários são somados em centavos; não somar novamente a compra e seus boletos como duas despesas.
- Prazos financeiros vêm da condição confirmada do órgão. Nenhum prazo fixo deve ser tratado como regra geral.
- “Venda encerrada” é proposto como conclusão da entrega e do recebimento; “financeiro totalmente encerrado” também exige resolver os pagamentos ao fornecedor. A definição final é P09.

## Exemplo de ponta a ponta

Exemplo fictício para conferir o desenho, sem dados da empresa:

| Etapa | Registro |
| --- | --- |
| Licitação | Dois aparelhos ganhos a R$ 5.000,00 cada |
| Empenho | Duas unidades, total de R$ 10.000,00, com prazo confirmado |
| Compra | Duas unidades a R$ 3.500,00, total de R$ 7.000,00 antes de custos adicionais |
| Envio | Dois despachos de uma unidade, com aceite individual |
| NF | Duas notas de R$ 5.000,00, uma para cada quantidade faturada |
| Boletos | Dois boletos de R$ 3.500,00 vinculados à compra |
| Recebimento | Primeira nota: R$ 2.000,00 + R$ 2.800,00 creditados e R$ 200,00 de retenção confirmada; segunda nota: R$ 5.000,00 creditados |

A primeira conta fica liquidada por R$ 5.000,00, mas o dinheiro creditado foi R$ 4.800,00. O total creditado é R$ 9.800,00, distinto do faturamento de R$ 10.000,00. A retenção aqui é um valor fictício informado, sem recomendação de regra ou alíquota.

Se apenas um boleto foi pago, a venda pode ter entrega e recebimento concluídos, enquanto R$ 3.500,00 continuam a pagar ao fornecedor. Nenhuma dessas somas comprova, isoladamente, margem final ou saldo bancário disponível.

## Fora do MVP proposto

Pedido direto ou marketplace é uma possibilidade motivadora do projeto, ainda pendente P13. O fluxo pós-venda deve poder ser reaproveitado em uma evolução, mas esta documentação não afirma que o modelo atual já aceita empenho ausente ou origem genérica. Essa adaptação deve ser decidida antes de desenvolver os vínculos afetados.

Gabi/IA, OCR, extração automática do edital, importação PNCP, extensão Vigia, disputa automática, resposta a pregoeiro, emissão fiscal, Open Finance, pagamento bancário, SaaS multiempresa, estoque geral, contabilidade completa e geração de recursos administrativos.

Links, documentos e lançamento manual continuam suficientes para operar as sete etapas. Ampliações poderão ser discutidas depois, sem importar o conjunto de recursos do Licita.
