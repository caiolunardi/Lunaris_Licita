/** Auditoria: boletos gerais em serviços sintéticos; preservação, cálculos e recuperação reais do backend. */
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {ambiente}=require('./servicos-simulados.cjs');
/** Intenção explícita de conta geral, sem inventar fornecedor/compra. */
function diverso(e,extra={}){return e.input(undefined,{fornecedor:'',fornecedorID:'',compraID:'',tipoBoleto:'DIVERSO',beneficiario:'Enel',categoriaDespesa:'ENERGIA',descricaoBoleto:'Energia da loja — outubro',valorCentavos:30000,...extra});}
/** Localiza o cadastro por ID, inclusive depois de ordenar a base. */
function dto(e,id){return e.api.obterDados().boletos.find(b=>b.id===id);}
/** Falha uma única vez no efeito indicado; a função devolvida permite recuperação do pedido persistido. */
function falharUmaVez(e,predicate){let fired=false;e.fail=(...args)=>{if(!fired&&predicate(...args)){fired=true;throw Error('Falha sintética');}};return ()=>{e.fail=null;};}
/** Converte uma base de testes preparada em snapshot físico do esquema 2, com somente A:S em Boletos. */
function base2(e){const b=e.ss.getSheetByName('Boletos');b.cells=b.cells.map(r=>r.slice(0,19));e.api.configDefinir_(e.table('Configuracoes'),'VersaoEsquema','2');return b;}

test('esquema 4 conserva classificação T:W e acrescenta X:Y; 20 tabelas e 338 campos',()=>{
 const e=ambiente();e.prepare();const schema=e.run('ESQUEMA');assert.equal(schema.length,20);assert.equal(schema.reduce((s,d)=>s+d.campos.length,0),338);
 assert.deepEqual(Array.from(e.table('Boletos').campos.slice(19,23)),['TipoBoleto','CategoriaDespesa','Beneficiario','DescricaoBoleto']);
 assert.deepEqual(e.ss.getSheetByName('Boletos').cells[0].slice(0,6),['Fornecedor','Valor','Vencimento','Pago','Arquivo','Pago em']);
});
test('migração real de 2 para 4 preserva A:S, pagamentos, IDs e lacunas; repetição não altera',()=>{
 const e=ambiente();e.prepare();const b=base2(e),antes=JSON.stringify(b.cells),fornecedores=JSON.stringify(e.rows('Fornecedores'));
 assert.equal(e.prepare().pronta,true);assert.equal(JSON.stringify(b.cells.map(r=>r.slice(0,19))),antes);assert.equal(JSON.stringify(e.rows('Fornecedores')),fornecedores);
 const rows=e.rows('Boletos').filter(e.api.registroBoleto_);assert.ok(rows.every(r=>r.TipoBoleto==='FORNECEDOR'));assert.equal(b.cells[4].length,0);
 const depois=JSON.stringify(b.cells);e.prepare();assert.equal(JSON.stringify(b.cells),depois);assert.equal(e.api.configLer_(e.table('Configuracoes'),'VersaoEsquema'),'4');
});
test('interrupção na classificação é retomada sem regenerar IDs ou tocar A:F',()=>{
 const e=ambiente();e.prepare();const b=base2(e),legado=JSON.stringify(b.cells.map(r=>r.slice(0,6))),ids=b.cells.filter(r=>r[6]).map(r=>r[6]);
 const continuar=falharUmaVez(e,(p,n,r,c)=>p==='after-write'&&n==='Boletos'&&r===2&&c===7);
 assert.equal(e.api.prepararBase().pronta,false);continuar();assert.equal(e.prepare().pronta,true);assert.equal(JSON.stringify(b.cells.map(r=>r.slice(0,6))),legado);assert.deepEqual(b.cells.filter(r=>r[6]).map(r=>r[6]),ids);
});
test('pedido pendente bloqueia migração antes de cabeçalhos ou classificação',()=>{
 const e=ambiente();e.prepare();const d=e.input(),continuar=falharUmaVez(e,p=>p==='after-file');assert.equal(e.api.cadastrarBoleto(d).estado,'PENDENTE_REVISAO');continuar();
 const b=base2(e),antes=JSON.stringify(b.cells),writes=e.writes;const res=e.api.prepararBase();
 assert.equal(res.estado,'PRECISA_REVISAO');assert.match(res.conflitos.join(' '),/pedido pendente/i);assert.equal(e.writes,writes);assert.equal(JSON.stringify(b.cells),antes);assert.equal(b.cells[0].length,19);
});
test('coluna T ocupada ou sem título com dados é preservada e bloqueia preparação',()=>{
 for(const titulo of ['Anotações manuais','']){const e=ambiente();e.prepare();const b=base2(e);b.cells[0][19]=titulo;b.cells[1][19]='Preserve';const writes=e.writes;
  assert.equal(e.api.prepararBase().estado,'PRECISA_REVISAO');assert.equal(e.writes,writes);assert.equal(b.cells[1][19],'Preserve');}
});
test('Enel, internet e aluguel coexistem sem criar fornecedor ou vínculo de compra',()=>{
 const e=ambiente();e.prepare();const fornecedores=JSON.stringify(e.rows('Fornecedores'));
 for(const [categoria,beneficiario] of [['ENERGIA','Enel'],['INTERNET','Operadora sintética'],['ALUGUEL','Proprietário sintético']]){
  const res=e.api.cadastrarBoleto(diverso(e,{categoriaDespesa:categoria,beneficiario}));assert.equal(res.estado,'CONCLUIDA');const b=dto(e,res.resultado.boletoID);
  assert.equal(b.favorecido,beneficiario);assert.equal(b.tipoBoleto,'DIVERSO');assert.equal(b.compraID,'');assert.equal(b.fornecedorID,'');assert.equal(b.fornecedor,'');assert.ok(b.categoriaRotulo);assert.equal(b.descricaoBoleto,'Energia da loja — outubro');
 }
 assert.equal(e.files.length,3);assert.equal(JSON.stringify(e.rows('Fornecedores')),fornecedores);
});
test('tipos/categorias inválidos, beneficiário ausente e vínculos em conta geral são recusados sem efeitos',()=>{
 const e=ambiente();e.prepare();
 for(const bad of [{tipoBoleto:'UNKNOWN'},{categoriaDespesa:'__proto__'},{categoriaDespesa:''},{beneficiario:''},{beneficiario:'x'.repeat(121)},{fornecedor:'Fornecedor'},{fornecedorID:'id-falso'},{compraID:'compra-falsa'},{descricaoBoleto:'x'.repeat(501)}]){
  const writes=e.writes;assert.throws(()=>e.api.cadastrarBoleto(diverso(e,bad)));assert.equal(e.writes,writes);assert.equal(e.files.length,0);assert.equal(e.rows('Operacoes').length,0);
 }
});
test('fornecedor continua usando ID e pode ter descrição sem campos de outra conta',()=>{
 const e=ambiente();e.prepare();const res=e.api.cadastrarBoleto(e.input(undefined,{tipoBoleto:'FORNECEDOR',descricaoBoleto:'Compra sintética'}));
 const b=dto(e,res.resultado.boletoID);assert.equal(b.tipoBoleto,'FORNECEDOR');assert.equal(b.favorecido,'Friopeças');assert.equal(b.descricaoBoleto,'Compra sintética');assert.equal(b.categoriaDespesa,'');assert.equal(b.beneficiario,'');
 assert.throws(()=>e.api.cadastrarBoleto(e.input(undefined,{tipoBoleto:'FORNECEDOR',categoriaDespesa:'ENERGIA'})),/não usa/);
});
test('hash de intenção sem campos novos é compatível com o contrato anterior',()=>{
 const e=ambiente();e.prepare();const d=e.input(),a=e.api.validarArquivo_(d.arquivo),pedido={compraID:'',fornecedorID:d.fornecedorID,fornecedor:d.fornecedor,valorCentavos:d.valorCentavos,vencimento:d.vencimento,arquivo:{sha256:a.sha256,tamanho:a.tamanho,mimeType:a.mimeType,nomeOriginal:a.nomeOriginal}};
 assert.equal(e.api.validarCadastro_(d).hash,crypto.createHash('sha256').update(JSON.stringify(pedido)).digest('hex'));
});
test('repetição de outra conta não duplica arquivo/histórico; mesmo ID com dados diferentes é conflito',()=>{
 const e=ambiente();e.prepare();const d=diverso(e),r=e.api.cadastrarBoleto(d);assert.equal(e.api.cadastrarBoleto(d).estado,'CONCLUIDA');
 assert.equal(e.files.length,1);assert.equal(e.rows('Historico').length,1);assert.equal(e.rows('Boletos').filter(b=>b.BoletoID===r.resultado.boletoID).length,1);
 assert.throws(()=>e.api.cadastrarBoleto({...d,beneficiario:'Outro beneficiário'}),/conteúdo|conteudo|pedido/i);
});
test('recuperação depois do upload ou da linha reaproveita documento sem criar fornecedor',()=>{
 for(const stage of ['arquivo','linha','historico']){
  const e=ambiente();e.prepare();const original=e.rows('Fornecedores').length,d=diverso(e);
  const continuar=falharUmaVez(e,(p,n,r,c)=>stage==='arquivo'?p==='after-file':p==='after-write'&&n===(stage==='linha'?'Boletos':'Historico')&&c===1&&r>1);
  assert.equal(e.api.cadastrarBoleto(d).estado,'PENDENTE_REVISAO');continuar();assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'CONCLUIDA');
  assert.equal(e.files.length,1);assert.equal(e.rows('Historico').length,1);assert.equal(e.rows('Fornecedores').length,original);assert.equal(e.rows('Boletos').filter(b=>b.TipoBoleto==='DIVERSO').length,1);
 }
});
test('retomada preserva classificação alterada externamente e mantém o pedido pendente',()=>{
 const e=ambiente();e.prepare();const d=diverso(e),continuar=falharUmaVez(e,(p,n,r,c)=>p==='after-write'&&n==='Boletos'&&c===1&&r>1);
 e.api.cadastrarBoleto(d);continuar();const t=e.table('Boletos'),r=e.rows('Boletos').find(b=>b.TipoBoleto==='DIVERSO');e.api.atualizarCampos_(t,r._linha,{Beneficiario:'Mudança externa'});
 const res=e.api.retomarOperacao(d.operacaoID);assert.equal(res.estado,'PENDENTE_REVISAO');assert.match(res.erro,/Classificação/);assert.equal(e.rows('Boletos').find(b=>b.BoletoID===r.BoletoID).Beneficiario,'Mudança externa');assert.equal(e.rows('Historico').length,0);
});
test('pagamento e desfazer de conta geral conservam categoria, beneficiário, anexo e nominal',()=>{
 const e=ambiente();e.prepare();const res=e.api.cadastrarBoleto(diverso(e)),id=res.resultado.boletoID,original=dto(e,id);
 assert.equal(e.api.marcarComoPago(e.payInput(original,{valorPagoCentavos:30500})).estado,'CONCLUIDA');let b=dto(e,id);assert.equal(b.valor,300);assert.equal(b.valorPago,305);assert.equal(b.pago,true);
 assert.equal(e.api.desfazerPagamento(e.payInput(b)).estado,'CONCLUIDA');b=dto(e,id);assert.equal(b.pago,false);assert.equal(b.valorPago,null);assert.equal(b.arquivo,original.arquivo);assert.equal(b.beneficiario,'Enel');assert.equal(b.categoriaDespesa,'ENERGIA');
});
test('versão/revisão recusa pagamento sobre descrição ou beneficiário alterados',()=>{
 const e=ambiente();e.prepare();const id=e.api.cadastrarBoleto(diverso(e)).resultado.boletoID,b=dto(e,id),r=e.rows('Boletos').find(r=>r.BoletoID===id);
 e.api.atualizarCampos_(e.table('Boletos'),r._linha,{DescricaoBoleto:'Descrição revista'});
 assert.throws(()=>e.api.marcarComoPago(e.payInput(b)),/mudou/);assert.equal(dto(e,id).pago,false);
});
test('pagamento parcial interrompido não sobrescreve beneficiário alterado fora do pedido',()=>{
 const e=ambiente();e.prepare();const id=e.api.cadastrarBoleto(diverso(e)).resultado.boletoID,b=dto(e,id),r=e.rows('Boletos').find(r=>r.BoletoID===id),d=e.payInput(b,{valorPagoCentavos:30000});
 const continuar=falharUmaVez(e,(p,n,linha,c)=>p==='after-write'&&n==='Boletos'&&linha===r._linha&&c===4);
 assert.equal(e.api.marcarComoPago(d).estado,'PENDENTE_REVISAO');continuar();e.api.atualizarCampos_(e.table('Boletos'),r._linha,{Beneficiario:'Nome externo'});
 assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(dto(e,id).beneficiario,'Nome externo');
});
test('API impede vincular outra conta à compra, mesmo com referência válida da ficha',()=>{
 const e=ambiente();e.prepare();const id=e.api.cadastrarBoleto(diverso(e)).resultado.boletoID,b=dto(e,id);
 for(const compraID of ['compra-falsa',''])assert.throws(()=>e.api.vincularBoletoCompra({operacaoID:crypto.randomUUID(),boletoID:id,versao:b.versao,revisao:b.revisao,compraID}),/Outra conta/);
 assert.equal(dto(e,id).compraID,'');
});
test('visão geral discrimina todos/fornecedor/diverso e pagamentos efetivos sem duplicar custo',()=>{
 const e=ambiente();e.prepare();const id=e.api.cadastrarBoleto(diverso(e,{vencimento:'2026-10-01'})).resultado.boletoID;
 let d=e.api.obterFinanceiro({inicio:'2026-10-01',fim:'2026-10-31'});assert.equal(d.consolidados,true);assert.equal(d.painel.aPagarCentavos,d.painel.aPagarFornecedoresCentavos+30000);assert.equal(d.painel.aPagarDiversosCentavos,30000);assert.equal(d.painel.comprasCustoCentavos,0);
 assert.ok(d.alertas.some(a=>a.boletoID===id&&a.titulo.includes('Enel')&&a.titulo.includes('Energia')));
 e.api.marcarComoPago(e.payInput(dto(e,id),{valorPagoCentavos:30500}));d=e.api.obterFinanceiro({inicio:'2026-10-01',fim:'2026-10-31'});
 assert.equal(d.painel.aPagarDiversosCentavos,0);assert.equal(d.painel.pagosDiversosPeriodoCentavos,30500);assert.equal(d.painel.pagosPeriodoCentavos,d.painel.pagosFornecedoresPeriodoCentavos+30500);assert.equal(d.painel.comprasCustoCentavos,0);
});
test('conta geral fica fora das fontes comerciais de um processo',()=>{
 const e=ambiente();e.prepare();e.api.inserir_(e.table('Licitacoes'),{LicitacaoID:'lic-sintetica'});e.api.inserir_(e.table('Empenhos'),{EmpenhoID:'emp-sintetico',LicitacaoID:'lic-sintetica'});e.api.inserir_(e.table('Compras'),{CompraID:'compra-sintetica',EmpenhoID:'emp-sintetico'});
 e.api.cadastrarBoleto(diverso(e));const s=e.api.fontesProcessoFinanceiro_(e.api.dadosFluxo_(e.ss),'lic-sintetica');assert.equal(s.Boletos.length,0);assert.equal(s.Compras.length,1);
});
test('classificação inválida existente suspende consolidação e bloqueia preparação sem efeitos',()=>{
 const e=ambiente();e.prepare();const t=e.table('Boletos'),r=e.rows('Boletos')[0];e.api.atualizarCampos_(t,r._linha,{TipoBoleto:'TIPO_INVALIDO'});const writes=e.writes;
 const d=e.api.obterFinanceiro({inicio:'2026-10-01',fim:'2026-10-31'});assert.equal(d.consolidados,false);assert.equal(d.painel,null);assert.match(d.problemas.join(' '),/Tipo de boleto/);
 assert.equal(e.api.prepararBase().estado,'PRECISA_REVISAO');assert.equal(e.writes,writes);
});
test('nomes e descrições de outra conta são gravados como texto literal, inclusive prefixo de fórmula',()=>{
 const e=ambiente();e.prepare();const res=e.api.cadastrarBoleto(diverso(e,{beneficiario:'=IMPORTXML("https://example.com")',descricaoBoleto:"'Descrição literal"})),r=e.rows('Boletos').find(b=>b.BoletoID===res.resultado.boletoID);
 assert.equal(r.Beneficiario,'=IMPORTXML("https://example.com")');assert.equal(r.DescricaoBoleto,"'Descrição literal");assert.equal(e.table('Boletos').aba.getRange(r._linha,e.table('Boletos').cols.Beneficiario).getFormulas()[0][0],'');
});
