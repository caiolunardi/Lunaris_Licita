/** Cotações de preço: snapshots append-only, autenticação, cálculo no servidor e diário recuperável. */

/** Auditoria: Limita metadados livres; o conteúdo é persistido como texto, nunca como fórmula. */
function textoCotacaoPreco_(valor, rotulo, limite, obrigatorio) {
  const texto = String(valor == null ? '' : valor).trim();
  if ((obrigatorio && !texto) || texto.length > limite) throw new Error('Confira ' + rotulo + (obrigatorio ? ': campo obrigatório, ' : ': ') + 'até ' + limite + ' caracteres.');
  return texto;
}

/** Auditoria: Valida vínculos opcionais; um item informado precisa pertencer à licitação indicada. */
function metadadosCotacaoPreco_(ss, dados) {
  const m = dados.metadados || {};
  const meta = { descricao: textoCotacaoPreco_(m.descricao, 'a descrição', 240, true),
    fornecedor: textoCotacaoPreco_(m.fornecedor, 'o fornecedor', 240, false),
    referencia: textoCotacaoPreco_(m.referencia, 'a referência', 240, false),
    observacoes: textoCotacaoPreco_(m.observacoes, 'as observações', 4000, false),
    licitacaoID: textoCotacaoPreco_(m.licitacaoID, 'o processo', 80, false),
    itemLicitacaoID: textoCotacaoPreco_(m.itemLicitacaoID, 'o item', 80, false),
    cotacaoOrigemID: textoCotacaoPreco_(m.cotacaoOrigemID, 'a cotação original', 80, false) };
  if (meta.licitacaoID && !localizar_(tabela_(ss, 'Licitacoes'), 'LicitacaoID', meta.licitacaoID)) throw new Error('Licitação não encontrada.');
  if (meta.itemLicitacaoID) {
    const item = localizar_(tabela_(ss, 'ItensLicitacao'), 'ItemLicitacaoID', meta.itemLicitacaoID);
    if (!item || !meta.licitacaoID || item.LicitacaoID !== meta.licitacaoID) throw new Error('O item não pertence à licitação indicada.');
  }
  if (meta.cotacaoOrigemID) obterCotacaoPrecoConfirmada_(ss, meta.cotacaoOrigemID);
  return meta;
}

/** Auditoria: Registra a intenção uma vez; resultados enviados pelo cliente não participam do cálculo ou do hash. */
function salvarCotacaoPreco(dados) {
  const ator = autorizar_(), operacaoID = idPedido_(dados && dados.operacaoID);
  const calculo = calcularCotacaoPreco_(dados && dados.entrada);
  return comTrava_(() => {
    const ss = abrirBase_(); exigirBasePronta_(ss);
    const meta = metadadosCotacaoPreco_(ss, dados);
    const hash = sha256_(jsonSeguro_({ entrada: calculo.entrada, metadados: meta }));
    const existente = obterOperacao_(ss, operacaoID);
    if (existente) {
      conferirOperacao_(existente, ator, hash);
      if (existente.Tipo !== 'SALVAR_COTACAO_PRECO') throw new Error('Este pedido pertence a outra ação.');
      return executarOperacao_(ss, existente, null);
    }
    exigirSemPendenciasFluxo_(ss, operacaoID);
    const id = uuid_(), r = calculo.resultado;
    const registro = { CotacaoPrecoID: id, Descricao: meta.descricao, Fornecedor: meta.fornecedor, Referencia: meta.referencia,
      LicitacaoID: meta.licitacaoID, ItemLicitacaoID: meta.itemLicitacaoID, Quantidade: r.quantidade,
      CustoUnitario: calculo.entrada.custoUnitarioCentavos / 100, CustoEfetivoTotal: r.custoEfetivoTotalCentavos / 100,
      PrecoMinimoUnitario: r.precoMinimoUnitarioCentavos / 100, PrecoVendaUnitario: r.precoVendaUnitarioCentavos / 100,
      ReceitaTotal: r.receitaTotalCentavos / 100, CustosVendaTotal: r.custosVendaTotalCentavos / 100, LucroTotal: r.lucroTotalCentavos / 100,
      MargemPercentual: r.margemPercentual == null ? '' : r.margemPercentual, LucroSobreCustoPercentual: r.lucroSobreCustoPercentual == null ? '' : r.lucroSobreCustoPercentual,
      Objetivo: calculo.entrada.objetivo.tipo, EntradaJSON: jsonSeguro_(calculo.entrada), ResultadoJSON: jsonSeguro_(r), VersaoCalculo: PRECOS_CONTRATO,
      CotacaoOrigemID: meta.cotacaoOrigemID, Observacoes: meta.observacoes, CriadoEm: new Date().toISOString(), CriadoPor: ator, Versao: 1, OperacaoID: operacaoID };
    const plano = { entidadeTipo: 'CotacoesPrecos', entidadeID: id, licitacaoID: meta.licitacaoID, eventoID: uuid_(),
      resumo: 'Cotação de preço salva: ' + meta.descricao, dados: registro };
    const op = registrarOperacao_(ss, operacaoID, 'SALVAR_COTACAO_PRECO', hash, ator, plano);
    return executarOperacao_(ss, op, null);
  });
}

/** Auditoria: Aplica a linha do plano e verifica identidade/snapshot na retomada após resposta perdida. */
function aplicarCotacaoPreco_(ss, op, plano) {
  const tabela = tabela_(ss, 'CotacoesPrecos'), existente = localizar_(tabela, 'CotacaoPrecoID', plano.entidadeID);
  if (existente) {
    const atual = serializarLinha_('CotacoesPrecos', existente, ss);
    if (jsonSeguro_(atual) !== jsonSeguro_(serializarLinha_('CotacoesPrecos', plano.dados, ss))) throw new Error('A cotação persistida diverge do pedido original. Preserve o histórico e confira a base.');
  } else inserir_(tabela, desserializarLinha_('CotacoesPrecos', plano.dados, ss));
  checkpoint_(ss, op, { EtapaAtual: 'COTACAO_SALVA' });
}

/** Auditoria: Exige pedido concluído para não apresentar salvamento parcial como uma cotação final. */
function obterCotacaoPrecoConfirmada_(ss, id) {
  const linha = localizar_(tabela_(ss, 'CotacoesPrecos'), 'CotacaoPrecoID', String(id || ''));
  if (!linha) throw new Error('Cotação não encontrada.');
  const op = obterOperacao_(ss, linha.OperacaoID);
  if (!op || op.Tipo !== 'SALVAR_COTACAO_PRECO' || op.Estado !== 'CONCLUIDA') throw new Error('Esta cotação ainda tem um pedido em conferência. Consulte e retome o pedido.');
  return linha;
}

/** Auditoria: Devolve só campos de listagem; snapshots completos são carregados por consulta explícita. */
function resumoCotacaoPreco_(linha) {
  return { id: linha.CotacaoPrecoID, descricao: String(linha.Descricao || ''), fornecedor: String(linha.Fornecedor || ''),
    referencia: String(linha.Referencia || ''), quantidade: Number(linha.Quantidade), precoUnitario: Number(linha.PrecoVendaUnitario),
    lucroTotal: Number(linha.LucroTotal), margemPercentual: linha.MargemPercentual === '' ? null : Number(linha.MargemPercentual),
    criadoEm: linha.CriadoEm instanceof Date ? linha.CriadoEm.toISOString() : String(linha.CriadoEm || ''), criadoPor: String(linha.CriadoPor || '') };
}

/** Auditoria: Busca literal por todos os termos, sem regex do usuário; retorno paginado e data/ID estáveis. */
function listarCotacoesPrecos(dados) {
  autorizar_(); dados = dados || {};
  const busca = textoCotacaoPreco_(dados.busca, 'a busca', 160, false), termos = normalizar_(busca).split(' ').filter(Boolean);
  const pagina = dados.pagina == null ? 0 : Number(dados.pagina);
  if (!Number.isInteger(pagina) || pagina < 0 || pagina > 1000000) throw new Error('Página inválida.');
  return comTrava_(() => {
    const ss = abrirBase_(); exigirBasePronta_(ss);
    const confirmadas = new Set(linhas_(tabela_(ss, 'Operacoes')).filter(o => o.Tipo === 'SALVAR_COTACAO_PRECO' && o.Estado === 'CONCLUIDA').map(o => o.OperacaoID));
    const todas = linhas_(tabela_(ss, 'CotacoesPrecos')).filter(linha => linha.CotacaoPrecoID && confirmadas.has(linha.OperacaoID) && termos.every(termo => normalizar_([linha.Descricao, linha.Fornecedor, linha.Referencia, linha.Observacoes].join(' ')).includes(termo)))
      .map(resumoCotacaoPreco_).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm) || b.id.localeCompare(a.id));
    const tamanho = 15;
    return { cotacoes: todas.slice(pagina * tamanho, (pagina + 1) * tamanho), total: todas.length, pagina: pagina, tamanho: tamanho, temMais: (pagina + 1) * tamanho < todas.length };
  });
}

/** Auditoria: Consulta o snapshot histórico sem reinterpretar alíquotas ou recalcular uma versão antiga. */
function consultarCotacaoPreco(id) {
  autorizar_();
  return comTrava_(() => {
    const ss = abrirBase_(); exigirBasePronta_(ss);
    const linha = obterCotacaoPrecoConfirmada_(ss, textoCotacaoPreco_(id, 'a cotação', 80, true));
    let entrada, resultado;
    try { entrada = JSON.parse(linha.EntradaJSON); resultado = JSON.parse(linha.ResultadoJSON); }
    catch (erro) { throw new Error('O histórico desta cotação está incompleto. Preserve a linha e confira a base.'); }
    if (!entrada || !resultado || resultado.versaoCalculo !== Number(linha.VersaoCalculo)) throw new Error('Snapshot de cotação incompatível. Confira a base.');
    return { resumo: resumoCotacaoPreco_(linha), entrada: entrada, resultado: resultado, versaoCalculo: Number(linha.VersaoCalculo),
      metadados: { descricao: linha.Descricao, fornecedor: linha.Fornecedor, referencia: linha.Referencia, observacoes: linha.Observacoes,
        licitacaoID: linha.LicitacaoID, itemLicitacaoID: linha.ItemLicitacaoID, cotacaoOrigemID: linha.CotacaoOrigemID } };
  });
}
