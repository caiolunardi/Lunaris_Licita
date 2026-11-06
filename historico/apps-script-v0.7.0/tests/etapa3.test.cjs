/** Integração financeira com dados sintéticos: saldo, fechamento e efeitos interrompidos. */
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {ambiente}=require('./servicos-simulados.cjs');
/** Nova intenção de cadastro; obtém a ficha novamente para a próxima revisão. */
function salvar(e,tipo,registro,itens=[],parcelas=[],atual){
 const p={operacaoID:crypto.randomUUID(),tipo,registro,itens,parcelas};
 if(atual)Object.assign(p,{id:atual.id,versao:atual.versao,revisao:atual.revisao});
 const r=e.api.salvarRegistroOperacional(p);assert.equal(r.estado,'CONCLUIDA',r.erro);
 return e.api.obterFluxoOperacional().registros[tipo].find(x=>x.id===r.resultado.id);
}
/** Percurso de 2 produtos e R$ 5.000; estoque, NF e recebimentos não são fictícios na regra. */
function fixture(options={}){
 const e=ambiente(options);assert.equal(e.prepare().pronta,true);
 const org=salvar(e,'Orgaos',{Nome:'Órgão de teste'});
 const l=salvar(e,'Licitacoes',{OrgaoID:org.id,Numero:'1',Ano:2026,Objeto:'Ar-condicionado'},[{NumeroItem:'1',DescricaoExigida:'Ar',Unidade:'UN',QuantidadePrevista:2,ProdutoOfertado:'Ar A',EspecificacaoOfertada:'220V',Resultado:'GANHO',QuantidadeGanha:2,ValorFinalUnitario:2500}]);
 const emp=salvar(e,'Empenhos',{LicitacaoID:l.id,Numero:'NE1',Ano:2026,Emissao:'2026-01-01',Situacao:'CONFIRMADO',ArquivoURL:'https://example.com/ne',DataLimiteEntrega:'2026-01-31',EnderecoEntrega:'Rua A'},[{ItemLicitacaoID:l.itens[0].ItemLicitacaoID,Descricao:'Ar A',Especificacao:'220V',Unidade:'UN',Quantidade:2,ValorUnitario:2500}]);
 const compra=salvar(e,'Compras',{EmpenhoID:emp.id,FornecedorID:e.rows('Fornecedores')[0].FornecedorID,DataCompra:'2026-01-02',CondicaoPagamento:'Boleto',Situacao:'CONFIRMADA'},[{ItemEmpenhoID:emp.itens[0].ItemEmpenhoID,ProdutoComprado:'Ar A',Especificacao:'220V',Unidade:'UN',Quantidade:2,ValorUnitario:1500}]);
 const nf=salvar(e,'NotasFiscais',{EmpenhoID:emp.id,Numero:'NF1',Emissao:'2026-01-03',Situacao:'EMITIDA',ValorDocumento:5000,ArquivoPDFURL:'https://example.com/nf'},[{ItemEmpenhoID:emp.itens[0].ItemEmpenhoID,Descricao:'Ar A',Unidade:'UN',Quantidade:2,ValorUnitario:2500}],[{Parcela:1,ValorBruto:5000,RetencaoPrevista:200,Vencimento:'2026-01-31'}]);
 return {e,org,l,emp,compra,nf,id:nf.parcelas[0].ContaReceberID};
}
/** Snapshot explícito do período, para não depender do mês de execução dos testes. */
function financeiro(e){return e.api.obterFinanceiro({inicio:'2026-01-01',fim:'2026-01-31'});}
/** A próxima intenção sempre usa revisão atual, exceto nos testes de concorrência. */
function pedido(x,registro={}){
 const c=financeiro(x.e).contas.find(c=>c.id===x.id);
 return {operacaoID:crypto.randomUUID(),contaID:c.id,versao:c.versao,revisao:c.revisao,registro:{DataCredito:'2026-01-10',...registro}};
}
/** Crédito sintético confirmado; retorna o original persistido para testar estorno. */
function credito(x,valor,retencao=0,extra={}){
 const p=pedido(x,{ValorRecebido:valor,RetencaoConfirmada:retencao,...extra}),r=x.e.api.registrarRecebimento(p);
 assert.equal(r.estado,'CONCLUIDA',r.erro);
 return x.e.rows('Recebimentos').find(r=>r.OperacaoID===p.operacaoID);
}
/** Completa a entrega com aceite; não assume que despachar equivale a receber. */
function entregar(x){
 return salvar(x.e,'Envios',{EmpenhoID:x.emp.id,Situacao:'ENTREGUE',DataDespacho:'2026-01-04',DataEntrega:'2026-01-05',EnderecoEntrega:'Rua A'},[{ItemCompraID:x.compra.itens[0].ItemCompraID,Quantidade:2,QuantidadeAceita:2}]);
}
/** Intenção humana de fechar/reabrir, com revisão de todos os documentos do processo. */
function fechamento(x,encerrar=true){
 const p=financeiro(x.e).processos.find(p=>p.id===x.l.id);
 return {operacaoID:crypto.randomUUID(),licitacaoID:p.id,versao:p.versao,revisao:p.revisao,encerrar,motivo:'Conferência de teste'};
}

test('créditos parciais + retenção confirmada liquidam sem transformar previsão em dinheiro',()=>{
 const x=fixture(),antes=financeiro(x.e).contas[0];assert.equal(antes.saldoCentavos,500000);assert.equal(antes.previsaoLiquidaCentavos,480000);
 credito(x,2000);assert.equal(financeiro(x.e).contas[0].saldoCentavos,300000);
 credito(x,2800,200);const d=financeiro(x.e),c=d.contas[0];assert.equal(c.saldoCentavos,0);assert.equal(c.creditadoCentavos,480000);assert.equal(c.retidoCentavos,20000);assert.equal(c.situacao,'QUITADA');
 assert.equal(d.painel.creditosPeriodoCentavos,480000);assert.equal(d.painel.retencoesPeriodoCentavos,20000);assert.equal(d.resumosNF[0].saldoCentavos,0);assert.equal(d.resumosEmpenho[0].creditadoCentavos,480000);
 assert.equal(x.e.rows('ContasReceber')[0].ValorBruto,5000);assert.equal(x.e.rows('ContasReceber')[0].RetencaoPrevista,200);
});
test('retenção sozinha é válida; valores excedentes, negativos e imprecisos não criam efeitos',()=>{
 const x=fixture();credito(x,0,100);assert.equal(financeiro(x.e).contas[0].saldoCentavos,490000);
 const quantidade=x.e.rows('Recebimentos').length;
 for(const r of [{ValorRecebido:4901},{ValorRecebido:-1},{ValorRecebido:1.001},{ValorRecebido:0},{ValorRecebido:Infinity},{ValorRecebido:5000,RetencaoConfirmada:1}])assert.throws(()=>x.e.api.registrarRecebimento(pedido(x,r)),/valor|positivo|saldo|creditado|retenção/i);
 assert.equal(x.e.rows('Recebimentos').length,quantidade);
});
test('data real não pode ser inválida/futura; URL de comprovante é HTTPS e texto não vira fórmula',()=>{
 const x=fixture();assert.throws(()=>x.e.api.registrarRecebimento(pedido(x,{ValorRecebido:10,DataCredito:'2026-02-30'})),/data real/);
 assert.throws(()=>x.e.api.registrarRecebimento(pedido(x,{ValorRecebido:10,DataCredito:'9999-01-01'})),/até hoje/);
 assert.throws(()=>x.e.api.registrarRecebimento(pedido(x,{ValorRecebido:10,ComprovanteURL:'javascript:alert(1)'})),/HTTPS/);
 const r=credito(x,10,0,{Observacoes:'=IMPORTXML("x")'});assert.equal(x.e.table('Recebimentos').aba.getRange(r._linha,x.e.table('Recebimentos').cols.Observacoes).getFormulas()[0][0],'');
});
test('mesmo ID/hash repete resultado; conteúdo diferente e outra conta de origem são recusados',()=>{
 const x=fixture(),p=pedido(x,{ValorRecebido:100});assert.equal(x.e.api.registrarRecebimento(p).estado,'CONCLUIDA');assert.equal(x.e.api.registrarRecebimento(p).estado,'CONCLUIDA');assert.equal(x.e.rows('Recebimentos').length,1);
 assert.throws(()=>x.e.api.registrarRecebimento({...p,registro:{...p.registro,ValorRecebido:101}}),/conteúdo diferente/);
 assert.throws(()=>x.e.api.registrarRecebimento({...pedido(x,{ValorRecebido:1}),contaID:'ausente'}),/Vínculo/);
});
test('duas fichas não liquidam o mesmo saldo; revisão percebe edição manual e alteração da NF',()=>{
 const x=fixture(),velho=pedido(x,{ValorRecebido:200});credito(x,4900);
 assert.throws(()=>x.e.api.registrarRecebimento(velho),/mudou/);
 const manual=pedido(x,{ValorRecebido:1}),t=x.e.table('ContasReceber');t.aba.getRange(x.e.rows('ContasReceber')[0]._linha,t.cols.Observacoes).setValue('Intervenção');
 assert.throws(()=>x.e.api.registrarRecebimento(manual),/mudou/);
 const velho2=pedido(x,{ValorRecebido:1}),n=x.e.table('NotasFiscais');n.aba.getRange(2,n.cols.Observacoes).setValue('Nota mudou');
 assert.throws(()=>x.e.api.registrarRecebimento(velho2),/mudou/);
});
test('referência externa ativa confere duplicidade; estorno permite corrigir o mesmo identificador',()=>{
 const x=fixture(),r=credito(x,100,10,{ContaDestino:'Empresa',ReferenciaExterna:'abc-123'});
 assert.throws(()=>x.e.api.registrarRecebimento(pedido(x,{ValorRecebido:100,ContaDestino:' EMPRESA ',ReferenciaExterna:'ABC-123'})),/identificador já/);
 const p={...pedido(x),recebimentoID:r.RecebimentoID,motivo:'Valor digitado errado'};
 assert.equal(x.e.api.estornarRecebimento(p).estado,'CONCLUIDA');credito(x,90,0,{ContaDestino:'Empresa',ReferenciaExterna:'abc-123'});assert.equal(financeiro(x.e).contas[0].saldoCentavos,491000);
});
test('estorno integral copia data/valores, conserva original e não aceita segundo estorno',()=>{
 const x=fixture(),r=credito(x,2000,200);const antes=JSON.stringify(x.e.api.serializarLinha_('Recebimentos',r,x.e.ss));
 const p={...pedido(x),recebimentoID:r.RecebimentoID,motivo:'Correção de registro',ValorRecebido:1};assert.equal(x.e.api.estornarRecebimento(p).estado,'CONCLUIDA');
 const d=financeiro(x.e),s=x.e.rows('Recebimentos').find(r=>r.TipoMovimento==='ESTORNO');assert.equal(s.ValorRecebido,2000);assert.equal(s.RetencaoConfirmada,200);assert.equal(x.e.api.paraDataIso_(s.DataCredito),'2026-01-10');
 assert.equal(d.contas[0].saldoCentavos,500000);assert.equal(d.painel.creditosPeriodoCentavos,0);assert.equal(d.painel.retencoesPeriodoCentavos,0);
 assert.equal(JSON.stringify(x.e.api.serializarLinha_('Recebimentos',x.e.rows('Recebimentos')[0],x.e.ss)),antes);
 assert.throws(()=>x.e.api.estornarRecebimento({...pedido(x),recebimentoID:r.RecebimentoID,motivo:'De novo'}),/novamente/);
});
test('estorno precisa de motivo e original da mesma parcela; não estorna outro estorno',()=>{
 const x=fixture(),r=credito(x,100);
 assert.throws(()=>x.e.api.estornarRecebimento({...pedido(x),recebimentoID:r.RecebimentoID}),/motivo/);
 assert.equal(x.e.api.estornarRecebimento({...pedido(x),recebimentoID:r.RecebimentoID,motivo:'Correção'}).estado,'CONCLUIDA');
 const s=x.e.rows('Recebimentos').find(r=>r.TipoMovimento==='ESTORNO');assert.throws(()=>x.e.api.estornarRecebimento({...pedido(x),recebimentoID:s.RecebimentoID,motivo:'Errado'}),/novamente/);
});
test('falhas em conta, crédito e histórico retomam sem duplicar nem liberar novas escritas',()=>{
 for(const alvo of ['ContasReceber','Recebimentos','Historico']){
  const x=fixture(),p=pedido(x,{ValorRecebido:100}),historico=x.e.rows('Historico').length;let once=false;
  x.e.fail=(fase,t)=>{if(!once && fase==='after-write' && t===alvo){once=true;throw Error('Falha simulada');}};
  assert.equal(x.e.api.registrarRecebimento(p).estado,'PENDENTE_REVISAO');assert.equal(financeiro(x.e).painel,null);
  assert.throws(()=>x.e.api.registrarRecebimento({...p,operacaoID:crypto.randomUUID()}),/conferência/);
  const b=x.e.api.obterDados().boletos[0];assert.throws(()=>x.e.api.marcarComoPago(x.e.payInput(b)),/conferência/);
  x.e.fail=null;assert.equal(x.e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');assert.equal(x.e.api.registrarRecebimento(p).estado,'CONCLUIDA');assert.equal(x.e.rows('Recebimentos').length,1);assert.equal(x.e.rows('Historico').length,historico+1);assert.equal(financeiro(x.e).contas[0].saldoCentavos,490000);
 }
});
test('retomada financeira preserva edição externa e novo movimento inserido manualmente',()=>{
 const x=fixture(),p=pedido(x,{ValorRecebido:100});let once=false;x.e.fail=(fase,t)=>{if(!once&&fase==='before-write'&&t==='Recebimentos'){once=true;throw Error('Interrompido');}};
 assert.equal(x.e.api.registrarRecebimento(p).estado,'PENDENTE_REVISAO');x.e.fail=null;
 x.e.api.inserir_(x.e.table('Recebimentos'),{RecebimentoID:crypto.randomUUID(),ContaReceberID:x.id,TipoMovimento:'RECEBIMENTO',DataCredito:new Date('2026-01-11T15:00:00Z'),ValorRecebido:20});
 assert.equal(x.e.api.retomarOperacao(p.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(x.e.rows('Recebimentos').length,1);assert.equal(x.e.rows('Recebimentos')[0].ValorRecebido,20);
});
test('estorno interrompido é recuperável e mantém um único original/estorno',()=>{
 const x=fixture(),r=credito(x,100),p={...pedido(x),recebimentoID:r.RecebimentoID,motivo:'Correção'};let once=false;
 x.e.fail=(fase,t)=>{if(!once&&fase==='after-write'&&t==='Recebimentos'){once=true;throw Error('Resposta perdida');}};
 assert.equal(x.e.api.estornarRecebimento(p).estado,'PENDENTE_REVISAO');x.e.fail=null;assert.equal(x.e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');assert.equal(x.e.rows('Recebimentos').length,2);assert.equal(financeiro(x.e).contas[0].saldoCentavos,500000);
});
test('comprovante criado antes da falha é recuperado; arquivo diferente e crédito estornado são recusados',()=>{
 const x=fixture(),r=credito(x,100),p={...pedido(x),recebimentoID:r.RecebimentoID,arquivo:x.e.input().arquivo};let once=false;
 x.e.fail=fase=>{if(!once&&fase==='after-file'){once=true;throw Error('Resposta perdida');}};
 assert.equal(x.e.api.anexarComprovanteRecebimento(p).estado,'PENDENTE_REVISAO');x.e.fail=null;
 assert.throws(()=>x.e.api.reenviarArquivoOperacao({operacaoID:p.operacaoID,arquivo:{...p.arquivo,base64:Buffer.from('outro').toString('base64')}}),/difere/);
 assert.equal(x.e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');assert.equal(x.e.files.length,1);assert.match(x.e.rows('Recebimentos')[0].ComprovanteURL,/file0/);
 assert.equal(financeiro(x.e).contas[0].saldoCentavos,490000);
 assert.equal(x.e.api.estornarRecebimento({...pedido(x),recebimentoID:r.RecebimentoID,motivo:'Correção'}).estado,'CONCLUIDA');
 assert.throws(()=>x.e.api.anexarComprovanteRecebimento({...pedido(x),recebimentoID:r.RecebimentoID,arquivo:p.arquivo}),/estornado/);
});
test('anexo sem upload retoma pelo arquivo original e intervenção no saldo bloqueia o upload',()=>{
 const x=fixture(),r=credito(x,100),p={...pedido(x),recebimentoID:r.RecebimentoID,arquivo:x.e.input().arquivo};
 x.e.fail=fase=>{if(fase==='before-file')throw Error('Sem arquivo');};assert.equal(x.e.api.anexarComprovanteRecebimento(p).estado,'PENDENTE_REVISAO');x.e.fail=null;
 assert.equal(x.e.api.retomarOperacao(p.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(x.e.api.reenviarArquivoOperacao({operacaoID:p.operacaoID,arquivo:p.arquivo}).estado,'CONCLUIDA');assert.equal(x.e.files.length,1);
});
test('vencimento pode ficar sem previsão com motivo; cobrança grava histórico sem crédito/e-mail',()=>{
 const x=fixture();assert.throws(()=>x.e.api.ajustarVencimentoConta({...pedido(x),vencimento:''}),/motivo/);
 assert.equal(x.e.api.ajustarVencimentoConta({...pedido(x),vencimento:'',motivo:'Órgão não informou data'}).estado,'CONCLUIDA');
 const c=financeiro(x.e).contas[0];assert.equal(c.prazo,'SEM_PREVISAO');assert.equal(c.saldoCentavos,500000);
 assert.equal(x.e.api.registrarCobranca({...pedido(x),texto:'Contato com o financeiro; aguardando resposta.'}).estado,'CONCLUIDA');
 assert.equal(x.e.rows('Recebimentos').length,0);assert.match(financeiro(x.e).contas[0].historico[0].resumo,/Contato com o financeiro/);
});
test('prazo usa dias civis e distingue hoje, próximo, futuro, sem previsão e liquidado',()=>{
 const x=fixture(),a=x.e.api;assert.equal(a.prazoFinanceiro_('2026-10-07','2026-10-08',5,1),'VENCIDA');assert.equal(a.prazoFinanceiro_('2026-10-08','2026-10-08',5,1),'PROXIMA');assert.equal(a.prazoFinanceiro_('2026-10-13','2026-10-08',5,1),'PROXIMA');assert.equal(a.prazoFinanceiro_('2026-10-14','2026-10-08',5,1),'FUTURA');assert.equal(a.prazoFinanceiro_('','2026-10-08',5,1),'SEM_PREVISAO');assert.equal(a.prazoFinanceiro_('2026-01-01','2026-10-08',5,0),'LIQUIDADA');
});
test('visão geral não duplica compra/boletos e não presume desembolso de histórico pago',()=>{
 const x=fixture(),d=financeiro(x.e);assert.equal(d.painel.comprasCustoCentavos,300000);assert.equal(d.painel.aPagarCentavos,820198);assert.equal(d.painel.pagamentosDesconhecidos,1);assert.equal(d.painel.pagosPeriodoCentavos,0);
 const b=x.e.api.obterDados().boletos[0];assert.equal(x.e.api.marcarComoPago(x.e.payInput(b,{dataPagamento:'2026-01-10',valorPagoCentavos:350100})).estado,'CONCLUIDA');
 const d2=financeiro(x.e);assert.equal(d2.painel.pagosPeriodoCentavos,350100);assert.equal(d2.painel.comprasCustoCentavos,300000);assert.equal(d2.painel.aPagarCentavos,470099);
 const tb=x.e.table('Boletos');tb.aba.getRange(x.e.rows('Boletos')[0]._linha,tb.cols.Cancelado).setValue('SIM');assert.equal(financeiro(x.e).painel.pagosPeriodoCentavos,350100);
});
test('encerramento exige quantidade aceita, NF, parcelas e resultado completos; fornecedor fica separado',()=>{
 const x=fixture();assert.throws(()=>x.e.api.alterarEncerramentoVenda(fechamento(x)),/não pode encerrar/);entregar(x);credito(x,4800,200);
 const antes=financeiro(x.e).processos[0];assert.equal(antes.podeEncerrar,true);assert.equal(antes.comprasSemDocumentacao,1);
 assert.equal(x.e.api.alterarEncerramentoVenda(fechamento(x)).estado,'CONCLUIDA');const p=financeiro(x.e).processos[0];assert.ok(p.encerradaEm);assert.equal(p.fornecedorConferido,false);assert.equal(financeiro(x.e).painel.aPagarCentavos,820198);
 const r=x.e.rows('Recebimentos')[0];assert.throws(()=>x.e.api.estornarRecebimento({...pedido(x),recebimentoID:r.RecebimentoID,motivo:'Correção'}),/Venda encerrada/);
 const atual=x.e.api.obterFluxoOperacional().registros.Empenhos[0];assert.throws(()=>salvar(x.e,'Empenhos',{...atual.registro,Observacoes:'Editar'},atual.itens,[],atual),/Venda encerrada/);
 assert.equal(x.e.api.alterarEncerramentoVenda(fechamento(x,false)).estado,'CONCLUIDA');assert.equal(x.e.api.estornarRecebimento({...pedido(x),recebimentoID:r.RecebimentoID,motivo:'Correção após reabrir'}).estado,'CONCLUIDA');assert.equal(financeiro(x.e).contas[0].saldoCentavos,500000);
});
test('boletos do fornecedor podem ser pagos depois do encerramento e seguem na visão geral',()=>{
 const x=fixture(),cad=x.e.api.cadastrarBoleto(x.e.input(undefined,{compraID:x.compra.id,valorCentavos:300000}));assert.equal(cad.estado,'CONCLUIDA');entregar(x);credito(x,5000);
 assert.equal(x.e.api.alterarEncerramentoVenda(fechamento(x)).estado,'CONCLUIDA');assert.equal(financeiro(x.e).processos[0].fornecedorAbertoCentavos,300000);
 const b=x.e.api.obterDados().boletos.find(b=>b.id===cad.resultado.boletoID);assert.equal(x.e.api.marcarComoPago(x.e.payInput(b,{valorPagoCentavos:300000})).estado,'CONCLUIDA');
 assert.equal(financeiro(x.e).processos[0].fornecedorConferido,true);assert.ok(financeiro(x.e).processos[0].encerradaEm);
});
test('fechamento não usa snapshot antigo e falha de histórico retoma sem outro fechamento',()=>{
 const x=fixture();entregar(x);credito(x,5000);const velho=fechamento(x);
 x.e.api.registrarCobranca({...pedido(x),texto:'Conferência adicional'});assert.throws(()=>x.e.api.alterarEncerramentoVenda(velho),/processo mudou/);
 const p=fechamento(x);let once=false;x.e.fail=(fase,t)=>{if(!once&&fase==='after-write'&&t==='Historico'){once=true;throw Error('Falha de histórico');}};
 assert.equal(x.e.api.alterarEncerramentoVenda(p).estado,'PENDENTE_REVISAO');x.e.fail=null;assert.equal(x.e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');assert.equal(x.e.api.alterarEncerramentoVenda(p).estado,'CONCLUIDA');
 assert.equal(x.e.rows('Historico').filter(h=>h.Acao==='ENCERRAR_VENDA').length,1);
});
test('dados inconsistentes e recebimento órfão suspendem totais, sem zerar ou apagar saldo',()=>{
 const x=fixture();credito(x,100);
 const t=x.e.table('Recebimentos');t.aba.getRange(2,t.cols.ValorRecebido).setValue(6000);let d=financeiro(x.e);assert.equal(d.consolidados,false);assert.equal(d.painel,null);assert.match(d.contas[0].erro,/Liquidação/);
 t.aba.getRange(2,t.cols.ValorRecebido).setValue(100);x.e.api.inserir_(t,{RecebimentoID:crypto.randomUUID(),ContaReceberID:'orfao',TipoMovimento:'RECEBIMENTO',DataCredito:new Date('2026-01-10T15:00:00Z'),ValorRecebido:1});
 d=financeiro(x.e);assert.equal(d.painel,null);assert.ok(d.problemas.some(p=>p.includes('sem parcela')));
});
test('identidade e permissões são verificadas também em todos os endpoints financeiros',()=>{
 const x=fixture();x.e.identity='';
 for(const f of ['obterFinanceiro','registrarRecebimento','estornarRecebimento','ajustarVencimentoConta','registrarCobranca','anexarComprovanteRecebimento'])assert.throws(()=>x.e.api[f]({operacaoID:crypto.randomUUID()}),/Acesso não autorizado/);
 assert.throws(()=>x.e.api.alterarEncerramentoVenda({encerrar:true}),/Acesso não autorizado/);assert.equal(x.e.locked,false);
});
test('parcela cancelada ou pais inativos não recebem crédito; período invertido é recusado',()=>{
 const x=fixture(),t=x.e.table('ContasReceber');t.aba.getRange(2,t.cols.Cancelada).setValue('SIM');
 assert.throws(()=>x.e.api.registrarRecebimento(pedido(x,{ValorRecebido:1})),/não está ativo/);
 t.aba.getRange(2,t.cols.Cancelada).setValue('NÃO');const n=x.e.table('NotasFiscais');n.aba.getRange(2,n.cols.Situacao).setValue('RASCUNHO');
 const p=pedido(x,{ValorRecebido:1});p.revisao=x.e.api.revisaoContaFinanceira_(x.e.ss,x.e.api.dadosFluxo_(x.e.ss),x.id);
 assert.throws(()=>x.e.api.registrarRecebimento(p),/não está ativo/);
 assert.throws(()=>x.e.api.obterFinanceiro({inicio:'2026-02-01',fim:'2026-01-01'}),/início e o fim/);assert.equal(x.e.rows('Recebimentos').length,0);
});
test('estorno de outra parcela é recusado e saldo permanece em cada parcela',()=>{
 const x=fixture();let nf=x.e.api.obterFluxoOperacional().registros.NotasFiscais[0];
 nf=salvar(x.e,'NotasFiscais',nf.registro,nf.itens,[{Parcela:1,ValorBruto:2500,Vencimento:'2026-01-31'},{Parcela:2,ValorBruto:2500,Vencimento:'2026-02-28'}],nf);
 x.id=nf.parcelas.find(c=>c.Parcela===1 && c.Cancelada==='NÃO').ContaReceberID;const original=credito(x,100);
 x.id=nf.parcelas.find(c=>c.Parcela===2 && c.Cancelada==='NÃO').ContaReceberID;assert.throws(()=>x.e.api.estornarRecebimento({...pedido(x),recebimentoID:original.RecebimentoID,motivo:'Conta errada'}),/novamente/);
 assert.equal(financeiro(x.e).contas.find(c=>c.id===x.id).saldoCentavos,250000);
});
test('data do crédito e estorno permanece civil em base com outro fuso',()=>{
 const x=fixture({timezone:'Pacific/Kiritimati'}),r=credito(x,100);
 assert.equal(financeiro(x.e).contas[0].movimentos[0].DataCredito,'2026-01-10');assert.equal(x.e.api.estornarRecebimento({...pedido(x),recebimentoID:r.RecebimentoID,motivo:'Correção'}).estado,'CONCLUIDA');
 assert.equal(financeiro(x.e).contas[0].movimentos[1].DataCredito,'2026-01-10');assert.equal(financeiro(x.e).painel.creditosPeriodoCentavos,0);
});
test('fechamento exige fornecedor documentado à parte e dados positivos na origem',()=>{
 const x=fixture();entregar(x);credito(x,5000);
 const t=x.e.table('ItensLicitacao');t.aba.getRange(2,t.cols.QuantidadeGanha).setValue(0);
 const p=financeiro(x.e).processos[0];assert.equal(p.podeEncerrar,false);assert.ok(p.motivos.some(m=>m.includes('quantidade ou preço positivos')));
 assert.throws(()=>x.e.api.alterarEncerramentoVenda(fechamento(x)),/não pode encerrar/);
});
test('anexo financeiro guarda alteração externa antes de criar um arquivo na retomada',()=>{
 const x=fixture(),r=credito(x,100),p={...pedido(x),recebimentoID:r.RecebimentoID,arquivo:x.e.input().arquivo};
 x.e.fail=fase=>{if(fase==='before-file')throw Error('Interrompido');};assert.equal(x.e.api.anexarComprovanteRecebimento(p).estado,'PENDENTE_REVISAO');x.e.fail=null;
 const t=x.e.table('NotasFiscais');t.aba.getRange(2,t.cols.Observacoes).setValue('Alteração fora do pedido');
 assert.equal(x.e.api.retomarOperacao(p.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(x.e.files.length,0);
 const y=fixture(),r2=credito(y,100),p2={...pedido(y),recebimentoID:r2.RecebimentoID,arquivo:y.e.input().arquivo};
 y.e.fail=fase=>{if(fase==='before-file')throw Error('Interrompido');};assert.equal(y.e.api.anexarComprovanteRecebimento(p2).estado,'PENDENTE_REVISAO');y.e.fail=null;
 const rt=y.e.table('Recebimentos');rt.aba.getRange(2,rt.cols.ValorRecebido).setValue(200);assert.equal(y.e.api.retomarOperacao(p2.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(y.e.files.length,0);assert.equal(y.e.rows('Recebimentos')[0].ValorRecebido,200);
});
test('ganho ainda sem empenho é aviso; encerramento considera demanda efetivamente empenhada',()=>{
 const x=fixture();salvar(x.e,'Licitacoes',x.l.registro,[{...x.l.itens[0],QuantidadePrevista:3,QuantidadeGanha:3}],[],x.l);entregar(x);credito(x,5000);
 const p=financeiro(x.e).processos[0];assert.equal(p.podeEncerrar,true);assert.ok(p.avisos.some(a=>a.includes('1 unidade')));
 assert.equal(x.e.api.alterarEncerramentoVenda(fechamento(x)).estado,'CONCLUIDA');assert.ok(financeiro(x.e).processos[0].encerradaEm);
});
