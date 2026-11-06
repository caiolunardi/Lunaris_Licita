# Modelo de dados — esquema 4

**Situação:** app 0.7.0, 20 tabelas centrais/338 campos, além de NotificacoesEnvios/12 campos (21 abas padrão). [Esquema implementado](../appsscript/Esquema.gs), [contrato e instalação](CONTAS_RECORRENTES_0_7_0.md). A migração 1/2/3 → 4 preserva A:W, acrescenta X:Y de Boletos e cria ContasRecorrentes; versão só muda após preparação completa.

A estrutura real não foi migrada nesta revisão. Situações do inventário conservam observações históricas; publicar código não prepara o Google.

## Inventário

**20 tabelas centrais, na ordem do processo. O diário auxiliar de e-mail fica depois delas.**

| Ordem | Aba | Situação observada | Chave | Finalidade |
| --- | --- | --- | --- | --- |
| 1 | Licitacoes | Nova, a criar | LicitacaoID | Processo comercial e resultado de participação. |
| 2 | ItensLicitacao | Nova, a criar | ItemLicitacaoID | Itens selecionados, proposta e resultado por item. |
| 3 | Empenhos | Nova, a criar | EmpenhoID | Documento recebido e condições de fornecimento. |
| 4 | ItensEmpenho | Nova, a criar | ItemEmpenhoID | Quantidades e produto comprometidos por empenho. |
| 5 | Compras | Nova, a criar | CompraID | Pedido realizado externamente com fornecedor. |
| 6 | ItensCompra | Nova, a criar | ItemCompraID | Produto efetivamente comprado e alocação da demanda. |
| 7 | Envios | Nova, a criar | EnvioID | Despacho e acompanhamento de entrega. |
| 8 | ItensEnvio | Nova, a criar | ItemEnvioID | Quantidades despachadas, aceitas e recusadas. |
| 9 | NotasFiscais | Nova, a criar | NotaFiscalID | NF de venda ao órgão, emitida fora do app. |
| 10 | ItensNotaFiscal | Nova, a criar | ItemNotaFiscalID | Quantidades e preços faturados por item. |
| 11 | Boletos | Existente; ampliar à direita | BoletoID | Obrigações de pagamento a fornecedores e outras contas, preservando o módulo existente. |
| 12 | ContasRecorrentes | Nova na 0.7.0; criada pelo app | RecorrenciaID | Regra mensal de despesa; seus títulos são as obrigações somadas. |
| 13 | ContasReceber | Nova, a criar | ContaReceberID | Uma linha por parcela/direito a receber de uma NF. |
| 14 | Recebimentos | Nova, a criar | RecebimentoID | Créditos e correções por estorno, sem apagar o original. |
| 15 | Orgaos | Nova, a criar | OrgaoID | Órgãos compradores e seus contatos. |
| 16 | Fornecedores | Existente; ampliar à direita | FornecedorID | Cadastro ampliado, mantendo os nomes da coluna A. |
| 17 | Configuracoes | Nova, a criar | Chave | Versão do esquema, progresso de preparação e preferências operacionais. |
| 18 | Historico | Nova, a criar | EventoID | Eventos internos para rastrear mudanças e acompanhamento. |
| 19 | Operacoes | Nova, a criar | OperacaoID | Pedidos de escrita e preparação recuperáveis, com deduplicação. |
| 20 | CotacoesPrecos | Adicionada em 10/10/2026 | CotacaoPrecoID | Cotações de preço com premissas e resultados históricos. |

A linha 1 contém os cabeçalhos e cada linha seguinte representa um registro. As tabelas de itens permitem quantidades parciais sem colunas repetidas Item1/Item2. Historico e Operacoes têm finalidades diferentes: trilha do negócio e recuperação de pedidos.

## Ordem do processo

A ordem das abas foi solicitada por Caio em 07/10/2026. O inventário numerado acima apresenta a organização proposta: etapas comerciais nas posições 1–13, cadastros em 14–15 e suporte técnico em 16–18. A posição dos cadastros/suporte ao final é a solução proposta para manter o percurso principal contínuo.

A ordem de apresentação não obriga a registrar os fatos cronologicamente: boletos e NF continuam podendo surgir antes da entrega. Reordenar abas não altera seus nomes, IDs, colunas ou vínculos. A posição da aba nunca será usada como identidade do registro.

## Convenções

| Tipo | Representação proposta |
| --- | --- |
| ID | UUID estável em texto, nunca número de linha |
| texto | Texto literal; preservar zeros, acentos e conteúdo do documento |
| enum | Valor de catálogo com rótulo legível na interface |
| moeda | Número em BRL na planilha, exibido com duas casas; cálculo em centavos inteiros |
| quantidade | Número positivo, até três casas na proposta; zero permitido apenas em acumuladores |
| data | Dia civil em America/Sao_Paulo, sem deslocamento por conversão UTC |
| instante | Data/hora com referência de fuso; transporte serializado explícito |
| SIM/NÃO | Booleano operacional, preservando a representação atual das colunas legadas |
| URL | Link validado, tratado como dado; não executar conteúdo |
| JSON | Conteúdo estruturado interno de operação/histórico, sem binários |

“Sistema” significa preenchimento pela aplicação. “Condicional” depende da ação/estado. Campo ausente não equivale automaticamente a zero, prazo vencido ou confirmação.

Os quatro metadados presentes nos registros de negócio são CriadoEm, AtualizadoEm, Versao e OperacaoID. Em registros legados, preservar datas históricas desconhecidas como vazias e usar MigradoEm para identificar a preparação.

## Dicionário de campos

A ordem abaixo é a proposta de ordem física. **Boletos A:F e Fornecedores A são fixas e permanecem intactas.** Nas demais abas, o app pode mapear cabeçalhos por nome. Conflitos com colunas existentes exigem revisão; não sobrescrever.

### Licitacoes

Processo comercial e resultado de participação.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| LicitacaoID | ID | Sistema | Chave primária. |
| OrgaoID | ID | Sim | Órgão comprador. |
| Numero | texto | Sim | Número do processo/edital, preservando seu formato. |
| Ano | inteiro | Sim | Ano de identificação. |
| Modalidade | enum/texto | Sim | Pregão, dispensa, outra; catálogo a discutir. |
| Objeto | texto | Sim | Resumo pesquisável. |
| Portal | texto | Não | Nome da plataforma externa. |
| URLProcesso | URL | Não | Link de consulta externa. |
| LimitePropostaEm | instante | Não | Prazo com hora e fuso. |
| InicioDisputaEm | instante | Não | Início com hora e fuso. |
| DecisaoParticipacao | enum | Não | Pendente, participar ou não participar. |
| MotivoDecisao | texto | Condicional | Motivo de não participar/arquivar. |
| SituacaoParticipacao | enum | Sim | Fase de preparação; resultado consolidado deriva dos itens. |
| ArquivoEditalURL | URL | Não | Documento no Drive ou link de referência. |
| ArquivoPropostaURL | URL | Não | Versão comercial aprovada externamente. |
| Responsavel | texto | Não | Referência de operação, sem presumir identidade verificada. |
| EncerradaEm | instante | Condicional | Encerramento humano depois de conferir progressos. |
| MotivoEncerramento | texto | Condicional | Conclusão, perda, cancelamento ou motivo de arquivamento. |
| Observacoes | texto | Não | Notas internas. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### ItensLicitacao

Itens selecionados, proposta e resultado por item.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| ItemLicitacaoID | ID | Sistema | Chave primária. |
| LicitacaoID | ID | Sim | Processo pai. |
| NumeroItem | texto | Sim | Identificação externa única dentro do processo/lote. |
| Lote | texto | Não | Agrupamento comercial; não criar tabela extra no MVP. |
| DescricaoExigida | texto | Sim | Descrição do edital. |
| Unidade | texto | Sim | Unidade de fornecimento. |
| QuantidadePrevista | quantidade | Sim | Quantidade de referência do edital. |
| EspecificacaoExigida | texto | Não | Tensão, BTU, instalação e outros requisitos. |
| ProdutoOfertado | texto | Não | Produto proposto. |
| MarcaOfertada | texto | Não | Marca. |
| ModeloOfertado | texto | Não | Modelo. |
| EspecificacaoOfertada | texto | Não | Características para comparação. |
| ValorReferenciaUnitario | moeda | Não | Referência do edital. |
| CustoEstimadoUnitario | moeda | Não | Custo esperado na compra. |
| FreteEstimado | moeda | Não | Estimativa total desta linha. |
| OutrosCustosEstimados | moeda | Não | Estimativa total desta linha. |
| TributosEstimados | moeda | Não | Valor informado para esta linha; não calcular regra fiscal automática. |
| ValorPropostaUnitario | moeda | Não | Preço oferecido inicialmente. |
| Resultado | enum | Sistema/manual | Pendente, ganho, perdido ou cancelado. |
| QuantidadeGanha | quantidade | Condicional | Quantidade confirmada quando ganho. |
| ValorFinalUnitario | moeda | Condicional | Preço confirmado no resultado ganho. |
| Observacoes | texto | Não | Justificativa de exceções. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### Empenhos

Documento recebido e condições de fornecimento.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| EmpenhoID | ID | Sistema | Chave primária. |
| LicitacaoID | ID | Sim na proposta MVP | Origem comercial; empenho sem processo é pendência P02. |
| Numero | texto | Sim | Número do documento. |
| Ano | inteiro | Sim | Ano do documento. |
| Emissao | data | Sim | Data do documento. |
| RecebidoEm | data | Sim | Recebimento pela empresa. |
| ValorDocumento | moeda | Não | Valor informado no documento, para conferir soma dos itens. |
| ArquivoURL | URL | Sim ao confirmar | Documento do empenho. |
| TextoPrazoEntrega | texto | Não | Cláusula ou referência operacional. |
| MarcoPrazoEntrega | texto | Sim ao confirmar | Evento que inicia a contagem. |
| DataBaseEntrega | data | Condicional | Data real do marco, quando conhecida. |
| PrazoEntregaDias | inteiro | Não | Quantidade de dias informada. |
| TipoDiasEntrega | enum | Não | Corridos, úteis ou data fixa; úteis exigem data final confirmada. |
| DataLimiteEntrega | data | Sim ao confirmar | Data final revisada pelo operador. |
| EnderecoEntrega | texto | Sim ao confirmar | Snapshot conferido, não alterar com edição posterior do órgão. |
| ContatoEntrega | texto | Não | Contato do destinatário. |
| InstrucoesEntrega | texto | Não | Horário, agendamento e restrições. |
| Situacao | enum | Sim | Rascunho, confirmado ou cancelado. |
| MotivoAlteracaoPrazo | texto | Condicional | Histórico conserva valor anterior e autorização. |
| ReferenciaAlteracaoPrazo | texto/URL | Condicional | Evidência da alteração. |
| Observacoes | texto | Não | Notas e motivos de cancelamento. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### ItensEmpenho

Quantidades e produto comprometidos por empenho.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| ItemEmpenhoID | ID | Sistema | Chave primária. |
| EmpenhoID | ID | Sim | Empenho pai. |
| ItemLicitacaoID | ID | Sim | Item de origem. |
| NumeroItemDocumento | texto | Não | Numeração no documento. |
| Descricao | texto | Sim | Snapshot da descrição comprometida. |
| Unidade | texto | Sim | Unidade. |
| Quantidade | quantidade | Sim | Quantidade empenhada. |
| ValorUnitario | moeda | Sim | Preço de venda comprometido. |
| Marca | texto | Não | Marca comprometida. |
| Modelo | texto | Não | Modelo comprometido. |
| Especificacao | texto | Não | Inclui tensão/capacidade se aplicável. |
| Observacoes | texto | Não | Divergência revisada. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### Compras

Pedido realizado externamente com fornecedor.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| CompraID | ID | Sistema | Chave primária. |
| EmpenhoID | ID | Sim | Um empenho por compra no MVP proposto. |
| FornecedorID | ID | Sim | Fornecedor do pedido. |
| NumeroPedido | texto | Não | Referência externa. |
| DataCompra | data | Sim ao confirmar | Data da compra efetiva. |
| Frete | moeda | Não | Custo total do pedido; ausente não equivale a zero confirmado. |
| OutrosCustos | moeda | Não | Custos adicionais informados. |
| CondicaoPagamento | texto | Sim ao confirmar | Forma, parcelas e condição negociada. |
| PrevisaoDespacho | data | Não | Previsão do fornecedor. |
| PrevisaoEntrega | data | Não | Previsão inicial de chegada. |
| ArquivoPedidoURL | URL | Não | Pedido ou comprovante. |
| ArquivoNFFornecedorURL | URL | Não | NF de aquisição, separada da NF de venda. |
| Situacao | enum | Sim | Rascunho, confirmada ou cancelada. |
| Observacoes | texto | Não | Ocorrências e justificativas. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### ItensCompra

Produto efetivamente comprado e alocação da demanda.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| ItemCompraID | ID | Sistema | Chave primária. |
| CompraID | ID | Sim | Pedido pai. |
| ItemEmpenhoID | ID | Sim | Demanda atendida, do mesmo empenho da compra. |
| ProdutoComprado | texto | Sim | Descrição do produto efetivo. |
| Marca | texto | Não | Marca comprada. |
| Modelo | texto | Não | Modelo comprado. |
| Especificacao | texto | Não | Características efetivas para comparação. |
| Unidade | texto | Sim | Unidade compatível com demanda. |
| Quantidade | quantidade | Sim | Quantidade destinada ao empenho. |
| ValorUnitario | moeda | Sim | Custo unitário efetivo. |
| Observacoes | texto | Não | Justificativas aprovadas. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### Envios

Despacho e acompanhamento de entrega.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| EnvioID | ID | Sistema | Chave primária. |
| EmpenhoID | ID | Sim | Um empenho por envio no MVP proposto. |
| Origem | texto | Sim | Fornecedor, empresa ou outra origem. |
| Transportadora | texto | Não | Transportadora ou entrega direta. |
| CodigoRastreio | texto | Não | Referência externa. |
| URLRastreio | URL | Não | Link externo. |
| DataDespacho | data | Condicional | Obrigatória ao marcar despachado. |
| PrevisaoEntrega | data | Não | Estimativa, sem substituir prazo contratual. |
| DataEntrega | data | Condicional | Data efetiva ao confirmar chegada. |
| Recebedor | texto | Não | Pessoa/setor informado. |
| EnderecoEntrega | texto | Sim | Snapshot do destino. |
| ArquivoDespachoURL | URL | Não | Conhecimento ou comprovante. |
| ArquivoEntregaURL | URL | Não | Evidência de recebimento. |
| Situacao | enum | Sim | Planejado, despachado, entregue ou cancelado. |
| Ocorrencia | texto | Não | Atraso, recusa, avaria ou produto divergente. |
| OcorrenciaResolvidaEm | instante | Condicional | Conclusão documentada da ocorrência. |
| Observacoes | texto | Não | Registro complementar. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### ItensEnvio

Quantidades despachadas, aceitas e recusadas.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| ItemEnvioID | ID | Sistema | Chave primária. |
| EnvioID | ID | Sim | Envio pai. |
| ItemCompraID | ID | Sim | Origem da quantidade comprada. |
| Quantidade | quantidade | Sim | Planejada ou efetiva conforme situação do envio. |
| QuantidadeAceita | quantidade | Sistema/manual | Zero até aceite informado. |
| QuantidadeRecusada | quantidade | Sistema/manual | Zero até recusa informada. |
| MotivoRecusa | texto | Condicional | Obrigatório se recusada > 0. |
| Observacoes | texto | Não | Detalhes por item. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### NotasFiscais

NF de venda ao órgão, emitida fora do app.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| NotaFiscalID | ID | Sistema | Chave primária. |
| EmpenhoID | ID | Sim | Um empenho por NF no MVP proposto. |
| Numero | texto | Sim | Número externo. |
| Serie | texto | Não | Série preservada. |
| ChaveAcesso | texto | Não | Preservar zeros; validar formato quando informada. |
| Emissao | data | Sim | Emissão externa. |
| ApresentadaEm | data | Condicional | Apresentação ao órgão, distinta da emissão. |
| Protocolo | texto | Não | Referência de apresentação. |
| ArquivoPDFURL | URL | Sim ao confirmar | PDF de venda. |
| ArquivoXMLURL | URL | Não | XML externo quando disponível. |
| ValorDocumento | moeda | Sim | Total externo para conferência. |
| MarcoPagamento | texto | Não | Evento contratual da contagem. |
| DataBasePagamento | data | Não | Data real do evento. |
| PrazoPagamentoDias | inteiro | Não | Prazo informado. |
| TipoDiasPagamento | enum | Não | Corridos, úteis ou data fixa. |
| Situacao | enum | Sim | Rascunho, emitida, apresentada ou cancelada. |
| Observacoes | texto | Não | Motivo de correção/cancelamento. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### ItensNotaFiscal

Quantidades e preços faturados por item.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| ItemNotaFiscalID | ID | Sistema | Chave primária. |
| NotaFiscalID | ID | Sim | Nota pai. |
| ItemEmpenhoID | ID | Sim | Demanda do mesmo empenho. |
| NumeroItemDocumento | texto | Não | Linha do documento externo. |
| Descricao | texto | Sim | Snapshot do documento. |
| Unidade | texto | Sim | Unidade compatível. |
| Quantidade | quantidade | Sim | Quantidade faturada. |
| ValorUnitario | moeda | Sim | Preço efetivo faturado. |
| Observacoes | texto | Não | Conferência de divergência. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### Boletos

Obrigações de pagamento a fornecedores e outras contas, preservando o módulo existente.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| Fornecedor | texto | Condicional | Coluna A; nome visível de fornecedor preservado, vazio em DIVERSO. |
| Valor | moeda | Sim | Coluna B; valor integral do boleto, numérico em BRL. |
| Vencimento | data | Sim | Coluna C; dia civil. |
| Pago | SIM/NÃO | Sim | Coluna D; pagamento integral informado manualmente. |
| Arquivo | URL | Obrigatório FORNECEDOR; opcional DIVERSO | Coluna E; link do boleto original no Drive; conta sem arquivo continua obrigação válida. |
| Pago em | data | Condicional | Coluna F; data real informada pelo operador, com hoje como sugestão editável. Não inventar data ausente de boleto antigo. |
| BoletoID | ID | Sistema | Coluna G proposta; identificador definitivo. |
| CompraID | ID | Não | Compra vinculada; vazio em boleto avulso/legado. |
| FornecedorID | ID | Novos FORNECEDOR | Fornecedor único; vazio em DIVERSO; ambiguidades antigas ficam para revisão. |
| Observacoes | texto | Não | J: texto livre até 4.000 caracteres, com espaços/quebras/zeros; disponível no cadastro e edição posterior por ID/revisão/histórico; não confundir com DescricaoBoleto. |
| ValorPago | moeda | Condicional | Valor efetivo informado no pagamento integral, que pode diferir do nominal por juros/desconto. Legado desconhecido permanece vazio; não liquidar parcialmente por este campo. |
| ComprovantePagamentoURL | URL | Não | L: link atual do comprovante, distinto de Arquivo (E). Upload opcional por BoletoID em aberto/pago; arquivo na mesma pasta do boleto ou, sem original em DIVERSO, na pasta configurada de boletos. Substituição mantém anterior no Drive/histórico; pagar sem anexo/desfazer conservam link. |
| Cancelado | SIM/NÃO | Sistema | Padrão NÃO para registro válido; motivo obrigatório ao cancelar. |
| MotivoCancelamento | texto | Condicional | Não eliminar o histórico de pagamento. |
| MigradoEm | instante | Legado | Data da identificação inicial; não substitui data de criação. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |
| TipoBoleto | enum | Sistema/seleção | T: FORNECEDOR ou DIVERSO; ausente no legado vira FORNECEDOR na migração. |
| CategoriaDespesa | enum | Condicional | U: obrigatória em DIVERSO; ENERGIA, INTERNET, ALUGUEL, AGUA, TELEFONE, CONDOMINIO, IMPOSTOS, SERVICOS ou OUTROS; vazia em FORNECEDOR. |
| Beneficiario | texto | Condicional | V: obrigatório em DIVERSO, até 120 caracteres; vazio em FORNECEDOR; não cria cadastro. |
| DescricaoBoleto | texto | Não | W: identificação pesquisável, até 500 caracteres, disponível nos dois tipos. |

| RecorrenciaID | ID | Condicional | X: regra de origem; vazio no legado e nas contas avulsas. |
| Competencia | texto | Condicional | Y: YYYY-MM do vencimento; par com RecorrenciaID único e ID do título determinístico. |

### ContasRecorrentes

Regra mensal de conta DIVERSO; não é somada aos indicadores. Não apaga títulos pagos/cancelados ao encerrar.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| RecorrenciaID | ID | Sistema | Identidade estável da repetição. |
| Beneficiario | texto | Sim | Quem recebe; não cria fornecedor. |
| CategoriaDespesa | texto | Sim | Mesmo catálogo de Boletos DIVERSO. |
| DescricaoBoleto | texto | Não | Identificação fixa copiada nos títulos; competência é separada. |
| Valor | moeda | Sim | Valor mensal atual; alterações valem desde o próximo mês e têm histórico. |
| DiaVencimento | inteiro | Sim | 1–31; meses menores usam último dia sem alterar a regra. |
| PrimeiroVencimento | data | Sim | Primeiro mês incluído; deve corresponder ao dia mensal ajustado. |
| UltimaCompetencia | texto | Não | YYYY-MM inclusivo; vazio significa continuidade. |
| CriadoEm | instante | Sistema | Criação da regra. |
| AtualizadoEm | instante | Sistema | Última alteração confirmada. |
| Versao | inteiro | Sistema | Revisão otimista, começando em 1. |
| OperacaoID | ID | Sistema | Pedido de criação/última edição no diário. |

### ContasReceber

Uma linha por parcela/direito a receber de uma NF.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| ContaReceberID | ID | Sistema | Chave primária. |
| NotaFiscalID | ID | Sim | Documento de origem. |
| Parcela | inteiro | Sim | Número único dentro da nota. |
| ValorBruto | moeda | Sim | Valor original da parcela; somas conciliam com a nota. |
| RetencaoPrevista | moeda | Não | Estimativa informada; não liquida saldo. |
| MarcoVencimento | texto | Não | Origem do prazo. |
| DataBase | data | Não | Data real do marco. |
| Vencimento | data | Não | Data confirmada; vazio significa sem previsão. |
| MotivoAjusteVencimento | texto | Condicional | Justificativa ao alterar prazo confirmado. |
| Cancelada | SIM/NÃO | Sistema | Não retirar saldo recebido sem tratamento explícito. |
| MotivoCancelamento | texto | Condicional | Obrigatório ao cancelar. |
| Observacoes | texto | Não | Anotações financeiras. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### Recebimentos

Créditos e correções por estorno, sem apagar o original.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| RecebimentoID | ID | Sistema | Chave primária. |
| ContaReceberID | ID | Sim | Parcela liquidada. |
| TipoMovimento | enum | Sim | RECEBIMENTO ou ESTORNO de registro. |
| EstornoDeID | ID | Condicional | Obrigatório no estorno, apontando ao recebimento original. |
| DataCredito | data | Sim | Data real informada; correção registra também sua data de criação. |
| ValorRecebido | moeda | Sim | Valor efetivamente creditado; zero só quando houver retenção confirmada positiva. |
| RetencaoConfirmada | moeda | Não | Montante comprovado que liquida obrigação sem crédito. |
| ContaDestino | texto | Não | Rótulo/referência, sem credenciais. |
| ComprovanteURL | URL | Não | Documento ou extrato pertinente. |
| ReferenciaExterna | texto | Não | Identificador para conferência de duplicidade. |
| Motivo | texto | Condicional | Obrigatório ao estornar/corrigir. |
| Observacoes | texto | Não | Conferência manual. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### Orgaos

Órgãos compradores e seus contatos.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| OrgaoID | ID | Sistema | Chave primária. |
| Nome | texto | Sim | Nome do órgão/unidade. |
| CNPJ | texto | Não | Identificação quando disponível. |
| UASG | texto | Não | Unidade compradora quando aplicável. |
| Contato | texto | Não | Contato principal. |
| Email | texto | Não | Referência de comunicação. |
| Telefone | texto | Não | Referência de comunicação. |
| EnderecoEntregaPadrao | texto | Não | Sugestão copiada e revisada no empenho. |
| Observacoes | texto | Não | Detalhes operacionais. |
| Ativo | SIM/NÃO | Sistema | Não apagar órgão já vinculado. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### Fornecedores

Cadastro ampliado, mantendo os nomes da coluna A.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| FORNECEDORES | texto | Sim | Coluna A existente; manter título e nomes. |
| FornecedorID | ID | Sistema | Coluna B proposta. |
| CNPJ | texto | Não | Preservar zeros; normalizar somente em campo de busca/comparação. |
| Contato | texto | Não | Pessoa de contato. |
| Email | texto | Não | Referência, sem envio automático. |
| Telefone | texto | Não | Preservar código e zeros. |
| Observacoes | texto | Não | Informações comerciais. |
| Ativo | SIM/NÃO | Sistema | Controla seleção futura sem excluir vínculos anteriores. |
| MigradoEm | instante | Legado | Momento da preparação do registro. |
| CriadoEm | instante | Sistema | Data real de criação; pode ficar vazia em legado de data desconhecida. |
| AtualizadoEm | instante | Sistema | Última alteração efetiva; não mudar numa leitura comum. |
| Versao | inteiro | Sistema | Contador para impedir sobrescrever registro que mudou após abrir a ficha. |
| OperacaoID | ID | Sistema | Referência à última operação de escrita; retomada consulta também o diário Operacoes. |

### Configuracoes

Versão do esquema, progresso de preparação e preferências operacionais.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| Chave | texto | Sim | Chave única de configuração. |
| Valor | texto | Condicional | Valor serializado conforme Tipo; não armazenar segredos. |
| Tipo | enum | Sim | Texto, inteiro, booleano, data, instante ou JSON. |
| Descricao | texto | Não | Finalidade e origem. |
| AtualizadoEm | instante | Sistema | Última mudança da configuração. |

### Historico

Eventos internos para rastrear mudanças e acompanhamento.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| EventoID | ID | Sistema | Chave primária. |
| TipoEntidade | texto | Sim | Entidade afetada. |
| EntidadeID | ID | Sim | Registro afetado. |
| LicitacaoID | ID | Não | Contexto comercial quando existe. |
| Acao | texto | Sim | Criação, alteração, pagamento, vínculo, cobrança, cancelamento etc. |
| DataHora | instante | Sistema | Momento do registro. |
| Ator | texto | Sistema | Identidade verificada quando disponível; não inventar e-mail. |
| OperacaoID | ID | Condicional | Escrita correspondente. |
| Resumo | texto | Sim | Descrição legível. |
| AlteracoesJSON | JSON | Não | Campos necessários antes/depois; não guardar arquivos em base64. |

### Operacoes

Pedidos de escrita e preparação recuperáveis, com deduplicação.

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| OperacaoID | ID | Sistema | Identificador do pedido, reutilizado na repetição da mesma intenção. |
| Tipo | texto | Sim | Cadastro, alteração, vínculo, pagamento, recebimento ou preparação. |
| HashPedido | texto | Sim | Mesmo ID com conteúdo diferente deve ser recusado. |
| Estado | enum | Sim | REGISTRADA, EM_ANDAMENTO, CONCLUIDA, RECUSADA ou PENDENTE_REVISAO. |
| CriadoEm | instante | Sistema | Primeiro registro do pedido. |
| AtualizadoEm | instante | Sistema | Último avanço. |
| Ator | texto | Sistema | Identidade observada quando disponível. |
| EtapaAtual | texto | Não | Checkpoint efetivamente concluído. |
| PlanoJSON | JSON | Sim | IDs e dados mínimos necessários à retomada; não guardar binários. |
| ResultadoJSON | JSON | Condicional | Resultado confirmado e IDs gerados. |
| Erro | texto | Condicional | Diagnóstico necessário, sem credenciais. |

### CotacoesPrecos

Histórico acrescentado por salvamentos explícitos. Consulta usa o snapshot original; reutilização cria outro registro. Moedas são valores em reais, percentuais são pontos percentuais (10 representa 10%) e snapshots usam centavos/inteiros conforme [o contrato](CALCULADORA_DE_PRECOS.md).

| Campo | Tipo | Preenchimento | Regra / significado |
| --- | --- | --- | --- |
| CotacaoPrecoID | ID | Sistema | Identidade estável da cotação. |
| Descricao | texto | Sim | Descrição pesquisável, até 240 caracteres. |
| Fornecedor | texto | Não | Nome livre, até 240 caracteres. |
| Referencia | texto | Não | Processo, órgão ou referência livre. |
| LicitacaoID | ID | Não | Processo existente, quando informado. |
| ItemLicitacaoID | ID | Não | Item do processo indicado. |
| Quantidade | quantidade | Sim | Positiva, até três casas decimais. |
| CustoUnitario | moeda | Sim | Custo unitário informado. |
| CustoEfetivoTotal | moeda | Sistema | Compra, incidências e despesas adicionais. |
| PrecoMinimoUnitario | moeda | Sistema | Limite em centavos que cobre custos no lote. |
| PrecoVendaUnitario | moeda | Sistema | Preço calculado ou testado. |
| ReceitaTotal | moeda | Sistema | Quantidade × preço ofertado, arredondado ao centavo. |
| CustosVendaTotal | moeda | Sistema | Percentuais descontados da receita. |
| LucroTotal | moeda | Sistema | Receita menos custos; pode ser negativo. |
| MargemPercentual | percentual | Sistema | Lucro ÷ receita × 100; vazio sem base. |
| LucroSobreCustoPercentual | percentual | Sistema | Lucro ÷ custo × 100; vazio sem base. |
| Objetivo | enum | Sim | MINIMO, MARGEM, LUCRO_UNITARIO, LUCRO_TOTAL ou TESTAR_PRECO. |
| EntradaJSON | JSON | Sistema | Premissas normalizadas, versionadas. |
| ResultadoJSON | JSON | Sistema | Valores e memória conciliada do momento. |
| VersaoCalculo | inteiro | Sistema | Contrato matemático, inicialmente 1. |
| CotacaoOrigemID | ID | Não | Cotação confirmada usada como origem. |
| Observacoes | texto | Não | Anotações pesquisáveis, até 4.000 caracteres. |
| CriadoEm | instante | Sistema | Instante da criação. |
| CriadoPor | texto | Sistema | Identidade autorizada. |
| Versao | inteiro | Sistema | Inicialmente 1; registros não são atualizados pelo app. |
| OperacaoID | ID | Sistema | Pedido que criou a cotação. |

## Relações e integridade

| Campo de referência | Destino / restrição |
| --- | --- |
| Licitacoes.OrgaoID | Orgaos |
| ItensLicitacao.LicitacaoID | Licitacoes |
| Empenhos.LicitacaoID | Licitacoes |
| ItensEmpenho.ItemLicitacaoID | Item do processo do empenho |
| Compras.FornecedorID | Fornecedores |
| Compras.EmpenhoID | Empenhos |
| ItensCompra.ItemEmpenhoID | Item do empenho da compra |
| Envios.EmpenhoID | Empenhos |
| ItensEnvio.ItemCompraID | Item de compra do empenho do envio |
| NotasFiscais.EmpenhoID | Empenhos |
| ItensNotaFiscal.ItemEmpenhoID | Item do empenho da nota |
| Boletos.CompraID | Compras; opcional em FORNECEDOR, obrigatoriamente vazio em DIVERSO |
| Boletos.FornecedorID | Mesmo fornecedor da compra quando houver vínculo; vazio em DIVERSO |
| ContasReceber.NotaFiscalID | NotasFiscais |
| Recebimentos.ContaReceberID | ContasReceber |
| Recebimentos.EstornoDeID | Recebimento original da mesma conta |

Nenhum vínculo por semelhança de valor/data. Validar referências no servidor antes de gravar. Não excluir fisicamente registro referenciado.

Identificações externas como número de empenho ou NF precisam de chave contextual: órgão + número + ano; emissor + número + série, respectivamente. Duplicidade suspeita requer revisão, não fusão silenciosa.

## Configurações iniciais propostas

| Chave | Valor / origem |
| --- | --- |
| PlanilhaID | ID informado pelo usuário |
| VersaoEsquema | Definir na primeira implementação; não confundir com versão do app |
| EstadoInicializacao | Registro persistente do preparo |
| MigracaoAtual / UltimaEtapaConcluida | Checkpoints |
| InicializacaoIniciadaEm / InicializacaoConcluidaEm | Instantes do preparo |
| UltimoErroInicializacao | Diagnóstico de preparo |
| PastaBoletosID | Pasta já configurada no pacote existente |
| PastaDocumentosID | Pendente de escolha |
| TimeZone | America/Sao_Paulo |
| Localidade | pt_BR |
| AntecedenciaEntregaDias | Padrão proposto 5; confirmar na discussão |
| AntecedenciaFinanceiroDias | Padrão proposto 5; confirmar na discussão |
| RazaoSocialEmpresa / CNPJEmpresa | Informados pelo usuário antes da proposta comercial |
| SaldoBancarioInformado / SaldoInformadoEm | Opcionais; informação manual, sem conciliação |

Dados comerciais reais, senhas, tokens e certificados não pertencem ao repositório.

A preferência individual Sistema/Claro/Escuro não integra Configuracoes: segue o contrato GRADIP e permanece no navegador. Uma eventual política visual geral da aplicação deve ser decidida separadamente, sem gravar preferências individuais na planilha.

## Valores derivados: não criar segunda fonte de verdade

- Total de linha = quantidade × preço unitário, arredondado conforme a política aprovada de centavos.
- Total empenhado = soma dos itens do empenho.
- Custo da compra = soma dos itens + frete + outros custos informados.
- Quantidade enviada efetiva = itens de envios despachados/entregues válidos; planejados não contam como despacho.
- Quantidade entregue aceita = soma de QuantidadeAceita dos envios válidos.
- Quantidade faturada = soma dos itens de notas emitidas/apresentadas válidas.
- Saldo a entregar = quantidade empenhada − quantidade aceita, considerando a regra de troca aprovada.
- Liquidação de parcela = soma de ValorRecebido + RetencaoConfirmada dos créditos, menos os estornos correspondentes.
- Saldo a receber = ValorBruto − liquidação; valor negativo exige revisão explícita.
- Previsão de crédito líquido = ValorBruto − RetencaoPrevista, identificada como previsão.
- Atraso = vencimento conhecido anterior a hoje e saldo positivo em registro válido.
- Situação financeira = aberta, parcial, quitada ou cancelada; atraso aparece como condição separada.
- Margem estimada = receita estimada − custos/tributos estimados; distinguir percentual sobre receita de markup sobre custo.
- Compra e boleto são compromisso/origem e título a pagar: não somar ambos como saídas de caixa.
- Recebimento é valor efetivo; conta a receber/NF é direito/origem: não somar novamente como receita recebida.

Cancelamento não pode ocultar quantidade já entregue ou crédito realizado. Revisões dessas informações precisam de ocorrência/correção documentada.

## Simplificações e extensões

A proposta não cria catálogo de produtos, estoque, tabela de contas bancárias, motor tributário, usuários/perfis próprios ou agenda de tarefas independente. Produtos e condições são snapshots nos itens; contatos ficam nos cadastros.

Cada compra/envio/NF pertence a um empenho no MVP. Se a operação exigir documento abrangendo vários empenhos, acrescentar relações próprias antes de implementar; não colocar lista de IDs em uma célula como substituto.

Um boleto aponta para uma compra. Se houver rateio entre compras, decidir uma tabela de alocação e conservação do valor antes da integração. Pagamento parcial de boleto exigirá movimentos próprios; não simular com múltiplas cópias do mesmo boleto.

Para entrada direta por pedido ou marketplace, a discussão P13 deve definir a entidade de operação, os documentos aplicáveis e o tratamento de empenho ausente. O modelo acima ainda exige origem de licitação/empenho; essa limitação está explícita e não deve ser contornada com registros fictícios. Se incluída na primeira versão, revisar todas as referências e o esquema antes de implementar.

As 18 abas descritas serão preparadas juntas no primeiro uso do app integrado, mesmo que as telas sejam entregues por fatias. Novos campos posteriores serão migrações versionadas.

## Regras derivadas de financeiro no app 0.3.0

Não há mudança no dicionário físico. ContasReceber é o direito bruto/parcela; Recebimentos guarda créditos e estornos integrais vinculados. Dinheiro e retenção confirmada são somados em centavos e liquidados contra o bruto. RetencaoPrevista não liquida.

Saldo, situação, atraso, indicadores, documentação de fornecedor e aptidão de encerramento são derivados na leitura, sem novas colunas. Vencimento vazio é sem previsão. Versao/revisões invalidam fichas após crédito, correção, prova, vencimento ou cobrança.

EstornoDeID aponta um original da mesma parcela, preservando valores/data civil; CriadoEm indica a correção. EncerradaEm/MotivoEncerramento pertencem à licitação/processo e seu histórico conserva a reabertura.

O painel separa custo de compra, nominal de boleto e pagamento efetivo conhecido. O encerramento usa demanda empenhada e avisa sobre ganhos não empenhados. Regras completas: [ESCOPO_ETAPA_3.md](ESCOPO_ETAPA_3.md), [AUDITORIA_CODIGO.md](AUDITORIA_CODIGO.md).


## Extensão técnica de notificações — 0.6.0

O esquema central permanece em 3 (19 tabelas/324 campos). Acrescenta-se a chave NotificacoesBoletos à tabela Configuracoes existente e uma aba técnica NotificacoesEnvios com 12 campos, fora de ESQUEMA e dos hashes comerciais. Base padrão totaliza 20 abas; a ordem das sete etapas permanece.

O [dicionário completo](NOTIFICACOES_BOLETOS_0_6_0.md) documenta JSON e cabeçalhos: EnvioID, DataReferencia, Horario, Destinatario, Estado, CriadoEm, EnviadoEm, QuantidadeBoletos, TotalCentavos, HashResumo, Remetente e Erro. O módulo cria somente o que faltar; configuração inicial pausada não instala relógio.

## Quantidade de próximos boletos — 0.6.1

NotificacoesBoletos ganha quantidadeProximos, inteiro de 1 a 50 (padrão 5). JSON v1 sem a chave é compatível e usa cinco; leitura não grava nem modifica vigência/acionador. Nenhuma tabela/coluna é adicionada. Os campos QuantidadeBoletos e TotalCentavos no diário representam somente os títulos exibidos no resumo. [Detalhes](NOTIFICACOES_BOLETOS_0_6_1.md).

## Compromissos mensais — 0.7.0

RecorrenciaID + Competencia identificam uma única obrigação. Nenhum boleto antigo é convertido ou fundido automaticamente. Arquivo/Observacoes digitados no cadastro pertencem ao primeiro título; os demais começam sem ambos para não repetir códigos de barras. Todas as alterações de regra/geração ficam em Operacoes/Historico.

A janela padrão vai até mês atual+11, mantém atrasados desde o primeiro mês e inclui o primeiro título se a regra começar além dela. Consultar um período futuro amplia até seu fim (até dez anos à frente); lotes de 24 exigem nova atualização antes de devolver totais completos. Notificações ampliam a janela antes de ler os títulos. Versões anteriores abaixo conservam seus esquemas históricos.

Compromissos do período = nominal dos títulos não cancelados com vencimento no intervalo, pagos ou abertos. Abertos do período filtra os não pagos. Total inferior = abertos vencidos + vencimentos restantes no mês atual, sob os filtros da tela. A pagar geral = todos os títulos abertos preparados, inclusive futuros. Nenhum desses indicadores soma o valor da regra de novo.
