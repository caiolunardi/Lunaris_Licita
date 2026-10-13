/** Auditoria: observações em backend real contra serviços sintéticos; não acessa dados bancários/Sheets reais. */
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {ambiente}=require('./servicos-simulados.cjs');
/** Localiza o DTO persistido por identidade após cada gravação. */
function dto(e,id){return e.api.obterDados().boletos.find(b=>b.id===id);}
/** Monta uma edição com revisão do snapshot; alterações deliberadas são passadas pelo teste. */
function editar(e,b,observacoes,extra={}){return {operacaoID:crypto.randomUUID(),boletoID:b.id,versao:b.versao,revisao:b.revisao,observacoes,...extra};}
/** Falha uma única célula/etapa; permite testar o mesmo plano na retomada. */
function falhar(e,predicate){let fired=false;e.fail=(...args)=>{if(!fired&&predicate(...args)){fired=true;throw Error('Falha sintética');}};return ()=>{e.fail=null;};}
/** Cria um boleto fornecedor ou conta geral com observações opcionais, usando o upload existente. */
function cadastrar(e,observacoes,tipo='FORNECEDOR'){
 return e.api.cadastrarBoleto(e.input(undefined,{tipoBoleto:tipo,observacoes,...(tipo==='DIVERSO'?{fornecedor:'',fornecedorID:'',beneficiario:'Enel',categoriaDespesa:'ENERGIA'}:{})})).resultado.boletoID;
}
test('observações dos dois tipos preservam zeros, espaços, quebras e códigos longos como texto',()=>{
 const texto='\n0019050095 0401448160 6906809350\n  lembrete diverso  ';
 for(const tipo of ['FORNECEDOR','DIVERSO']){
  const e=ambiente();e.prepare();const id=cadastrar(e,texto,tipo);assert.equal(dto(e,id).observacoes,texto);
  const r=e.rows('Boletos').find(b=>b.BoletoID===id);assert.equal(r.Observacoes,texto);assert.equal(typeof r.Observacoes,'string');
  assert.ok(Object.values(e.table('Boletos').aba.formats).includes('@'));
 }
});
test('cadastro sem observações continua opcional; não altera hash 0.5.0',()=>{
 const e=ambiente();e.prepare();const d=e.input(undefined,{tipoBoleto:'FORNECEDOR',descricaoBoleto:'Anterior',beneficiario:'',categoriaDespesa:''});
 const a=e.api.validarArquivo_(d.arquivo),p={compraID:'',fornecedorID:d.fornecedorID,fornecedor:d.fornecedor,valorCentavos:d.valorCentavos,vencimento:d.vencimento,arquivo:{sha256:a.sha256,tamanho:a.tamanho,mimeType:a.mimeType,nomeOriginal:a.nomeOriginal},tipoBoleto:'FORNECEDOR',categoriaDespesa:'',beneficiario:'',descricaoBoleto:'Anterior'};
 assert.equal(e.api.validarCadastro_(d).hash,crypto.createHash('sha256').update(JSON.stringify(p)).digest('hex'));
 assert.equal(dto(e,e.api.cadastrarBoleto(d).resultado.boletoID).observacoes,'');
});
test('4.000 caracteres são aceitos; tipo/tamanho inválidos recusam sem efeitos',()=>{
 const e=ambiente();e.prepare();assert.equal(dto(e,cadastrar(e,'x'.repeat(4000))).observacoes.length,4000);
 for(const value of ['x'.repeat(4001),1234,null,{codigo:'0019'}]){
  const writes=e.writes,files=e.files.length;assert.throws(()=>e.api.cadastrarBoleto(e.input(undefined,{observacoes:value})),/Observações/);assert.equal(e.writes,writes);assert.equal(e.files.length,files);
 }
});
test('editar boleto antigo e pago não altera nominal, pagamento, documento, vínculos ou financeiro',()=>{
 const e=ambiente();e.prepare();const b=e.api.obterDados().boletos.find(b=>b.pago),r=e.rows('Boletos').find(r=>r.BoletoID===b.id);
 const before=JSON.stringify(e.rows('Boletos').find(r=>r.BoletoID===b.id)),finance=JSON.stringify(e.api.obterFinanceiro().painel),files=e.files.length;
 const p=editar(e,b,'00123456789012345678901234567890123456789012345678\nConferir no vencimento.');
 assert.equal(e.api.salvarObservacoesBoleto(p).estado,'CONCLUIDA');const after=e.rows('Boletos').find(r=>r.BoletoID===b.id);
 for(const c of ['Fornecedor','Valor','Vencimento','Pago','Arquivo','Pago em','CompraID','FornecedorID','ValorPago','ComprovantePagamentoURL','TipoBoleto','CategoriaDespesa'])assert.deepEqual(after[c],r[c],c);
 assert.notEqual(JSON.stringify(after),before);assert.equal(after.Versao,Number(r.Versao)+1);assert.equal(JSON.stringify(e.api.obterFinanceiro().painel),finance);assert.equal(e.files.length,files);
 const h=e.rows('Historico')[0];assert.equal(h.Acao,'OBSERVACOES_BOLETO');const change=JSON.parse(h.AlteracoesJSON);assert.equal(change.antes.Observacoes,'');assert.equal(change.depois.Observacoes,p.observacoes);
});
test('repetir edição é idempotente; mesmo ID com outro texto é conflito; vazio limpa explicitamente',()=>{
 const e=ambiente();e.prepare();const id=cadastrar(e,'Original','DIVERSO'),p=editar(e,dto(e,id),'Nova\n0019');
 assert.equal(e.api.salvarObservacoesBoleto(p).estado,'CONCLUIDA');const writes=e.writes;assert.equal(e.api.salvarObservacoesBoleto(p).estado,'CONCLUIDA');assert.equal(e.writes,writes);
 assert.throws(()=>e.api.salvarObservacoesBoleto({...p,observacoes:'Outra'}),/conteúdo|pedido/);
 assert.equal(e.api.salvarObservacoesBoleto(editar(e,dto(e,id),'')).estado,'CONCLUIDA');assert.equal(dto(e,id).observacoes,'');assert.equal(e.rows('Historico').length,3);
});
test('ficha antiga recusa edição/pagamento/vínculo após observações mudarem',()=>{
 const e=ambiente();e.prepare();const id=cadastrar(e,'Original'),b=dto(e,id);
 e.api.salvarObservacoesBoleto(editar(e,b,'Alterada'));
 assert.throws(()=>e.api.salvarObservacoesBoleto(editar(e,b,'Desatualizada')),/mudou/);
 assert.throws(()=>e.api.marcarComoPago(e.payInput(b)),/mudou/);
 assert.throws(()=>e.api.vincularBoletoCompra({...editar(e,b,''),compraID:''}),/mudou/);
 const r=e.rows('Boletos').find(r=>r.BoletoID===id),atual=dto(e,id);e.api.atualizarCampos_(e.table('Boletos'),r._linha,{Observacoes:'Manual'});
 assert.throws(()=>e.api.salvarObservacoesBoleto(editar(e,atual,'Sobrescrever')),/mudou/);
});
test('retomada de edição interrompida nas notas, versão e histórico conclui uma vez',()=>{
 for(const etapa of ['nota','versao','historico']){
  const e=ambiente();e.prepare();const id=cadastrar(e,'Antes'),b=dto(e,id),r=e.rows('Boletos').find(r=>r.BoletoID===id),p=editar(e,b,'Depois\n0019');
  const seguir=falhar(e,(point,tab,row,col)=>point==='after-write'&&(etapa==='historico'?tab==='Historico':tab==='Boletos'&&row===r._linha&&col===e.table('Boletos').cols[etapa==='nota'?'Observacoes':'Versao']));
  assert.equal(e.api.salvarObservacoesBoleto(p).estado,'PENDENTE_REVISAO');seguir();
  assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');assert.equal(dto(e,id).observacoes,p.observacoes);assert.equal(dto(e,id).versao,b.versao+1);assert.equal(e.rows('Historico').length,2);
 }
});
test('intervenção externa durante notas pendentes é preservada; quitação concorrente também bloqueia',()=>{
 for(const campo of ['Observacoes','ValorPago']){
  const e=ambiente();e.prepare();const id=cadastrar(e,'Antes'),r=e.rows('Boletos').find(r=>r.BoletoID===id),p=editar(e,dto(e,id),'Depois');
  const seguir=falhar(e,(point,tab,row,col)=>point==='after-write'&&tab==='Boletos'&&row===r._linha&&col===e.table('Boletos').cols.Observacoes);
  assert.equal(e.api.salvarObservacoesBoleto(p).estado,'PENDENTE_REVISAO');seguir();const externo=campo==='Observacoes'?'Externo':12;
  e.api.atualizarCampos_(e.table('Boletos'),r._linha,{[campo]:externo});assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(e.rows('Boletos').find(r=>r.BoletoID===id)[campo],externo);
 }
});
test('pagamento e desfazer conservam notas; pagamento novo pendente protege intervenção nas notas',()=>{
 const e=ambiente();e.prepare();const id=cadastrar(e,'001900000000','DIVERSO');
 e.api.marcarComoPago(e.payInput(dto(e,id)));e.api.desfazerPagamento(e.payInput(dto(e,id)));assert.equal(dto(e,id).observacoes,'001900000000');
 const r=e.rows('Boletos').find(r=>r.BoletoID===id),p=e.payInput(dto(e,id)),seguir=falhar(e,(point,tab,row,col)=>point==='after-write'&&tab==='Boletos'&&row===r._linha&&col===4);
 assert.equal(e.api.marcarComoPago(p).estado,'PENDENTE_REVISAO');seguir();e.api.atualizarCampos_(e.table('Boletos'),r._linha,{Observacoes:'Intervenção'});
 assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(dto(e,id).observacoes,'Intervenção');
});
test('plano pendente 0.5.0 sem snapshot das notas ainda retoma sem apagar observações',()=>{
 const e=ambiente();e.prepare();const id=cadastrar(e,'Preservar'),p=e.payInput(dto(e,id)),seguir=falhar(e,(point,tab,row,col)=>point==='after-write'&&tab==='Boletos'&&col===4);
 assert.equal(e.api.marcarComoPago(p).estado,'PENDENTE_REVISAO');seguir();const op=e.rows('Operacoes').find(o=>o.OperacaoID===p.operacaoID),plan=JSON.parse(op.PlanoJSON);delete plan.observacoesBase;
 e.api.atualizarCampos_(e.table('Operacoes'),op._linha,{PlanoJSON:JSON.stringify(plan)});
 assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');assert.equal(dto(e,id).observacoes,'Preservar');
});
test('notas com fórmula e apóstrofo são literais no cadastro e na edição',()=>{
 for(const value of ['=IMPORTXML("https://example.com")',"'literal",'+001234567890','00012345678901234567890123456789012345678901234567']){
  const e=ambiente();e.prepare();const id=cadastrar(e,value);assert.equal(dto(e,id).observacoes,value);
  e.api.salvarObservacoesBoleto(editar(e,dto(e,id),value+'\nFim'));const r=e.rows('Boletos').find(r=>r.BoletoID===id);
  assert.equal(dto(e,id).observacoes,value+'\nFim');assert.equal(e.table('Boletos').aba.getRange(r._linha,e.table('Boletos').cols.Observacoes).getFormulas()[0][0],'');
 }
});
test('novo endpoint autoriza antes da base e recusa entrada incompleta/limite/cancelado sem efeitos',()=>{
 const denied=ambiente({identity:''});assert.throws(()=>denied.api.salvarObservacoesBoleto({}),/Acesso/);assert.equal(denied.writes,0);
 const e=ambiente();e.prepare();const id=cadastrar(e,'Inicial'),b=dto(e,id);
 for(const extra of [{observacoes:undefined},{observacoes:'x'.repeat(4001)},{versao:0},{revisao:''},{boletoID:'inexistente'}]){
  const writes=e.writes;assert.throws(()=>e.api.salvarObservacoesBoleto(editar(e,b,'Nova',extra)));assert.equal(e.writes,writes);
 }
 const r=e.rows('Boletos').find(r=>r.BoletoID===id);e.api.atualizarCampos_(e.table('Boletos'),r._linha,{Cancelado:'SIM'});const writes=e.writes;assert.throws(()=>e.api.salvarObservacoesBoleto(editar(e,dto(e,id),'Nova')),/cancelado/);assert.equal(e.writes,writes);
});
