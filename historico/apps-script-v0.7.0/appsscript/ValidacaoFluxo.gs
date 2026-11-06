/** Regras operacionais. Prazos e retenções são informados pelo operador. */
/** Auditoria: Regras de negócio antes dos efeitos: referências, estados, precisão, limites, parcelas e dependências. */
function validarFluxo_(ss,b,tipo,id,r,itens,parcelas,atual) {
  const c = CATALOGO_OPERACIONAL[tipo], antigo = atual && atual.registro;
  const requer = (o,campos) => campos.forEach(k => { if (o[k] === '' || o[k] == null) throw new Error('Preencha ' + ((c.campos.concat(c.itens || [],c.parcelas || [])).find(f=>f.nome===k) || {rotulo:k}).rotulo + '.'); });
  const obter = (t,k,v) => { const a = b[t].filter(x=>x[k]===v); if (a.length !== 1) throw new Error('Vínculo ausente ou duplicado: ' + t + '.'); return a[0]; };
  const ativo = x => !['CANCELADO','CANCELADA'].includes(x.Situacao) && x.SituacaoParticipacao !== 'CANCELADA';
  const cancelado = !ativo(r), confirmado = tipo === 'Licitacoes' || ['CONFIRMADO','CONFIRMADA','DESPACHADO','ENTREGUE','EMITIDA','APRESENTADA'].includes(r.Situacao);
  const referencias = c.campos.filter(f=>f.tipo==='referencia');
  referencias.forEach(f => {
    if (!r[f.nome]) throw new Error('Selecione ' + f.rotulo + '.');
    const x = obter(f.referencia,CATALOGO_OPERACIONAL[f.referencia].chave,r[f.nome]);
    if (!ativo(x)) throw new Error(f.rotulo + ' está cancelado.');
    if (['Orgaos','Fornecedores'].includes(f.referencia) && normalizar_(x.Ativo) === 'NAO' && (!antigo || antigo[f.nome] !== r[f.nome])) throw new Error(f.rotulo + ' está inativo.');
    if (['Compras','Envios','NotasFiscais'].includes(tipo) && f.referencia === 'Empenhos' && x.Situacao !== 'CONFIRMADO') throw new Error('Confirme o empenho antes de registrar este documento.');
  });
  if (antigo && !ativo(antigo) && ativo(r)) throw new Error('Cancelamentos são definitivos nesta versão; registre um novo documento.');
  if (antigo && ['CONFIRMADO','CONFIRMADA','EMITIDA','APRESENTADA'].includes(antigo.Situacao) && r.Situacao === 'RASCUNHO') throw new Error('Documento confirmado não volta a rascunho.');
  if (tipo === 'Orgaos' || tipo === 'Fornecedores') {
    const k = tipo === 'Orgaos' ? 'Nome' : 'FORNECEDORES'; requer(r,[k]);
    if ((!antigo || normalizar_(r[k]) !== normalizar_(antigo[k])) && b[tipo].some(x => x[c.chave] !== id && normalizar_(x[k]) === normalizar_(r[k]))) throw new Error('Já existe um cadastro com nome equivalente. Use o cadastro existente.');
    return;
  }
  if (tipo === 'Licitacoes' || tipo === 'Empenhos') requer(r,['Numero','Ano']);
  if (r.Ano !== undefined && (Number(r.Ano) < 1900 || Number(r.Ano) > 9999)) throw new Error('Confira o ano do documento.');
  if (tipo === 'Licitacoes') {
    requer(r,['Objeto']);
    if ((r.DecisaoParticipacao === 'NAO_PARTICIPAR' || cancelado) && !r.MotivoDecisao) throw new Error('Informe o motivo da decisão ou cancelamento.');
    if (b.Licitacoes.some(x=>x.LicitacaoID!==id && x.OrgaoID===r.OrgaoID && normalizar_(x.Numero)===normalizar_(r.Numero) && Number(x.Ano)===r.Ano)) throw new Error('Licitação já cadastrada para este órgão, número e ano.');
  }
  const orgao = empenho => { const l = b.Licitacoes.find(x=>x.LicitacaoID===empenho.LicitacaoID); return l && l.OrgaoID; };
  if (tipo === 'Empenhos' && b.Empenhos.some(x=>x.EmpenhoID!==id && orgao(x)===orgao(r) && normalizar_(x.Numero)===normalizar_(r.Numero) && Number(x.Ano)===r.Ano)) throw new Error('Empenho já cadastrado para este órgão, número e ano.');
  if (tipo === 'NotasFiscais') {
    const e = obter('Empenhos','EmpenhoID',r.EmpenhoID);
    if (r.Numero && b.NotasFiscais.some(x=>x.NotaFiscalID!==id && x.Numero===r.Numero && String(x.Serie)===String(r.Serie) && b.Empenhos.some(y=>y.EmpenhoID===x.EmpenhoID && orgao(y)===orgao(e)))) throw new Error('NF já cadastrada para o mesmo órgão, número e série.');
    if (r.ChaveAcesso && b.NotasFiscais.some(x=>x.NotaFiscalID!==id && x.ChaveAcesso===r.ChaveAcesso)) throw new Error('Chave de acesso já cadastrada.');
  }
  const dependencias = tipo === 'Licitacoes' ? b.Empenhos.filter(x=>x.LicitacaoID===id && ativo(x)) : tipo === 'Empenhos' ? b.Compras.concat(b.Envios,b.NotasFiscais).filter(x=>x.EmpenhoID===id && ativo(x)) : tipo === 'Compras' ? b.Envios.filter(e=>ativo(e) && b.ItensEnvio.some(i=>i.EnvioID===e.EnvioID && b.ItensCompra.some(x=>x.CompraID===id && x.ItemCompraID===i.ItemCompraID))).concat(b.Boletos.filter(x=>x.CompraID===id && normalizar_(x.Cancelado)!=='SIM')) : [];
  if (cancelado && dependencias.length) throw new Error('Há documentos dependentes ativos. Resolva os vínculos antes de cancelar.');
  if (cancelado && !r.Observacoes && tipo !== 'Licitacoes') throw new Error('Justifique o cancelamento nas observações.');
  if (antigo && dependencias.length) {
    referencias.forEach(f => { if (antigo[f.nome] !== r[f.nome]) throw new Error('Não altere o vínculo principal enquanto há documentos dependentes.'); });
  }
  if (antigo && tipo === 'Empenhos' && antigo.DataLimiteEntrega && antigo.DataLimiteEntrega !== r.DataLimiteEntrega && (!r.MotivoAlteracaoPrazo || !r.ReferenciaAlteracaoPrazo)) throw new Error('Informe motivo e autorização para alterar o prazo de entrega.');
  if (confirmado && !cancelado && !itens.length && tipo !== 'Licitacoes') throw new Error('Adicione pelo menos um item antes de confirmar.');
  if (confirmado && !cancelado) {
    if (tipo === 'Empenhos') requer(r,['Emissao','ArquivoURL','DataLimiteEntrega','EnderecoEntrega']);
    if (tipo === 'Compras') requer(r,['DataCompra','CondicaoPagamento']);
    if (tipo === 'Envios') requer(r,['DataDespacho','EnderecoEntrega']);
    if (tipo === 'NotasFiscais') requer(r,['Numero','Emissao','ArquivoPDFURL','ValorDocumento']);
  }
  if (tipo === 'Envios') {
    if (antigo && ['DESPACHADO','ENTREGUE'].includes(antigo.Situacao) && !['DESPACHADO','ENTREGUE'].includes(r.Situacao)) throw new Error('Envio físico não pode ser cancelado ou voltar a planejado; registre uma ocorrência.');
    if (antigo && antigo.Situacao === 'ENTREGUE' && r.Situacao !== 'ENTREGUE') throw new Error('Entrega não volta a despacho.');
    if (r.DataDespacho && r.DataDespacho > hoje_()) throw new Error('Despacho efetivo não pode estar no futuro.');
    if (r.Situacao === 'ENTREGUE') { requer(r,['DataEntrega']); if (r.DataEntrega < r.DataDespacho || r.DataEntrega > hoje_()) throw new Error('Data de entrega deve estar entre o despacho e hoje.'); }
    if (r.Situacao !== 'ENTREGUE' && (r.DataEntrega || itens.some(i=>Number(i.QuantidadeAceita)>0 || Number(i.QuantidadeRecusada)>0))) throw new Error('Aceite, recusa e data de entrega exigem situação Entregue.');
  }
  if (tipo === 'NotasFiscais' && r.Situacao === 'APRESENTADA') requer(r,['ApresentadaEm']);
  if (r.Emissao && r.Emissao > hoje_() || r.DataCompra && r.DataCompra > hoje_() || r.ApresentadaEm && (r.ApresentadaEm > hoje_() || r.ApresentadaEm < r.Emissao)) throw new Error('Confira as datas efetivas do documento.');
  const campoRef = (c.itens || []).find(f=>f.tipo==='referencia'), usados = new Set();
  const somas = {};
  itens.forEach(i => {
    if (tipo === 'Licitacoes') {
      requer(i,['NumeroItem','DescricaoExigida','Unidade','QuantidadePrevista']);
      if (decimalInteiro_(i.QuantidadePrevista,1000,'quantidade') <= 0) throw new Error('Quantidade prevista deve ser positiva.');
      if (decimalInteiro_(i.QuantidadeGanha || 0,1000,'quantidade ganha') > decimalInteiro_(i.QuantidadePrevista,1000,'quantidade')) throw new Error('Quantidade ganha excede a quantidade prevista.');
      if (i.Resultado === 'GANHO') { requer(i,['ProdutoOfertado','EspecificacaoOfertada','QuantidadeGanha','ValorFinalUnitario']); if (!i.QuantidadeGanha || !i.ValorFinalUnitario) throw new Error('Item ganho exige quantidade e preço final positivos.'); }
      else if (Number(i.QuantidadeGanha || 0)>0) throw new Error('Quantidade ganha só pode existir em item Ganho.');
      const vinculos = b.ItensEmpenho.filter(x=>x.ItemLicitacaoID===i.ItemLicitacaoID && b.Empenhos.some(e=>e.EmpenhoID===x.EmpenhoID && e.Situacao==='CONFIRMADO'));
      if (vinculos.length && (i.Resultado !== 'GANHO' || decimalInteiro_(i.QuantidadeGanha,1000,'ganha') < vinculos.reduce((s,x)=>s+decimalInteiro_(x.Quantidade,1000,'empenhada'),0))) throw new Error('Resultado não pode retirar quantidade já empenhada.');
      protegerEspecificacao_(b,c,i,atual,['Unidade','ProdutoOfertado','MarcaOfertada','ModeloOfertado','EspecificacaoOfertada','ValorFinalUnitario'],'ItemLicitacaoID');
      const k = normalizar_(i.Lote) + '/' + normalizar_(i.NumeroItem); if (usados.has(k)) throw new Error('Número de item repetido no mesmo lote.'); usados.add(k); return;
    }
    if (decimalInteiro_(i.Quantidade,1000,'quantidade') <= 0) throw new Error('Quantidade do item deve ser positiva.');
    if (tipo !== 'Envios') { requer(i,['Unidade','ValorUnitario']); if (confirmado && !cancelado && Number(i.ValorUnitario)<=0) throw new Error('Preço deve ser positivo ao confirmar.'); }
    requer(i,[campoRef.nome]);
    const origemChave = definicao_(campoRef.referencia).campos[0], origem = obter(campoRef.referencia,origemChave,i[campoRef.nome]);
    if (tipo === 'Empenhos' && (origem.LicitacaoID !== r.LicitacaoID || origem.Resultado !== 'GANHO')) throw new Error('Escolha um item ganho da licitação selecionada.');
    if (['Compras','NotasFiscais'].includes(tipo) && origem.EmpenhoID !== r.EmpenhoID) throw new Error('Item pertence a outro empenho.');
    if (tipo === 'Envios') { const compra = obter('Compras','CompraID',origem.CompraID); if (compra.EmpenhoID !== r.EmpenhoID || compra.Situacao !== 'CONFIRMADA') throw new Error('Escolha um item de compra confirmada deste empenho.'); }
    somas[i[campoRef.nome]] = (somas[i[campoRef.nome]] || 0) + decimalInteiro_(i.Quantidade,1000,'quantidade');
    if (tipo === 'Empenhos') requer(i,['Descricao','Especificacao']);
    if (tipo === 'NotasFiscais') requer(i,['Descricao']);
    if (tipo === 'Compras') {
      requer(i,['ProdutoComprado','Especificacao']);
      if (confirmado && !cancelado && ['Unidade','Marca','Modelo','Especificacao'].some(k=>normalizar_(i[k])!==normalizar_(origem[k])) && !i.Observacoes) throw new Error('Produto comprado difere do empenho. Justifique a diferença nas observações do item.');
    }
    if (tipo === 'Envios') {
      const aceita = decimalInteiro_(i.QuantidadeAceita || 0,1000,'aceita'), recusa = decimalInteiro_(i.QuantidadeRecusada || 0,1000,'recusada');
      if (aceita + recusa > decimalInteiro_(i.Quantidade,1000,'enviada')) throw new Error('Aceite + recusa excedem o envio.');
      if (recusa && !i.MotivoRecusa) throw new Error('Informe o motivo da recusa.');
      const antes = atual && atual.itens.find(x=>x.ItemEnvioID===i.ItemEnvioID);
      if (antes && (Number(i.QuantidadeAceita)<Number(antes.QuantidadeAceita) || Number(i.QuantidadeRecusada)<Number(antes.QuantidadeRecusada)) && !i.Observacoes) throw new Error('Justifique a correção do aceite ou da recusa no item.');
      if (antes && antigo && ['DESPACHADO','ENTREGUE'].includes(antigo.Situacao) && (antes.ItemCompraID!==i.ItemCompraID || Number(antes.Quantidade)!==Number(i.Quantidade))) throw new Error('Quantidade e origem de envio já despachado não podem ser alteradas.');
    }
    if (tipo === 'Empenhos' || tipo === 'Compras') protegerEspecificacao_(b,c,i,atual,tipo==='Empenhos' ? ['ItemLicitacaoID','Descricao','Unidade','Marca','Modelo','Especificacao','ValorUnitario'] : ['ItemEmpenhoID','ProdutoComprado','Unidade','Marca','Modelo','Especificacao','ValorUnitario'],c.itensChave);
  });
  if (tipo === 'Envios' && antigo && ['DESPACHADO','ENTREGUE'].includes(antigo.Situacao) && (atual.itens.length!==itens.length || atual.itens.some(x=>!itens.some(i=>i.ItemEnvioID===x.ItemEnvioID)))) throw new Error('Não adicione ou remova itens de um envio físico; crie outro envio.');
  if (campoRef) Object.keys(somas).forEach(refID => {
    const origem = obter(campoRef.referencia,definicao_(campoRef.referencia).campos[0],refID);
    const estados = tipo==='Empenhos' ? ['CONFIRMADO'] : tipo==='Compras' ? ['CONFIRMADA'] : tipo==='Envios' ? ['DESPACHADO','ENTREGUE'] : ['EMITIDA','APRESENTADA'];
    const usado = b[c.itensTabela].filter(x=>x[c.chave]!==id && x[campoRef.nome]===refID && b[tipo].some(h=>h[c.chave]===x[c.chave] && estados.includes(h.Situacao))).reduce((s,x)=>s+decimalInteiro_(x.Quantidade,1000,'quantidade'),0);
    const limite = decimalInteiro_(tipo==='Empenhos' ? origem.QuantidadeGanha : origem.Quantidade,1000,'limite');
    if (somas[refID] > limite || confirmado && !cancelado && usado+somas[refID] > limite) throw new Error('Quantidade excede o saldo disponível do item.');
  });
  // Alterações do orçamento não podem esconder consumo já confirmado.
  if (tipo==='Empenhos' || tipo==='Compras') itens.forEach(i=> {
    const grupos = tipo==='Empenhos' ? [['ItensCompra','Compras','CompraID',['CONFIRMADA']],['ItensNotaFiscal','NotasFiscais','NotaFiscalID',['EMITIDA','APRESENTADA']]] : [['ItensEnvio','Envios','EnvioID',['DESPACHADO','ENTREGUE']]];
    grupos.forEach(g=> { const usado=b[g[0]].filter(x=>x[c.itensChave]===i[c.itensChave] && b[g[1]].some(h=>h[g[2]]===x[g[2]] && g[3].includes(h.Situacao))).reduce((s,x)=>s+decimalInteiro_(x.Quantidade,1000,'consumida'),0); if (usado>decimalInteiro_(i.Quantidade,1000,'quantidade')) throw new Error('Quantidade não pode ser menor que o consumo já confirmado.'); });
  });
  if (tipo==='Empenhos' || tipo==='NotasFiscais') {
    const total=totalItens_(tipo,itens); if (r.ValorDocumento!=='' && decimalInteiro_(r.ValorDocumento,100,'documento')!==total) throw new Error('Valor do documento difere da soma dos itens. Confira os valores.');
  }
  if (tipo==='NotasFiscais') {
    const total=totalItens_(tipo,itens), soma=parcelas.reduce((s,p)=>s+decimalInteiro_(p.ValorBruto,100,'parcela'),0), numeros=new Set();
    if (confirmado && !cancelado && (!parcelas.length || soma!==total)) throw new Error('Parcelas devem somar o valor total da NF.');
    parcelas.forEach(p=> {
      if (!Number.isInteger(p.Parcela) || p.Parcela<1 || numeros.has(p.Parcela) || !Number(p.ValorBruto)) throw new Error('Informe parcelas positivas com números únicos.'); numeros.add(p.Parcela);
      if (decimalInteiro_(p.RetencaoPrevista || 0,100,'retenção')>decimalInteiro_(p.ValorBruto,100,'bruto')) throw new Error('Retenção prevista excede a parcela.');
      if (confirmado && !cancelado && !p.Vencimento) throw new Error('Informe o vencimento confirmado de cada parcela.');
      const antes=atual && atual.parcelas.find(x=>x.ContaReceberID===p.ContaReceberID);
      if (antes && antes.Vencimento && antes.Vencimento!==p.Vencimento && !p.MotivoAjusteVencimento) throw new Error('Justifique o ajuste do vencimento.');
      if (antes && b.Recebimentos.some(x=>x.ContaReceberID===p.ContaReceberID) && ['ValorBruto','RetencaoPrevista','Cancelada','Parcela'].some(k=>antes[k]!==p[k])) throw new Error('Parcela com recebimentos não admite alteração financeira ou cancelamento.');
    });
    if (atual && b.Recebimentos.some(x=>atual.parcelas.some(p=>p.ContaReceberID===x.ContaReceberID)) && (cancelado || JSON.stringify(atual.itens.map(i=>[i.ItemEmpenhoID,i.Quantidade,i.ValorUnitario]))!==JSON.stringify(itens.map(i=>[i.ItemEmpenhoID,i.Quantidade,i.ValorUnitario])) || antigo.EmpenhoID!==r.EmpenhoID)) throw new Error('NF com recebimentos não admite cancelamento ou alteração dos itens.');
  }
}
/** Auditoria: Impede mudar produto/preço já comprometidos por documento dependente sem modelagem de revisão. */
function protegerEspecificacao_(b,c,item,atual,campos,chave) {
  const antigo=atual && atual.itens.find(i=>i[c.itensChave]===item[c.itensChave]); if (!antigo) return;
  const usado=Object.keys(b).some(t=>!['Operacoes','Historico',c.itensTabela].includes(t) && b[t].some(r=>r[chave]===item[chave]));
  if (usado && campos.some(k=>String(antigo[k])!==String(item[k]))) throw new Error('Item já vinculado: especificação, vínculo e preço devem preservar o documento comprometido.');
}
