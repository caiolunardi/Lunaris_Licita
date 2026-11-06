/** Documentos externos e vínculo administrativo; não emite NF nem realiza pagamentos. */
/** Auditoria: Permite XML somente no campo XML; demais campos usam a política PDF/imagens do app. */
function validarArquivoDocumento_(arquivo,campo) {
  if (campo !== 'ArquivoXMLURL') return validarArquivo_(arquivo);
  const a=arquivo || {}; if (!['application/xml','text/xml'].includes(a.mimeType)) throw new Error('Selecione um XML para este campo.');
  if (typeof a.base64!=='string' || !a.base64 || a.base64.length>Math.ceil(CONFIG.TAMANHO_MAX_ARQUIVO/3)*4+4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(a.base64)) throw new Error('XML inválido ou maior que 10 MB.');
  const bytes=Utilities.base64Decode(a.base64); if (!bytes.length || bytes.length>CONFIG.TAMANHO_MAX_ARQUIVO) throw new Error('XML vazio ou maior que 10 MB.');
  return {bytes:bytes,sha256:sha256_(bytes),tamanho:bytes.length,mimeType:a.mimeType,nomeOriginal:String(a.nome || '').slice(0,200)};
}
/** Auditoria: Endpoint de anexo em ficha salva; confere revisão, pasta e campo permitido antes de planejar upload. */
function anexarDocumentoOperacional(dados) {
  const ator=autorizar_(), c=dados && CATALOGO_OPERACIONAL[dados.tipo], campo=c && c.campos.find(f=>f.nome===dados.campo && f.documento);
  if (!campo) throw new Error('Campo de documento não permitido.');
  const opID=idPedido_(dados.operacaoID), a=validarArquivoDocumento_(dados.arquivo,dados.campo), arquivo={sha256:a.sha256,tamanho:a.tamanho,mimeType:a.mimeType,nomeOriginal:a.nomeOriginal};
  const pedido={tipo:dados.tipo,id:String(dados.id || ''),versao:Number(dados.versao),revisao:String(dados.revisao || ''),campo:dados.campo,arquivo:arquivo}, hash=sha256_(jsonSeguro_(pedido));
  return comTrava_(()=> {
    const ss=abrirBase_(); exigirBasePronta_(ss); const anterior=obterOperacao_(ss,opID);
    if (anterior) { conferirOperacao_(anterior,ator,hash); return executarOperacao_(ss,anterior,a.bytes); }
    exigirSemPendenciasFluxo_(ss,opID); const b=dadosFluxo_(ss), atual=agregado_(ss,b,pedido.tipo,pedido.id);
    if (atual.versao!==pedido.versao || atual.revisao!==pedido.revisao) throw new Error('Ficha mudou. Atualize antes de anexar.');
    if (['CANCELADO','CANCELADA'].includes(atual.registro.Situacao) || atual.registro.SituacaoParticipacao==='CANCELADA') throw new Error('Documento cancelado não recebe novo anexo.');
    const pastaID=configLer_(tabela_(ss,'Configuracoes'),'PastaDocumentosID') || pastaBoletos_(ss); DriveApp.getFolderById(pastaID).getName();
    const depois=metadadosFluxo_({},atual.registro,c.chave,pedido.id,opID,new Date().toISOString());
    const p={entidadeTipo:pedido.tipo,entidadeID:pedido.id,licitacaoID:licitacaoDoRegistro_(b,pedido.tipo,atual.registro),eventoID:uuid_(),resumo:campo.rotulo + ' anexado',campo:pedido.campo,pastaID:pastaID,
      arquivo:Object.assign(arquivo,{nomeFinal:pedido.tipo + ' ' + pedido.id + ' ' + pedido.campo + ' [' + opID + ']' + (pedido.campo==='ArquivoXMLURL' ? '.xml' : CONFIG.TIPOS_PERMITIDOS[a.mimeType])}),
      alteracoes:[{tabela:pedido.tipo,chave:c.chave,id:pedido.id,antes:atual.registro,depois:depois}]};
    const op=registrarOperacao_(ss,opID,'ANEXAR_DOCUMENTO',hash,ator,p); return executarOperacao_(ss,op,a.bytes);
  });
}
/** Auditoria: Recupera arquivo por identidade/hash; guarda financeira precede upload quando aplicável. */
function aplicarDocumentoFluxo_(ss,op,p,bytes) {
  conferirFontesFinanceiras_(ss,p);
  const pasta=DriveApp.getFolderById(p.pastaID), lista=pasta.getFilesByName(p.arquivo.nomeFinal), arquivos=[];
  while (lista.hasNext()) arquivos.push(lista.next()); if (arquivos.length>1) throw new Error('Arquivos duplicados para o pedido. Revisão necessária.');
  let arquivo=arquivos[0];
  if (!arquivo) { if (!bytes) throw new Error('Reenvie o arquivo original para concluir o anexo.'); arquivo=pasta.createFile(Utilities.newBlob(bytes,p.arquivo.mimeType,p.arquivo.nomeFinal)); }
  if (arquivo.getMimeType()!==p.arquivo.mimeType || arquivo.getSize()!==p.arquivo.tamanho || sha256_(arquivo.getBlob().getBytes())!==p.arquivo.sha256) throw new Error('Arquivo do pedido mudou. Preserve e revise.');
  const url=arquivo.getUrl(); if (p.urlArquivo && p.urlArquivo!==url) throw new Error('Identidade do arquivo mudou.');
  p.urlArquivo=url; p.alteracoes[0].depois[p.campo]=url;
  checkpoint_(ss,op,{EtapaAtual:'ARQUIVO',PlanoJSON:jsonSeguro_(p)}); aplicarPlanoFluxo_(ss,op,p);
}
/** Auditoria: Compra vinculada deve estar confirmada e pertencer ao mesmo fornecedor do boleto. */
function validarCompraBoleto_(ss,compraID,fornecedorID) {
  if (!compraID) return null;
  const compra=localizar_(tabela_(ss,'Compras'),'CompraID',compraID);
  if (!compra || compra.Situacao!=='CONFIRMADA') throw new Error('Selecione uma compra confirmada.');
  if (!fornecedorID || compra.FornecedorID!==fornecedorID) throw new Error('Fornecedor do boleto deve ser o mesmo da compra.');
  return compra;
}
/** Auditoria: Endpoint administrativo: preserva A:F e pagamento, alterando apenas vínculo/metadados à direita. */
function vincularBoletoCompra(dados) {
  const ator=autorizar_(), opID=idPedido_(dados && dados.operacaoID);
  const pedido={boletoID:String(dados.boletoID || ''),compraID:String(dados.compraID || ''),fornecedorID:String(dados.fornecedorID || ''),versao:Number(dados.versao),revisao:String(dados.revisao || '')},hash=sha256_(jsonSeguro_(pedido));
  return comTrava_(()=> {
    const ss=abrirBase_(); exigirBasePronta_(ss); const antiga=obterOperacao_(ss,opID);
    if (antiga) { conferirOperacao_(antiga,ator,hash); return executarOperacao_(ss,antiga,null); }
    exigirSemPendenciasFluxo_(ss,opID); const t=tabela_(ss,'Boletos'), boleto=localizar_(t,'BoletoID',pedido.boletoID);
    if (!boleto || Number(boleto.Versao)!==pedido.versao || revisaoBoleto_(boleto,ss)!==pedido.revisao) throw new Error('Boleto mudou. Reabra a ficha.');
    if (conferirClassificacaoBoleto_(boleto) !== 'FORNECEDOR') throw new Error('Outra conta não pode ser vinculada a uma compra.');
    if (normalizar_(boleto.Cancelado)==='SIM') throw new Error('Boleto cancelado não recebe vínculo.');
    let fornecedorID=boleto.FornecedorID;
    if (pedido.compraID && !fornecedorID) {
      const f=localizar_(tabela_(ss,'Fornecedores'),'FornecedorID',pedido.fornecedorID);
      if (!f || normalizar_(f.FORNECEDORES)!==normalizar_(boleto.Fornecedor)) throw new Error('Escolha explicitamente um fornecedor com o mesmo nome do boleto histórico.'); fornecedorID=f.FornecedorID;
    }
    const compra=validarCompraBoleto_(ss,pedido.compraID,fornecedorID);
    if (String(boleto.CompraID || '')===pedido.compraID && String(boleto.FornecedorID || '')===String(fornecedorID || '')) throw new Error('O vínculo já está assim.');
    const antes=serializarLinha_('Boletos',boleto,ss), depois=metadadosFluxo_({CompraID:pedido.compraID,FornecedorID:fornecedorID || ''},antes,'BoletoID',pedido.boletoID,opID,new Date().toISOString());
    const p={entidadeTipo:'Boletos',entidadeID:pedido.boletoID,boletoID:pedido.boletoID,licitacaoID:compra ? licitacaoDoRegistro_(dadosFluxo_(ss),'Compras',compra) : '',eventoID:uuid_(),resumo:pedido.compraID ? 'Boleto vinculado à compra; sem nova despesa' : 'Vínculo da compra removido',alteracoes:[{tabela:'Boletos',chave:'BoletoID',id:pedido.boletoID,antes:antes,depois:depois,inicio:7}]};
    return executarOperacao_(ss,registrarOperacao_(ss,opID,'SALVAR_OPERACIONAL',hash,ator,p),null);
  });
}
