/** Auditoria: Regras e recuperação de agregados comerciais com dados sintéticos; resultado conhecido não depende de recarga. */
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {ambiente}=require('./servicos-simulados.cjs');
/** Auditoria: Prepara base sintética e exige estrutura pronta antes do cenário operacional. */
function iniciar(){const e=ambiente();assert.equal(e.prepare().pronta,true);return e;}
/** Auditoria: Envia intenção com revisão atual e consulta ficha persistida; falha não equivale a rollback. */
function salvar(e,tipo,registro,itens=[],parcelas=[],atual){const d={operacaoID:crypto.randomUUID(),tipo,registro,itens,parcelas};if(atual)Object.assign(d,{id:atual.id,versao:atual.versao,revisao:atual.revisao});const r=e.api.salvarRegistroOperacional(d);assert.equal(r.estado,'CONCLUIDA',r.erro);return ficha(e,tipo,r.resultado.id);}
/** Auditoria: Busca o agregado pelo ID lógico após uma gravação confirmada. */
function ficha(e,tipo,id){return e.api.obterFluxoOperacional().registros[tipo].find(r=>r.id===id);}
/** Auditoria: Cria operação sintética com produtos/vínculos reais entre as tabelas do teste. */
function fixture(e){
 const org=salvar(e,'Orgaos',{Nome:'Órgão A',EnderecoEntregaPadrao:'Rua A'}),f=e.rows('Fornecedores')[0];
 const l=salvar(e,'Licitacoes',{OrgaoID:org.id,Numero:'001',Ano:2026,Objeto:'Equipamentos'},[{NumeroItem:'1',DescricaoExigida:'Ar condicionado',Unidade:'UN',QuantidadePrevista:10,ProdutoOfertado:'Ar A',EspecificacaoOfertada:'220V / 12000 BTU',Resultado:'GANHO',QuantidadeGanha:10,ValorFinalUnitario:1000},{NumeroItem:'2',DescricaoExigida:'Ar B',Unidade:'UN',QuantidadePrevista:5,ProdutoOfertado:'Ar B',EspecificacaoOfertada:'127V',Resultado:'PERDIDO'}]);
 const ganho=l.itens.find(i=>i.Resultado==='GANHO');
 const emp=salvar(e,'Empenhos',{LicitacaoID:l.id,Numero:'NE001',Ano:2026,Emissao:'2026-01-01',Situacao:'CONFIRMADO',ArquivoURL:'https://example.com/empenho.pdf',DataLimiteEntrega:'2026-12-01',EnderecoEntrega:'Rua A',ValorDocumento:6000},[{ItemLicitacaoID:ganho.ItemLicitacaoID,Descricao:'Ar A',Especificacao:'220V / 12000 BTU',Unidade:'UN',Quantidade:6,ValorUnitario:1000}]);
 const compra=salvar(e,'Compras',{EmpenhoID:emp.id,FornecedorID:f.FornecedorID,NumeroPedido:'C1',DataCompra:'2026-01-02',Situacao:'CONFIRMADA',CondicaoPagamento:'2 boletos',Frete:100},[{ItemEmpenhoID:emp.itens[0].ItemEmpenhoID,ProdutoComprado:'Ar A',Especificacao:'220V / 12000 BTU',Unidade:'UN',Quantidade:6,ValorUnitario:700}]);
 return {org,f,l,ganho,emp,compra};
}
test('fluxo completo: resultado parcial, dois empenhos, NF antes da entrega, parcelas e dois boletos',()=>{
 const e=iniciar(),x=fixture(e);
 const emp2=salvar(e,'Empenhos',{...x.emp.registro,Numero:'NE002',ValorDocumento:4000},[{...x.emp.itens[0],ItemEmpenhoID:'',Quantidade:4}]);assert.ok(emp2.id!==x.emp.id);
 const compra2=salvar(e,'Compras',{EmpenhoID:emp2.id,FornecedorID:e.rows('Fornecedores')[1].FornecedorID,DataCompra:'2026-01-02',Situacao:'CONFIRMADA',CondicaoPagamento:'Boleto'},[{ItemEmpenhoID:emp2.itens[0].ItemEmpenhoID,ProdutoComprado:'Ar A',Especificacao:'220V / 12000 BTU',Unidade:'UN',Quantidade:4,ValorUnitario:650}]);assert.notEqual(compra2.registro.FornecedorID,x.compra.registro.FornecedorID);
 const nf=salvar(e,'NotasFiscais',{EmpenhoID:x.emp.id,Numero:'001',Serie:'1',Emissao:'2026-01-03',Situacao:'EMITIDA',ArquivoPDFURL:'https://example.com/nf.pdf',ValorDocumento:3000},[{ItemEmpenhoID:x.emp.itens[0].ItemEmpenhoID,Descricao:'Ar A',Unidade:'UN',Quantidade:3,ValorUnitario:1000}],[{Parcela:1,ValorBruto:1500,RetencaoPrevista:30,Vencimento:'2026-12-01'},{Parcela:2,ValorBruto:1500,Vencimento:'2027-01-01'}]);assert.equal(nf.parcelas.length,2);assert.equal(nf.parcelas[0].Cancelada,'NÃO');
 const enviado=salvar(e,'Envios',{EmpenhoID:x.emp.id,Situacao:'ENTREGUE',DataDespacho:'2026-01-04',DataEntrega:'2026-01-05',EnderecoEntrega:'Rua A',Ocorrencia:'Acompanhar troca'},[{ItemCompraID:x.compra.itens[0].ItemCompraID,Quantidade:3,QuantidadeAceita:2,QuantidadeRecusada:1,MotivoRecusa:'Avaria'}]);
 salvar(e,'Envios',{EmpenhoID:x.emp.id,Situacao:'DESPACHADO',DataDespacho:'2026-01-06',EnderecoEntrega:'Rua A'},[{ItemCompraID:x.compra.itens[0].ItemCompraID,Quantidade:3}]);
 const progresso=ficha(e,'Empenhos',x.emp.id).progresso[0];assert.deepEqual(JSON.parse(JSON.stringify(progresso)),{item:'Ar A',quantidade:6,comprada:6,enviada:6,aceita:2,recusada:1,faturada:3});
 for(let i=0;i<2;i++)assert.equal(e.api.cadastrarBoleto(e.input(undefined,{compraID:x.compra.id})).estado,'CONCLUIDA');
 assert.equal(ficha(e,'Compras',x.compra.id).totalCentavos,430000);assert.equal(e.rows('Boletos').filter(b=>b.CompraID===x.compra.id).length,2);
 assert.throws(()=>salvar(e,'Envios',{EmpenhoID:x.emp.id,Situacao:'DESPACHADO',DataDespacho:'2026-01-06',EnderecoEntrega:'Rua A'},[{ItemCompraID:x.compra.itens[0].ItemCompraID,Quantidade:1}]),/saldo/);
 assert.throws(()=>salvar(e,'Envios',{...enviado.registro,Situacao:'CANCELADO',Observacoes:'Correção'},enviado.itens,[],enviado),/Envio físico/);
});
test('vínculos de órgão, fornecedor e item não se misturam e compras excedentes são rejeitadas',()=>{
 const e=iniciar(),x=fixture(e),f2=e.rows('Fornecedores')[1];
 assert.throws(()=>salvar(e,'Compras',{...x.compra.registro,FornecedorID:f2.FornecedorID},[{...x.compra.itens[0],ItemCompraID:'',Quantidade:1}]),/saldo/);
 assert.throws(()=>e.api.cadastrarBoleto(e.input(undefined,{compraID:x.compra.id,fornecedorID:f2.FornecedorID})),/mesmo da compra/);
 assert.throws(()=>salvar(e,'Empenhos',{...x.emp.registro,Numero:'NE003'},[{...x.emp.itens[0],ItemEmpenhoID:'',ItemLicitacaoID:x.l.itens.find(i=>i.Resultado==='PERDIDO').ItemLicitacaoID}]),/item ganho/);
 assert.throws(()=>salvar(e,'NotasFiscais',{EmpenhoID:x.emp.id,Numero:'2',Situacao:'EMITIDA',Emissao:'2026-01-03',ArquivoPDFURL:'https://example.com/nf',ValorDocumento:7000},[{ItemEmpenhoID:x.emp.itens[0].ItemEmpenhoID,Descricao:'Ar A',Unidade:'UN',Quantidade:7,ValorUnitario:1000}],[{Parcela:1,ValorBruto:7000,Vencimento:'2026-12-01'}]),/saldo/);
});
test('edição protege versão, intervenção manual e especificação já comprometida',()=>{
 const e=iniciar(),x=fixture(e);const edit=salvar(e,'Empenhos',{...x.emp.registro,Observacoes:'Conferido'},x.emp.itens,[],x.emp);
 assert.throws(()=>salvar(e,'Empenhos',{...x.emp.registro,Observacoes:'Velho'},x.emp.itens,[],x.emp),/mudou/);
 assert.throws(()=>salvar(e,'Empenhos',{...edit.registro},[{...edit.itens[0],Especificacao:'127V'}],[],edit),/comprometido/);
 const t=e.table('Empenhos');t.aba.getRange(e.rows('Empenhos')[0]._linha,t.cols.EnderecoEntrega).setValue('Mudou manualmente');
 assert.throws(()=>salvar(e,'Empenhos',{...edit.registro},edit.itens,[],edit),/mudou/);
});
test('falha entre cabeçalho e item: mesma operação retoma sem duplicar, bloqueia novas gravações',()=>{
 const e=iniciar(),o=salvar(e,'Orgaos',{Nome:'Órgão'}),d={operacaoID:crypto.randomUUID(),tipo:'Licitacoes',registro:{OrgaoID:o.id,Numero:'1',Ano:2026,Objeto:'Compra'},itens:[{NumeroItem:'1',DescricaoExigida:'Produto',Unidade:'UN',QuantidadePrevista:2}]};
 let falhou=false;e.fail=(fase,t)=>{if(!falhou&&fase==='before-write'&&t==='ItensLicitacao'){falhou=true;throw Error('Falha simulada');}};
 const r=e.api.salvarRegistroOperacional(d);assert.equal(r.estado,'PENDENTE_REVISAO');assert.equal(e.rows('Licitacoes').length,1);assert.equal(e.rows('ItensLicitacao').length,0);
 assert.throws(()=>salvar(e,'Orgaos',{Nome:'Outro'}),/conferência/);assert.equal(e.api.obterFluxoOperacional().registros.Licitacoes[0].pendente,true);
 e.fail=null;assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'CONCLUIDA');assert.equal(e.api.salvarRegistroOperacional(d).estado,'CONCLUIDA');assert.equal(e.rows('ItensLicitacao').length,1);assert.equal(e.rows('Historico').length,2);
 assert.throws(()=>e.api.salvarRegistroOperacional({...d,registro:{...d.registro,Objeto:'Mudou'}}),/conteúdo diferente/);
});
test('parcelas recuperam falha parcial e substituições mantêm o histórico sem duplicar contas',()=>{
 const e=iniciar(),x=fixture(e),d={operacaoID:crypto.randomUUID(),tipo:'NotasFiscais',registro:{EmpenhoID:x.emp.id,Numero:'1',Emissao:'2026-01-03',Situacao:'EMITIDA',ArquivoPDFURL:'https://example.com/nf',ValorDocumento:3000},itens:[{ItemEmpenhoID:x.emp.itens[0].ItemEmpenhoID,Descricao:'Ar A',Unidade:'UN',Quantidade:3,ValorUnitario:1000}],parcelas:[{Parcela:1,ValorBruto:1000,Vencimento:'2026-12-01'},{Parcela:2,ValorBruto:2000,Vencimento:'2027-01-01'}]};
 let n=0;e.fail=(fase,t)=>{if(fase==='after-write'&&t==='ContasReceber'&&++n===1)throw Error('Falha depois da escrita');};
 assert.equal(e.api.salvarRegistroOperacional(d).estado,'PENDENTE_REVISAO');e.fail=null;assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'CONCLUIDA');assert.equal(e.rows('ContasReceber').length,2);
 let nf=ficha(e,'NotasFiscais',e.rows('NotasFiscais')[0].NotaFiscalID);
 nf=salvar(e,'NotasFiscais',nf.registro,nf.itens,[{Parcela:1,ValorBruto:3000,Vencimento:'2026-12-01'}],nf);assert.equal(e.rows('ContasReceber').filter(p=>p.Cancelada==='NÃO').length,1);assert.equal(e.rows('ContasReceber').length,3);
 const ativa=nf.parcelas.find(p=>p.Cancelada==='NÃO');e.api.inserir_(e.table('Recebimentos'),{RecebimentoID:crypto.randomUUID(),ContaReceberID:ativa.ContaReceberID,ValorRecebido:100});
 assert.throws(()=>salvar(e,'NotasFiscais',{...nf.registro,Situacao:'CANCELADA',Observacoes:'Correção'},nf.itens,[ativa],nf),/recebimentos/);
});
test('anexo recupera arquivo criado antes da falha e não aceita outro conteúdo',()=>{
 const e=iniciar(),x=fixture(e),d={operacaoID:crypto.randomUUID(),tipo:'Empenhos',id:x.emp.id,versao:x.emp.versao,revisao:x.emp.revisao,campo:'ArquivoURL',arquivo:e.input().arquivo};
 let flag=false;e.fail=fase=>{if(!flag&&fase==='after-file'){flag=true;throw Error('Resposta perdida');}};
 assert.equal(e.api.anexarDocumentoOperacional(d).estado,'PENDENTE_REVISAO');e.fail=null;
 assert.throws(()=>e.api.reenviarArquivoOperacao({operacaoID:d.operacaoID,arquivo:{...d.arquivo,base64:Buffer.from('outro').toString('base64')}}),/difere/);
 assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'CONCLUIDA');assert.equal(e.files.length,1);assert.match(ficha(e,'Empenhos',x.emp.id).registro.ArquivoURL,/file0/);
});
test('vínculo de boleto preserva A:F e pagamento, permitindo remover só o vínculo',()=>{
 const e=iniciar(),x=fixture(e),b=e.api.obterDados().boletos[0],antes=e.ss.getSheetByName('Boletos').getRange(2,1,1,6).getValues();
 const r=e.api.vincularBoletoCompra({operacaoID:crypto.randomUUID(),boletoID:b.id,compraID:x.compra.id,versao:b.versao,revisao:b.revisao});assert.equal(r.estado,'CONCLUIDA',r.erro);assert.deepEqual(e.ss.getSheetByName('Boletos').getRange(2,1,1,6).getValues(),antes);
 const depois=e.api.obterDados().boletos[0];assert.equal(depois.compraID,x.compra.id);assert.equal(e.rows('Boletos')[0].CriadoEm,'');assert.equal(e.api.vincularBoletoCompra({operacaoID:crypto.randomUUID(),boletoID:b.id,compraID:'',versao:depois.versao,revisao:depois.revisao}).estado,'CONCLUIDA');assert.deepEqual(e.ss.getSheetByName('Boletos').getRange(2,1,1,6).getValues(),antes);
});
test('rascunho de NF não constitui conta ativa; prazo exige justificativa e fórmula vira texto',()=>{
 const e=iniciar(),x=fixture(e);const nf=salvar(e,'NotasFiscais',{EmpenhoID:x.emp.id,Observacoes:'=IMPORTXML("x")'},[],[{Parcela:1,ValorBruto:1000}]);assert.equal(nf.parcelas[0].Cancelada,'SIM');assert.equal(e.table('NotasFiscais').aba.getRange(2,e.table('NotasFiscais').cols.Observacoes).getFormulas()[0][0],'');
 assert.throws(()=>salvar(e,'Empenhos',{...x.emp.registro,DataLimiteEntrega:'2026-12-02'},x.emp.itens,[],x.emp),/autorização/);
});
test('falha após item gravado e histórico: retomar não duplica e preserva alterações externas',()=>{
 for(const alvo of ['ItensLicitacao','Historico']){
 const e=iniciar(),o=salvar(e,'Orgaos',{Nome:'Órgão'});let once=false;
 const d={operacaoID:crypto.randomUUID(),tipo:'Licitacoes',registro:{OrgaoID:o.id,Numero:'1',Ano:2026,Objeto:'Compra'},itens:[{NumeroItem:'1',DescricaoExigida:'Produto',Unidade:'UN',QuantidadePrevista:2}]};
 e.fail=(fase,t)=>{if(!once&&fase==='after-write'&&t===alvo){once=true;throw Error('Falha após efeito');}};assert.equal(e.api.salvarRegistroOperacional(d).estado,'PENDENTE_REVISAO');e.fail=null;
 assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'CONCLUIDA');assert.equal(e.rows('Licitacoes').length,1);assert.equal(e.rows('ItensLicitacao').length,1);assert.equal(e.rows('Historico').length,2);
 }
 const e=iniciar(),o=salvar(e,'Orgaos',{Nome:'Órgão'});let once=false;const d={operacaoID:crypto.randomUUID(),tipo:'Licitacoes',registro:{OrgaoID:o.id,Numero:'1',Ano:2026,Objeto:'Compra'},itens:[{NumeroItem:'1',DescricaoExigida:'Produto',Unidade:'UN',QuantidadePrevista:2}]};
 e.fail=(fase,t)=>{if(!once&&fase==='before-write'&&t==='ItensLicitacao'){once=true;throw Error('Interrompido');}};assert.equal(e.api.salvarRegistroOperacional(d).estado,'PENDENTE_REVISAO');e.fail=null;
 const t=e.table('Licitacoes');t.aba.getRange(2,t.cols.Objeto).setValue('Mudança externa');assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(e.rows('Licitacoes')[0].Objeto,'Mudança externa');
});
test('itens retirados sem vínculos são removidos uma vez; itens vinculados são preservados',()=>{
 const e=iniciar(),x=fixture(e);assert.throws(()=>salvar(e,'Licitacoes',x.l.registro,[],[],x.l),/vinculado/);
 let l=salvar(e,'Licitacoes',{...x.l.registro,Numero:'002'},[{NumeroItem:'1',DescricaoExigida:'Teste',Unidade:'UN',QuantidadePrevista:1}]);l=salvar(e,'Licitacoes',l.registro,[],[],l);assert.equal(l.itens.length,0);assert.equal(e.rows('ItensLicitacao').length,2);
});
test('XML ausente retoma com o arquivo original; estimativa não considera campos vazios como zero',()=>{
 const e=iniciar(),x=fixture(e);assert.equal(x.l.estimativas.every(i=>!i.completa),true);
 const nf=salvar(e,'NotasFiscais',{EmpenhoID:x.emp.id},[]),d={operacaoID:crypto.randomUUID(),tipo:'NotasFiscais',id:nf.id,versao:nf.versao,revisao:nf.revisao,campo:'ArquivoXMLURL',arquivo:{nome:'nf.xml',mimeType:'application/xml',base64:Buffer.from('<nfe/>').toString('base64')}};
 e.fail=fase=>{if(fase==='before-file')throw Error('Não enviado');};assert.equal(e.api.anexarDocumentoOperacional(d).estado,'PENDENTE_REVISAO');e.fail=null;assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(e.api.reenviarArquivoOperacao({operacaoID:d.operacaoID,arquivo:d.arquivo}).estado,'CONCLUIDA');assert.equal(e.files.length,1);
});
