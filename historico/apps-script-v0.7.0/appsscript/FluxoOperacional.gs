/** Fluxo comercial: agregados com controle de versão e plano recuperável. */
/** Auditoria: Lê as tabelas do esquema em memória; alterações são feitas por planos separados desta leitura. */
function dadosFluxo_(ss) {
  const base = {};
  // Auditoria: Histórico de preços é consultado pelo endpoint paginado; não integra payloads de fichas/financeiro.
  ESQUEMA.forEach(d => { base[d.nome] = d.nome === 'CotacoesPrecos' ? [] : linhas_(tabela_(ss,d.nome)).filter(r => d.campos.some(c => r[c] !== '')); });
  return base;
}
/** Auditoria: Produz snapshot com todos os campos; datas civis usam o fuso da base e instantes usam UTC. */
function serializarLinha_(nome,r,ss) {
  const d = definicao_(nome), o = {};
  d.campos.forEach(c => {
    const v = r[c] == null ? '' : r[c];
    o[c] = v instanceof Date ? (d.tipos[c] === 'data' ? paraDataIso_(v,ss.getSpreadsheetTimeZone()) : v.toISOString()) : v;
  });
  return o;
}
/** Auditoria: Converte snapshot do plano para tipos de Sheets, sem converter um dia civil pelo fuso do navegador. */
function desserializarLinha_(nome,r,ss) {
  const d = definicao_(nome), o = {};
  d.campos.forEach(c => {
    let v = r[c] == null ? '' : r[c];
    if (v && d.tipos[c] === 'data') v = dataCivil_(v,ss);
    else if (v && d.tipos[c] === 'instante') v = new Date(v);
    o[c] = v;
  });
  return o;
}
/** Auditoria: Monta documento/itens/parcelas e revisão determinística; ordenar linhas não muda a revisão. */
function agregado_(ss,base,tipo,id) {
  const c = CATALOGO_OPERACIONAL[tipo], encontrados = base[tipo].filter(r => r[c.chave] === id);
  if (encontrados.length !== 1) throw new Error('Registro ausente ou ID duplicado em ' + c.rotulo + '.');
  const registro = serializarLinha_(tipo,encontrados[0],ss);
  const itens = c.itensTabela ? base[c.itensTabela].filter(r => r[c.chave] === id).map(r => serializarLinha_(c.itensTabela,r,ss)).sort((a,b) => String(a[c.itensChave]).localeCompare(String(b[c.itensChave]))) : [];
  const parcelas = c.parcelas ? base.ContasReceber.filter(r => r.NotaFiscalID === id).map(r => serializarLinha_('ContasReceber',r,ss)).sort((a,b) => String(a.ContaReceberID).localeCompare(String(b.ContaReceberID))) : [];
  return { id:id, versao:Number(registro.Versao), revisao:sha256_(JSON.stringify([registro,itens,parcelas])), registro:registro, itens:itens, parcelas:parcelas };
}
/** Auditoria: Obtém pedidos não finalizados, incluindo gravações parcialmente persistidas. */
function pendenciasFluxo_(base) { return base.Operacoes.filter(o => o.OperacaoID && !['CONCLUIDA','RECUSADA'].includes(o.Estado)); }
/** Auditoria: Bloqueia novas intenções até resolver o pedido original; evita consumir saldos provisórios. */
function exigirSemPendenciasFluxo_(ss,id) {
  const p = linhas_(tabela_(ss,'Operacoes')).find(o => o.OperacaoID && o.OperacaoID !== id && !['CONCLUIDA','RECUSADA'].includes(o.Estado));
  if (p) throw new Error('Há um pedido em conferência (' + p.OperacaoID + '). Consulte e retome antes de gravar outro registro.');
}
/** Auditoria: Endpoint autenticado de leitura das fichas e contexto; progresso fica suspenso diante de pendência. */
function obterFluxoOperacional() {
  autorizar_();
  return comTrava_(() => {
    const ss = abrirBase_(); exigirBasePronta_(ss); const base = dadosFluxo_(ss), tabelas = {}, registros = {};
    ESQUEMA.filter(d => !['Operacoes','Configuracoes','Historico','CotacoesPrecos'].includes(d.nome)).forEach(d => { tabelas[d.nome] = base[d.nome].map(r => serializarLinha_(d.nome,r,ss)); });
    const pendencias = pendenciasFluxo_(base), idsPendentes = new Set();
    pendencias.forEach(o => { const p = JSON.parse(o.PlanoJSON || '{}'); if (p.entidadeID) idsPendentes.add(p.entidadeID); });
    Object.keys(CATALOGO_OPERACIONAL).forEach(tipo => {
      const c = CATALOGO_OPERACIONAL[tipo]; registros[tipo] = base[tipo].filter(r => r[c.chave]).map(r => {
        const a = agregado_(ss,base,tipo,r[c.chave]); a.pendente = idsPendentes.has(a.id);
        a.totalCentavos = c.itensTabela && tipo !== 'Envios' ? totalItens_(tipo,a.itens) : null;
        if (tipo === 'Licitacoes') a.estimativas = a.itens.map(estimativaLicitacao_);
        if (tipo === 'Compras') a.totalCentavos += decimalInteiro_(r.Frete || 0,100,'Frete') + decimalInteiro_(r.OutrosCustos || 0,100,'Outros custos');
        if (tipo === 'Empenhos') a.progresso = pendencias.length ? null : progressoEmpenho_(base,a);
        return a;
      });
    });
    return { catalogo:CATALOGO_OPERACIONAL, fuso:ss.getSpreadsheetTimeZone(), registros:registros, tabelas:tabelas, hoje:hoje_(), pendencias:pendencias.map(respostaOperacao_),
      historico:base.Historico.slice(-150).reverse().map(r => ({ entidadeID:r.EntidadeID,resumo:r.Resumo,data:r.DataHora instanceof Date ? r.DataHora.toISOString() : String(r.DataHora || ''),ator:r.Ator })),
      pastaDocumentosID:configLer_(tabela_(ss,'Configuracoes'),'PastaDocumentosID') || pastaBoletos_(ss) };
  });
}
/** Auditoria: Converte moeda/quantidade em inteiro escalado, recusando negativos, precisão excessiva e valores inseguros. */
function decimalInteiro_(v,escala,rotulo) {
  if (v === '' || v == null) return 0;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',','.'));
  const inteiro = Math.round(n * escala);
  if (!Number.isFinite(n) || n < 0 || !Number.isSafeInteger(inteiro) || inteiro > 99999999999 || Math.abs(n * escala - inteiro) > 0.0001) throw new Error('Confira ' + rotulo + ': use até ' + (escala === 100 ? '2' : '3') + ' casas decimais e valor positivo.');
  return inteiro;
}
/** Auditoria: Multiplica quantidade em milésimos e preço em centavos; arredonda por linha com limite seguro. */
function totalLinha_(q,v) {
  const produto = decimalInteiro_(q,1000,'quantidade') * decimalInteiro_(v,100,'preço');
  if (!Number.isSafeInteger(produto)) throw new Error('Quantidade × preço excede o limite seguro.');
  return Math.round(produto / 1000);
}
/** Auditoria: Soma totais de linhas; resultado por licitação usa somente quantidade ganha e preço final. */
function totalItens_(tipo,itens) {
  const total = itens.reduce((s,i) => s + (tipo === 'Licitacoes' ? totalLinha_(i.QuantidadeGanha || 0,i.ValorFinalUnitario || 0) : totalLinha_(i.Quantidade || 0,i.ValorUnitario || 0)),0);
  if (!Number.isSafeInteger(total)) throw new Error('Total excede o limite seguro.'); return total;
}
/** Auditoria: Lista branca de campos, tipos, enums, datas e limites; cliente não controla metadados. */
function limparCamposFluxo_(campos,entrada,ss) {
  entrada = entrada || {}; const o = {};
  campos.forEach(c => {
    let v = entrada[c.nome]; if (v == null) v = c.padrao == null ? '' : c.padrao;
    if (v === '') { o[c.nome] = ''; return; }
    if (c.tipo === 'moeda' || c.tipo === 'quantidade') v = decimalInteiro_(v,c.tipo === 'moeda' ? 100 : 1000,c.rotulo) / (c.tipo === 'moeda' ? 100 : 1000);
    else if (c.tipo === 'inteiro') { v = Number(v); if (!Number.isSafeInteger(v) || v < 0 || v > 999999) throw new Error('Confira ' + c.rotulo + '.'); }
    else {
      v = String(v).trim(); if (v.length > (c.longo ? 2500 : 500)) throw new Error(c.rotulo + ' excede o tamanho permitido.');
      if (c.tipo === 'data' && !dataIsoValida_(v)) throw new Error('Data inválida: ' + c.rotulo);
      if (c.tipo === 'url') v = urlSegura_(v);
      if (c.tipo === 'instante') {
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) {
          if (!dataIsoValida_(v.slice(0,10)) || Number(v.slice(11,13)) > 23 || Number(v.slice(14,16)) > 59) throw new Error('Horário inválido.');
          v = Utilities.parseDate(v.replace('T',' ') + ':00',ss.getSpreadsheetTimeZone(),'yyyy-MM-dd HH:mm:ss').toISOString();
        } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) && !isNaN(new Date(v))) v = new Date(v).toISOString();
        else throw new Error('Data e horário inválidos: ' + c.rotulo);
      }
      if (c.tipo === 'selecao' && !c.opcoes.includes(v)) throw new Error('Opção inválida: ' + c.rotulo);
    }
    o[c.nome] = v;
  }); return o;
}
/** Auditoria: Preserva criação original e incrementa versão; identifica a operação que produziu a mudança. */
function metadadosFluxo_(depois,antes,chave,id,opID,agora) {
  return Object.assign({},antes || {},depois,{ [chave]:id,CriadoEm:antes ? (antes.CriadoEm == null ? '' : antes.CriadoEm) : agora,AtualizadoEm:agora,Versao:antes ? Number(antes.Versao) + 1 : 1,OperacaoID:opID });
}
/** Auditoria: Endpoint de agregado: valida vínculos/saldos/revisão e persiste plano de cabeçalho, itens e parcelas. */
function salvarRegistroOperacional(dados) {
  const ator = autorizar_(); if (!dados || !CATALOGO_OPERACIONAL[dados.tipo]) throw new Error('Cadastro desconhecido.');
  const opID = idPedido_(dados.operacaoID), pedido = { tipo:dados.tipo,id:String(dados.id || ''),versao:dados.versao || '',revisao:dados.revisao || '',registro:dados.registro || {},itens:dados.itens || [],parcelas:dados.parcelas || [] };
  const hash = sha256_(jsonSeguro_(pedido));
  return comTrava_(() => {
    const ss = abrirBase_(); exigirBasePronta_(ss); const anterior = obterOperacao_(ss,opID);
    if (anterior) { conferirOperacao_(anterior,ator,hash); return executarOperacao_(ss,anterior,null); }
    exigirSemPendenciasFluxo_(ss,opID); const base = dadosFluxo_(ss), c = CATALOGO_OPERACIONAL[pedido.tipo], id = pedido.id || uuid_();
    const atual = pedido.id ? agregado_(ss,base,pedido.tipo,id) : null;
    if (atual && (atual.versao !== Number(pedido.versao) || atual.revisao !== pedido.revisao)) throw new Error('A ficha mudou. Feche, atualize e confira novamente.');
    const registro = limparCamposFluxo_(c.campos,pedido.registro,ss), agora = new Date().toISOString();
    if (!Array.isArray(pedido.itens) || !Array.isArray(pedido.parcelas) || pedido.itens.length > 40 || pedido.parcelas.length > 24) throw new Error('Use até 40 itens e 24 parcelas por documento.');
    const itens = (c.itens ? pedido.itens : []).map(i => {
      const itemID = String(i[c.itensChave] || uuid_()), antes = atual && atual.itens.find(r => r[c.itensChave] === itemID);
      if (i[c.itensChave] && !antes) throw new Error('Item não pertence a esta ficha.');
      return metadadosFluxo_(Object.assign(limparCamposFluxo_(c.itens,i,ss),{ [c.chave]:id }),antes,c.itensChave,itemID,opID,agora);
    });
    if (new Set(itens.map(i => i[c.itensChave])).size !== itens.length) throw new Error('Item repetido.');
    const parcelas = (c.parcelas ? pedido.parcelas : []).map(i => {
      const pid = String(i.ContaReceberID || uuid_()), antes = atual && atual.parcelas.find(r => r.ContaReceberID === pid && r.MotivoCancelamento !== 'Parcela substituída');
      if (i.ContaReceberID && !antes) throw new Error('Parcela não pertence a esta ficha ou foi substituída.');
      const ativa = ['EMITIDA','APRESENTADA'].includes(registro.Situacao);
      return metadadosFluxo_(Object.assign(limparCamposFluxo_(c.parcelas,i,ss),{ NotaFiscalID:id,Cancelada:ativa ? 'NÃO' : 'SIM',MotivoCancelamento:ativa ? '' : registro.Situacao === 'CANCELADA' ? 'NF cancelada' : 'NF em rascunho' }),antes,'ContaReceberID',pid,opID,agora);
    });
    if (new Set(parcelas.map(p => p.ContaReceberID)).size !== parcelas.length) throw new Error('Parcela repetida.');
    validarFluxo_(ss,base,pedido.tipo,id,registro,itens,parcelas,atual);
    // Encerramento é humano: não reabrir silenciosamente ao editar documentos.
    if (!['Orgaos','Fornecedores'].includes(pedido.tipo)) {
      exigirVendaAberta_(base,pedido.tipo==='Licitacoes' ? (atual ? id : '') : licitacaoDoRegistro_(base,pedido.tipo,registro));
      if (atual) exigirVendaAberta_(base,licitacaoDoRegistro_(base,pedido.tipo,atual.registro));
    }
    const depois = metadadosFluxo_(registro,atual && atual.registro,c.chave,id,opID,agora), alteracoes = [{tabela:pedido.tipo,chave:c.chave,id:id,antes:atual ? atual.registro : null,depois:depois}];
    if (c.itens) {
      itens.forEach(i => alteracoes.push({ tabela:c.itensTabela,chave:c.itensChave,id:i[c.itensChave],antes:atual ? atual.itens.find(r => r[c.itensChave] === i[c.itensChave]) || null : null,depois:i }));
      if (atual) atual.itens.filter(i => !itens.some(n => n[c.itensChave] === i[c.itensChave])).forEach(i => {
        exigirItemSemVinculos_(base,c.itensChave,i[c.itensChave]); alteracoes.push({tabela:c.itensTabela,chave:c.itensChave,id:i[c.itensChave],antes:i,depois:null});
      });
    }
    parcelas.forEach(p => alteracoes.push({tabela:'ContasReceber',chave:'ContaReceberID',id:p.ContaReceberID,antes:atual ? atual.parcelas.find(r => r.ContaReceberID === p.ContaReceberID) || null : null,depois:p}));
    if (c.parcelas && atual) atual.parcelas.filter(p => p.MotivoCancelamento !== 'Parcela substituída' && !parcelas.some(n => n.ContaReceberID === p.ContaReceberID)).forEach(p => {
      if (base.Recebimentos.some(r => r.ContaReceberID === p.ContaReceberID)) throw new Error('Parcela com recebimentos não pode ser substituída.');
      alteracoes.push({tabela:'ContasReceber',chave:'ContaReceberID',id:p.ContaReceberID,antes:p,depois:metadadosFluxo_({Cancelada:'SIM',MotivoCancelamento:'Parcela substituída'},p,'ContaReceberID',p.ContaReceberID,opID,agora)});
    });
    const plano = {entidadeTipo:pedido.tipo,entidadeID:id,licitacaoID:licitacaoDoRegistro_(base,pedido.tipo,depois),eventoID:uuid_(),resumo:c.singular + (atual ? ' atualizado' : ' cadastrado'),alteracoes:alteracoes};
    const op = registrarOperacao_(ss,opID,'SALVAR_OPERACIONAL',hash,ator,plano); return executarOperacao_(ss,op,null);
  });
}
/** Auditoria: Aplica apenas linhas ainda no estado anterior; linhas já no depois são retomadas sem duplicar. */
function aplicarPlanoFluxo_(ss,op,p) {
  for (let indice = 0; indice < p.alteracoes.length; indice++) {
    const a = p.alteracoes[indice], t = tabela_(ss,a.tabela), atual = localizar_(t,a.chave,a.id), serial = atual ? serializarLinha_(a.tabela,atual,ss) : null;
    // Ordem das chaves não depende do JSON enviado pelo navegador.
    const igual = (x,y) => JSON.stringify(x && definicao_(a.tabela).campos.map(c => x[c] == null ? '' : x[c])) === JSON.stringify(y && definicao_(a.tabela).campos.map(c => y[c] == null ? '' : y[c]));
    if (atual && t.aba.getRange(atual._linha,a.inicio || 1,1,t.campos.length-(a.inicio || 1)+1).getFormulas()[0].some(Boolean)) throw new Error('Há fórmula em campo operacional; preserve e revise antes de retomar.');
    if (igual(serial,a.depois)) continue;
    if (!igual(serial,a.antes)) throw new Error('Registro alterado fora do pedido em ' + a.tabela + '. Preserve os dados e revise.');
    if (!a.depois) t.aba.deleteRow(atual._linha);
    else {
      const o = desserializarLinha_(a.tabela,a.depois,ss);
      if (!atual) inserir_(t,o);
      else {
        const valores = new Array(t.campos.length).fill(''); t.campos.forEach(c => { valores[t.cols[c]-1] = textoCelula_(o[c]); });
        const inicio=a.inicio || 1; t.aba.getRange(atual._linha,inicio,1,valores.length-inicio+1).setValues([valores.slice(inicio-1)]); SpreadsheetApp.flush();
      }
    }
    checkpoint_(ss,op,{EtapaAtual:a.tabela + ':' + (indice+1)});
  }
}
/** Auditoria: Impede remover item referenciado por documentos; não apaga rastreabilidade comercial. */
function exigirItemSemVinculos_(base,chave,id) {
  if (Object.keys(base).some(t => !['Operacoes','Historico'].includes(t) && base[t].some(r => Object.keys(r).some(c => c === chave && r[c] === id) && definicao_(t).campos[0] !== chave))) throw new Error('Item vinculado a outro documento não pode ser removido.');
}
/** Auditoria: Deriva o processo a partir dos vínculos reais para histórico e bloqueio de venda encerrada. */
function licitacaoDoRegistro_(base,tipo,r) {
  if (tipo === 'Licitacoes') return r.LicitacaoID;
  if (tipo === 'Empenhos') return r.LicitacaoID;
  const e = base.Empenhos.find(x => x.EmpenhoID === r.EmpenhoID); return e ? e.LicitacaoID : '';
}
/** Auditoria: Calcula quantidades comprometidas/compradas/enviadas/aceitas/faturadas somente em estados válidos. */
function progressoEmpenho_(base,a) {
  return a.itens.map(i => {
    const soma = (t,p,chave,estados,campo) => base[t].filter(x => x.ItemEmpenhoID === i.ItemEmpenhoID && base[p].some(r => r[chave] === x[chave] && estados.includes(r.Situacao))).reduce((s,x) => s + decimalInteiro_(x[campo],1000,'quantidade'),0)/1000;
    const compras = base.ItensCompra.filter(x => x.ItemEmpenhoID === i.ItemEmpenhoID && base.Compras.some(r => r.CompraID === x.CompraID && r.Situacao === 'CONFIRMADA'));
    const envios = base.ItensEnvio.filter(x => compras.some(c => c.ItemCompraID === x.ItemCompraID) && base.Envios.some(e => e.EnvioID === x.EnvioID && ['DESPACHADO','ENTREGUE'].includes(e.Situacao)));
    return { item:i.Descricao,quantidade:Number(i.Quantidade || 0),comprada:soma('ItensCompra','Compras','CompraID',['CONFIRMADA'],'Quantidade'),enviada:envios.reduce((s,x)=>s+decimalInteiro_(x.Quantidade,1000,'quantidade'),0)/1000,aceita:envios.reduce((s,x)=>s+decimalInteiro_(x.QuantidadeAceita || 0,1000,'aceita'),0)/1000,recusada:envios.reduce((s,x)=>s+decimalInteiro_(x.QuantidadeRecusada || 0,1000,'recusada'),0)/1000,faturada:soma('ItensNotaFiscal','NotasFiscais','NotaFiscalID',['EMITIDA','APRESENTADA'],'Quantidade') };
  });
}

/** Auditoria: Estima margem com valores informados; campo vazio não equivale a custo zero conhecido. */
function estimativaLicitacao_(i) {
  const ganho=i.Resultado==='GANHO',q=ganho ? i.QuantidadeGanha : i.QuantidadePrevista,v=ganho ? i.ValorFinalUnitario : i.ValorPropostaUnitario;
  const completa=[q,v,i.CustoEstimadoUnitario,i.FreteEstimado,i.OutrosCustosEstimados,i.TributosEstimados].every(x=>x!=='' && x!=null);
  if (!completa) return {item:i.NumeroItem,completa:false};
  const receita=totalLinha_(q,v),custo=totalLinha_(q,i.CustoEstimadoUnitario)+decimalInteiro_(i.FreteEstimado,100,'frete')+decimalInteiro_(i.OutrosCustosEstimados,100,'custos')+decimalInteiro_(i.TributosEstimados,100,'tributos');
  return {item:i.NumeroItem,completa:true,receitaCentavos:receita,custoCentavos:custo,margemCentavos:receita-custo};
}

