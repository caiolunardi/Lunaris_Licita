# Matriz de cobertura do legado — esquema 4 e notificações (v1)

> **Mapa físico da DDL V1, não dos dados reais**. Revisado confrontando nomes de colunas da migration 0001; o campo aponta para a coluna física ou subsistema documental. Contrato `appsscript/Esquema.gs`: 20 tabelas e 338 campos. Diário técnico `NotificacoesEnvios` em `appsscript/Notificacoes.gs`: 12 campos adicionais. **Total de 350 nomes rastreados**. Os nomes SQL foram conciliados à migration em `migrations/0001_ddl_v1.sql` e são verificados por teste automatizado. Nenhuma base real foi lida. Nenhum registro, campo extra de planilha real ou anexo foi lido aqui.

Todo campo deve preservar valor, ausência, precisão, referência e proveniência. O destino lógico indica transformação, não prova de importação. Arquivos não são armazenados como URL pública no D1.


## 1. Licitacoes → licitacoes (23)

| Campo de origem | Destino proposto |
| --- | --- |
| `LicitacaoID` | `licitacoes.id (PK, preservar ID original)` |
| `OrgaoID` | `licitacoes.orgao_id (FK/identificador estável)` |
| `Numero` | `licitacoes.numero` |
| `Ano` | `licitacoes.ano` |
| `Modalidade` | `licitacoes.modalidade` |
| `Objeto` | `licitacoes.objeto` |
| `Portal` | `licitacoes.portal` |
| `URLProcesso` | `licitacoes.url_processo` |
| `LimitePropostaEm` | `licitacoes.limite_proposta_em` |
| `InicioDisputaEm` | `licitacoes.inicio_disputa_em` |
| `DecisaoParticipacao` | `licitacoes.decisao_participacao` |
| `MotivoDecisao` | `licitacoes.motivo_decisao` |
| `SituacaoParticipacao` | `licitacoes.situacao_participacao` |
| `ArquivoEditalURL` | `documento_vinculos(papel=EDITAL) + versoes/localizacoes (preservar URL original)` |
| `ArquivoPropostaURL` | `documento_vinculos(papel=PROPOSTA) + versoes/localizacoes (preservar URL original)` |
| `Responsavel` | `licitacoes.responsavel_texto` |
| `EncerradaEm` | `licitacoes.encerrada_em + licitacao_encerramentos` |
| `MotivoEncerramento` | `licitacoes.motivo_encerramento + licitacao_encerramentos` |
| `Observacoes` | `licitacoes.observacoes` |
| `CriadoEm` | `licitacoes.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `licitacoes.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `licitacoes.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `licitacoes.operacao_id (proveniência da operação)` |

## 2. ItensLicitacao → licitacao_itens (26)

| Campo de origem | Destino proposto |
| --- | --- |
| `ItemLicitacaoID` | `licitacao_itens.id (PK, preservar ID original)` |
| `LicitacaoID` | `licitacao_itens.licitacao_id (FK/identificador estável)` |
| `NumeroItem` | `licitacao_itens.numero_item` |
| `Lote` | `licitacao_itens.lote` |
| `DescricaoExigida` | `licitacao_itens.descricao_exigida` |
| `Unidade` | `licitacao_itens.unidade` |
| `QuantidadePrevista` | `licitacao_itens.quantidade_prevista_mil (INTEGER, escala 1000)` |
| `EspecificacaoExigida` | `licitacao_itens.especificacao_exigida` |
| `ProdutoOfertado` | `licitacao_itens.produto_ofertado` |
| `MarcaOfertada` | `licitacao_itens.marca_ofertada` |
| `ModeloOfertado` | `licitacao_itens.modelo_ofertado` |
| `EspecificacaoOfertada` | `licitacao_itens.especificacao_ofertada` |
| `ValorReferenciaUnitario` | `licitacao_itens.valor_referencia_unit_cent (INTEGER, escala 100)` |
| `CustoEstimadoUnitario` | `licitacao_itens.custo_estimado_unit_cent (INTEGER, escala 100)` |
| `FreteEstimado` | `licitacao_itens.frete_estimado_cent (INTEGER, escala 100)` |
| `OutrosCustosEstimados` | `licitacao_itens.outros_custos_estimados_cent (INTEGER, escala 100)` |
| `TributosEstimados` | `licitacao_itens.tributos_estimados_cent (INTEGER, escala 100)` |
| `ValorPropostaUnitario` | `licitacao_itens.valor_proposta_unit_cent (INTEGER, escala 100)` |
| `Resultado` | `licitacao_itens.resultado` |
| `QuantidadeGanha` | `licitacao_itens.quantidade_ganha_mil (INTEGER, escala 1000)` |
| `ValorFinalUnitario` | `licitacao_itens.valor_final_unit_cent (INTEGER, escala 100)` |
| `Observacoes` | `licitacao_itens.observacoes` |
| `CriadoEm` | `licitacao_itens.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `licitacao_itens.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `licitacao_itens.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `licitacao_itens.operacao_id (proveniência da operação)` |

## 3. Empenhos → empenhos (25)

| Campo de origem | Destino proposto |
| --- | --- |
| `EmpenhoID` | `empenhos.id (PK, preservar ID original)` |
| `LicitacaoID` | `empenhos.licitacao_id (FK/identificador estável)` |
| `Numero` | `empenhos.numero` |
| `Ano` | `empenhos.ano` |
| `Emissao` | `empenhos.emissao` |
| `RecebidoEm` | `empenhos.recebido_em` |
| `ValorDocumento` | `empenhos.valor_documento_cent (INTEGER, escala 100)` |
| `ArquivoURL` | `documento_vinculos(papel=EMPENHO) + versoes/localizacoes (preservar URL original)` |
| `TextoPrazoEntrega` | `empenhos.texto_prazo_entrega` |
| `MarcoPrazoEntrega` | `empenhos.marco_prazo_entrega` |
| `DataBaseEntrega` | `empenhos.data_base_entrega` |
| `PrazoEntregaDias` | `empenhos.prazo_entrega_dias` |
| `TipoDiasEntrega` | `empenhos.tipo_dias_entrega` |
| `DataLimiteEntrega` | `empenhos.data_limite_entrega` |
| `EnderecoEntrega` | `empenhos.endereco_entrega` |
| `ContatoEntrega` | `empenhos.contato_entrega` |
| `InstrucoesEntrega` | `empenhos.instrucoes_entrega` |
| `Situacao` | `empenhos.situacao` |
| `MotivoAlteracaoPrazo` | `empenhos.motivo_alteracao_prazo` |
| `ReferenciaAlteracaoPrazo` | `empenhos.referencia_alteracao_prazo` |
| `Observacoes` | `empenhos.observacoes` |
| `CriadoEm` | `empenhos.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `empenhos.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `empenhos.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `empenhos.operacao_id (proveniência da operação)` |

## 4. ItensEmpenho → empenho_itens (16)

| Campo de origem | Destino proposto |
| --- | --- |
| `ItemEmpenhoID` | `empenho_itens.id (PK, preservar ID original)` |
| `EmpenhoID` | `empenho_itens.empenho_id (FK/identificador estável)` |
| `ItemLicitacaoID` | `empenho_itens.licitacao_item_id (FK/identificador estável)` |
| `NumeroItemDocumento` | `empenho_itens.numero_item_documento` |
| `Descricao` | `empenho_itens.descricao` |
| `Unidade` | `empenho_itens.unidade` |
| `Quantidade` | `empenho_itens.quantidade_mil (INTEGER, escala 1000)` |
| `ValorUnitario` | `empenho_itens.valor_unit_cent (INTEGER, escala 100)` |
| `Marca` | `empenho_itens.marca` |
| `Modelo` | `empenho_itens.modelo` |
| `Especificacao` | `empenho_itens.especificacao` |
| `Observacoes` | `empenho_itens.observacoes` |
| `CriadoEm` | `empenho_itens.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `empenho_itens.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `empenho_itens.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `empenho_itens.operacao_id (proveniência da operação)` |

## 5. Compras → compras (18)

| Campo de origem | Destino proposto |
| --- | --- |
| `CompraID` | `compras.id (PK, preservar ID original)` |
| `EmpenhoID` | `compras.empenho_id (FK/identificador estável)` |
| `FornecedorID` | `compras.fornecedor_id (FK/identificador estável)` |
| `NumeroPedido` | `compras.numero_pedido` |
| `DataCompra` | `compras.data_compra` |
| `Frete` | `compras.frete_cent (INTEGER, escala 100)` |
| `OutrosCustos` | `compras.outros_custos_cent (INTEGER, escala 100)` |
| `CondicaoPagamento` | `compras.condicao_pagamento` |
| `PrevisaoDespacho` | `compras.previsao_despacho` |
| `PrevisaoEntrega` | `compras.previsao_entrega` |
| `ArquivoPedidoURL` | `documento_vinculos(papel=PEDIDO_COMPRA) + versoes/localizacoes (preservar URL original)` |
| `ArquivoNFFornecedorURL` | `documento_vinculos(papel=NF_FORNECEDOR) + versoes/localizacoes (preservar URL original)` |
| `Situacao` | `compras.situacao` |
| `Observacoes` | `compras.observacoes` |
| `CriadoEm` | `compras.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `compras.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `compras.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `compras.operacao_id (proveniência da operação)` |

## 6. ItensCompra → compra_itens (15)

| Campo de origem | Destino proposto |
| --- | --- |
| `ItemCompraID` | `compra_itens.id (PK, preservar ID original)` |
| `CompraID` | `compra_itens.compra_id (FK/identificador estável)` |
| `ItemEmpenhoID` | `compra_itens.empenho_item_id (FK/identificador estável)` |
| `ProdutoComprado` | `compra_itens.produto_comprado` |
| `Marca` | `compra_itens.marca` |
| `Modelo` | `compra_itens.modelo` |
| `Especificacao` | `compra_itens.especificacao` |
| `Unidade` | `compra_itens.unidade` |
| `Quantidade` | `compra_itens.quantidade_mil (INTEGER, escala 1000)` |
| `ValorUnitario` | `compra_itens.valor_unit_cent (INTEGER, escala 100)` |
| `Observacoes` | `compra_itens.observacoes` |
| `CriadoEm` | `compra_itens.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `compra_itens.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `compra_itens.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `compra_itens.operacao_id (proveniência da operação)` |

## 7. Envios → envios (21)

| Campo de origem | Destino proposto |
| --- | --- |
| `EnvioID` | `envios.id (PK, preservar ID original)` |
| `EmpenhoID` | `envios.empenho_id (FK/identificador estável)` |
| `Origem` | `envios.origem` |
| `Transportadora` | `envios.transportadora` |
| `CodigoRastreio` | `envios.codigo_rastreio` |
| `URLRastreio` | `envios.url_rastreio` |
| `DataDespacho` | `envios.data_despacho` |
| `PrevisaoEntrega` | `envios.previsao_entrega` |
| `DataEntrega` | `envios.data_entrega` |
| `Recebedor` | `envios.recebedor` |
| `EnderecoEntrega` | `envios.endereco_entrega` |
| `ArquivoDespachoURL` | `documento_vinculos(papel=DESPACHO) + versoes/localizacoes (preservar URL original)` |
| `ArquivoEntregaURL` | `documento_vinculos(papel=ENTREGA) + versoes/localizacoes (preservar URL original)` |
| `Situacao` | `envios.situacao` |
| `Ocorrencia` | `envios.ocorrencia` |
| `OcorrenciaResolvidaEm` | `envios.ocorrencia_resolvida_em` |
| `Observacoes` | `envios.observacoes` |
| `CriadoEm` | `envios.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `envios.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `envios.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `envios.operacao_id (proveniência da operação)` |

## 8. ItensEnvio → envio_itens (12)

| Campo de origem | Destino proposto |
| --- | --- |
| `ItemEnvioID` | `envio_itens.id (PK, preservar ID original)` |
| `EnvioID` | `envio_itens.envio_id (FK/identificador estável)` |
| `ItemCompraID` | `envio_itens.compra_item_id (FK/identificador estável)` |
| `Quantidade` | `envio_itens.quantidade_mil (INTEGER, escala 1000)` |
| `QuantidadeAceita` | `envio_itens.quantidade_aceita_mil (INTEGER, escala 1000)` |
| `QuantidadeRecusada` | `envio_itens.quantidade_recusada_mil (INTEGER, escala 1000)` |
| `MotivoRecusa` | `envio_itens.motivo_recusa` |
| `Observacoes` | `envio_itens.observacoes` |
| `CriadoEm` | `envio_itens.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `envio_itens.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `envio_itens.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `envio_itens.operacao_id (proveniência da operação)` |

## 9. NotasFiscais → notas_fiscais (21)

| Campo de origem | Destino proposto |
| --- | --- |
| `NotaFiscalID` | `notas_fiscais.id (PK, preservar ID original)` |
| `EmpenhoID` | `notas_fiscais.empenho_id (FK/identificador estável)` |
| `Numero` | `notas_fiscais.numero` |
| `Serie` | `notas_fiscais.serie` |
| `ChaveAcesso` | `notas_fiscais.chave_acesso` |
| `Emissao` | `notas_fiscais.emissao` |
| `ApresentadaEm` | `notas_fiscais.apresentada_em` |
| `Protocolo` | `notas_fiscais.protocolo` |
| `ArquivoPDFURL` | `documento_vinculos(papel=NF_VENDA_PDF) + versoes/localizacoes (preservar URL original)` |
| `ArquivoXMLURL` | `documento_vinculos(papel=NF_VENDA_XML) + versoes/localizacoes (preservar URL original)` |
| `ValorDocumento` | `notas_fiscais.valor_documento_cent (INTEGER, escala 100)` |
| `MarcoPagamento` | `notas_fiscais.marco_pagamento` |
| `DataBasePagamento` | `notas_fiscais.data_base_pagamento` |
| `PrazoPagamentoDias` | `notas_fiscais.prazo_pagamento_dias` |
| `TipoDiasPagamento` | `notas_fiscais.tipo_dias_pagamento` |
| `Situacao` | `notas_fiscais.situacao` |
| `Observacoes` | `notas_fiscais.observacoes` |
| `CriadoEm` | `notas_fiscais.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `notas_fiscais.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `notas_fiscais.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `notas_fiscais.operacao_id (proveniência da operação)` |

## 10. ItensNotaFiscal → nota_fiscal_itens (13)

| Campo de origem | Destino proposto |
| --- | --- |
| `ItemNotaFiscalID` | `nota_fiscal_itens.id (PK, preservar ID original)` |
| `NotaFiscalID` | `nota_fiscal_itens.nota_fiscal_id (FK/identificador estável)` |
| `ItemEmpenhoID` | `nota_fiscal_itens.empenho_item_id (FK/identificador estável)` |
| `NumeroItemDocumento` | `nota_fiscal_itens.numero_item_documento` |
| `Descricao` | `nota_fiscal_itens.descricao` |
| `Unidade` | `nota_fiscal_itens.unidade` |
| `Quantidade` | `nota_fiscal_itens.quantidade_mil (INTEGER, escala 1000)` |
| `ValorUnitario` | `nota_fiscal_itens.valor_unit_cent (INTEGER, escala 100)` |
| `Observacoes` | `nota_fiscal_itens.observacoes` |
| `CriadoEm` | `nota_fiscal_itens.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `nota_fiscal_itens.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `nota_fiscal_itens.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `nota_fiscal_itens.operacao_id (proveniência da operação)` |

## 11. Boletos → titulos_pagar (25)

| Campo de origem | Destino proposto |
| --- | --- |
| `Fornecedor` | `titulos_pagar.fornecedor_nome_original` |
| `Valor` | `titulos_pagar.valor_nominal_cent` |
| `Vencimento` | `titulos_pagar.vencimento` |
| `Pago` | `titulos_pagar.pago_legado_status + titulo_baixas (eventos de baixa, sem duplicar)` |
| `Arquivo` | `documento_vinculos(papel=BOLETO) + versoes/localizacoes (preservar URL original)` |
| `Pago em` | `titulo_baixas.data_pagamento (NULL possível no legado)` |
| `BoletoID` | `titulos_pagar.id (PK, preservar ID original)` |
| `CompraID` | `titulos_pagar.compra_id (FK/identificador estável)` |
| `FornecedorID` | `titulos_pagar.fornecedor_id (FK/identificador estável)` |
| `Observacoes` | `titulos_pagar.observacoes` |
| `ValorPago` | `titulo_baixas.valor_pago_cent (NULL possível no legado)` |
| `ComprovantePagamentoURL` | `documento_vinculos(papel=COMPROVANTE_PAGAMENTO) + versoes/localizacoes (preservar URL original)` |
| `Cancelado` | `titulos_pagar.cancelado + eventos_auditoria` |
| `MotivoCancelamento` | `titulos_pagar.motivo_cancelamento` |
| `MigradoEm` | `titulos_pagar.legado_migrado_em` |
| `CriadoEm` | `titulos_pagar.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `titulos_pagar.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `titulos_pagar.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `titulos_pagar.operacao_id (proveniência da operação)` |
| `TipoBoleto` | `titulos_pagar.tipo` |
| `CategoriaDespesa` | `titulos_pagar.categoria_despesa` |
| `Beneficiario` | `titulos_pagar.beneficiario` |
| `DescricaoBoleto` | `titulos_pagar.descricao_boleto` |
| `RecorrenciaID` | `titulos_pagar.recorrencia_id (FK/identificador estável)` |
| `Competencia` | `titulos_pagar.competencia` |

## 12. ContasRecorrentes → recorrencias (12)

| Campo de origem | Destino proposto |
| --- | --- |
| `RecorrenciaID` | `recorrencias.id (PK, preservar ID original)` |
| `Beneficiario` | `recorrencias.beneficiario` |
| `CategoriaDespesa` | `recorrencias.categoria_despesa` |
| `DescricaoBoleto` | `recorrencias.descricao_boleto` |
| `Valor` | `recorrencias.valor_atual_cent` |
| `DiaVencimento` | `recorrencias.dia_vencimento` |
| `PrimeiroVencimento` | `recorrencias.primeiro_vencimento` |
| `UltimaCompetencia` | `recorrencias.ultima_competencia` |
| `CriadoEm` | `recorrencias.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `recorrencias.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `recorrencias.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `recorrencias.operacao_id (proveniência da operação)` |

## 13. ContasReceber → contas_receber (16)

| Campo de origem | Destino proposto |
| --- | --- |
| `ContaReceberID` | `contas_receber.id (PK, preservar ID original)` |
| `NotaFiscalID` | `contas_receber.nota_fiscal_id (FK/identificador estável)` |
| `Parcela` | `contas_receber.parcela` |
| `ValorBruto` | `contas_receber.valor_bruto_cent` |
| `RetencaoPrevista` | `contas_receber.retencao_prevista_cent` |
| `MarcoVencimento` | `contas_receber.marco_vencimento` |
| `DataBase` | `contas_receber.data_base` |
| `Vencimento` | `contas_receber.vencimento` |
| `MotivoAjusteVencimento` | `contas_receber.motivo_ajuste_vencimento` |
| `Cancelada` | `contas_receber.cancelada` |
| `MotivoCancelamento` | `contas_receber.motivo_cancelamento` |
| `Observacoes` | `contas_receber.observacoes` |
| `CriadoEm` | `contas_receber.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `contas_receber.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `contas_receber.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `contas_receber.operacao_id (proveniência da operação)` |

## 14. Recebimentos → recebimentos (16)

| Campo de origem | Destino proposto |
| --- | --- |
| `RecebimentoID` | `recebimentos.id (PK, preservar ID original)` |
| `ContaReceberID` | `recebimentos.conta_receber_id (FK/identificador estável)` |
| `TipoMovimento` | `recebimentos.tipo_movimento` |
| `EstornoDeID` | `recebimentos.estorno_de_id (FK ao mesmo título)` |
| `DataCredito` | `recebimentos.data_credito` |
| `ValorRecebido` | `recebimentos.valor_recebido_cent` |
| `RetencaoConfirmada` | `recebimentos.retencao_confirmada_cent` |
| `ContaDestino` | `recebimentos.conta_destino` |
| `ComprovanteURL` | `documento_vinculos(papel=COMPROVANTE_CREDITO) + versoes/localizacoes (preservar URL original)` |
| `ReferenciaExterna` | `recebimentos.referencia_externa` |
| `Motivo` | `recebimentos.motivo` |
| `Observacoes` | `recebimentos.observacoes` |
| `CriadoEm` | `recebimentos.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `recebimentos.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `recebimentos.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `recebimentos.operacao_id (proveniência da operação)` |

## 15. Orgaos → orgaos (14)

| Campo de origem | Destino proposto |
| --- | --- |
| `OrgaoID` | `orgaos.id (PK, preservar ID original)` |
| `Nome` | `orgaos.nome` |
| `CNPJ` | `orgaos.cnpj` |
| `UASG` | `orgaos.uasg` |
| `Contato` | `orgaos.contato` |
| `Email` | `orgaos.email` |
| `Telefone` | `orgaos.telefone` |
| `EnderecoEntregaPadrao` | `orgaos.endereco_entrega_padrao` |
| `Observacoes` | `orgaos.observacoes` |
| `Ativo` | `orgaos.ativo` |
| `CriadoEm` | `orgaos.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `orgaos.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `orgaos.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `orgaos.operacao_id (proveniência da operação)` |

## 16. Fornecedores → fornecedores (13)

| Campo de origem | Destino proposto |
| --- | --- |
| `FORNECEDORES` | `fornecedores.nome_original_legado / nome` |
| `FornecedorID` | `fornecedores.id (PK, preservar ID original)` |
| `CNPJ` | `fornecedores.cnpj` |
| `Contato` | `fornecedores.contato` |
| `Email` | `fornecedores.email` |
| `Telefone` | `fornecedores.telefone` |
| `Observacoes` | `fornecedores.observacoes` |
| `Ativo` | `fornecedores.ativo` |
| `MigradoEm` | `fornecedores.legado_migrado_em` |
| `CriadoEm` | `fornecedores.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `fornecedores.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Versao` | `fornecedores.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `fornecedores.operacao_id (proveniência da operação)` |

## 17. Configuracoes → configuracoes (5)

| Campo de origem | Destino proposto |
| --- | --- |
| `Chave` | `configuracoes.chave (PK escopada por empresa)` |
| `Valor` | `configuracoes.valor_texto (segredos segregados no vault)` |
| `Tipo` | `configuracoes.tipo` |
| `Descricao` | `configuracoes.descricao` |
| `AtualizadoEm` | `configuracoes.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |

## 18. Historico → eventos_auditoria (10)

| Campo de origem | Destino proposto |
| --- | --- |
| `EventoID` | `eventos_auditoria.id (PK, preservar ID original)` |
| `TipoEntidade` | `eventos_auditoria.tipo_entidade` |
| `EntidadeID` | `eventos_auditoria.entidade_id_texto (referência histórica)` |
| `LicitacaoID` | `eventos_auditoria.licitacao_id (FK/identificador estável)` |
| `Acao` | `eventos_auditoria.acao` |
| `DataHora` | `eventos_auditoria.data_hora` |
| `Ator` | `eventos_auditoria.ator_original` |
| `OperacaoID` | `eventos_auditoria.operacao_id (proveniência da operação)` |
| `Resumo` | `eventos_auditoria.resumo` |
| `AlteracoesJSON` | `eventos_auditoria.alteracoes_json` |

## 19. Operacoes → operacoes (11)

| Campo de origem | Destino proposto |
| --- | --- |
| `OperacaoID` | `operacoes.id (PK, preservar ID original)` |
| `Tipo` | `operacoes.tipo` |
| `HashPedido` | `operacoes.hash_pedido` |
| `Estado` | `operacoes.estado` |
| `CriadoEm` | `operacoes.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `AtualizadoEm` | `operacoes.atualizado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `Ator` | `operacoes.ator_original` |
| `EtapaAtual` | `operacoes.etapa_atual` |
| `PlanoJSON` | `operacoes.plano_json / operacoes.resultado_json / operacoes.payload_privado_ref (segundo tamanho e conteúdo)` |
| `ResultadoJSON` | `operacoes.plano_json / operacoes.resultado_json / operacoes.payload_privado_ref (segundo tamanho e conteúdo)` |
| `Erro` | `operacoes.erro` |

## 20. CotacoesPrecos → cotacoes_precos (26)

| Campo de origem | Destino proposto |
| --- | --- |
| `CotacaoPrecoID` | `cotacoes_precos.id (PK, preservar ID original)` |
| `Descricao` | `cotacoes_precos.descricao` |
| `Fornecedor` | `cotacoes_precos.fornecedor_texto` |
| `Referencia` | `cotacoes_precos.referencia_texto` |
| `LicitacaoID` | `cotacoes_precos.licitacao_id (FK/identificador estável)` |
| `ItemLicitacaoID` | `cotacoes_precos.item_licitacao_id (FK/identificador estável)` |
| `Quantidade` | `cotacoes_precos.quantidade_mil (INTEGER, escala 1000)` |
| `CustoUnitario` | `cotacoes_precos.custo_unit_cent (INTEGER, escala 100)` |
| `CustoEfetivoTotal` | `cotacoes_precos.custo_efetivo_total_cent (INTEGER, escala 100)` |
| `PrecoMinimoUnitario` | `cotacoes_precos.preco_minimo_unit_cent (INTEGER, escala 100)` |
| `PrecoVendaUnitario` | `cotacoes_precos.preco_venda_unit_cent (INTEGER, escala 100)` |
| `ReceitaTotal` | `cotacoes_precos.receita_total_cent (INTEGER, escala 100)` |
| `CustosVendaTotal` | `cotacoes_precos.custos_venda_total_cent (INTEGER, escala 100)` |
| `LucroTotal` | `cotacoes_precos.lucro_total_cent (INTEGER, escala 100)` |
| `MargemPercentual` | `cotacoes_precos.margem_percentual_escala (escala definida após conferir motor)` |
| `LucroSobreCustoPercentual` | `cotacoes_precos.lucro_sobre_custo_escala (escala definida após conferir motor)` |
| `Objetivo` | `cotacoes_precos.objetivo` |
| `EntradaJSON` | `cotacoes_precos.entrada_json` |
| `ResultadoJSON` | `cotacoes_precos.resultado_json` |
| `VersaoCalculo` | `cotacoes_precos.versao_calculo` |
| `CotacaoOrigemID` | `cotacoes_precos.cotacao_origem_id (FK/identificador estável)` |
| `Observacoes` | `cotacoes_precos.observacoes` |
| `CriadoEm` | `cotacoes_precos.criado_em (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `CriadoPor` | `cotacoes_precos.criado_por_texto` |
| `Versao` | `cotacoes_precos.versao (metadado/revisão; aceitar NULL histórico quando aplicável)` |
| `OperacaoID` | `cotacoes_precos.operacao_id (proveniência da operação)` |

## 21. NotificacoesEnvios → notificacoes_envios (12)

| Campo de origem | Destino proposto |
| --- | --- |
| `EnvioID` | `notificacoes_envios.id` |
| `DataReferencia` | `notificacoes_envios.data_referencia` |
| `Horario` | `notificacoes_envios.horario` |
| `Destinatario` | `notificacoes_envios.email_protegido + destinatario_hash` |
| `Estado` | `notificacoes_envios.estado` |
| `CriadoEm` | `notificacoes_envios.criado_em` |
| `EnviadoEm` | `notificacoes_envios.enviado_em` |
| `QuantidadeBoletos` | `notificacoes_envios.quantidade_boletos` |
| `TotalCentavos` | `notificacoes_envios.total_centavos` |
| `HashResumo` | `notificacoes_envios.hash_resumo` |
| `Remetente` | `notificacoes_envios.remetente` |
| `Erro` | `notificacoes_envios.erro` |

## Conferência de cobertura

| Verificação | Contagem |
| --- | ---: |
| Tabelas do `Esquema.gs` | 20 |
| Campos do `Esquema.gs` | 338 |
| Campos de `NotificacoesEnvios` | 12 |
| Nomes com destino lógico | **350/350** |
| Linhas reais da produção inspecionadas | 0 |

**Limites:** eventual coluna extra real, fórmula, documento fora do cadastro e informação inconsistente ainda exigem inventário integral na fase final de migração. Cobertura do dicionário não implica compatibilidade já comprovada do banco ou migração bem-sucedida.
