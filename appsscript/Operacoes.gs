/** Diário de pedidos: não simula transação entre Drive e Sheets. */
/** Auditoria: Consulta pedido por ID estável no diário; não presume resultado pela interface. */
function obterOperacao_(ss, id) { return localizar_(tabela_(ss, 'Operacoes'), 'OperacaoID', id); }
/** Auditoria: Confere dono e hash; reutilizar um ID com outra intenção é conflito. */
function conferirOperacao_(op, ator, hash) {
  if (op.Ator !== ator) throw new Error('Esta operação pertence a outro operador.');
  if (hash && op.HashPedido !== hash) throw new Error('Mesmo identificador com conteúdo diferente. Consulte o pedido original.');
}
/** Auditoria: Persiste o plano antes dos efeitos; repetir ID/hash obtém a operação original. */
function registrarOperacao_(ss, id, tipo, hash, ator, plano) {
  const t = tabela_(ss, 'Operacoes'), existente = obterOperacao_(ss, id);
  if (existente) { conferirOperacao_(existente, ator, hash); return existente; }
  inserir_(t, { OperacaoID: id, Tipo: tipo, HashPedido: hash, Estado: 'REGISTRADA', CriadoEm: new Date(), AtualizadoEm: new Date(),
    Ator: ator, EtapaAtual: 'PLANO', PlanoJSON: jsonSeguro_(plano) });
  return obterOperacao_(ss, id);
}
/** Auditoria: Registra progresso/resultado no diário; não equivale a commit transacional em Sheets/Drive. */
function checkpoint_(ss, op, campos) {
  atualizarCampos_(tabela_(ss, 'Operacoes'), op._linha, Object.assign({ AtualizadoEm: new Date() }, campos));
  Object.assign(op, campos);
}
/** Auditoria: Devolve estado, etapa, erro e resultado conhecidos, sem expor o plano interno completo. */
function respostaOperacao_(op) {
  return { estado: op.Estado, operacaoID: op.OperacaoID, etapa: op.EtapaAtual, erro: String(op.Erro || ''),
    resultado: op.ResultadoJSON ? JSON.parse(op.ResultadoJSON) : null };
}
/** Auditoria: Endpoint de diagnóstico autenticado; leitura não repete efeitos nem cria pedido. */
function consultarOperacao(id) {
  const ator = autorizar_(); id = idPedido_(id);
  return comTrava_(() => {
    const ss = abrirBase_(); exigirBasePronta_(ss);
    const op = obterOperacao_(ss, id);
    if (!op) return { estado: 'INEXISTENTE', operacaoID: id };
    conferirOperacao_(op, ator);
    return respostaOperacao_(op);
  });
}
/** Auditoria: Endpoint autenticado que executa o plano persistido sob a mesma identidade/ID. */
function retomarOperacao(id) {
  const ator = autorizar_(); id = idPedido_(id);
  return comTrava_(() => {
    const ss = abrirBase_(); exigirBasePronta_(ss);
    const op = obterOperacao_(ss, id);
    if (!op) return { estado: 'INEXISTENTE', operacaoID: id };
    conferirOperacao_(op, ator);
    return executarOperacao_(ss, op, null);
  });
}
/** Auditoria: Confere hash/tipo/tamanho do arquivo original antes de continuar upload pendente. */
function reenviarArquivoOperacao(dados) {
  const ator = autorizar_();
  const id = idPedido_(dados && dados.operacaoID);
  const entradaArquivo = dados && dados.arquivo;
  return comTrava_(() => {
    const ss = abrirBase_(); exigirBasePronta_(ss);
    const op = obterOperacao_(ss, id);
    if (!op) throw new Error('Pedido não encontrado.');
    conferirOperacao_(op, ator);
    if (!['CADASTRAR_BOLETO','ANEXAR_DOCUMENTO','ANEXAR_COMPROVANTE_BOLETO','PAGAR_BOLETO'].includes(op.Tipo)) throw new Error('Este pedido não recebe arquivo.');
    const p = JSON.parse(op.PlanoJSON);
    if (!p.arquivo) throw new Error('Este pedido não recebe arquivo.');
    const arquivo = op.Tipo === 'ANEXAR_DOCUMENTO' ? validarArquivoDocumento_(entradaArquivo,p.campo) : validarArquivo_(entradaArquivo);
    if (arquivo.sha256 !== p.arquivo.sha256 || arquivo.mimeType !== p.arquivo.mimeType || arquivo.tamanho !== p.arquivo.tamanho) throw new Error('O arquivo difere do original. Selecione o mesmo conteúdo.');
    return executarOperacao_(ss, op, arquivo.bytes);
  });
}
/** Auditoria: Despacha apenas tipos reconhecidos; conclusão exige efeitos e histórico; falha pode deixar pedido pendente. */
function executarOperacao_(ss, op, bytes) {
  if (op.Estado === 'CONCLUIDA') return respostaOperacao_(op);
  if (op.Estado === 'RECUSADA') return respostaOperacao_(op);
  try {
    checkpoint_(ss, op, { Estado: 'EM_ANDAMENTO', Erro: '' });
    const p = JSON.parse(op.PlanoJSON);
    if (op.Tipo === 'CADASTRAR_BOLETO') aplicarCadastro_(ss, op, p, bytes);
    else if (op.Tipo === 'PAGAR_BOLETO' || op.Tipo === 'DESFAZER_PAGAMENTO') aplicarPagamento_(ss, op, p, bytes);
    else if (op.Tipo === 'ANEXAR_COMPROVANTE_BOLETO') aplicarComprovanteBoleto_(ss, op, p, bytes);
    else if (op.Tipo === 'OBSERVACOES_BOLETO') aplicarObservacoesBoleto_(ss, op, p);
    else if (op.Tipo === 'GERAR_CONTA_RECORRENTE') aplicarPlanoFinanceiro_(ss,op,p);
    else if (op.Tipo === 'ALTERAR_CONTA_RECORRENTE') aplicarAlteracaoRecorrencia_(ss,op,p);
    else if (op.Tipo === 'SALVAR_OPERACIONAL') aplicarPlanoFluxo_(ss,op,p);
    else if (op.Tipo === 'SALVAR_COTACAO_PRECO') aplicarCotacaoPreco_(ss,op,p);
    else if (['REGISTRAR_RECEBIMENTO','ESTORNAR_RECEBIMENTO','AJUSTAR_VENCIMENTO','REGISTRAR_COBRANCA','ENCERRAR_VENDA','REABRIR_VENDA'].includes(op.Tipo)) aplicarPlanoFinanceiro_(ss,op,p);
    else if (op.Tipo === 'ANEXAR_DOCUMENTO') aplicarDocumentoFluxo_(ss,op,p,bytes);
    else throw new Error('Tipo de operação não suportado nesta versão.');
    registrarHistorico_(ss, op, p);
    checkpoint_(ss, op, { Estado: 'CONCLUIDA', EtapaAtual: 'HISTORICO', Erro: '', ResultadoJSON: jsonSeguro_({ boletoID: p.boletoID || '', tipo: p.entidadeTipo || 'Boletos', id:p.entidadeID || p.boletoID, mensagem:p.resumo }) });
  } catch (e) {
    // Pode haver efeitos já persistidos. Nunca remover o arquivo ou afirmar que nada foi salvo.
    try { checkpoint_(ss, op, { Estado: 'PENDENTE_REVISAO', Erro: mensagem_(e) }); }
    catch (erroDiario) { return { estado: 'DESCONHECIDA', operacaoID: op.OperacaoID, erro: 'Não foi possível atualizar o diário. Consulte este pedido antes de repetir.' }; }
  }
  return respostaOperacao_(op);
}
/** Auditoria: Insere evento uma única vez pelo EventoID; registra antes/depois e autoria, sem bytes de arquivos. */
function registrarHistorico_(ss, op, p) {
  const t = tabela_(ss, 'Historico');
  if (localizar_(t, 'EventoID', p.eventoID)) return;
  inserir_(t, { EventoID: p.eventoID, TipoEntidade: p.entidadeTipo || 'Boleto', EntidadeID: p.entidadeID || p.boletoID, LicitacaoID:p.licitacaoID || '', Acao: op.Tipo, DataHora: new Date(),
    Ator: op.Ator, OperacaoID: op.OperacaoID, Resumo: p.resumo,
    AlteracoesJSON: jsonSeguro_(p.alteracoes || { antes: p.antes || null, depois: p.depois || p.dados }) });
}
/** Auditoria: Protege o boleto contra outra intenção aberta; bloqueio global também ocorre antes de novos pedidos. */
function impedirOutraPendencia_(ss, boletoID, operacaoID) {
  const pendente = linhas_(tabela_(ss, 'Operacoes')).find(o => {
    if (!o.OperacaoID || o.OperacaoID === operacaoID || ['CONCLUIDA', 'RECUSADA'].indexOf(o.Estado) >= 0) return false;
    const p = JSON.parse(o.PlanoJSON || '{}'); return p.boletoID === boletoID;
  });
  if (pendente) throw new Error('Este boleto tem um pedido pendente: ' + pendente.OperacaoID + '. Consulte e retome esse pedido primeiro.');
}

