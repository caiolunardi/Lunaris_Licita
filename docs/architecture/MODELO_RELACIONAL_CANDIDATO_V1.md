# Modelo relacional D1/SQLite — candidato V1

> **Estado:** modelo lógico candidato para revisão/aceite; **não é migration executável**. O responsável criou `lunaris-licita-hml` vazio (0 tabelas na captura). Não aplicar nada nesse banco nem no Worker de produção antes de derivar/validar o DDL.
>
> **Fontes:** `historico/apps-script-v0.7.0/appsscript/Esquema.gs`, `CatalogoOperacional.gs`, `ValidacaoFluxo.gs`, `FluxoOperacional.gs`, `Boletos.gs`, `Recorrencias.gs`, `Financeiro.gs`, `Operacoes.gs`, `DocumentosEVinculos.gs`, `Precificacao*.gs`, `Notificacoes.gs` e testes do legado. **Matriz 350/350 campos:** [cobertura](MATRIZ_COBERTURA_LEGADO_V1.md). Não foram examinadas linhas reais das planilhas.

## 1. Decisões estruturais

**O que não muda:** 7 áreas de negócio; 1 licitação → N empenhos; 1 empenho → N compras/envios/NFs; cada documento desses pertence a **um só empenho**; quantidades parciais por item; NF de venda pode anteceder entrega; fornecedor e outras contas são categorias distintas; obrigação nominal ≠ saída bancária; previsão de retenção ≠ retenção confirmada; o fechamento comercial não exige boleto de fornecedor quitado; a migração **integral e final** dos registros/anexos é obrigatória.

**Representação:** IDs legados como `TEXT` imutável; novos IDs aleatórios estáveis; dinheiro em `INTEGER` de centavos (nunca float); quantidade em `INTEGER` de milésimos; data civil `YYYY-MM-DD` sem conversão automática por UTC; competência `YYYY-MM` (mês 01–12); instantes de evento ISO UTC. Ausência histórica `NULL` é diferente de `0`, vazio ou informação efetiva desconhecida. Arredondamento comercial **por item**: `arredondar(quantidade_mil * preco_unit_cent / 1000)`, depois somar, conforme implementação original. Limitar produto/SUM para não ultrapassar faixa segura.

**Metadados comuns:** registros mutáveis têm `id, empresa_id, criado_em?, atualizado_em?, versao, operacao_id?, origem_dado(NATIVO|LEGADO), conferencia(VALIDADO|PENDENTE)`. Datas antigas desconhecidas não recebem horários artificiais. Eventos imutáveis têm `id, empresa_id, ocorrido_em?, ator_original?, ator_id?, operacao_id?`. `version`/revisão otimista em todas as escritas; não confiar somente no estado enviado pelo navegador.

**Integridade:** `FOREIGN KEY` com `ON DELETE RESTRICT`/`NO ACTION` para dados financeiros; chaves `UNIQUE` e `CHECK` onde verificáveis localmente. Estados/cancelamentos são lógicos; não apagar fisicamente dados comerciais/financeiros. `empresa_id` em raízes e FKs **compostas incluindo empresa/escopo** nos filhos para evitar vincular registros de empresas ou empenhos diferentes. Campos repetidos exclusivamente para impor FK composta são denormalizações de integridade documentadas, não totais financeiros duplicados. Cloudflare D1 já impõe FK por padrão; não desabilitar para importar.

## 2. Identidade e cadastros

| Tabela | Colunas/índices essenciais | Contrato |
| --- | --- | --- |
| `empresas` | `id PK, nome, documento?, ativo` | Inicialmente uma empresa; domínio preparado para escopo seguro por empresa |
| `usuarios` | `id PK, access_issuer, access_subject, email_normalizado, nome?, ativo`, UNIQUE(issuer,subject) | Google/Cloudflare Access prova identidade; e-mail pode mudar; Worker confere JWT e audiência |
| `usuarios_empresas` | PK(`usuario_id,empresa_id`), `papel,ativo` | Papéis inicialmente ADMIN/OPERADOR/CONSULTA; permissão é verificada no backend |
| `orgaos` | `id PK, empresa_id FK, nome, cnpj?, uasg?, contato?, email?, telefone?, endereco_entrega_padrao?, observacoes?, ativo` | Nunca unir por nome parecido sem decisão; CNPJ parcial único só após validação de legados |
| `fornecedores` | `id PK, empresa_id FK, nome, nome_original_legado?, cnpj?, contato?, email?, telefone?, observacoes?, ativo, legado_migrado_em?` | Nome pode estar duplicado/ambíguo em dados antigos; conservar identificador/proveniência |

Um novo cadastro pode ter restrições de unicidade por nome normalizado verificadas no serviço; a importação preserva cadastros antigos potencialmente ambíguos para revisão, **sem fundi-los**.

## 3. Fluxo comercial (10 tabelas)

| Tabela | PK/FK e campos de domínio | Checks/situações |
| --- | --- | --- |
| `licitacoes` | `id, empresa_id, orgao_id, numero, ano, modalidade, objeto, portal?, url_processo?, limite_proposta_em?, inicio_disputa_em?, decisao_participacao, motivo_decisao?, situacao_participacao, responsavel_texto?, encerrada_em?, motivo_encerramento?, observacoes?` | UNIQUE escopado por órgão+número normalizado+ano somente quando origem conferida; estado de participação separado do encerramento |
| `licitacao_itens` | `id, licitacao_id, lote?, numero_item, descricao_exigida, unidade, quantidade_prevista_mil, especificacao_exigida?, produto_ofertado?, marca_ofertada?, modelo_ofertado?, especificacao_ofertada?, valor_referencia_unit_cent?, custo_estimado_unit_cent?, frete_estimado_cent?, outros_custos_estimados_cent?, tributos_estimados_cent?, valor_proposta_unit_cent?, resultado, quantidade_ganha_mil?, valor_final_unit_cent?, observacoes?` | UNIQUE(licitacao,lote normalizado,item normalizado) para registros válidos; `GANHO` exige quantidade e preço positivos; ganha ≤ prevista |
| `empenhos` | `id, empresa_id, licitacao_id, orgao_id_escopo, numero, ano, emissao?, recebido_em?, valor_documento_cent?, texto_prazo_entrega?, marco_prazo_entrega?, data_base_entrega?, prazo_entrega_dias?, tipo_dias_entrega?, data_limite_entrega?, endereco_entrega?, contato_entrega?, instrucoes_entrega?, situacao, motivo_alteracao_prazo?, referencia_alteracao_prazo?, observacoes?` | Um órgão pode ter vários empenhos; documento confirmado exige arquivo, emissão, endereço e prazo; alteração de prazo requer motivo e referência |
| `empenho_itens` | `id, empenho_id, licitacao_item_id, licitacao_id_escopo, numero_item_documento?, descricao, unidade, quantidade_mil, valor_unit_cent, marca?, modelo?, especificacao, observacoes?` | Item deve pertencer à mesma licitação do empenho; snapshot de produto/preço; não excede quantidade ganha |
| `compras` | `id, empresa_id, empenho_id, fornecedor_id, numero_pedido?, data_compra?, frete_cent?, outros_custos_cent?, condicao_pagamento?, previsao_despacho?, previsao_entrega?, situacao, observacoes?` | 1 empenho por compra; confirmada exige itens/data/condição e fornecedor; não é pagamento |
| `compra_itens` | `id, compra_id, empenho_item_id, empenho_id_escopo, produto_comprado, marca?, modelo?, especificacao, unidade, quantidade_mil, valor_unit_cent, observacoes?` | Origem do mesmo empenho; justificativa se produto divergir; consumo confirmado ≤ item empenhado |
| `envios` | `id, empresa_id, empenho_id, origem?, transportadora?, codigo_rastreio?, url_rastreio?, data_despacho?, previsao_entrega?, data_entrega?, recebedor?, endereco_entrega?, situacao, ocorrencia?, ocorrencia_resolvida_em?, observacoes?` | PLANEJADO/DESPACHADO/ENTREGUE/CANCELADO; envio físico não volta a rascunho; entregue requer data |
| `envio_itens` | `id, envio_id, compra_item_id, empenho_id_escopo, quantidade_mil, quantidade_aceita_mil, quantidade_recusada_mil, motivo_recusa?, observacoes?` | Mesmo empenho; CHECK(aceita+recusada ≤ enviada); recusa exige motivo; não liberar quantidade despachada |
| `notas_fiscais` | `id, empresa_id, empenho_id, orgao_id_escopo, numero?, serie?, chave_acesso?, emissao?, apresentada_em?, protocolo?, valor_documento_cent?, marco_pagamento?, data_base_pagamento?, prazo_pagamento_dias?, tipo_dias_pagamento?, situacao, observacoes?` | **NF de venda ao órgão**; emitida/apresentada exige documento PDF, itens e valor; não confundir com NF do fornecedor da compra |
| `nota_fiscal_itens` | `id, nota_fiscal_id, empenho_item_id, empenho_id_escopo, numero_item_documento?, descricao, unidade, quantidade_mil, valor_unit_cent, observacoes?` | Mesmo empenho; quantidade faturada ≤ empenhada; emissão antes do envio permitida |

Enums exatos do legado: participação `EM_ANALISE|EM_PREPARACAO|AGUARDANDO_DISPUTA|RESULTADO_PENDENTE|CANCELADA`; decisão `PENDENTE|PARTICIPAR|NAO_PARTICIPAR`; resultado item `PENDENTE|GANHO|PERDIDO|CANCELADO`; empenho `RASCUNHO|CONFIRMADO|CANCELADO`; compra `RASCUNHO|CONFIRMADA|CANCELADA`; envio `PLANEJADO|DESPACHADO|ENTREGUE|CANCELADO`; NF `RASCUNHO|EMITIDA|APRESENTADA|CANCELADA`.

**FK de escopo cruzado obrigatória:** `empenho_itens.licitacao_id_escopo` deve ser igual à licitação do empenho **e** do item da licitação; `compra_itens.empenho_id_escopo` igual ao empenho da compra e do item empenhado; `envio_itens.empenho_id_escopo` igual ao empenho do envio e da compra de origem; `nota_fiscal_itens.empenho_id_escopo` igual ao empenho da NF e do item empenhado. Usar `UNIQUE(id,escopo)` nos pais necessários e `FOREIGN KEY(id,escopo)` no DDL. FKs isoladas não bastam. O serviço deve validar também que um título FORNECEDOR vinculado a compra pertence ao **mesmo fornecedor** dessa compra; um vínculo não é correto apenas porque ambas as FKs existem.

**Invariantes com múltiplas linhas:** somatórios de quantidade empenhada/ganha, comprada/empenhada, enviada/comprada e faturada/empenhada; linha fiscal arredondada por item; soma de parcelas = NF. Devem ser conferidos **na mesma transação D1 que altera os registros**, com versão/revisão de todos os pais afetados. Não usar leitura antiga para um novo pagamento, nem `SELECT` isolado seguido de escrita fora de transação.

## 4. Financeiro de saída e recorrência

| Tabela | Campos | Contrato |
| --- | --- | --- |
| `titulos_pagar` | `id, empresa_id, tipo(FORNECEDOR|DIVERSO), compra_id?, fornecedor_id?, fornecedor_nome_original?, beneficiario?, categoria_despesa?, descricao_boleto?, recorrencia_id?, competencia?, valor_nominal_cent, vencimento, observacoes?, cancelado, motivo_cancelamento?, legado_migrado_em?, pagamento_legado_sem_valor_data?` | FORNECEDOR: vínculo de compra opcional; DIVERSO proíbe compra/fornecedor e exige beneficiário/categoria. Arquivo obrigatório só para **novo** título fornecedor confirmado; legado incompleto preservado com flag de conferência |
| `titulo_baixas` | `id, titulo_id, tipo(QUITACAO|DESFAZIMENTO), baixa_original_id?, data_pagamento?, valor_pago_cent?, documento_comprovante_id?, motivo?, criado_em?, ator_id?, operacao_id, origem_dado` | Baixa **integral informada** com valor efetivo distinto do nominal. Desfazimento refere baixa anterior do mesmo título e não é transação bancária; índice parcial único por baixa revertida. Legado pago sem valor/data mantém NULL sem inventar |
| `recorrencias` | `id, empresa_id, beneficiario, categoria_despesa, descricao_boleto?, valor_atual_cent, dia_vencimento, primeiro_vencimento, ultima_competencia?, versao, estado` | Apenas DIVERSO; dia 1–31; término inclusivo; regra não aparece nos totais |
| `recorrencia_revisoes` | `id, recorrencia_id, tipo(VALOR|ENCERRAR), valor_antes_cent?, valor_depois_cent?, fim_antes?, fim_depois?, vigente_a_partir, operacao_id, criado_em` | Registro imutável de alteração; não muda competência paga, atual ou histórica |

**Restrição-chave:** `UNIQUE(recorrencia_id,competencia) WHERE recorrencia_id IS NOT NULL`, com CHECK para `recorrencia_id` e `competencia` ambos preenchidos ou ambos NULL. Cancelar não libera mês. O ID determinístico `rec_ + SHA256(regra_id|YYYY-MM)` usado no legado é preservado; criação nova pode continuar algoritmo para paridade. O mês com dia 31 usa último dia do mês curto e volta ao dia 31 no próximo. O gerador do legado materializa até **mês atual + 11**, amplia projeções solicitadas até **10 anos à frente**, usa lotes de **24 competências** e **não entrega totais parciais como definitivos** durante recuperação.

**Estados de baixa:** a situação aberto/pago/cancelado é uma projeção dos eventos e do título, nunca soma do nominal + compra. Pagamentos de boleto do legado são administrativos: `DESFAZER` conserva comprovante/documento anterior, não representa devolução bancária. Pagamento parcial de boleto fornecedor **não está no escopo funcional atual**; estrutura v1 não vai inventá-lo.

## 5. Financeiro de entrada e precificação

| Tabela | Campos | Contrato |
| --- | --- | --- |
| `contas_receber` | `id, empresa_id, nota_fiscal_id, parcela, valor_bruto_cent, retencao_prevista_cent?, marco_vencimento?, data_base?, vencimento?, motivo_ajuste_vencimento?, cancelada, motivo_cancelamento?, observacoes?` | `UNIQUE(nota_fiscal_id,parcela)`. Soma das parcelas ativas = NF emitida. Prazo sem previsão pode existir com justificativa. Com recebimento registrado, não editar bruto/retencao/numero nem cancelar |
| `recebimentos` | `id, empresa_id, conta_receber_id, tipo_movimento(RECEBIMENTO|ESTORNO), estorno_de_id?, data_credito, valor_recebido_cent, retencao_confirmada_cent, conta_destino?, referencia_externa?, motivo?, observacoes?, criado_em` | Crédito parcial e retenção confirmada (inclusive retenção sem entrada bancária) são permitidos. Estorno integral deve ter mesmo título, valor, retenção e data civil do original; um original no máximo um estorno; nunca estornar estorno |
| `cotacoes_precos` | `id, empresa_id, descricao?, fornecedor_texto?, referencia_texto?, licitacao_id?, item_licitacao_id?, quantidade_mil?, custo_unit_cent?, custo_efetivo_total_cent?, preco_minimo_unit_cent?, preco_venda_unit_cent?, receita_total_cent?, custos_venda_total_cent?, lucro_total_cent?, margem_percentual_escala?, lucro_sobre_custo_escala?, objetivo?, entrada_json, resultado_json, versao_calculo, cotacao_origem_id?, observacoes?, criado_por_texto?` | Snapshot imutável e versionado do motor. Lucro pode ser negativo; preservar JSON histórico sem recalcular versão antiga |

**Estorno FK composta:** `(estorno_de_id,conta_receber_id)` referencia `(id,conta_receber_id)` de `recebimentos`, apoiado por UNIQUE no pai; índice parcial `UNIQUE(estorno_de_id) WHERE estorno_de_id IS NOT NULL`. O banco assegura vínculo/unicidade; igualdade dos valores/data e status do original são verificados pelo serviço transacional. `saldo = bruto - créditos válidos - retenções confirmadas válidas + estornos correspondentes`, sem valores negativos. Referência externa repetida em mesma conta de destino só pode ser reutilizada depois de estorno segundo regra legada.

## 6. Documentos e política de armazenamento

| Tabela | Colunas e relacionamentos | Invariantes |
| --- | --- | --- |
| `documentos` | `id, empresa_id, tipo, titulo?, criado_em?, versao_corrente_id?` | ID lógico independente de R2/Drive |
| `documento_versoes` | `id, documento_id, numero_versao, nome_original, mime_type, tamanho_bytes?, sha256?, enviado_por?, criado_em?, estado_integridade` | `UNIQUE(documento_id,numero_versao)`. Conteúdo imutável; versão anterior não desaparece ao substituir |
| `documento_vinculos` | `id, empresa_id, documento_id, papel, ativo` + **11 FKs tipadas opcionais**: `licitacao_id, licitacao_item_id, empenho_id, compra_id, envio_id, nota_fiscal_id, titulo_pagar_id, titulo_baixa_id, conta_receber_id, recebimento_id, cotacao_id` | `CHECK` soma dos 11 campos não-NULL = **1**; FKs reais, escopo de empresa, índices únicos parciais por dono+papel quando ativo. Nenhum `entity_type/entity_id` frouxo |
| `documento_localizacoes` | `id, versao_id, provedor(R2|DRIVE|URL_EXTERNA), chave_r2?, drive_file_id?, url_externa?, status, hash_verificado?, tamanho_verificado?, verificado_em?` | Uma ou mais cópias; `CHECK` provedor ↔ localizador; URL externa não é prova de arquivo migrado |
| `documento_transferencias` | `id, versao_id, origem_localizacao_id?, destino_provedor, estado, tentativas, erro?, verificado_em?, prazo_sobreposicao_em?, operacao_id` | Estados reentrantes `PENDENTE→COPIANDO→VALIDANDO→SOBREPOSICAO_30_DIAS→ARQUIVADO`; sem marcar sucesso antes de confirmar bytes |
| `documento_bloqueios` | `id, documento_id, motivo, criado_em, liberado_em?, autor` | Bloqueio documental/legal/administrativo impede apagar cópia |

**Papéis mínimos explícitos:** EDITAL, PROPOSTA, EMPENHO, PEDIDO_COMPRA, NF_FORNECEDOR, DESPACHO, ENTREGA, NF_VENDA_PDF, NF_VENDA_XML, BOLETO, COMPROVANTE_PAGAMENTO, COMPROVANTE_CREDITO. Os campos antigos que carregam URLs migram para vínculos documentais, preservando URL legada/proveniência e versões; URL de processo e rastreio permanecem também como referência externa de navegação.

**Novos anexos:** bucket R2 privado, sem `r2.dev` público; chave opaca (não título/CPF) + empresa + versão; upload em estado provisório, hash de bytes/tamanho validado, só depois vínculo ativo. Não presumir que ETag é SHA-256. Controle por Worker com JWT e autorização por registro; logs sem bytes/segredos. Documento pode ter cópias R2 e Drive simultaneamente. O Google OAuth usado para login **não concede** acesso automático ao Drive; isso exigirá integração server-side própria.

**Temporalidade aprovada:** 24 meses de calendário **após o último encerramento comercial válido sem reabertura**, mais verificação de ausência de pendências (inclusive boletos de fornecedor abertos, saldo a receber, inconsistência de compras, ocorrências, bloqueios de documentos). Após cópia verificada ao Drive, manter R2 por **30 dias adicionais** e somente eliminar **a localização R2** com backup recuperável, prova de integridade e nova checagem. Nunca apagar o documento lógico ou usar lifecycle R2 baseado só na idade do upload. Contas DIVERSO independentes de licitação não herdam prazo de 24 meses até política própria.

## 7. Governança, migração e jobs

| Tabela | Campos-chave | Uso |
| --- | --- | --- |
| `licitacao_encerramentos` | `id, licitacao_id, encerrada_em, motivo, encerrada_por?, reaberta_em?, motivo_reabertura?, reaberta_por?` | Histórico de cada ciclo; reabrir invalida elegibilidade anterior e reinicia contagem ao novo encerramento |
| `operacoes` | `id, empresa_id, tipo, hash_pedido, estado, ator_id?, ator_original?, etapa_atual?, plano_json?, resultado_json?, erro?, criado_em?, atualizado_em?` | Idempotência: mesma ID/hash/ator devolve mesmo resultado; ID com novo conteúdo recusa. Operação externa não assume transação distribuída |
| `eventos_auditoria` | `id, empresa_id, tipo_entidade, entidade_id_texto, licitacao_id?, acao, data_hora?, ator_id?, ator_original?, operacao_id?, resumo?, alteracoes_json?` | Append-only; preservar entidade ID histórica textual sem FK falsa; cobrança sem e-mail ao órgão também é evento |
| `tarefas_assincronas` | `id, empresa_id, operacao_id?, tipo, payload_ref, estado, tentativas, executar_em?, lease_ate?, erro?, concluida_em?` | Outbox e retentativa deduplicada para upload, Drive e e-mail; falha incerta não dispara ação duplicada |
| `configuracoes` | `(empresa_id,chave) PK, valor_texto, tipo, descricao?, atualizado_em?` | Só preferências operacionais; segredos OAuth/API em secret manager, não em D1 |
| `notificacoes_preferencias` | `id, empresa_id UNIQUE, ativo, dias_semana_json, horarios_json, quantidade_proximos (1–50), remetente?, vigente_desde?, atualizado_em?` | Regras de horário por São Paulo; não ativar automaticamente envio ao importar uma configuração antiga |
| `notificacoes_destinatarios` | `preferencia_id, email_normalizado, ativo` | `UNIQUE(preferencia_id,email_normalizado)` |
| `notificacoes_envios` | `id, preferencia_id, data_referencia, horario, destinatario_hash, email_protegido?, estado, quantidade_boletos?, total_centavos?, hash_resumo?, remetente?, erro?, criado_em?, enviado_em?` | `UNIQUE(preferencia_id,data_referencia,horario,destinatario_hash)`; estados ENVIADO, RESERVADO, INCERTO, SEM_COTA, BLOQUEADO_DADOS; não reenviar incertos automaticamente |
| `lotes_migracao` | `id, origem_snapshot, hash_origem, versao_mapeamento, estado, iniciado_em, concluido_em?` | Importação final retomável e reconciliável |
| `migracao_referencias` | `id, lote_id, tipo_origem, id_origem_estavel, id_destino, hash_linha, estado` | `UNIQUE(lote_id,tipo_origem,id_origem_estavel)`; IDs ausentes entram na fila de revisão, sem usar linha como identidade definitiva |
| `migracao_itens` | `id, lote_id, entidade_tipo, ref_id?, documento_versao_id?, hash_origem, estado, tentativas, erro?, verificado_em?` | Contagem exata de registros e anexos, exceções explícitas, prova de 100% de cobertura |

**Tabelas de domínio + suporte:** 5 identidades/cadastros, 10 comerciais, 7 financeiras (incluindo cotação e revisão), 6 documentais, 11 operacionais/controle = **39 tabelas lógicas candidatas**. O total físico poderá variar se as FKs tipadas de documentos virarem tabelas dedicadas; isso não autoriza perder o contrato de integridade.

**Arquivo legado de Operacoes/Historico:** `PlanoJSON`/`AlteracoesJSON` devem ser preservados integralmente; payloads grandes/sensíveis podem ficar em armazenamento privado com referência no D1. D1 tem limite de tamanho por linha; não truncar o histórico silenciosamente.

## 8. Regras de banco x regras transacionais

| Garantia | D1 por definição | Serviço/backend transacional |
| --- | --- | --- |
| Identidade/FK no mesmo escopo | PK, UNIQUE, FKs compostas, CHECK | autorização de usuário, validação de JWT e revisão |
| Mês recorrente único | UNIQUE parcial e CHECK de par | cálculo de dia civil, expansão idempotente, alteração só futuros abertos |
| Pagamento/estorno | FK e UNIQUE para reversões | validar saldo, tipo, data, valor do original; gravar histórico junto à alteração |
| Quantidades por etapa | FKs para item e empenho certo | somatórios por estado, concorrência, conservação de saldos |
| Documentos | FKs, UNIQUE de versão e vínculo ativo | validar conteúdo, R2/Drive, ativação só após hash |
| Encerramento/arquivo | FK de ciclo, bloqueios | checklist + 24 meses, 30 dias, retry, backup |
| Migração integral | FK, UNIQUE de mapa e operações | reconciliação 100%, tratamento de órfãos, relatório de divergências |

**Leituras financeiras:** preparar views/consultas SQL, **não armazenar totais conflitantes**. Em boletos: obrigações por data de vencimento (nominal), gastos conhecidos por data real, classificação de pagos sem valor efetivo conhecido. Em entradas: dinheiro recebido + retenção confirmada para saldar parcela; somente dinheiro creditado é receita de caixa, e estornos corrigem o período de data civil do original. Se houver inconsistência, suspender consolidação afetada, nunca mostrar falso zero.

**Índices prioritários:** `licitacoes(empresa_id,orgao_id,ano,numero_normalizado)`, FKs de pais de todas as tabelas de itens, `titulos_pagar(empresa_id,vencimento)`, `titulos_pagar(recorrencia_id,competencia)`, `titulo_baixas(titulo_id,criado_em)`, `recebimentos(conta_receber_id,data_credito)`, `recebimentos(estorno_de_id)` parcial único, `documento_localizacoes(versao_id,provedor,status)`, `documento_transferencias(estado,...)`, `notificacoes_envios(preferencia_id,data_referencia,horario,destinatario_hash)`, `eventos_auditoria(licitacao_id,data_hora)`, `migracao_referencias(lote_id,tipo_origem,id_origem_estavel)`. Testar os planos de consulta antes de acrescentar índices indiscriminadamente.

## 9. Plano de validação antes de criar as tabelas

1. **Aprovação do modelo lógico** e das decisões conservadoras: 1 empresa inicialmente; boleto de fornecedor não parcial; cada compra/envio/NF com um empenho; compra opcional por título; histórico Drive gerenciado pela nova aplicação; nenhuma limpeza automática de contas DIVERSO; documentos sempre versionáveis; papéis internos com mínimo privilégio.
2. Gerar DDL no GitHub em branch própria, com nomes físicos finais e matriz origem → destino atualizada. Fazer `CREATE TABLE`, FK, CHECK, índices e migrações no **SQLite local**. Testar *inserções proibidas* (FK cruzada, competência duplicada, dois estornos, ativo duplicado, empresa errada), cenários positivos e reversões.
3. Validar saldo/quantidades/concorrência com fixtures do legado, incluindo períodos de fechamento, fevereiro bissexto, notas antes da entrega, contas sem PDF, parcelas com retenção, pagos com dados históricos desconhecidos, notas com dados incompletos.
4. Obter revisão independente adversarial, sem transformar CI verde em aceite automático.
5. **Só depois** aplicar DDL no D1 vazio de homologação; conectar somente Worker de homologação isolado. Criar R2 privado de homologação quando os contratos documentais estiverem testados.
6. Desenvolver o aplicativo completo com **dados fictícios** e homologar. Migração real de **todos os Sheets e todos os anexos** é a última fase operacional, com backup, importação idempotente, reconciliação por registro/arquivo, corte controlado e manutenção da origem. Nenhum recadastro manual.

**Prova parcial realizada:** 8 testes SQLite em memória de restrições essenciais, com `PRAGMA foreign_key_check` e `integrity_check`, aprovados no [GitHub Actions 42296433469](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42296433469). O protótipo contém somente um subconjunto das tabelas, e o teste de documento cobre **2 dos 11 donos tipados** — não substitui DDL integral nem os 58 testes previstos. [Código do ensaio](../../tests/test_modelo_sqlite_v1.py).

**Veredito:** `CANDIDATO_V1_PARA_ACEITE`. Cobertura de nomes de campos no código **350/350** (não equivale à conferência da planilha real). Não se deve declarar banco “redondo” sem DDL local e testes de comportamento; este é o contrato que esses testes deverão provar.
