/**
 * Financeiro: direitos a receber e lançamentos manuais, em centavos.
 * Valores/data/vínculos dos créditos são imutáveis: correção cria ESTORNO.
 * Comprovante e metadados podem ser atualizados por upload com histórico.
 * Os planos usam o diário existente; Sheets/Drive não têm transação conjunta.
 */

/** Texto de formulário com limite explícito; não aceita justificativa vazia. */
function textoFinanceiro_(v,rotulo,obrigatorio) {
  const s=String(v == null ? '' : v).trim();
  if (s.length>2500 || obrigatorio && !s) throw new Error('Confira '+rotulo+'.');
  return s;
}

/** Localiza exatamente um vínculo; nunca escolhe silenciosamente uma duplicata. */
function unicoFinanceiro_(base,tabela,chave,id) {
  const r=base[tabela].filter(x=>String(x[chave])===String(id));
  if (!id || r.length!==1) throw new Error('Vínculo ausente ou duplicado em '+tabela+'. Confira a ficha.');
  return r[0];
}

/** Ordena pelo conteúdo, evitando que ordenar linhas no Sheets crie conflito falso. */
function linhasFinanceirasCanonicas_(ss,nome,linhas) {
  return linhas.map(r=>serializarLinha_(nome,r,ss)).map(r=>JSON.stringify(definicao_(nome).campos.map(c=>r[c]))).sort();
}

/**
 * Guarda somente um hash das fontes comerciais fora das linhas alteradas pelo plano.
 * Na retomada, linhas planejadas podem estar antes/depois; uma edição externa
 * em outra linha bloqueia a continuação, inclusive novos créditos manuais.
 */
function hashFontesFinanceiras_(ss,base,alteracoes) {
  return sha256_(JSON.stringify(ESQUEMA.filter(d=>!['Operacoes','Historico','Configuracoes'].includes(d.nome)).map(d=>{
    const linhas=base[d.nome].filter(r=>!alteracoes.some(a=>a.tabela===d.nome && String(r[a.chave])===String(a.id)));
    return [d.nome,linhasFinanceirasCanonicas_(ss,d.nome,linhas)];
  })));
}

/** Confere a guarda antes de qualquer efeito ou upload de um pedido financeiro. */
function conferirFontesFinanceiras_(ss,p) {
  if (p.guardaFinanceira && hashFontesFinanceiras_(ss,dadosFluxo_(ss),p.alteracoes)!==p.guardaFinanceira) {
    throw new Error('Dados comerciais mudaram fora do pedido. Preserve os registros e revise a pendência.');
  }
  // Linhas do próprio plano também precisam estar antes/depois antes de criar um arquivo.
  if(p.guardaFinanceira)p.alteracoes.forEach(a=>{
    const t=tabela_(ss,a.tabela),r=localizar_(t,a.chave,a.id),atual=r ? serializarLinha_(a.tabela,r,ss) : null;
    const serial=v=>JSON.stringify(v && definicao_(a.tabela).campos.map(c=>v[c]==null ? '' : v[c]));
    if(serial(atual)!==serial(a.antes) && serial(atual)!==serial(a.depois)) throw new Error('Linha do pedido mudou fora do plano em '+a.tabela+'. Preserve os dados e revise.');
    if(r && t.aba.getRange(r._linha,1,1,t.campos.length).getFormulas()[0].some(Boolean)) throw new Error('Há fórmula em linha financeira do pedido. Preserve e revise.');
  });
}

/** Aplica o plano já validado; comparação antes/depois torna a retomada idempotente. */
function aplicarPlanoFinanceiro_(ss,op,p) {
  conferirFontesFinanceiras_(ss,p);
  aplicarPlanoFluxo_(ss,op,p);
}

/** Cria plano com IDs estáveis e histórico; sua revisão ocorre antes da primeira escrita. */
function planoFinanceiro_(ss,b,tipo,id,licitacaoID,resumo,alteracoes) {
  return {entidadeTipo:tipo,entidadeID:id,licitacaoID:licitacaoID,eventoID:uuid_(),resumo:resumo,
    alteracoes:alteracoes,guardaFinanceira:hashFontesFinanceiras_(ss,b,alteracoes)};
}

/** Monta alteração de uma linha sem perder campos que não pertencem ao formulário. */
function alteracaoFinanceira_(ss,tabela,chave,antes,depois) {
  return {tabela:tabela,chave:chave,id:depois[chave],antes:antes ? serializarLinha_(tabela,antes,ss) : null,depois:depois};
}

/** Contexto real da parcela, da NF até a licitação; referências não vêm do navegador. */
function contextoContaFinanceira_(b,id) {
  const conta=unicoFinanceiro_(b,'ContasReceber','ContaReceberID',id);
  const nf=unicoFinanceiro_(b,'NotasFiscais','NotaFiscalID',conta.NotaFiscalID);
  const empenho=unicoFinanceiro_(b,'Empenhos','EmpenhoID',nf.EmpenhoID);
  const licitacao=unicoFinanceiro_(b,'Licitacoes','LicitacaoID',empenho.LicitacaoID);
  return {conta:conta,nf:nf,empenho:empenho,licitacao:licitacao};
}

/** Revisão inclui movimentos e pais: duas fichas abertas não gastam o mesmo saldo. */
function revisaoContaFinanceira_(ss,b,id) {
  const x=contextoContaFinanceira_(b,id);
  return sha256_(JSON.stringify([
    linhasFinanceirasCanonicas_(ss,'ContasReceber',[x.conta]),
    linhasFinanceirasCanonicas_(ss,'Recebimentos',b.Recebimentos.filter(r=>r.ContaReceberID===id)),
    linhasFinanceirasCanonicas_(ss,'NotasFiscais',[x.nf]),
    linhasFinanceirasCanonicas_(ss,'Empenhos',[x.empenho]),
    linhasFinanceirasCanonicas_(ss,'Licitacoes',[x.licitacao])
  ]));
}

/**
 * Calcula liquidação sem aplicar retenção prevista.
 * ESTORNO deve reproduzir integralmente um original da mesma parcela.
 * Dados inconsistentes não são corrigidos automaticamente nem viram saldo zero.
 */
function saldoContaFinanceira_(b,conta,fuso) {
  const bruto=decimalInteiro_(conta.ValorBruto,100,'valor bruto da parcela');
  if (bruto<=0) throw new Error('Parcela sem valor bruto positivo.');
  const previstos=decimalInteiro_(conta.RetencaoPrevista || 0,100,'retenção prevista');
  if (previstos>bruto) throw new Error('Retenção prevista excede a parcela.');
  const movimentos=b.Recebimentos.filter(r=>r.ContaReceberID===conta.ContaReceberID),ids=new Set(),estornados=new Set();
  let creditado=0,retido=0;
  movimentos.forEach(r=>{
    if (!r.RecebimentoID || ids.has(r.RecebimentoID)) throw new Error('Recebimento sem identificação única.'); ids.add(r.RecebimentoID);
    if (!['RECEBIMENTO','ESTORNO'].includes(r.TipoMovimento)) throw new Error('Tipo de movimento financeiro inválido.');
    const c=decimalInteiro_(r.ValorRecebido,100,'valor creditado'),t=decimalInteiro_(r.RetencaoConfirmada || 0,100,'retenção confirmada');
    if (c+t<=0) throw new Error('Movimento financeiro sem valor positivo.');
    const data=paraDataIso_(r.DataCredito,fuso);
    if (!data || data>hoje_()) throw new Error('Data de crédito inválida ou futura.');
    if (r.TipoMovimento==='ESTORNO') {
      const original=movimentos.filter(o=>o.RecebimentoID===r.EstornoDeID && o.TipoMovimento==='RECEBIMENTO');
      if (original.length!==1 || estornados.has(r.EstornoDeID) || !r.Motivo) throw new Error('Estorno sem original único ou justificativa.');
      const o=original[0];
      if (decimalInteiro_(o.ValorRecebido,100,'original')!==c || decimalInteiro_(o.RetencaoConfirmada || 0,100,'original')!==t || paraDataIso_(o.DataCredito,fuso)!==data) throw new Error('Estorno deve reproduzir os valores e a data do original.');
      estornados.add(r.EstornoDeID); creditado-=c; retido-=t;
    } else {
      if (r.EstornoDeID) throw new Error('Crédito comum não pode apontar um estorno.');
      creditado+=c; retido+=t;
    }
  });
  const saldo=bruto-creditado-retido;
  if (creditado<0 || retido<0 || saldo<0 || !Number.isSafeInteger(creditado+retido+bruto)) throw new Error('Liquidação incompatível com o valor da parcela.');
  return {brutoCentavos:bruto,retencaoPrevistaCentavos:previstos,previsaoLiquidaCentavos:bruto-previstos,
    creditadoCentavos:creditado,retidoCentavos:retido,saldoCentavos:saldo,
    situacao:saldo===0 ? 'QUITADA' : creditado+retido>0 ? 'PARCIAL' : 'ABERTA',
    estornados:Array.from(estornados)};
}

/** Recusa ficha desatualizada antes de criar operação; versão e revisão têm papéis distintos. */
function conferirContaFinanceira_(ss,b,pedido) {
  const x=contextoContaFinanceira_(b,pedido.contaID);
  if(!Number.isSafeInteger(Number(x.conta.Versao)) || Number(x.conta.Versao)<1) throw new Error('Parcela sem versão válida. Confira a base antes de registrar.');
  if (Number(x.conta.Versao)!==Number(pedido.versao) || revisaoContaFinanceira_(ss,b,pedido.contaID)!==pedido.revisao) throw new Error('Esta parcela mudou. Feche, atualize e confira novamente.');
  if (normalizar_(x.conta.Cancelada)==='SIM' || !['EMITIDA','APRESENTADA'].includes(x.nf.Situacao) || x.empenho.Situacao!=='CONFIRMADO' || x.licitacao.SituacaoParticipacao==='CANCELADA') throw new Error('Parcela ou documento de origem não está ativo.');
  saldoContaFinanceira_(b,x.conta,ss.getSpreadsheetTimeZone());
  return x;
}

/** Venda encerrada precisa ser reaberta com motivo antes de mudar operação/recebimentos. */
function exigirVendaAberta_(base,licitacaoID) {
  if (!licitacaoID) return;
  const l=unicoFinanceiro_(base,'Licitacoes','LicitacaoID',licitacaoID);
  if (l.EncerradaEm) throw new Error('Venda encerrada. Reabra na Visão geral com uma justificativa antes de alterar.');
}

/**
 * Entrada comum das escritas financeiras: autenticação, lock e retomada por ID/hash.
 * O construtor roda uma única vez; repetir o pedido usa o plano persistido.
 */
function executarPedidoFinanceiro_(dados,tipo,pedido,construir) {
  const ator=autorizar_(),opID=idPedido_(dados && dados.operacaoID),hash=sha256_(jsonSeguro_({tipo:tipo,pedido:pedido}));
  return comTrava_(()=>{
    const ss=abrirBase_(); exigirBasePronta_(ss);
    const anterior=obterOperacao_(ss,opID);
    if (anterior) { conferirOperacao_(anterior,ator,hash); return executarOperacao_(ss,anterior,null); }
    exigirSemPendenciasFluxo_(ss,opID);
    const b=dadosFluxo_(ss),p=construir(ss,b,opID);
    return executarOperacao_(ss,registrarOperacao_(ss,opID,tipo,hash,ator,p),null);
  });
}

/** Intenção da parcela sem valores derivados enviados pelo cliente. */
function pedidoContaFinanceira_(dados) {
  dados=dados || {};
  return {contaID:String(dados.contaID || ''),versao:Number(dados.versao),revisao:String(dados.revisao || '')};
}

/**
 * Registra um crédito conferido no extrato; não consulta nem movimenta o banco.
 * Comprovante é opcional; retenção deve ser confirmada, nunca a previsão da NF.
 */
function registrarRecebimento(dados) {
  const pedido=Object.assign(pedidoContaFinanceira_(dados),{registro:dados && dados.registro || {}});
  return executarPedidoFinanceiro_(dados,'REGISTRAR_RECEBIMENTO',pedido,(ss,b,opID)=>{
    const x=conferirContaFinanceira_(ss,b,pedido); exigirVendaAberta_(b,x.licitacao.LicitacaoID);
    const e=pedido.registro,data=String(e.DataCredito || ''),valor=decimalInteiro_(e.ValorRecebido,100,'dinheiro creditado'),retencao=decimalInteiro_(e.RetencaoConfirmada || 0,100,'retenção confirmada');
    if (!dataIsoValida_(data) || data>hoje_()) throw new Error('Informe a data real do crédito, até hoje.');
    if (valor+retencao<=0) throw new Error('Informe dinheiro creditado ou retenção confirmada positiva.');
    if (valor+retencao>saldoContaFinanceira_(b,x.conta,ss.getSpreadsheetTimeZone()).saldoCentavos) throw new Error('Crédito e retenção ultrapassam o saldo da parcela. Confira os valores.');
    const destino=textoFinanceiro_(e.ContaDestino,'conta de destino'),referencia=textoFinanceiro_(e.ReferenciaExterna,'identificador do crédito');
    const ativos=b.Recebimentos.filter(r=>r.TipoMovimento==='RECEBIMENTO' && !b.Recebimentos.some(s=>s.TipoMovimento==='ESTORNO' && s.EstornoDeID===r.RecebimentoID));
    if (referencia && ativos.some(r=>normalizar_(r.ReferenciaExterna)===normalizar_(referencia) && normalizar_(r.ContaDestino)===normalizar_(destino))) throw new Error('Este identificador já foi registrado nesta conta de destino. Confira o lançamento original.');
    const agora=new Date().toISOString(),id=uuid_();
    const r=metadadosFluxo_({ContaReceberID:pedido.contaID,TipoMovimento:'RECEBIMENTO',EstornoDeID:'',DataCredito:data,ValorRecebido:valor/100,RetencaoConfirmada:retencao/100,ContaDestino:destino,
      ComprovanteURL:urlSegura_(e.ComprovanteURL),ReferenciaExterna:referencia,Motivo:'',Observacoes:textoFinanceiro_(e.Observacoes,'observações')},null,'RecebimentoID',id,opID,agora);
    const conta=metadadosFluxo_({},serializarLinha_('ContasReceber',x.conta,ss),'ContaReceberID',pedido.contaID,opID,agora);
    return planoFinanceiro_(ss,b,'ContasReceber',pedido.contaID,x.licitacao.LicitacaoID,'Crédito/ retenção confirmada registrados',
      [alteracaoFinanceira_(ss,'ContasReceber','ContaReceberID',x.conta,conta),alteracaoFinanceira_(ss,'Recebimentos','RecebimentoID',null,r)]);
  });
}

/** Estorna integralmente um original; os valores não são aceitos do navegador. */
function estornarRecebimento(dados) {
  const pedido=Object.assign(pedidoContaFinanceira_(dados),{recebimentoID:String(dados && dados.recebimentoID || ''),motivo:dados && dados.motivo || ''});
  return executarPedidoFinanceiro_(dados,'ESTORNAR_RECEBIMENTO',pedido,(ss,b,opID)=>{
    const x=conferirContaFinanceira_(ss,b,pedido); exigirVendaAberta_(b,x.licitacao.LicitacaoID);
    const original=unicoFinanceiro_(b,'Recebimentos','RecebimentoID',pedido.recebimentoID);
    if (original.ContaReceberID!==pedido.contaID || original.TipoMovimento!=='RECEBIMENTO' || b.Recebimentos.some(r=>r.EstornoDeID===original.RecebimentoID && r.TipoMovimento==='ESTORNO')) throw new Error('Este crédito não pode ser estornado novamente.');
    const agora=new Date().toISOString(),id=uuid_(),r=metadadosFluxo_({ContaReceberID:pedido.contaID,TipoMovimento:'ESTORNO',EstornoDeID:original.RecebimentoID,
      DataCredito:paraDataIso_(original.DataCredito,ss.getSpreadsheetTimeZone()),ValorRecebido:original.ValorRecebido,RetencaoConfirmada:original.RetencaoConfirmada || 0,ContaDestino:original.ContaDestino,
      ComprovanteURL:'',ReferenciaExterna:original.ReferenciaExterna,Motivo:textoFinanceiro_(pedido.motivo,'motivo da correção',true),Observacoes:'Estorno integral de registro; não representa saída bancária.'},null,'RecebimentoID',id,opID,agora);
    const conta=metadadosFluxo_({},serializarLinha_('ContasReceber',x.conta,ss),'ContaReceberID',pedido.contaID,opID,agora);
    return planoFinanceiro_(ss,b,'ContasReceber',pedido.contaID,x.licitacao.LicitacaoID,'Registro de crédito estornado com justificativa',
      [alteracaoFinanceira_(ss,'ContasReceber','ContaReceberID',x.conta,conta),alteracaoFinanceira_(ss,'Recebimentos','RecebimentoID',null,r)]);
  });
}

/** Ajusta só o prazo, inclusive para sem previsão, deixando o valor bruto intacto. */
function ajustarVencimentoConta(dados) {
  const pedido=Object.assign(pedidoContaFinanceira_(dados),{vencimento:String(dados && dados.vencimento || ''),motivo:dados && dados.motivo || ''});
  return executarPedidoFinanceiro_(dados,'AJUSTAR_VENCIMENTO',pedido,(ss,b,opID)=>{
    const x=conferirContaFinanceira_(ss,b,pedido); exigirVendaAberta_(b,x.licitacao.LicitacaoID);
    if (pedido.vencimento && !dataIsoValida_(pedido.vencimento)) throw new Error('Data de vencimento inválida.');
    if (paraDataIso_(x.conta.Vencimento,ss.getSpreadsheetTimeZone())===pedido.vencimento) throw new Error('O vencimento já está assim.');
    const depois=metadadosFluxo_({Vencimento:pedido.vencimento,MotivoAjusteVencimento:textoFinanceiro_(pedido.motivo,'motivo do ajuste de vencimento',true)},serializarLinha_('ContasReceber',x.conta,ss),'ContaReceberID',pedido.contaID,opID,new Date().toISOString());
    return planoFinanceiro_(ss,b,'ContasReceber',pedido.contaID,x.licitacao.LicitacaoID,'Vencimento ajustado: '+(pedido.vencimento || 'sem previsão'),[alteracaoFinanceira_(ss,'ContasReceber','ContaReceberID',x.conta,depois)]);
  });
}

/** Cobrança é anotação interna no histórico; não envia mensagem ao órgão. */
function registrarCobranca(dados) {
  const pedido=Object.assign(pedidoContaFinanceira_(dados),{texto:dados && dados.texto || ''});
  return executarPedidoFinanceiro_(dados,'REGISTRAR_COBRANCA',pedido,(ss,b,opID)=>{
    const x=conferirContaFinanceira_(ss,b,pedido); exigirVendaAberta_(b,x.licitacao.LicitacaoID);
    const texto=textoFinanceiro_(pedido.texto,'anotação da cobrança',true),depois=metadadosFluxo_({},serializarLinha_('ContasReceber',x.conta,ss),'ContaReceberID',pedido.contaID,opID,new Date().toISOString());
    return planoFinanceiro_(ss,b,'ContasReceber',pedido.contaID,x.licitacao.LicitacaoID,'Cobrança registrada: '+texto,[alteracaoFinanceira_(ss,'ContasReceber','ContaReceberID',x.conta,depois)]);
  });
}

/** Anexa comprovante ao crédito salvo; reutiliza upload recuperável, com guarda financeira. */
function anexarComprovanteRecebimento(dados) {
  const ator=autorizar_(),opID=idPedido_(dados && dados.operacaoID),a=validarArquivo_(dados && dados.arquivo);
  const arquivo={sha256:a.sha256,tamanho:a.tamanho,mimeType:a.mimeType,nomeOriginal:a.nomeOriginal};
  const pedido=Object.assign(pedidoContaFinanceira_(dados),{recebimentoID:String(dados && dados.recebimentoID || ''),arquivo:arquivo}),hash=sha256_(jsonSeguro_({tipo:'ANEXAR_COMPROVANTE_RECEBIMENTO',pedido:pedido}));
  return comTrava_(()=>{
    const ss=abrirBase_(); exigirBasePronta_(ss); const anterior=obterOperacao_(ss,opID);
    if (anterior) { conferirOperacao_(anterior,ator,hash); return executarOperacao_(ss,anterior,a.bytes); }
    exigirSemPendenciasFluxo_(ss,opID); const b=dadosFluxo_(ss),x=conferirContaFinanceira_(ss,b,pedido),r=unicoFinanceiro_(b,'Recebimentos','RecebimentoID',pedido.recebimentoID);
    if (r.ContaReceberID!==pedido.contaID || r.TipoMovimento!=='RECEBIMENTO' || b.Recebimentos.some(s=>s.EstornoDeID===r.RecebimentoID && s.TipoMovimento==='ESTORNO')) throw new Error('Selecione um crédito válido que ainda não foi estornado.');
    const agora=new Date().toISOString(),depois=metadadosFluxo_({},serializarLinha_('Recebimentos',r,ss),'RecebimentoID',r.RecebimentoID,opID,agora),conta=metadadosFluxo_({},serializarLinha_('ContasReceber',x.conta,ss),'ContaReceberID',pedido.contaID,opID,agora);
    const alteracoes=[alteracaoFinanceira_(ss,'Recebimentos','RecebimentoID',r,depois),alteracaoFinanceira_(ss,'ContasReceber','ContaReceberID',x.conta,conta)];
    const p=planoFinanceiro_(ss,b,'ContasReceber',pedido.contaID,x.licitacao.LicitacaoID,'Comprovante do crédito anexado',alteracoes);
    p.campo='ComprovanteURL';p.pastaID=configLer_(tabela_(ss,'Configuracoes'),'PastaDocumentosID') || pastaBoletos_(ss);
    DriveApp.getFolderById(p.pastaID).getName();
    p.arquivo=Object.assign(arquivo,{nomeFinal:'Recebimento '+r.RecebimentoID+' ['+opID+']'+CONFIG.TIPOS_PERMITIDOS[a.mimeType]});
    return executarOperacao_(ss,registrarOperacao_(ss,opID,'ANEXAR_DOCUMENTO',hash,ator,p),a.bytes);
  });
}

/** Recorta relações reais da licitação; não agrupa documentos por nome/valor parecido. */
function fontesProcessoFinanceiro_(b,id) {
  const l=unicoFinanceiro_(b,'Licitacoes','LicitacaoID',id),s={};
  ESQUEMA.forEach(d=>{s[d.nome]=[];});
  s.Licitacoes=[l];s.ItensLicitacao=b.ItensLicitacao.filter(r=>r.LicitacaoID===id);
  s.Empenhos=b.Empenhos.filter(r=>r.LicitacaoID===id);
  const emp=new Set(s.Empenhos.map(r=>r.EmpenhoID));
  s.ItensEmpenho=b.ItensEmpenho.filter(r=>emp.has(r.EmpenhoID));
  ['Compras','Envios','NotasFiscais'].forEach(t=>{s[t]=b[t].filter(r=>emp.has(r.EmpenhoID));});
  const compras=new Set(s.Compras.map(r=>r.CompraID)),envios=new Set(s.Envios.map(r=>r.EnvioID)),notas=new Set(s.NotasFiscais.map(r=>r.NotaFiscalID));
  s.ItensCompra=b.ItensCompra.filter(r=>compras.has(r.CompraID));s.ItensEnvio=b.ItensEnvio.filter(r=>envios.has(r.EnvioID));s.ItensNotaFiscal=b.ItensNotaFiscal.filter(r=>notas.has(r.NotaFiscalID));
  s.ContasReceber=b.ContasReceber.filter(r=>notas.has(r.NotaFiscalID));const contas=new Set(s.ContasReceber.map(r=>r.ContaReceberID));
  s.Recebimentos=b.Recebimentos.filter(r=>contas.has(r.ContaReceberID));s.Boletos=b.Boletos.filter(r=>compras.has(r.CompraID));
  return s;
}

/** Revisão de fechamento inclui os documentos, quantidades e movimentos vinculados. */
function revisaoProcessoFinanceiro_(ss,b,id) {
  const s=fontesProcessoFinanceiro_(b,id);
  return sha256_(JSON.stringify(ESQUEMA.filter(d=>s[d.nome].length).map(d=>[d.nome,linhasFinanceirasCanonicas_(ss,d.nome,s[d.nome])])));
}

/** Classifica prazo civil: vencido, próximo, futuro ou sem previsão; quitado não atrasa. */
function prazoFinanceiro_(data,hoje,antecedencia,saldo) {
  if (saldo===0) return 'LIQUIDADA';
  if (!data) return 'SEM_PREVISAO';
  if (!dataIsoValida_(data)) throw new Error('Vencimento inválido.');
  if (data<hoje) return 'VENCIDA';
  const limite=new Date(hoje+'T12:00:00Z');limite.setUTCDate(limite.getUTCDate()+antecedencia);
  return data<=limite.toISOString().slice(0,10) ? 'PROXIMA' : 'FUTURA';
}

/** Lê antecedência já prevista no esquema, com fallback conservador de cinco dias. */
function antecedenciaFinanceira_(ss,chave) {
  const v=configLer_(tabela_(ss,'Configuracoes'),chave),n=Number(v);
  return v!=='' && Number.isInteger(n) && n>=0 && n<=60 ? n : 5;
}

/**
 * A pagar usa nominal; pago usa o desembolso efetivo, quando conhecido.
 * Histórico pago sem valor/data nunca assume o nominal como dinheiro desembolsado.
 */
function boletosFinanceiros_(ss,b,periodo,antecedencia) {
  return b.Boletos.filter(registroBoleto_).map(r=>{
    const a=apresentarBoleto_(r,ss),nominal=a.valor==null ? null : decimalInteiro_(a.valor,100,'valor do boleto');
    if (nominal===null || nominal<=0 || !['SIM','NAO'].includes(normalizar_(r.Pago))) throw new Error('Boleto histórico sem valor/situação válida. Confira '+a.favorecido+'.');
    const pago=a.valorPago==null ? null : decimalInteiro_(a.valorPago,100,'valor pago');
    if (a.pago && (pago===0 || a.pagoEm>hoje_())) throw new Error('Boleto com pagamento inválido ou futuro. Confira '+a.favorecido+'.');
    return Object.assign(a,{nominalCentavos:nominal,pagoCentavos:pago,
      pagamentoDesconhecido:a.pago && (pago===null || !a.pagoEm),
      pagoNoPeriodo:a.pago && !!a.pagoEm && a.pagoEm>=periodo.inicio && a.pagoEm<=periodo.fim,
      prazo:a.pago ? 'LIQUIDADA' : prazoFinanceiro_(a.vencimento,hoje_(),antecedencia,nominal)});
  });
}

/** Soma apenas contas ativas, em centavos; evita somar NF e parcela como duas receitas. */
function consolidarContasFinanceiras_(contas,campo,id) {
  return contas.filter(c=>c[campo]===id && c.ativa && !c.erro).reduce((s,c)=>{
    ['brutoCentavos','creditadoCentavos','retidoCentavos','saldoCentavos'].forEach(k=>{s[k]+=c[k];});return s;
  },{brutoCentavos:0,creditadoCentavos:0,retidoCentavos:0,saldoCentavos:0});
}

/**
 * Checklist conservador para encerrar a venda; fornecedores são avaliados à parte.
 * Quantidade aceita e faturada precisam cobrir a demanda dos empenhos confirmados.
 * Ganho sem empenho é aviso separado: não é uma obrigação formal de entrega.
 */
function checklistProcessoFinanceiro_(ss,b,id,contas,boletos) {
  const s=fontesProcessoFinanceiro_(b,id),l=s.Licitacoes[0],motivos=[],avisos=[];
  const ativos=s.Empenhos.filter(e=>e.Situacao!=='CANCELADO'),confirmados=ativos.filter(e=>e.Situacao==='CONFIRMADO');
  const ganhos=s.ItensLicitacao.filter(i=>i.Resultado==='GANHO');
  if (l.SituacaoParticipacao==='CANCELADA') motivos.push('Licitação cancelada.');
  if (!ganhos.length) motivos.push('Ainda não há produtos ganhos para encerrar uma venda.');
  if (!confirmados.length) motivos.push('Ainda não há empenho confirmado para concluir uma venda.');
  if (s.ItensLicitacao.some(i=>!['GANHO','PERDIDO','CANCELADO'].includes(i.Resultado))) motivos.push('Há produtos ainda sem resultado válido.');
  if (ganhos.some(i=>decimalInteiro_(i.QuantidadeGanha,1000,'quantidade ganha')<=0 || decimalInteiro_(i.ValorFinalUnitario,100,'preço final')<=0)) motivos.push('Há produto ganho sem quantidade ou preço positivos.');
  if (ativos.some(e=>e.Situacao!=='CONFIRMADO')) motivos.push('Há empenhos em rascunho.');
  ganhos.forEach(i=>{
    const q=s.ItensEmpenho.filter(x=>x.ItemLicitacaoID===i.ItemLicitacaoID && confirmados.some(e=>e.EmpenhoID===x.EmpenhoID)).reduce((v,x)=>v+decimalInteiro_(x.Quantidade,1000,'empenhada'),0);
    const ganha=decimalInteiro_(i.QuantidadeGanha,1000,'ganha');
    if (q>ganha) motivos.push('Quantidade empenhada excede o ganho: produto '+i.NumeroItem+'.');
    if (q<ganha) avisos.push('Produto '+i.NumeroItem+': '+((ganha-q)/1000)+' unidade(s) ganha(s) ainda sem empenho.');
  });
  ['Compras','Envios','NotasFiscais'].forEach(t=>{
    const finalizados=t==='Compras' ? ['CONFIRMADA','CANCELADA'] : t==='Envios' ? ['ENTREGUE','CANCELADO'] : ['EMITIDA','APRESENTADA','CANCELADA'];
    if (s[t].some(r=>!finalizados.includes(r.Situacao))) motivos.push('Há '+({Compras:'compras em rascunho',Envios:'envios ainda não entregues',NotasFiscais:'notas fiscais em rascunho'})[t]+'.');
  });
  if (s.Envios.some(e=>e.Situacao!=='CANCELADO' && (e.Ocorrencia || s.ItensEnvio.some(i=>i.EnvioID===e.EnvioID && Number(i.QuantidadeRecusada)>0)) && !e.OcorrenciaResolvidaEm)) motivos.push('Há ocorrência ou recusa sem solução registrada.');
  confirmados.forEach(e=>{
    const a={id:e.EmpenhoID,itens:s.ItensEmpenho.filter(i=>i.EmpenhoID===e.EmpenhoID)},p=progressoEmpenho_(s,a);
    if (!p.length || p.some(i=>i.quantidade<=0 || i.aceita!==i.quantidade || i.faturada!==i.quantidade)) motivos.push('Entrega aceita ou faturamento incompleto no empenho '+e.Numero+'/'+e.Ano+'.');
  });
  const cs=contas.filter(c=>c.licitacaoID===id);
  if (cs.some(c=>c.erro)) motivos.push('Há parcela com dados inconsistentes.');
  if (cs.some(c=>c.ativa && c.saldoCentavos>0)) motivos.push('Há saldo a receber do órgão.');
  s.NotasFiscais.filter(n=>['EMITIDA','APRESENTADA'].includes(n.Situacao)).forEach(n=>{
    const esperado=totalItens_('NotasFiscais',s.ItensNotaFiscal.filter(i=>i.NotaFiscalID===n.NotaFiscalID));
    const parcelas=cs.filter(c=>c.notaFiscalID===n.NotaFiscalID && c.ativa && !c.erro);
    if (!parcelas.length || parcelas.reduce((v,c)=>v+c.brutoCentavos,0)!==esperado) motivos.push('Parcelas não conferem com a NF '+n.Numero+'.');
  });
  const compras=s.Compras.filter(c=>c.Situacao==='CONFIRMADA'),ids=new Set(compras.map(c=>c.CompraID)),bs=boletos.filter(b=>ids.has(b.compraID) && !b.cancelado);
  const semDocumentacao=compras.filter(c=>{
    const titulos=bs.filter(b=>b.compraID===c.CompraID),custo=totalItens_('Compras',s.ItensCompra.filter(i=>i.CompraID===c.CompraID))+decimalInteiro_(c.Frete || 0,100,'frete')+decimalInteiro_(c.OutrosCustos || 0,100,'outros custos');
    return !titulos.length || titulos.reduce((v,b)=>v+b.nominalCentavos,0)!==custo;
  });
  const fornecedorAberto=bs.filter(b=>!b.pago).reduce((v,b)=>v+b.nominalCentavos,0),desconhecidos=bs.filter(b=>b.pagamentoDesconhecido).length;
  return {id:id,titulo:l.Numero+'/'+l.Ano+' · '+l.Objeto,orgao:(b.Orgaos.find(o=>o.OrgaoID===l.OrgaoID) || {}).Nome || 'Órgão indisponível',
    versao:Number(l.Versao),revisao:revisaoProcessoFinanceiro_(ss,b,id),encerradaEm:l.EncerradaEm instanceof Date ? l.EncerradaEm.toISOString() : String(l.EncerradaEm || ''),
    podeEncerrar:motivos.length===0,motivos:Array.from(new Set(motivos)),avisos:avisos,fornecedorAbertoCentavos:fornecedorAberto,comprasSemDocumentacao:semDocumentacao.length,pagamentosDesconhecidos:desconhecidos,
    fornecedorConferido:!!l.EncerradaEm && motivos.length===0 && fornecedorAberto===0 && semDocumentacao.length===0 && desconhecidos===0,
    financeiro:consolidarContasFinanceiras_(cs,'licitacaoID',id)};
}

/** Datas do período são civis; o período padrão é o mês corrente no fuso da base. */
function periodoFinanceiro_(dados) {
  const hoje=hoje_(),inicio=String(dados && dados.inicio || hoje.slice(0,7)+'-01');
  const fim=String(dados && dados.fim || new Date(Date.UTC(Number(hoje.slice(0,4)),Number(hoje.slice(5,7)),0)).toISOString().slice(0,10));
  if (!dataIsoValida_(inicio) || !dataIsoValida_(fim) || inicio>fim) throw new Error('Confira o início e o fim do período.');
  return {inicio:inicio,fim:fim};
}

/**
 * Snapshot para contas, visão geral e fechamento.
 * Inconsistências/pedidos parciais suspendem os totais; listas conservam os fatos.
 */
function snapshotFinanceiro_(ss,b,periodo) {
  const hoje=hoje_(),antecedencia=antecedenciaFinanceira_(ss,'AntecedenciaFinanceiroDias'),problemas=[],contas=[];
  const pendencias=pendenciasFluxo_(b);
  b.ContasReceber.forEach(r=>{
    const c={id:r.ContaReceberID,conta:serializarLinha_('ContasReceber',r,ss),versao:Number(r.Versao),ativa:false,erro:'',movimentos:[],provisoria:!!pendencias.length};
    try {
      if(!Number.isSafeInteger(c.versao) || c.versao<1)throw new Error('Parcela sem versão válida.');
      const x=contextoContaFinanceira_(b,r.ContaReceberID);
      c.notaFiscalID=x.nf.NotaFiscalID;c.empenhoID=x.empenho.EmpenhoID;c.licitacaoID=x.licitacao.LicitacaoID;c.encerrada=!!x.licitacao.EncerradaEm;
      c.orgao=(b.Orgaos.find(o=>o.OrgaoID===x.licitacao.OrgaoID) || {}).Nome || 'Órgão indisponível';
      c.titulo='NF '+(x.nf.Numero || 'em rascunho')+' · parcela '+r.Parcela+' · empenho '+x.empenho.Numero+'/'+x.empenho.Ano;
      c.ativa=normalizar_(r.Cancelada)!=='SIM';
      if (c.ativa && (!['EMITIDA','APRESENTADA'].includes(x.nf.Situacao) || x.empenho.Situacao!=='CONFIRMADO' || x.licitacao.SituacaoParticipacao==='CANCELADA')) throw new Error('Parcela ativa com documento de origem inativo.');
      Object.assign(c,saldoContaFinanceira_(b,r,ss.getSpreadsheetTimeZone()));
      if (!c.ativa && c.creditadoCentavos+c.retidoCentavos>0) throw new Error('Parcela cancelada ainda tem crédito ou retenção não estornados.');
      c.revisao=revisaoContaFinanceira_(ss,b,r.ContaReceberID);
      c.vencimento=paraDataIso_(r.Vencimento,ss.getSpreadsheetTimeZone());
      if (r.Vencimento && !c.vencimento) throw new Error('Data de vencimento inválida.');
      c.prazo= c.ativa ? prazoFinanceiro_(c.vencimento,hoje,antecedencia,c.saldoCentavos) : 'CANCELADA';
      if (!c.ativa)c.situacao='CANCELADA';
      c.movimentos=b.Recebimentos.filter(m=>m.ContaReceberID===r.ContaReceberID).map(m=>Object.assign(serializarLinha_('Recebimentos',m,ss),{estornado:c.estornados.includes(m.RecebimentoID)})).sort((a,z)=>String(a.CriadoEm).localeCompare(String(z.CriadoEm)));
      c.historico=b.Historico.filter(h=>h.EntidadeID===r.ContaReceberID).slice(-30).reverse().map(h=>({resumo:h.Resumo,acao:h.Acao,data:h.DataHora instanceof Date ? h.DataHora.toISOString() : String(h.DataHora || ''),ator:h.Ator}));
    } catch(e) {c.erro=mensagem_(e);problemas.push((c.titulo || 'Parcela sem identificação')+': '+c.erro);}
    contas.push(c);
  });
  b.Recebimentos.forEach(r=>{if (!b.ContasReceber.some(c=>c.ContaReceberID===r.ContaReceberID))problemas.push('Há recebimento sem parcela de origem. Confira a base.');});
  let boletos=[];try {boletos=boletosFinanceiros_(ss,b,periodo,antecedencia);}catch(e){problemas.push(mensagem_(e));}
  const processos=b.Licitacoes.filter(l=>l.LicitacaoID).map(l=>{
    try {return checklistProcessoFinanceiro_(ss,b,l.LicitacaoID,contas,boletos);}
    catch(e){problemas.push('Processo '+l.Numero+'/'+l.Ano+': '+mensagem_(e));return {id:l.LicitacaoID,titulo:l.Numero+'/'+l.Ano,erro:mensagem_(e),podeEncerrar:false,motivos:[mensagem_(e)]};}
  });
  const resumosNF=b.NotasFiscais.filter(n=>n.NotaFiscalID).map(n=>Object.assign({id:n.NotaFiscalID,titulo:'NF '+(n.Numero || 'em rascunho')},consolidarContasFinanceiras_(contas,'notaFiscalID',n.NotaFiscalID)));
  const resumosEmpenho=b.Empenhos.filter(e=>e.EmpenhoID).map(e=>Object.assign({id:e.EmpenhoID,titulo:e.Numero+'/'+e.Ano},consolidarContasFinanceiras_(contas,'empenhoID',e.EmpenhoID)));
  const consolidados=!pendencias.length && !problemas.length,ativas=contas.filter(c=>c.ativa && !c.erro);
  let painel=null;
  if (consolidados) {
    let creditos=0,retencoes=0;
    b.Recebimentos.filter(r=>paraDataIso_(r.DataCredito,ss.getSpreadsheetTimeZone())>=periodo.inicio && paraDataIso_(r.DataCredito,ss.getSpreadsheetTimeZone())<=periodo.fim).forEach(r=>{
      const sinal=r.TipoMovimento==='ESTORNO' ? -1 : 1;
      creditos+=sinal*decimalInteiro_(r.ValorRecebido,100,'crédito');retencoes+=sinal*decimalInteiro_(r.RetencaoConfirmada || 0,100,'retenção');
    });
    const abertos=boletos.filter(b=>!b.cancelado && !b.pago);
    const compromissos=boletos.filter(b=>!b.cancelado && b.vencimento>=periodo.inicio && b.vencimento<=periodo.fim);
    painel={compromissosPeriodoCentavos:compromissos.reduce((s,b)=>s+b.nominalCentavos,0),
      recorrentesPeriodoCentavos:compromissos.filter(b=>b.recorrenciaID).reduce((s,b)=>s+b.nominalCentavos,0),
      abertosPeriodoCentavos:compromissos.filter(b=>!b.pago).reduce((s,b)=>s+b.nominalCentavos,0),aReceberCentavos:ativas.reduce((s,c)=>s+c.saldoCentavos,0),creditosPeriodoCentavos:creditos,retencoesPeriodoCentavos:retencoes,
      aPagarCentavos:abertos.reduce((s,b)=>s+b.nominalCentavos,0),
      aPagarFornecedoresCentavos:abertos.filter(b=>b.tipoBoleto==='FORNECEDOR').reduce((s,b)=>s+b.nominalCentavos,0),
      aPagarDiversosCentavos:abertos.filter(b=>b.tipoBoleto==='DIVERSO').reduce((s,b)=>s+b.nominalCentavos,0),
      pagosFornecedoresPeriodoCentavos:boletos.filter(b=>b.tipoBoleto==='FORNECEDOR' && b.pagoNoPeriodo && b.pagoCentavos!==null).reduce((s,b)=>s+b.pagoCentavos,0),
      pagosDiversosPeriodoCentavos:boletos.filter(b=>b.tipoBoleto==='DIVERSO' && b.pagoNoPeriodo && b.pagoCentavos!==null).reduce((s,b)=>s+b.pagoCentavos,0),
      pagosPeriodoCentavos:boletos.filter(b=>b.pagoNoPeriodo && b.pagoCentavos!==null).reduce((s,b)=>s+b.pagoCentavos,0),
      pagamentosDesconhecidos:boletos.filter(b=>b.pagamentoDesconhecido).length,
      comprasCustoCentavos:b.Compras.filter(c=>c.Situacao==='CONFIRMADA').reduce((s,c)=>s+totalItens_('Compras',b.ItensCompra.filter(i=>i.CompraID===c.CompraID))+decimalInteiro_(c.Frete || 0,100,'frete')+decimalInteiro_(c.OutrosCustos || 0,100,'outros custos'),0)};
  }
  const limiteEntrega=antecedenciaFinanceira_(ss,'AntecedenciaEntregaDias'),alertas=[];
  contas.filter(c=>c.ativa && !c.erro && c.saldoCentavos>0 && ['VENCIDA','PROXIMA','SEM_PREVISAO'].includes(c.prazo)).forEach(c=>alertas.push({tipo:'RECEBIMENTO',titulo:c.titulo+' · '+c.orgao,situacao:c.prazo,contaID:c.id}));
  boletos.filter(b=>!b.cancelado && !b.pago && ['VENCIDA','PROXIMA','SEM_PREVISAO'].includes(b.prazo)).forEach(b=>alertas.push({tipo:'BOLETO',titulo:b.favorecido+(b.categoriaRotulo ? ' · '+b.categoriaRotulo : ''),situacao:b.prazo,boletoID:b.id}));
  if (consolidados)b.Empenhos.filter(e=>e.Situacao==='CONFIRMADO').forEach(e=>{
    const p=progressoEmpenho_(b,{id:e.EmpenhoID,itens:b.ItensEmpenho.filter(i=>i.EmpenhoID===e.EmpenhoID)});
    if (p.some(i=>i.aceita<i.quantidade)) {const situacao=prazoFinanceiro_(paraDataIso_(e.DataLimiteEntrega,ss.getSpreadsheetTimeZone()),hoje,limiteEntrega,1);if(situacao!=='FUTURA')alertas.push({tipo:'ENTREGA',titulo:'Empenho '+e.Numero+'/'+e.Ano,situacao:situacao,empenhoID:e.EmpenhoID});}
  });
  b.Envios.filter(e=>e.Situacao!=='CANCELADO' && (e.Ocorrencia || b.ItensEnvio.some(i=>i.EnvioID===e.EnvioID && Number(i.QuantidadeRecusada)>0)) && !e.OcorrenciaResolvidaEm).forEach(e=>alertas.push({tipo:'OCORRENCIA',titulo:e.Ocorrencia || 'Recusa sem solução registrada',situacao:'ABERTA',envioID:e.EnvioID}));
  processos.filter(p=>p.comprasSemDocumentacao).forEach(p=>alertas.push({tipo:'FORNECEDOR',titulo:p.titulo+' · '+p.comprasSemDocumentacao+' compra(s) com títulos ausentes ou valor diferente do custo',situacao:'CONFERIR'}));
  if(consolidados)processos.filter(p=>!p.encerradaEm && p.avisos && p.avisos.length).forEach(p=>alertas.push({tipo:'EMPENHO',titulo:p.titulo+' · há produto ganho ainda sem empenho',situacao:'CONFERIR',licitacaoID:p.id}));
  processos.filter(p=>p.encerradaEm && p.motivos.length).forEach(p=>alertas.push({tipo:'VENDA',titulo:p.titulo+' · encerrada com pendências; confira e reabra',situacao:'CONFERIR'}));
  return {hoje:hoje,fuso:ss.getSpreadsheetTimeZone(),periodo:periodo,antecedenciaDias:antecedencia,consolidados:consolidados,problemas:Array.from(new Set(problemas)),pendencias:pendencias.map(respostaOperacao_),
    contas:contas,boletos:boletos,processos:processos,resumosNF:resumosNF,resumosEmpenho:resumosEmpenho,painel:painel,alertas:alertas};
}

/** Atualiza competências antes do snapshot; saldos são derivados, sem uma segunda fonte de totais. */
function obterFinanceiro(dados) {
  autorizar_();const periodo=periodoFinanceiro_(dados);
  return comTrava_(()=>{const ss=abrirBase_();exigirBasePronta_(ss);sincronizarRecorrencias_(ss,hoje_(),periodo.fim);return snapshotFinanceiro_(ss,dadosFluxo_(ss),periodo);});
}

/**
 * Encerramento humano, revisto contra documentos e movimentos atuais.
 * Reabrir também deixa trilha; não apaga a evidência do fechamento anterior.
 */
function alterarEncerramentoVenda(dados) {
  const pedido={licitacaoID:String(dados && dados.licitacaoID || ''),versao:Number(dados && dados.versao),revisao:String(dados && dados.revisao || ''),encerrar:dados && dados.encerrar,motivo:dados && dados.motivo || ''};
  if (typeof pedido.encerrar!=='boolean') throw new Error('Informe encerrar ou reabrir.');
  return executarPedidoFinanceiro_(dados,pedido.encerrar ? 'ENCERRAR_VENDA' : 'REABRIR_VENDA',pedido,(ss,b,opID)=>{
    const l=unicoFinanceiro_(b,'Licitacoes','LicitacaoID',pedido.licitacaoID);
    if (Number(l.Versao)!==pedido.versao || revisaoProcessoFinanceiro_(ss,b,pedido.licitacaoID)!==pedido.revisao) throw new Error('O processo mudou. Atualize a Visão geral antes de conferir novamente.');
    if (!!l.EncerradaEm===pedido.encerrar) throw new Error(pedido.encerrar ? 'Venda já encerrada.' : 'Venda já está aberta.');
    const motivo=textoFinanceiro_(pedido.motivo,'justificativa do encerramento ou reabertura',true);
    if (pedido.encerrar) {
      const d=snapshotFinanceiro_(ss,b,periodoFinanceiro_()),p=d.processos.find(r=>r.id===pedido.licitacaoID);
      if (!d.consolidados || !p || !p.podeEncerrar) throw new Error('Ainda não pode encerrar: '+(p && p.motivos.join(' ') || d.problemas.join(' ') || 'confira as pendências.'));
    }
    const agora=new Date().toISOString(),depois=metadadosFluxo_({EncerradaEm:pedido.encerrar ? agora : '',MotivoEncerramento:motivo},serializarLinha_('Licitacoes',l,ss),'LicitacaoID',pedido.licitacaoID,opID,agora);
    return planoFinanceiro_(ss,b,'Licitacoes',pedido.licitacaoID,pedido.licitacaoID,pedido.encerrar ? 'Venda encerrada; fornecedor acompanhado separadamente' : 'Venda reaberta com justificativa',[alteracaoFinanceira_(ss,'Licitacoes','LicitacaoID',l,depois)]);
  });
}
