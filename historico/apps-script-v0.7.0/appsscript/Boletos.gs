/** Categorias estáveis das contas gerais; apenas o rótulo é apresentado ao usuário. */
const CATEGORIAS_DESPESA = Object.freeze({
  ENERGIA: 'Energia', INTERNET: 'Internet', ALUGUEL: 'Aluguel', AGUA: 'Água',
  TELEFONE: 'Telefone', CONDOMINIO: 'Condomínio', IMPOSTOS: 'Impostos e taxas',
  SERVICOS: 'Serviços', OUTROS: 'Outros'
});

/** Auditoria: Tipo ausente conserva o contrato legado; tipo desconhecido nunca é reclassificado. */
function tipoBoleto_(r) {
  const tipo = normalizar_(r.TipoBoleto || 'FORNECEDOR');
  if (!['FORNECEDOR', 'DIVERSO'].includes(tipo)) throw new Error('Tipo de boleto inválido. Confira o registro.');
  return tipo;
}
/** Auditoria: Conta geral não pode herdar fornecedor/compra nem perder beneficiário/categoria. */
function conferirClassificacaoBoleto_(r) {
  const tipo = tipoBoleto_(r);
  conferirVinculoRecorrencia_(r);
  if (tipo === 'DIVERSO') {
    if (!String(r.Beneficiario || '').trim() || !Object.prototype.hasOwnProperty.call(CATEGORIAS_DESPESA, r.CategoriaDespesa)) throw new Error('Outra conta sem beneficiário ou categoria válida.');
    if (r.Fornecedor || r.FornecedorID || r.CompraID) throw new Error('Outra conta não pode ter vínculo com fornecedor ou compra.');
  } else if (r.Beneficiario || r.CategoriaDespesa) throw new Error('Boleto de fornecedor contém classificação de outra conta. Confira o registro.');
  return tipo;
}
/** Auditoria: Resolve o favorecido sem criar cadastro de fornecedor para uma conta geral. */
function nomeBoleto_(r) { return String(tipoBoleto_(r) === 'DIVERSO' ? r.Beneficiario || '' : r.Fornecedor || ''); }
/** Auditoria: Rótulo de categoria é derivado do catálogo, não de HTML recebido do cliente. */
function rotuloCategoriaDespesa_(categoria) { return CATEGORIAS_DESPESA[categoria] || ''; }
/** Auditoria: Texto de boleto em limites explícitos; fórmulas são escapadas na escrita. */
function textoCadastroBoleto_(valor, rotulo, limite, obrigatorio) {
  const texto = String(valor == null ? '' : valor).replace(/\s+/g, ' ').trim();
  if (texto.length > limite || obrigatorio && !texto) throw new Error('Confira ' + rotulo + ' (até ' + limite + ' caracteres).');
  return texto;
}

/** O módulo preserva A:F; novos vínculos e metadados usam nomes de campos. */
/** Auditoria: Endpoint autenticado: prepara a base por lotes quando necessário e devolve boletos/fornecedores por ID. */
function obterDados() {
  autorizar_();
  return comTrava_(() => {
    const ss = abrirBase_();
    const cfgAba = ss.getSheetByName('Configuracoes');
    let pronta = false;
    if (cfgAba) {
      const erros = inspecionarCabecalhos_(ss);
      if (!erros.length) {
        const cfg = tabela_(ss, 'Configuracoes');
        pronta = configLer_(cfg, 'EstadoInicializacao') === 'CONCLUIDA' && configLer_(cfg, 'VersaoEsquema') === CONFIG.ESQUEMA_VERSAO;
      }
    }
    const prep = pronta ? null : prepararBase_(ss);
    if (prep && !prep.pronta) return { preparacao: prep, boletos: [], fornecedores: [], hoje: hoje_() };
    exigirBasePronta_(ss);
    sincronizarRecorrencias_(ss, hoje_());
    const bs = linhas_(tabela_(ss, 'Boletos')).filter(registroBoleto_);
    if (bs.some(r => !r.BoletoID || !r.Versao)) throw new Error('Há boletos sem ID ou versão. Prepare a base e encerre as escritas pelo app antigo.');
    const fornecedoresTodos = linhas_(tabela_(ss, 'Fornecedores'));
    if (fornecedoresTodos.some(r => r.FORNECEDORES && !r.FornecedorID)) throw new Error('Há fornecedores sem ID. Prepare a base e encerre as escritas pelo app antigo.');
    const fornecedores = fornecedoresTodos.filter(r => r.FORNECEDORES && r.FornecedorID);
    return { baseID: CONFIG.PLANILHA_ID, hoje: hoje_(), appVersao: CONFIG.APP_VERSAO, esquemaVersao: CONFIG.ESQUEMA_VERSAO,
      boletos: bs.map(r => apresentarBoleto_(r, ss)), recorrencias: apresentarRecorrencias_(ss),
      fornecedores: fornecedores.map(r => ({ id: r.FornecedorID, nome: String(r.FORNECEDORES), ativo: normalizar_(r.Ativo) !== 'NAO' })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
      preparacao: { pronta: true, estado: 'CONCLUIDA' },
      avisoLocale: /^pt/i.test(ss.getSpreadsheetLocale()) ? '' : 'A localidade da planilha difere de Português (Brasil).',
      categoriasDespesa: Object.keys(CATEGORIAS_DESPESA).map(valor => ({valor: valor, rotulo: CATEGORIAS_DESPESA[valor]})),
      operacoesPendentes: linhas_(tabela_(ss, 'Operacoes')).filter(o => o.Ator === Session.getActiveUser().getEmail().toLowerCase() && !['CONCLUIDA', 'RECUSADA'].includes(o.Estado)).map(respostaOperacao_)
    };
  });
}
/** Auditoria: Confere contratos de todas as tabelas sem substituir títulos incompatíveis. */
function inspecionarCabecalhos_(ss) {
  const erros = [];
  ESQUEMA.forEach(d => { try { tabela_(ss, d.nome); } catch (e) { erros.push(mensagem_(e)); } });
  return erros;
}
/** Auditoria: Digest dos dados relevantes, além da versão; detecta intervenção manual antes de pagar/vincular. */
function revisaoBoleto_(r, ss) {
  return sha256_(JSON.stringify([r.BoletoID, r.Fornecedor, r.Valor, paraDataIso_(r.Vencimento, ss.getSpreadsheetTimeZone()),
    r.Pago, r.Arquivo, paraDataIso_(r['Pago em'], ss.getSpreadsheetTimeZone()), r.ValorPago, r.ComprovantePagamentoURL, r.Cancelado, r.CompraID, r.FornecedorID, r.TipoBoleto, r.CategoriaDespesa, r.Beneficiario, r.DescricaoBoleto, r.Observacoes, r.RecorrenciaID, r.Competencia, r.Versao, r.OperacaoID]));
}
/** Auditoria: DTO para interface: separa nominal, pago efetivo, arquivo original e vínculos administrativos. */
function apresentarBoleto_(r, ss) {
  const tipo = conferirClassificacaoBoleto_(r);
  return { id: r.BoletoID, versao: Number(r.Versao), revisao: revisaoBoleto_(r, ss), fornecedor: String(r.Fornecedor || ''), fornecedorID: String(r.FornecedorID || ''),
    tipoBoleto: tipo, beneficiario: String(r.Beneficiario || ''), favorecido: nomeBoleto_(r), categoriaDespesa: String(r.CategoriaDespesa || ''), categoriaRotulo: rotuloCategoriaDespesa_(r.CategoriaDespesa),
    recorrenciaID: String(r.RecorrenciaID || ''), competencia: String(r.Competencia || ''),
    descricaoBoleto: String(r.DescricaoBoleto || ''), observacoes: String(r.Observacoes || ''),
    valor: paraNumero_(r.Valor), vencimento: paraDataIso_(r.Vencimento, ss.getSpreadsheetTimeZone()), pago: normalizar_(r.Pago) === 'SIM',
    arquivo: String(r.Arquivo || ''), pagoEm: paraDataIso_(r['Pago em'], ss.getSpreadsheetTimeZone()), valorPago: paraNumero_(r.ValorPago),
    comprovante: String(r.ComprovantePagamentoURL || ''), cancelado: normalizar_(r.Cancelado) === 'SIM', compraID: String(r.CompraID || '') };
}

/** Auditoria: Confere MIME/base64/tamanho e digest antes de criar arquivos; limite atual é 10 MB. */
function validarArquivo_(arquivo) {
  const a = arquivo || {};
  if (!CONFIG.TIPOS_PERMITIDOS[a.mimeType]) throw new Error('Envie PDF ou uma imagem aceita.');
  if (typeof a.base64 !== 'string' || !a.base64 || a.base64.length > Math.ceil(CONFIG.TAMANHO_MAX_ARQUIVO / 3) * 4 + 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(a.base64)) throw new Error('Arquivo vazio, inválido ou maior que 10 MB.');
  const bytes = Utilities.base64Decode(a.base64);
  if (!bytes.length || bytes.length > CONFIG.TAMANHO_MAX_ARQUIVO) throw new Error('Arquivo vazio ou maior que 10 MB.');
  return { bytes: bytes, sha256: sha256_(bytes), tamanho: bytes.length, mimeType: a.mimeType, nomeOriginal: String(a.nome || '').slice(0, 200) };
}
/** Auditoria: Valida intenção de boleto e seu arquivo; dinheiro chega em centavos inteiros. */
function validarCadastro_(dados) {
  if (!dados) throw new Error('Dados do boleto não recebidos.');
  const id = idPedido_(dados.operacaoID), tipo = tipoBoleto_({TipoBoleto: dados.tipoBoleto});
  const centavos = Number(dados.valorCentavos);
  if (!Number.isSafeInteger(centavos) || centavos <= 0 || centavos > 99999999999) throw new Error('Confira o valor do boleto.');
  if (!dataIsoValida_(String(dados.vencimento || ''))) throw new Error('Informe um vencimento válido.');
  const nome = String(dados.fornecedor || '').replace(/\s+/g, ' ').trim();
  const fornecedorID = String(dados.fornecedorID || ''), compraID = String(dados.compraID || '');
  const beneficiario = textoCadastroBoleto_(dados.beneficiario, 'quem recebe o pagamento', 120, tipo === 'DIVERSO');
  const categoria = String(dados.categoriaDespesa || ''), descricao = textoCadastroBoleto_(dados.descricaoBoleto, 'a descrição', 500, false);
  if (tipo === 'DIVERSO') {
    if (nome || fornecedorID || compraID) throw new Error('Outra conta não pode ter vínculo com fornecedor ou compra.');
    if (!Object.prototype.hasOwnProperty.call(CATEGORIAS_DESPESA, categoria)) throw new Error('Selecione a categoria da outra conta.');
  } else {
    if (!fornecedorID && (!nome || nome.length > 120)) throw new Error('Selecione ou informe o fornecedor (até 120 caracteres).');
    if (beneficiario || categoria) throw new Error('Boleto de fornecedor não usa beneficiário/categoria de outra conta.');
  }
  const observacoes = Object.prototype.hasOwnProperty.call(dados, 'observacoes') ? validarObservacoesBoleto_(dados.observacoes) : '';
  const arquivo = dados.arquivo ? validarArquivo_(dados.arquivo) : null;
  if (!arquivo && tipo !== 'DIVERSO') throw new Error('Anexe o arquivo do boleto do fornecedor.');
  const recorrencia = dados.recorrencia ? validarRegraRecorrencia_(dados.recorrencia, dados.vencimento, tipo) : null;
  const pedido = { compraID: compraID, fornecedorID: fornecedorID, fornecedor: nome, valorCentavos: centavos, vencimento: dados.vencimento,
    arquivo: arquivo ? { sha256: arquivo.sha256, tamanho: arquivo.tamanho, mimeType: arquivo.mimeType, nomeOriginal: arquivo.nomeOriginal } : null };
  // Pedido legado conserva o hash original; intenções novas incluem a classificação e a descrição.
  if (['tipoBoleto','categoriaDespesa','beneficiario','descricaoBoleto'].some(c => Object.prototype.hasOwnProperty.call(dados,c))) {
    Object.assign(pedido, {tipoBoleto: tipo, categoriaDespesa: categoria, beneficiario: beneficiario, descricaoBoleto: descricao});
  }
  // Auditoria: clientes anteriores sem Observações conservam o hash original.
  if (Object.prototype.hasOwnProperty.call(dados, 'observacoes')) pedido.observacoes = observacoes;
  if (recorrencia) pedido.recorrencia = recorrencia;
  return { id: id, pedido: pedido, tipoBoleto: tipo, arquivo: arquivo, hash: sha256_(JSON.stringify(pedido)) };
}

/** Auditoria: Endpoint de pedido recuperável: confere fornecedor/compra e pasta, planeja IDs e executa upload/cadastro. */
function cadastrarBoleto(dados) {
  const ator = autorizar_(), d = validarCadastro_(dados);
  return comTrava_(() => {
    const ss = abrirBase_(); exigirBasePronta_(ss);
    const anterior = obterOperacao_(ss, d.id);
    if (anterior) { conferirOperacao_(anterior, ator, d.hash); return executarOperacao_(ss, anterior, d.arquivo && d.arquivo.bytes); }
    exigirSemPendenciasFluxo_(ss,d.id);
    let fornecedor = null;
    if (d.tipoBoleto === 'FORNECEDOR') {
      const fs = tabela_(ss, 'Fornecedores');
      if (d.pedido.fornecedorID) fornecedor = localizar_(fs, 'FornecedorID', d.pedido.fornecedorID);
      else {
        const iguais = linhas_(fs).filter(r => normalizar_(r.FORNECEDORES) === normalizar_(d.pedido.fornecedor));
        if (iguais.length > 1) throw new Error('Fornecedores de nome equivalente. Selecione o registro pelo ID na lista.');
        fornecedor = iguais[0] || null;
      }
      if (d.pedido.fornecedorID && !fornecedor) throw new Error('Fornecedor não encontrado. Atualize a lista.');
      if (fornecedor && normalizar_(fornecedor.Ativo) === 'NAO') throw new Error('Fornecedor inativo.');
      if (fornecedor && !fornecedor.FornecedorID) throw new Error('Fornecedor sem ID. Prepare a base.');
      validarCompraBoleto_(ss,d.pedido.compraID,fornecedor && fornecedor.FornecedorID);
    }
    if (d.arquivo) DriveApp.getFolderById(pastaBoletos_(ss)).getName();
    const regra = d.pedido.recorrencia ? novaRecorrencia_(d.pedido, d.id) : null;
    const nome = d.tipoBoleto === 'DIVERSO' ? d.pedido.beneficiario : fornecedor ? String(fornecedor.FORNECEDORES) : d.pedido.fornecedor;
    const plano = { tipoBoleto: d.tipoBoleto, compraID: d.pedido.compraID, recorrencia: regra, boletoID: regra ? idTituloRecorrente_(regra.RecorrenciaID, d.pedido.vencimento.slice(0,7)) : uuid_(),
      fornecedorID: d.tipoBoleto === 'DIVERSO' ? '' : fornecedor ? fornecedor.FornecedorID : uuid_(), novoFornecedor: d.tipoBoleto === 'FORNECEDOR' && !fornecedor,
      eventoID: uuid_(), criadoEm: new Date().toISOString(), resumo: regra ? 'Conta mensal recorrente cadastrada' : d.tipoBoleto === 'DIVERSO' ? 'Outra conta cadastrada — ' + rotuloCategoriaDespesa_(d.pedido.categoriaDespesa) : 'Boleto cadastrado', pastaID: pastaBoletos_(ss),
      dados: { fornecedor: d.tipoBoleto === 'DIVERSO' ? '' : nome, beneficiario: d.pedido.beneficiario || '', categoriaDespesa: d.pedido.categoriaDespesa || '', descricaoBoleto: d.pedido.descricaoBoleto || '', observacoes: d.pedido.observacoes || '', valorCentavos: d.pedido.valorCentavos, vencimento: d.pedido.vencimento },
      arquivo: d.arquivo ? Object.assign({}, d.pedido.arquivo, { nomeFinal: montarNomeArquivo_(nome, d.pedido.valorCentavos / 100, d.pedido.vencimento) + ' [' + d.id + ']' + CONFIG.TIPOS_PERMITIDOS[d.arquivo.mimeType] }) : null };
    const op = registrarOperacao_(ss, d.id, 'CADASTRAR_BOLETO', d.hash, ator, plano);
    return executarOperacao_(ss, op, d.arquivo && d.arquivo.bytes);
  });
}

/** Auditoria: Obtém pasta existente configurada; fallback é o ID recebido, sem criar ou compartilhar pastas. */
function pastaBoletos_(ss) { return configLer_(tabela_(ss, 'Configuracoes'), 'PastaBoletosID') || CONFIG.PASTA_BOLETOS_ID; }
/** Auditoria: Gera nome legível e seguro; ID de pedido acrescentado pelo plano diferencia uploads. */
function montarNomeArquivo_(nome, valor, iso) {
  const p = iso.split('-');
  return 'Boleto ' + nome.replace(/[\\/:*?"<>|]+/g, '-') + ' – ' + valor.toFixed(2) + ' – ' + p[2] + '.' + p[1] + '.' + p[0];
}
/** Auditoria: Recupera arquivo por nome/hash, conserva fornecedor existente e insere boleto uma única vez. */
function aplicarCadastro_(ss, op, p, bytes) {
  const bs = tabela_(ss, 'Boletos'), tipo = tipoBoleto_({TipoBoleto: p.tipoBoleto});
  if (tipo === 'DIVERSO' && (p.fornecedorID || p.compraID || p.novoFornecedor)) throw new Error('Plano de outra conta contém vínculo de fornecedor.');
  if (p.recorrencia) aplicarCriacaoRecorrencia_(ss, op, p.recorrencia);
  let boleto = localizar_(bs, 'BoletoID', p.boletoID);
  if (!boleto) {
    let arquivo = null;
    if (p.arquivo) {
      const pasta = DriveApp.getFolderById(p.pastaID), arquivos = pasta.getFilesByName(p.arquivo.nomeFinal), encontrados = [];
      while (arquivos.hasNext()) encontrados.push(arquivos.next());
      if (encontrados.length > 1) throw new Error('Mais de um arquivo com o identificador deste pedido. Revisão manual necessária.');
      arquivo = encontrados[0];
      if (arquivo) {
        if (arquivo.getMimeType() !== p.arquivo.mimeType || arquivo.getSize() !== p.arquivo.tamanho || sha256_(arquivo.getBlob().getBytes()) !== p.arquivo.sha256) throw new Error('O arquivo do pedido mudou. Preserve-o e revise a operação.');
      } else {
        if (!bytes) throw new Error('Arquivo ainda não enviado. Reenvie o mesmo cadastro com o arquivo original e o mesmo identificador.');
        arquivo = pasta.createFile(Utilities.newBlob(bytes, p.arquivo.mimeType, p.arquivo.nomeFinal));
      }
      checkpoint_(ss, op, { EtapaAtual: 'ARQUIVO' });
    } else if (tipo !== 'DIVERSO') throw new Error('Plano de fornecedor sem arquivo.');
    // Contas gerais pulam integralmente a criação/localização de fornecedores.
    if (tipo === 'FORNECEDOR') {
      const fs = tabela_(ss, 'Fornecedores');
      let fornecedor = localizar_(fs, 'FornecedorID', p.fornecedorID);
      if (!fornecedor) {
        if (!p.novoFornecedor) throw new Error('Fornecedor do pedido foi removido.');
        const iguais = linhas_(fs).filter(r => normalizar_(r.FORNECEDORES) === normalizar_(p.dados.fornecedor));
        if (iguais.length) throw new Error('Outro cadastro criou um fornecedor equivalente durante a pendência. Revise o pedido; não será fundido automaticamente.');
        inserir_(fs, { FORNECEDORES: p.dados.fornecedor, FornecedorID: p.fornecedorID, Ativo: 'SIM', CriadoEm: new Date(p.criadoEm), AtualizadoEm: new Date(p.criadoEm), Versao: 1, OperacaoID: op.OperacaoID });
        fornecedor = localizar_(fs, 'FornecedorID', p.fornecedorID);
      }
      if (normalizar_(fornecedor.Ativo) === 'NAO') throw new Error('Fornecedor ficou inativo.');
      checkpoint_(ss, op, { EtapaAtual: 'FORNECEDOR' });
    }
    // Auditoria: amplia a grade antes de formatar a linha nova, assim como a inserção comum.
    const linhaNova = Math.max(2, bs.aba.getLastRow() + 1);
    if (linhaNova > bs.aba.getMaxRows()) bs.aba.insertRowsAfter(bs.aba.getMaxRows(), 100);
    bs.aba.getRange(linhaNova, bs.cols.Observacoes).setNumberFormat('@');
    inserir_(bs, { Fornecedor: p.dados.fornecedor, Valor: p.dados.valorCentavos / 100, Vencimento: dataCivil_(p.dados.vencimento, ss), Pago: 'NÃO', Arquivo: arquivo ? arquivo.getUrl() : '',
      RecorrenciaID: p.recorrencia ? p.recorrencia.RecorrenciaID : '', Competencia: p.recorrencia ? p.dados.vencimento.slice(0,7) : '',
      TipoBoleto: tipo, Beneficiario: p.dados.beneficiario || '', CategoriaDespesa: p.dados.categoriaDespesa || '', DescricaoBoleto: p.dados.descricaoBoleto || '', Observacoes: p.dados.observacoes || '',
      BoletoID: p.boletoID, CompraID:p.compraID || '', FornecedorID: p.fornecedorID, Cancelado: 'NÃO', CriadoEm: new Date(p.criadoEm), AtualizadoEm: new Date(p.criadoEm), Versao: 1, OperacaoID: op.OperacaoID });
    boleto = localizar_(bs, 'BoletoID', p.boletoID);
  }
  if (boleto.OperacaoID !== op.OperacaoID) throw new Error('O boleto deste pedido já foi alterado. Revise o histórico pendente.');
  conferirClassificacaoBoleto_(boleto);
  if (tipoBoleto_(boleto) !== tipo || String(boleto.Beneficiario || '') !== String(p.dados.beneficiario || '') || String(boleto.CategoriaDespesa || '') !== String(p.dados.categoriaDespesa || '') || String(boleto.DescricaoBoleto || '') !== String(p.dados.descricaoBoleto || '')) throw new Error('Classificação do boleto mudou durante o pedido. Preserve e revise.');
  // Auditoria: retomadas novas detectam intervenção nas notas; planos antigos não escrevem sobre notas existentes.
  if (Object.prototype.hasOwnProperty.call(p.dados, 'observacoes') && String(boleto.Observacoes || '') !== p.dados.observacoes) throw new Error('Observações mudaram durante o cadastro. Preserve e revise.');
  bs.aba.getRange(boleto._linha, bs.cols.Valor).setNumberFormat('#,##0.00');
  bs.aba.getRange(boleto._linha, bs.cols.Vencimento).setNumberFormat('dd/mm/yyyy');
  checkpoint_(ss, op, { EtapaAtual: 'BOLETO' });
}

/** Auditoria: Endpoint de quitação integral informada manualmente; não executa pagamento bancário. */
function marcarComoPago(dados) { return solicitarPagamento_(dados, true); }
/** Auditoria: Endpoint de correção da marcação; preserva história e não devolve dinheiro no banco. */
function desfazerPagamento(dados) { return solicitarPagamento_(dados, false); }
/** Auditoria: Valida versão/revisão, data e valor efetivos; plano identifica cada campo antes/depois. */
function solicitarPagamento_(dados, pago) {
  const ator = autorizar_();
  if (!dados) throw new Error('Boleto não informado.');
  const id = idPedido_(dados.operacaoID), boletoID = String(dados.boletoID || '');
  const versao = Number(dados.versao);
  if (!boletoID || !Number.isInteger(versao) || versao < 1 || !dados.revisao) throw new Error('Referência incompleta. Reabra o boleto.');
  const pedido = { boletoID: boletoID, versao: versao, revisao: String(dados.revisao), pago: pago };
  let arquivoComprovante = null;
  if (pago) {
    pedido.dataPagamento = String(dados.dataPagamento || '');
    if (!dataIsoValida_(pedido.dataPagamento) || pedido.dataPagamento > hoje_()) throw new Error('Informe a data efetiva do pagamento, até hoje.');
    pedido.valorPagoCentavos = Number(dados.valorPagoCentavos);
    if (!Number.isSafeInteger(pedido.valorPagoCentavos) || pedido.valorPagoCentavos <= 0 || pedido.valorPagoCentavos > 99999999999) throw new Error('Informe o valor efetivamente pago.');
    pedido.comprovanteURL = urlSegura_(dados.comprovanteURL);
    // Auditoria: só pedidos com novo arquivo alteram o hash; chamadas anteriores continuam recuperáveis.
    if (dados.arquivoComprovante) {
      if (pedido.comprovanteURL) throw new Error('Escolha o arquivo ou o link do comprovante, sem enviar os dois.');
      arquivoComprovante = validarArquivo_(dados.arquivoComprovante);
      pedido.arquivoComprovante = metadadosComprovanteBoleto_(arquivoComprovante);
    }
  }
  const hash = sha256_(JSON.stringify(pedido));
  return comTrava_(() => {
    const ss = abrirBase_(); exigirBasePronta_(ss);
    const opAntiga = obterOperacao_(ss, id);
    if (opAntiga) { conferirOperacao_(opAntiga, ator, hash); return executarOperacao_(ss, opAntiga, arquivoComprovante && arquivoComprovante.bytes); }
    exigirSemPendenciasFluxo_(ss,id);
    const t = tabela_(ss, 'Boletos'), r = localizar_(t, 'BoletoID', boletoID);
    if (!r) throw new Error('Boleto não encontrado. Atualize a lista.');
    conferirClassificacaoBoleto_(r);
    impedirOutraPendencia_(ss, boletoID, id);
    if (Number(r.Versao) !== versao || revisaoBoleto_(r, ss) !== pedido.revisao) throw new Error('O boleto mudou depois de abrir a ficha. Atualize e confira antes de confirmar.');
    if (normalizar_(r.Cancelado) === 'SIM') throw new Error('Boleto cancelado não pode receber pagamento.');
    if (!['SIM', 'NAO'].includes(normalizar_(r.Pago))) throw new Error('Situação de pagamento histórica inválida. Revise o registro.');
    if ((normalizar_(r.Pago) === 'SIM') === pago) throw new Error(pago ? 'Boleto já pago.' : 'Boleto já está em aberto.');
    if (arquivoComprovante && r.ComprovantePagamentoURL) throw new Error('Este boleto já tem comprovante. Use Substituir comprovante nos detalhes.');
    const upload = arquivoComprovante ? planoUploadComprovanteBoleto_(r, arquivoComprovante, id, ss) : null;
    const campos = ['Pago', 'Pago em', 'ValorPago', 'ComprovantePagamentoURL', 'AtualizadoEm', 'Versao', 'OperacaoID'];
    const antes = {}; campos.forEach(c => { antes[c] = serializarCampoPagamento_(c, r[c], ss); });
    const depois = { Pago: pago ? 'SIM' : 'NÃO', 'Pago em': pago ? pedido.dataPagamento : '', ValorPago: pago ? pedido.valorPagoCentavos / 100 : '',
      ComprovantePagamentoURL: pago ? pedido.comprovanteURL || String(r.ComprovantePagamentoURL || '') : String(r.ComprovantePagamentoURL || ''), AtualizadoEm: new Date().toISOString(), Versao: versao + 1, OperacaoID: id };
    const p = { boletoID: boletoID, eventoID: uuid_(), antes: antes, depois: depois, base: basePagamento_(r, ss), recorrenciaBase: [String(r.RecorrenciaID || ''),String(r.Competencia || '')], observacoesBase: String(r.Observacoes || ''), resumo: pago ? 'Pagamento integral registrado manualmente' : 'Marcação de pagamento desfeita; sem estorno bancário' };
    if (upload) Object.assign(p, upload);
    const op = registrarOperacao_(ss, id, pago ? 'PAGAR_BOLETO' : 'DESFAZER_PAGAMENTO', hash, ator, p);
    return executarOperacao_(ss, op, arquivoComprovante && arquivoComprovante.bytes);
  });
}
/** Auditoria: Padroniza data civil/instante para comparar células na retomada. */
function serializarCampoPagamento_(c, v, ss) {
  if (c === 'Pago em') return paraDataIso_(v, ss.getSpreadsheetTimeZone());
  if (c === 'AtualizadoEm') return v instanceof Date ? v.toISOString() : String(v || '');
  return v;
}
/** Auditoria: Aceita apenas célula ainda no antes ou depois do plano; intervenção externa mantém pendência. */
function aplicarPagamento_(ss, op, p, bytes) {
  const t = tabela_(ss, 'Boletos'); let r = localizar_(t, 'BoletoID', p.boletoID);
  if (!r) throw new Error('Boleto do pedido não encontrado.');
  impedirOutraPendencia_(ss, p.boletoID, op.OperacaoID);
  conferirRecorrenciaPagamento_(r,p);
  if (JSON.stringify(basePagamento_(r, ss)) !== JSON.stringify(p.base)) throw new Error('Os dados do boleto mudaram durante a pendência. Revisão necessária.');
  // Auditoria: planos novos protegem notas; plano 0.5.0 sem esse campo continua recuperável e não altera notas.
  if (Object.prototype.hasOwnProperty.call(p, 'observacoesBase') && String(r.Observacoes || '') !== p.observacoesBase) throw new Error('Observações mudaram durante o pagamento. Preserve e revise.');
  // Se houve escrita parcial, cada célula precisa ainda ser o valor anterior ou o valor do plano.
  Object.keys(p.depois).forEach(c => {
    const atual = serializarCampoPagamento_(c, r[c], ss);
    const alvoConhecido = c !== 'ComprovantePagamentoURL' || !p.arquivo || !!p.urlArquivo;
    const alvo = c === 'ComprovantePagamentoURL' && p.arquivo ? p.urlArquivo : p.depois[c];
    if (JSON.stringify(atual) !== JSON.stringify(p.antes[c]) && (!alvoConhecido || JSON.stringify(atual) !== JSON.stringify(alvo))) throw new Error('Campo ' + c + ' mudou fora deste pedido. Revisão necessária.');
  });
  // Auditoria: o comprovante é conferido e seu link persistido no plano antes de qualquer baixa do pagamento.
  if (p.arquivo) {
    p.depois.ComprovantePagamentoURL = carregarComprovanteBoleto_(ss, op, p, bytes);
    checkpoint_(ss, op, {PlanoJSON: jsonSeguro_(p)});
    r = conferirDestinoComprovanteBoleto_(ss, op, p, true);
  }
  Object.keys(p.depois).forEach(c => {
    let v = p.depois[c];
    if (c === 'Pago em' && v) v = dataCivil_(v, ss);
    if (c === 'AtualizadoEm') v = new Date(v);
    atualizarCampos_(t, r._linha, { [c]: v });
  });
  t.aba.getRange(r._linha, t.cols['Pago em']).setNumberFormat('dd/mm/yyyy');
  checkpoint_(ss, op, { EtapaAtual: 'PAGAMENTO' });
}
/** Auditoria: Snapshot dos campos comerciais que não devem mudar durante uma quitação pendente. */
function basePagamento_(r, ss) { return [r.Fornecedor, r.Valor, paraDataIso_(r.Vencimento, ss.getSpreadsheetTimeZone()), r.Arquivo, r.Cancelado, r.TipoBoleto, r.CategoriaDespesa, r.Beneficiario, r.DescricaoBoleto]; }

/** Auditoria: Notas opcionais até 4.000 caracteres, preservando espaços, quebras e zeros; nenhum número/código é interpretado. */
function validarObservacoesBoleto_(valor) {
  if (typeof valor !== 'string' || valor.length > 4000) throw new Error('Observações devem ser texto com até 4.000 caracteres.');
  return valor;
}
/** Auditoria: Base de concorrência exclui apenas os campos editados; protege pagamento, nominal, documento e vínculos na retomada. */
function baseObservacoesBoleto_(r, ss) {
  return revisaoBoleto_(Object.assign({}, r, {Observacoes: '', AtualizadoEm: '', Versao: '', OperacaoID: ''}), ss);
}
/** Auditoria: Altera somente notas e metadados, autenticado por ID/versão/revisão; diário guarda antes/depois sem ação bancária. */
function salvarObservacoesBoleto(dados) {
  const ator = autorizar_();
  if (!dados) throw new Error('Boleto não informado.');
  const id = idPedido_(dados.operacaoID), boletoID = String(dados.boletoID || ''), versao = Number(dados.versao);
  if (!boletoID || !Number.isInteger(versao) || versao < 1 || !dados.revisao) throw new Error('Referência incompleta. Reabra o boleto.');
  const observacoes = validarObservacoesBoleto_(dados.observacoes);
  const pedido = {boletoID: boletoID, versao: versao, revisao: String(dados.revisao), observacoes: observacoes};
  const hash = sha256_(JSON.stringify(pedido));
  return comTrava_(() => {
    const ss = abrirBase_(); exigirBasePronta_(ss);
    const anterior = obterOperacao_(ss, id);
    if (anterior) { conferirOperacao_(anterior, ator, hash); return executarOperacao_(ss, anterior, null); }
    exigirSemPendenciasFluxo_(ss, id); impedirOutraPendencia_(ss, boletoID, id);
    const r = localizar_(tabela_(ss, 'Boletos'), 'BoletoID', boletoID);
    if (!r) throw new Error('Boleto não encontrado. Atualize a lista.');
    conferirClassificacaoBoleto_(r);
    if (normalizar_(r.Cancelado) === 'SIM') throw new Error('Boleto cancelado não pode ser alterado.');
    if (Number(r.Versao) !== versao || revisaoBoleto_(r, ss) !== pedido.revisao) throw new Error('O boleto mudou depois de abrir a ficha. Reabra e confira as observações.');
    if (String(r.Observacoes || '') === observacoes) throw new Error('As observações já estão salvas. Não há alteração.');
    const antes = {Observacoes: String(r.Observacoes || ''), AtualizadoEm: serializarCampoPagamento_('AtualizadoEm', r.AtualizadoEm, ss), Versao: r.Versao, OperacaoID: r.OperacaoID};
    const depois = {Observacoes: observacoes, AtualizadoEm: new Date().toISOString(), Versao: versao + 1, OperacaoID: id};
    const p = {boletoID: boletoID, eventoID: uuid_(), antes: antes, depois: depois, base: baseObservacoesBoleto_(r, ss), resumo: 'Observações do boleto atualizadas'};
    return executarOperacao_(ss, registrarOperacao_(ss, id, 'OBSERVACOES_BOLETO', hash, ator, p), null);
  });
}
/** Auditoria: Retoma células somente no antes/depois esperado; conserva intervenção externa e nunca modifica valor/quitação. */
function aplicarObservacoesBoleto_(ss, op, p) {
  const t = tabela_(ss, 'Boletos'), r = localizar_(t, 'BoletoID', p.boletoID);
  if (!r) throw new Error('Boleto do pedido não encontrado.');
  impedirOutraPendencia_(ss, p.boletoID, op.OperacaoID);
  if (baseObservacoesBoleto_(r, ss) !== p.base) throw new Error('O boleto mudou durante a edição das observações. Preserve e revise.');
  Object.keys(p.depois).forEach(c => {
    const atual = c === 'Observacoes' ? String(r[c] || '') : serializarCampoPagamento_(c, r[c], ss);
    if (JSON.stringify(atual) !== JSON.stringify(p.antes[c]) && JSON.stringify(atual) !== JSON.stringify(p.depois[c])) throw new Error('Campo ' + c + ' mudou fora deste pedido. Revisão necessária.');
  });
  // Texto literal e formato de texto impedem conversão de linha digitável e fórmula ao gravar.
  t.aba.getRange(r._linha, t.cols.Observacoes).setNumberFormat('@');
  Object.keys(p.depois).forEach(c => atualizarCampos_(t, r._linha, {[c]: c === 'AtualizadoEm' ? new Date(p.depois[c]) : p.depois[c]}));
  checkpoint_(ss, op, {EtapaAtual: 'OBSERVACOES'});
}

/** Auditoria: Metadados de upload entram no hash/plano sem base64; MIME e digest seguem política de documentos do app. */
function metadadosComprovanteBoleto_(a) {
  return {sha256: a.sha256, tamanho: a.tamanho, mimeType: a.mimeType, nomeOriginal: a.nomeOriginal};
}
/** Auditoria: Só reconhece URLs de arquivos do Drive, incluindo links antigos open/uc e resourcekey quando presente. */
function referenciaArquivoBoletoDrive_(url) {
  const s = String(url || '');
  const direto = s.match(/^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)(?:[/?#]|$)/i);
  const consulta = /^https:\/\/drive\.google\.com\/(?:open|uc)\?/i.test(s) && s.match(/[?&]id=([A-Za-z0-9_-]+)(?:[&#]|$)/i);
  const chave = s.match(/[?&]resourcekey=([A-Za-z0-9_-]+)(?:[&#]|$)/i);
  const id = direto ? direto[1] : consulta ? consulta[1] : '';
  if (!id) throw new Error('O arquivo do boleto precisa ter um link de arquivo do Google Drive para guardar o comprovante junto dele.');
  return {id: id, chave: chave ? chave[1] : ''};
}
/** Auditoria: Descobre a única pasta real do boleto; não move arquivos nem substitui a pasta por um fallback. */
function pastaDoArquivoBoleto_(url) {
  const ref = referenciaArquivoBoletoDrive_(url);
  const arquivo = ref.chave ? DriveApp.getFileByIdAndResourceKey(ref.id, ref.chave) : DriveApp.getFileById(ref.id);
  if (arquivo.isTrashed()) throw new Error('O arquivo do boleto está na lixeira. Restaure antes de anexar o comprovante.');
  const pais = arquivo.getParents(), pastas = [];
  while (pais.hasNext()) pastas.push(pais.next());
  if (pastas.length !== 1 || pastas[0].isTrashed()) throw new Error('Não foi possível identificar uma única pasta disponível do boleto. Confira o arquivo no Drive.');
  return {arquivoID: arquivo.getId(), pastaID: pastas[0].getId(), pasta: pastas[0]};
}
/** Auditoria: Nome combina identificação humana e IDs definitivos; títulos iguais continuam tendo comprovantes distintos. */
function planoUploadComprovanteBoleto_(r, a, opID, ss) {
  const local = localComprovanteConta_(ss, r.Arquivo, tipoBoleto_(r));
  local.pasta.getName();
  const favorecido = nomeBoleto_(r).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120) || 'sem identificação';
  const vencimento = paraDataIso_(r.Vencimento, ss.getSpreadsheetTimeZone()) || 'sem data';
  return {tipoBoleto: tipoBoleto_(r), pastaID: local.pastaID, arquivoBoletoID: local.arquivoID, arquivoBoletoURL: String(r.Arquivo),
    arquivo: Object.assign(metadadosComprovanteBoleto_(a), {nomeFinal: 'Comprovante ' + favorecido + ' – vencimento ' + vencimento + ' [boleto ' + r.BoletoID + '] [pedido ' + opID + ']' + CONFIG.TIPOS_PERMITIDOS[a.mimeType]})};
}
/** Auditoria: Reaproveita somente o arquivo do mesmo pedido/hash/pasta; remoção/movimento conhecido mantém pendência. */
function carregarComprovanteBoleto_(ss, op, p, bytes) {
  const local = localComprovanteConta_(ss, p.arquivoBoletoURL, p.tipoBoleto);
  if (local.arquivoID !== p.arquivoBoletoID || local.pastaID !== p.pastaID) throw new Error('A pasta do boleto mudou durante o pedido. Preserve os arquivos e revise.');
  const lista = local.pasta.getFilesByName(p.arquivo.nomeFinal), encontrados = [];
  while (lista.hasNext()) encontrados.push(lista.next());
  if (encontrados.length > 1) throw new Error('Há comprovantes duplicados para este pedido. Preserve e revise.');
  let arquivo = encontrados[0];
  if (!arquivo) {
    if (p.urlArquivo || p.comprovanteArquivoID) throw new Error('O comprovante já enviado não está mais na pasta do boleto. Preserve e revise.');
    if (!bytes) throw new Error('Reenvie o arquivo original do comprovante para concluir o pedido.');
    arquivo = local.pasta.createFile(Utilities.newBlob(bytes, p.arquivo.mimeType, p.arquivo.nomeFinal));
  }
  if (arquivo.isTrashed() || arquivo.getMimeType() !== p.arquivo.mimeType || arquivo.getSize() !== p.arquivo.tamanho || sha256_(arquivo.getBlob().getBytes()) !== p.arquivo.sha256) throw new Error('O comprovante do pedido mudou. Preserve e revise.');
  const url = arquivo.getUrl(), id = arquivo.getId();
  if (p.urlArquivo && p.urlArquivo !== url || p.comprovanteArquivoID && p.comprovanteArquivoID !== id) throw new Error('A identidade do comprovante mudou durante o pedido.');
  p.urlArquivo = url; p.comprovanteArquivoID = id;
  checkpoint_(ss, op, {EtapaAtual: 'ARQUIVO_COMPROVANTE', PlanoJSON: jsonSeguro_(p)});
  // Auditoria: uma movimentação externa logo após criar arquivo não produz vínculo fora da pasta do boleto.
  const pais = arquivo.getParents(), idsPais = [];
  while (pais.hasNext()) idsPais.push(pais.next().getId());
  if (idsPais.length !== 1 || idsPais[0] !== p.pastaID) throw new Error('O comprovante mudou de pasta durante o envio. Preserve e revise.');
  return url;
}
/** Auditoria: Snapshot exclui apenas o link/metadados editados; valor, quitação, notas e vínculos não podem mudar na retomada. */
function baseComprovanteBoleto_(r, ss) {
  return revisaoBoleto_(Object.assign({}, r, {ComprovantePagamentoURL: '', AtualizadoEm: '', Versao: '', OperacaoID: ''}), ss);
}
/** Auditoria: Anexa/substitui documento por ID/revisão sem marcar pagamento; arquivo anterior continua no Drive/histórico. */
function anexarComprovanteBoleto(dados) {
  const ator = autorizar_();
  if (!dados) throw new Error('Boleto não informado.');
  const opID = idPedido_(dados.operacaoID), boletoID = String(dados.boletoID || ''), versao = Number(dados.versao);
  if (!boletoID || !Number.isInteger(versao) || versao < 1 || !dados.revisao) throw new Error('Referência incompleta. Reabra o boleto.');
  const a = validarArquivo_(dados.arquivo);
  const pedido = {boletoID: boletoID, versao: versao, revisao: String(dados.revisao), substituir: dados.substituir === true, arquivo: metadadosComprovanteBoleto_(a)};
  const hash = sha256_(JSON.stringify(pedido));
  return comTrava_(() => {
    const ss = abrirBase_(); exigirBasePronta_(ss);
    const anterior = obterOperacao_(ss, opID);
    if (anterior) { conferirOperacao_(anterior, ator, hash); return executarOperacao_(ss, anterior, a.bytes); }
    exigirSemPendenciasFluxo_(ss, opID); impedirOutraPendencia_(ss, boletoID, opID);
    const r = localizar_(tabela_(ss, 'Boletos'), 'BoletoID', boletoID);
    if (!r) throw new Error('Boleto não encontrado. Atualize a lista.');
    conferirClassificacaoBoleto_(r);
    if (normalizar_(r.Cancelado) === 'SIM') throw new Error('Boleto cancelado não recebe comprovante.');
    if (Number(r.Versao) !== versao || revisaoBoleto_(r, ss) !== pedido.revisao) throw new Error('O boleto mudou. Reabra antes de anexar o comprovante.');
    if (r.ComprovantePagamentoURL && !pedido.substituir) throw new Error('Este boleto já tem comprovante. Confirme a substituição nos detalhes.');
    const antes = {ComprovantePagamentoURL: String(r.ComprovantePagamentoURL || ''), AtualizadoEm: serializarCampoPagamento_('AtualizadoEm', r.AtualizadoEm, ss), Versao: r.Versao, OperacaoID: r.OperacaoID};
    const depois = {ComprovantePagamentoURL: '', AtualizadoEm: new Date().toISOString(), Versao: versao + 1, OperacaoID: opID};
    const p = Object.assign({boletoID: boletoID, eventoID: uuid_(), antes: antes, depois: depois, base: baseComprovanteBoleto_(r, ss),
      resumo: r.ComprovantePagamentoURL ? 'Comprovante do boleto substituído; arquivo anterior preservado' : 'Comprovante anexado ao boleto; sem alteração do pagamento'}, planoUploadComprovanteBoleto_(r, a, opID, ss));
    return executarOperacao_(ss, registrarOperacao_(ss, opID, 'ANEXAR_COMPROVANTE_BOLETO', hash, ator, p), a.bytes);
  });
}
/** Auditoria: Confere antes/depois antes do upload, persiste URL no plano e atualiza só link/metadados com retomada segura. */
function aplicarComprovanteBoleto_(ss, op, p, bytes) {
  const t = tabela_(ss, 'Boletos'); let r = localizar_(t, 'BoletoID', p.boletoID);
  if (!r) throw new Error('Boleto do pedido não encontrado.');
  impedirOutraPendencia_(ss, p.boletoID, op.OperacaoID);
  if (baseComprovanteBoleto_(r, ss) !== p.base) throw new Error('O boleto mudou durante o anexo do comprovante. Preserve e revise.');
  Object.keys(p.depois).forEach(c => {
    const atual = serializarCampoPagamento_(c, r[c], ss);
    const alvoConhecido = c !== 'ComprovantePagamentoURL' || !p.arquivo || !!p.urlArquivo;
    const alvo = c === 'ComprovantePagamentoURL' && p.arquivo ? p.urlArquivo : p.depois[c];
    if (JSON.stringify(atual) !== JSON.stringify(p.antes[c]) && (!alvoConhecido || JSON.stringify(atual) !== JSON.stringify(alvo))) throw new Error('Campo ' + c + ' mudou fora deste pedido. Revisão necessária.');
  });
  p.depois.ComprovantePagamentoURL = carregarComprovanteBoleto_(ss, op, p, bytes);
  checkpoint_(ss, op, {PlanoJSON: jsonSeguro_(p)});
  r = conferirDestinoComprovanteBoleto_(ss, op, p, false);
  Object.keys(p.depois).forEach(c => atualizarCampos_(t, r._linha, {[c]: c === 'AtualizadoEm' ? new Date(p.depois[c]) : p.depois[c]}));
  checkpoint_(ss, op, {EtapaAtual: 'COMPROVANTE'});
}

/** Auditoria: relocaliza por ID e reconfere após Drive/flush; reordenação da planilha não escreve sobre outro boleto. */
function conferirDestinoComprovanteBoleto_(ss, op, p, pagamento) {
  const r = localizar_(tabela_(ss, 'Boletos'), 'BoletoID', p.boletoID);
  if (!r) throw new Error('Boleto do comprovante não encontrado. Preserve e revise.');
  impedirOutraPendencia_(ss, p.boletoID, op.OperacaoID);
  const local = localComprovanteConta_(ss, r.Arquivo, tipoBoleto_(r));
  if (local.arquivoID !== p.arquivoBoletoID || local.pastaID !== p.pastaID) throw new Error('A pasta do boleto mudou durante o envio. Preserve e revise.');
  if(pagamento)conferirRecorrenciaPagamento_(r,p);
  const baseIgual = pagamento ? JSON.stringify(basePagamento_(r, ss)) === JSON.stringify(p.base) : baseComprovanteBoleto_(r, ss) === p.base;
  if (!baseIgual || Object.prototype.hasOwnProperty.call(p, 'observacoesBase') && String(r.Observacoes || '') !== p.observacoesBase) throw new Error('Os dados do boleto mudaram durante o envio do comprovante. Preserve e revise.');
  Object.keys(p.depois).forEach(c => {
    const atual = serializarCampoPagamento_(c, r[c], ss), alvo = c === 'ComprovantePagamentoURL' ? p.urlArquivo : p.depois[c];
    if (JSON.stringify(atual) !== JSON.stringify(p.antes[c]) && JSON.stringify(atual) !== JSON.stringify(alvo)) throw new Error('Campo ' + c + ' mudou durante o envio. Revisão necessária.');
  });
  return r;
}

/** Auditoria: Planos novos protegem regra/competência sem mudar a guarda legada de pagamentos anteriores. */
function conferirRecorrenciaPagamento_(r,p) {
  if(p.recorrenciaBase && JSON.stringify([String(r.RecorrenciaID || ''),String(r.Competencia || '')])!==JSON.stringify(p.recorrenciaBase))throw new Error('O vínculo mensal mudou durante o pagamento. Preserve e revise.');
}
