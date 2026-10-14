/** Auditoria: upload/Drive em memória com pais/bytes/revisões reais do backend; sem envio de documentos operacionais. */
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {ambiente}=require('./servicos-simulados.cjs');
/** Arquivo sintético aceito pela política comum, com bytes diferentes para testar substituição. */
function arquivo(texto='comprovante'){return {nome:'comprovante.pdf',mimeType:'application/pdf',base64:Buffer.from('%PDF-1.4 '+texto).toString('base64')};}
/** Consulta DTO por identidade depois de ordenar/alterar a base. */
function dto(e,id){return e.api.obterDados().boletos.find(b=>b.id===id);}
/** Pedido de anexo com versão/revisão da ficha, sem qualquer dado de quitação. */
function anexo(e,b,extra={}){return {operacaoID:crypto.randomUUID(),boletoID:b.id,versao:b.versao,revisao:b.revisao,arquivo:arquivo(),...extra};}
/** Falha uma vez no efeito escolhido; retomada conserva o mesmo diário. */
function falhar(e,fn){let fired=false;e.fail=(...a)=>{if(!fired&&fn(...a)){fired=true;throw Error('Falha sintética');}};return ()=>{e.fail=null;};}
/** Cria fornecedor/conta geral na pasta de upload para os testes de anexos novos. */
function novo(e,tipo='FORNECEDOR'){return e.api.cadastrarBoleto(e.input(undefined,{tipoBoleto:tipo,...(tipo==='DIVERSO'?{fornecedor:'',fornecedorID:'',beneficiario:'Enel',categoriaDespesa:'ENERGIA'}:{})})).resultado.boletoID;}
test('link usa ComprovantePagamentoURL já existente: esquema 3, coluna L, sem nova tabela',()=>{
 const e=ambiente();e.prepare();assert.equal(e.run('ESQUEMA').length,19);assert.equal(e.table('Boletos').cols.ComprovantePagamentoURL,12);assert.equal(e.run('CONFIG.ESQUEMA_VERSAO'),'3');
});
test('anexo de fornecedor/outra conta fica junto do boleto e contém seu ID definitivo',()=>{
 for(const tipo of ['FORNECEDOR','DIVERSO']){
  const e=ambiente();e.prepare();const id=novo(e,tipo),b=dto(e,id),p=anexo(e,b),r=e.api.anexarComprovanteBoleto(p);
  assert.equal(r.estado,'CONCLUIDA');const prova=e.files[1];assert.equal(prova.parentID,e.files[0].parentID);assert.match(prova.name,/Comprovante/);assert.ok(prova.name.includes(id));assert.ok(prova.name.includes(p.operacaoID));assert.equal(dto(e,id).comprovante,prova.getUrl());assert.equal(dto(e,id).arquivo,b.arquivo);assert.equal(dto(e,id).pago,false);assert.equal(dto(e,id).valor,b.valor);
 }
});
test('boleto legado movido para outra pasta recebe comprovante naquela pasta, sem fallback',()=>{
 const e=ambiente();e.prepare();const b=e.api.obterDados().boletos[0],original=e.legacyFiles.find(f=>b.arquivo.includes(f.id));original.parentID='pasta-reorganizada';
 assert.equal(e.api.anexarComprovanteBoleto(anexo(e,b)).estado,'CONCLUIDA');assert.equal(e.files[0].parentID,'pasta-reorganizada');assert.equal(original.parentID,'pasta-reorganizada');assert.equal(dto(e,b.id).arquivo,b.arquivo);
});
test('boleto já pago aceita anexo sem mudar valor/data/quitação ou totais',()=>{
 const e=ambiente();e.prepare();const b=e.api.obterDados().boletos.find(b=>b.pago),before=JSON.stringify(e.api.obterFinanceiro().painel);
 assert.equal(e.api.anexarComprovanteBoleto(anexo(e,b)).estado,'CONCLUIDA');const after=dto(e,b.id);assert.equal(after.pago,b.pago);assert.equal(after.pagoEm,b.pagoEm);assert.equal(after.valorPago,b.valorPago);assert.equal(JSON.stringify(e.api.obterFinanceiro().painel),before);
});
test('boletos iguais recebem arquivos/links distintos mesmo após reordenar linhas',()=>{
 const e=ambiente();e.prepare();const bs=e.api.obterDados().boletos.filter(b=>b.fornecedor==='Friopeças');assert.equal(bs.length,2);
 e.ss.getSheetByName('Boletos').cells.splice(1,2,...e.ss.getSheetByName('Boletos').cells.slice(1,3).reverse());
 for(const b of bs)e.api.anexarComprovanteBoleto(anexo(e,b));
 assert.notEqual(dto(e,bs[0].id).comprovante,dto(e,bs[1].id).comprovante);for(const b of bs)assert.ok(e.files.some(f=>f.name.includes(b.id)&&f.getUrl()===dto(e,b.id).comprovante));
});
test('pagamento com upload é um pedido único e registra link/valor efetivos; sem anexo preserva prova',()=>{
 const e=ambiente();e.prepare();const id=novo(e,'DIVERSO'),b=dto(e,id),p=e.payInput(b,{arquivoComprovante:arquivo(),valorPagoCentavos:123500});
 assert.equal(e.api.marcarComoPago(p).estado,'CONCLUIDA');assert.equal(dto(e,id).pago,true);assert.equal(dto(e,id).valorPago,1235);assert.equal(dto(e,id).comprovante,e.files[1].getUrl());
 const link=dto(e,id).comprovante;e.api.desfazerPagamento(e.payInput(dto(e,id)));assert.equal(dto(e,id).pago,false);assert.equal(dto(e,id).comprovante,link);assert.equal(e.files.length,2);
 e.api.marcarComoPago(e.payInput(dto(e,id)));assert.equal(dto(e,id).comprovante,link);
 assert.equal(e.rows('Historico').filter(h=>h.Acao==='PAGAR_BOLETO').length,2);
});
test('substituição é explícita, mantém arquivo anterior e histórico antes/depois',()=>{
 const e=ambiente();e.prepare();const id=novo(e),b=dto(e,id);e.api.anexarComprovanteBoleto(anexo(e,b));const old=dto(e,id).comprovante,atual=dto(e,id);
 const writes=e.writes;assert.throws(()=>e.api.anexarComprovanteBoleto(anexo(e,atual)),/substituição/);assert.equal(e.writes,writes);
 assert.equal(e.api.anexarComprovanteBoleto(anexo(e,atual,{substituir:true,arquivo:arquivo('novo')})).estado,'CONCLUIDA');assert.notEqual(dto(e,id).comprovante,old);assert.equal(e.files.length,3);assert.ok(e.files.some(f=>f.getUrl()===old&&!f.trashed));
 const h=JSON.parse(e.rows('Historico').at(-1).AlteracoesJSON);assert.equal(h.antes.ComprovantePagamentoURL,old);assert.equal(h.depois.ComprovantePagamentoURL,dto(e,id).comprovante);
});
test('hash/pedido repetido não duplica; outro conteúdo/dono com mesmo ID é recusado',()=>{
 const e=ambiente();e.prepare();const b=e.api.obterDados().boletos[0],p=anexo(e,b);e.api.anexarComprovanteBoleto(p);const writes=e.writes;
 assert.equal(e.api.anexarComprovanteBoleto(p).estado,'CONCLUIDA');assert.equal(e.writes,writes);assert.equal(e.files.length,1);
 assert.throws(()=>e.api.anexarComprovanteBoleto({...p,arquivo:arquivo('diferente')}),/conteúdo|pedido/);
 e.identity='outro@example.com';e.effective=e.identity;assert.throws(()=>e.api.retomarOperacao(p.operacaoID),/operador/);
});
test('falhas antes/depois do upload, link, versão e histórico retomam um único anexo',()=>{
 for(const stage of ['before-file','after-file','link','versao','historico']){
  const e=ambiente();e.prepare();const b=e.api.obterDados().boletos[0],r=e.rows('Boletos')[0],p=anexo(e,b);
  const seguir=falhar(e,(point,tab,row,col)=>stage.endsWith('file')?point===stage:point==='after-write'&&(stage==='historico'?tab==='Historico':tab==='Boletos'&&row===r._linha&&col===e.table('Boletos').cols[stage==='link'?'ComprovantePagamentoURL':'Versao']));
  assert.equal(e.api.anexarComprovanteBoleto(p).estado,'PENDENTE_REVISAO');seguir();
  const res=stage==='before-file'?e.api.reenviarArquivoOperacao({operacaoID:p.operacaoID,arquivo:p.arquivo}):e.api.retomarOperacao(p.operacaoID);
  assert.equal(res.estado,'CONCLUIDA');assert.equal(e.files.length,1);assert.equal(dto(e,b.id).versao,b.versao+1);assert.equal(e.rows('Historico').length,1);
 }
});
test('falha no upload durante pagamento não baixa título; reenvio só aceita os mesmos bytes',()=>{
 const e=ambiente();e.prepare();const b=e.api.obterDados().boletos[0],p=e.payInput(b,{arquivoComprovante:arquivo()}),seguir=falhar(e,point=>point==='before-file');
 assert.equal(e.api.marcarComoPago(p).estado,'PENDENTE_REVISAO');assert.equal(dto(e,b.id).pago,false);seguir();
 assert.throws(()=>e.api.reenviarArquivoOperacao({operacaoID:p.operacaoID,arquivo:arquivo('outro')}),/difere/);
 assert.equal(e.api.reenviarArquivoOperacao({operacaoID:p.operacaoID,arquivo:p.arquivoComprovante}).estado,'CONCLUIDA');assert.equal(dto(e,b.id).pago,true);assert.equal(e.files.length,1);
});
test('pagamento interrompido depois da célula Pago retoma com comprovante único',()=>{
 const e=ambiente();e.prepare();const b=e.api.obterDados().boletos[0],p=e.payInput(b,{arquivoComprovante:arquivo()}),seguir=falhar(e,(point,tab,row,col)=>point==='after-write'&&tab==='Boletos'&&col===4);
 assert.equal(e.api.marcarComoPago(p).estado,'PENDENTE_REVISAO');seguir();assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');assert.equal(e.files.length,1);assert.equal(dto(e,b.id).comprovante,e.files[0].getUrl());assert.equal(e.rows('Historico').length,1);
});
test('alteração externa no link/valor/notas após falha é preservada e bloqueia retomada',()=>{
 for(const c of ['ComprovantePagamentoURL','Valor','Observacoes']){
  const e=ambiente();e.prepare();const b=e.api.obterDados().boletos[0],r=e.rows('Boletos')[0],p=anexo(e,b),seguir=falhar(e,point=>point==='after-file');
  e.api.anexarComprovanteBoleto(p);seguir();const value=c==='Valor'?999:c==='ComprovantePagamentoURL'?'https://example.com/manual':'Manual';
  e.api.atualizarCampos_(e.table('Boletos'),r._linha,{[c]:value});assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(e.rows('Boletos')[0][c],value);assert.equal(e.files.length,1);
 }
});
test('arquivo recuperado alterado/duplicado é preservado e não atualiza link',()=>{
 for(const duplicate of [false,true]){
  const e=ambiente();e.prepare();const b=e.api.obterDados().boletos[0],p=anexo(e,b),seguir=falhar(e,point=>point==='after-file');
  e.api.anexarComprovanteBoleto(p);seguir();if(duplicate)e.files.push({...e.files[0]});else e.files[0].bytes=[1,2,3];
  assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(dto(e,b.id).comprovante,'');
 }
});
test('pasta do boleto ou comprovante conhecido movido durante pendência não cria cópia em outro local',()=>{
 for(const alvo of ['boleto','comprovante']){
  const e=ambiente();e.prepare();const b=e.api.obterDados().boletos[0],p=anexo(e,b),seguir=falhar(e,(point,tab,row,col,values)=>point==='after-write'&&tab==='Operacoes'&&col===e.table('Operacoes').cols.PlanoJSON&&String(values[0][0]).includes('comprovanteArquivoID'));
  assert.equal(e.api.anexarComprovanteBoleto(p).estado,'PENDENTE_REVISAO');seguir();
  (alvo==='boleto'?e.legacyFiles[0]:e.files[0]).parentID='pasta-movida';assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(e.files.length,1);assert.equal(dto(e,b.id).comprovante,'');
 }
});
test('URLs antigas open/uc/resourcekey resolvem a pasta; hosts externos e pastas ambíguas não',()=>{
 for(const url of ['https://drive.google.com/open?id=antigo1','https://drive.google.com/uc?export=download&id=antigo1','https://drive.google.com/file/d/antigo1/view?resourcekey=0-chave']){
  const e=ambiente();e.prepare();const r=e.rows('Boletos')[0];e.api.atualizarCampos_(e.table('Boletos'),r._linha,{Arquivo:url});if(url.includes('resourcekey'))e.legacyFiles[0].requiredResourceKey='0-chave';
  assert.equal(e.api.anexarComprovanteBoleto(anexo(e,dto(e,r.BoletoID))).estado,'CONCLUIDA');
 }
 for(const modo of ['externo','sem-pai','dois-pais','lixeira','sem-acesso']){
  const e=ambiente();e.prepare();const r=e.rows('Boletos')[0];
  if(modo==='externo')e.api.atualizarCampos_(e.table('Boletos'),r._linha,{Arquivo:'https://example.com/drive.google.com/file/d/antigo1'});
  if(modo==='sem-pai')e.legacyFiles[0].parents=[];if(modo==='dois-pais')e.legacyFiles[0].parents=['a','b'];if(modo==='lixeira')e.legacyFiles[0].trashed=true;if(modo==='sem-acesso')e.fileAccessError=true;
  const writes=e.writes;assert.throws(()=>e.api.anexarComprovanteBoleto(anexo(e,dto(e,r.BoletoID))));assert.equal(e.writes,writes);assert.equal(e.files.length,0);
 }
});
test('entrada/tamanho/permissão/revisão/cancelamento inválidos não fazem upload ou diário',()=>{
 const denied=ambiente({identity:''});assert.throws(()=>denied.api.anexarComprovanteBoleto({}),/Acesso/);assert.equal(denied.files.length,0);
 const e=ambiente();e.prepare();const b=e.api.obterDados().boletos[0];
 for(const extra of [{arquivo:{...arquivo(),mimeType:'application/xml'}},{arquivo:{...arquivo(),base64:''}},{arquivo:{...arquivo(),base64:Buffer.alloc(10*1024*1024+1).toString('base64')}},{revisao:'velha'},{versao:0},{boletoID:'inexistente'}]){
  const writes=e.writes;assert.throws(()=>e.api.anexarComprovanteBoleto(anexo(e,b,extra)));assert.equal(e.writes,writes);assert.equal(e.files.length,0);
 }
 const r=e.rows('Boletos')[0];e.api.atualizarCampos_(e.table('Boletos'),r._linha,{Cancelado:'SIM'});assert.throws(()=>e.api.anexarComprovanteBoleto(anexo(e,dto(e,b.id))),/cancelado/);assert.equal(e.files.length,0);
});
test('arquivo e link simultâneos, ou anexo de pagamento sobre comprovante existente, são recusados',()=>{
 const e=ambiente();e.prepare();const b=e.api.obterDados().boletos[0];assert.throws(()=>e.api.marcarComoPago(e.payInput(b,{arquivoComprovante:arquivo(),comprovanteURL:'https://example.com/prova'})),/dois/);
 e.api.anexarComprovanteBoleto(anexo(e,b));const atual=dto(e,b.id),writes=e.writes;assert.throws(()=>e.api.marcarComoPago(e.payInput(atual,{arquivoComprovante:arquivo()})),/Substituir/);assert.equal(e.writes,writes);assert.equal(dto(e,b.id).pago,false);
});

test('reordenação durante upload relocaliza por ID; intervenção comercial durante envio não é sobrescrita',()=>{
 for(const pagamento of [false,true])for(const mudanca of ['ordem','valor']){
  const e=ambiente();e.prepare();const b=e.api.obterDados().boletos[0],p=pagamento?e.payInput(b,{arquivoComprovante:arquivo()}):anexo(e,b);let mudou=false;
  e.fail=(point)=>{if(!mudou&&point==='after-file'){mudou=true;if(mudanca==='ordem'){const a=e.ss.getSheetByName('Boletos');a.cells.splice(1,2,...a.cells.slice(1,3).reverse());}else{const r=e.rows('Boletos').find(r=>r.BoletoID===b.id);e.api.atualizarCampos_(e.table('Boletos'),r._linha,{Valor:999});}}};
  const res=pagamento?e.api.marcarComoPago(p):e.api.anexarComprovanteBoleto(p);e.fail=null;
  if(mudanca==='ordem'){assert.equal(res.estado,'CONCLUIDA');assert.equal(dto(e,b.id).comprovante,e.files[0].getUrl());assert.equal(e.api.obterDados().boletos.find(x=>x.id!==b.id&&x.fornecedor===b.fornecedor).comprovante,'');}
  else {assert.equal(res.estado,'PENDENTE_REVISAO');assert.equal(dto(e,b.id).valor,999);assert.equal(dto(e,b.id).comprovante,'');assert.equal(dto(e,b.id).pago,false);}
 }
});

test('movimento do boleto/comprovante logo após criar o arquivo impede vínculo fora da pasta correta',()=>{
 for(const alvo of ['boleto','comprovante']){
  const e=ambiente();e.prepare();const b=e.api.obterDados().boletos[0],p=anexo(e,b);let moveu=false;
  e.fail=(point)=>{if(!moveu&&point==='after-file'){moveu=true;(alvo==='boleto'?e.legacyFiles[0]:e.files[0]).parentID='pasta-externa';}};
  assert.equal(e.api.anexarComprovanteBoleto(p).estado,'PENDENTE_REVISAO');e.fail=null;assert.equal(dto(e,b.id).comprovante,'');assert.equal(e.files.length,1);
  assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(e.files.length,1);
 }
});
