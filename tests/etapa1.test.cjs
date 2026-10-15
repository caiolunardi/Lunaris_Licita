/** Auditoria: Preservação/migração e boletos com serviços simulados; inclui falhas antes/depois de efeitos. Não executa Google real. */
const test=require('node:test');
const assert=require('node:assert/strict');
const {ambiente,Sheet}=require('./servicos-simulados.cjs');
/** Auditoria: Obtém o primeiro boleto pelo DTO atual para montar a próxima intenção com revisão. */
function first(e){return e.api.obterDados().boletos[0];}
/** Auditoria: Injeta uma falha uma vez em ponto preciso e exige que ela tenha sido alcançada. */
function boomOnce(e,predicate){let fired=false;e.fail=(...args)=>{if(!fired&&predicate(...args)){fired=true;throw Error('Falha simulada');}};return ()=>{assert.ok(fired,'injeção de falha não foi alcançada');e.fail=null;};}
test('19 abas centrais e diário auxiliar em ordem; dados, fórmulas legadas e lacunas preservados; repetição mantém IDs',()=>{
 const e=ambiente();e.ss.sheets.push(new Sheet(e,'Minha aba',[['Não apagar']]));e.ss.sheets.push(new Sheet(e,'Outra aba',[['Também preservar']]));
 const old=e.ss.sheets[0].cells.map(r=>r.slice(0,6));const fs=e.ss.sheets[1].cells.map(r=>r[0]);
 assert.equal(e.prepare().pronta,true);
 assert.equal(e.ss.sheets.length,22);
 assert.deepEqual(e.ss.getSheets().map(s=>s.name).slice(0,19),Array.from(e.run('ESQUEMA.map(d=>d.nome)')));
 assert.deepEqual(e.ss.getSheets().map(s=>s.name).slice(19),['Minha aba','Outra aba','NotificacoesEnvios']);
 assert.deepEqual(e.ss.getSheetByName('Boletos').cells.map(r=>r.slice(0,6)),old);
 assert.deepEqual(e.ss.getSheetByName('Fornecedores').cells.map(r=>r[0]),fs);
 let bs=e.rows('Boletos').filter(e.api.registroBoleto_);assert.equal(new Set(bs.map(r=>r.BoletoID)).size,4);
 assert.ok(bs[0].BoletoID!==bs[1].BoletoID);assert.equal(bs[2]['Pago em'],'');assert.equal(bs[2].ValorPago,'');assert.equal(bs[2].CriadoEm,'');
 const ids=bs.map(r=>r.BoletoID);e.prepare();assert.deepEqual(e.rows('Boletos').filter(e.api.registroBoleto_).map(r=>r.BoletoID),ids);
 assert.equal(e.ss.getSheetByName('Boletos').cells[4].length,0);
});
test('fórmula ou conteúdo sem título em coluna futura bloqueia antes de qualquer efeito',()=>{
 for(const val of ['Outra coluna','=1+1']){const e=ambiente();e.ss.sheets[0].cells[1][6]=val;const antes=e.writes;const r=e.api.prepararBase();assert.equal(r.estado,'PRECISA_REVISAO');assert.equal(e.writes,antes);assert.equal(e.ss.sheets.length,2);assert.equal(e.ss.sheets[0].cells[1][6],val);}
});
test('aba homônima incompatível não é sobrescrita e não recebe IDs',()=>{const e=ambiente();e.ss.sheets.push(new Sheet(e,'Compras',[['Anotações'],['Não apagar']]));const r=e.api.prepararBase();assert.equal(r.estado,'PRECISA_REVISAO');assert.equal(e.writes,0);assert.equal(e.ss.sheets.length,3);});
test('título errado e chave duplicada bloqueiam',()=>{
 const e=ambiente();e.ss.sheets[0].cells[0][0]='Tabela';assert.equal(e.api.prepararBase().estado,'PRECISA_REVISAO');assert.equal(e.writes,0);
 const b=ambiente();b.prepare();const t=b.table('Boletos');const bs=b.rows('Boletos');t.aba.cells[2][t.cols.BoletoID-1]=bs[0].BoletoID;assert.equal(b.api.prepararBase().estado,'PRECISA_REVISAO');
});
test('fornecedores ambíguos são preservados sem vínculo inventado',()=>{
 const e=ambiente({suppliers:[['FORNECEDORES'],['Friopeças'],[' FRIOPECAS '],['Outro']]});const r=e.prepare();assert.equal(r.pronta,true);assert.equal(e.rows('Fornecedores').length,3);assert.equal(e.rows('Boletos')[0].FornecedorID,'');assert.ok(r.avisos.some(v=>v.includes('ambíguas')));assert.equal(e.api.obterDados().fornecedores.length,3);
});
test('migração em lotes, interrupção e retomada não recriam IDs',()=>{
 const cells=[['Fornecedor','Valor','Vencimento','Pago','Arquivo','Pago em']];for(let i=0;i<425;i++)cells.push(['Friopeças',i+1,'20/10/2026','NÃO','https://example.com/b','']);
 const e=ambiente({cells});const r=e.api.prepararBase();assert.equal(r.estado,'EM_ANDAMENTO');const ids=e.rows('Boletos').map(r=>r.BoletoID).filter(Boolean);assert.ok(ids.length>0&&ids.length<425);
 assert.throws(()=>e.api.cadastrarBoleto(e.input()),/Preparação incompleta/);
 e.prepare();assert.equal(e.api.obterDados().boletos.length,425);assert.deepEqual(e.rows('Boletos').slice(0,ids.length).map(r=>r.BoletoID),ids);
 const f=ambiente();const finish=boomOnce(f,(p,n,r,c)=>p==='after-write'&&n==='Boletos'&&r===2&&c===7);assert.equal(f.api.prepararBase().estado,'EM_ANDAMENTO');finish();const id=f.ss.getSheetByName('Boletos').cells[1][6];assert.ok(id);assert.equal(f.prepare().pronta,true);assert.equal(f.rows('Boletos')[0].BoletoID,id);
});
test('interrupção ao criar abas é retomável',()=>{const e=ambiente();const finish=boomOnce(e,(p,n)=>p==='insert-sheet'&&n==='Compras');assert.throws(()=>e.api.prepararBase(),/Falha simulada/);finish();assert.equal(e.prepare().pronta,true);assert.equal(e.ss.sheets.length,20);});
test('versão mais nova não recebe efeitos de versão antiga',()=>{const e=ambiente();e.prepare();const t=e.table('Configuracoes');e.api.configDefinir_(t,'VersaoEsquema','4');const before=e.writes;assert.equal(e.api.prepararBase().estado,'PRECISA_REVISAO');assert.equal(e.writes,before);});
test('cadastro usa IDs e mesma operação não duplica arquivo/boleto; ID com outros dados é recusado',()=>{
 const e=ambiente();e.prepare();const d=e.input();const r=e.api.cadastrarBoleto(d);assert.equal(r.estado,'CONCLUIDA');assert.equal(e.files.length,1);assert.equal(e.api.obterDados().boletos.length,5);assert.equal(e.api.cadastrarBoleto(d).estado,'CONCLUIDA');assert.equal(e.files.length,1);assert.equal(e.rows('Historico').length,1);
 assert.throws(()=>e.api.cadastrarBoleto({...d,valorCentavos:123451}),/conteúdo diferente/);
 assert.ok(!e.rows('Operacoes')[0].PlanoJSON.includes(d.arquivo.base64));
});
test('novo fornecedor é criado uma vez; nomes que começam com = são texto literal',()=>{
 const e=ambiente();e.prepare();const d=e.input(undefined,{fornecedorID:'',fornecedor:'=IMPORTXML("https://example.com")'});assert.equal(e.api.cadastrarBoleto(d).estado,'CONCLUIDA');assert.equal(e.api.cadastrarBoleto(d).estado,'CONCLUIDA');assert.equal(e.rows('Fornecedores').filter(r=>r.FORNECEDORES===d.fornecedor).length,1);assert.equal(e.rows('Boletos').filter(r=>r.Fornecedor===d.fornecedor).length,1);
});
test('falha após criação de arquivo recupera pelo nome/hash sem duplicar nem excluir',()=>{
 const e=ambiente();e.prepare();const d=e.input();const finish=boomOnce(e,p=>p==='after-file');assert.equal(e.api.cadastrarBoleto(d).estado,'PENDENTE_REVISAO');finish();assert.equal(e.files.length,1);assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'CONCLUIDA');assert.equal(e.files.length,1);assert.equal(e.api.obterDados().boletos.length,5);
});
test('arquivo ausente exige reenvio idêntico; arquivo diferente é recusado',()=>{
 const e=ambiente();e.prepare();const d=e.input();const finish=boomOnce(e,p=>p==='before-file');assert.equal(e.api.cadastrarBoleto(d).estado,'PENDENTE_REVISAO');finish();assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(e.files.length,0);
 assert.throws(()=>e.api.reenviarArquivoOperacao({operacaoID:d.operacaoID,arquivo:{...d.arquivo,base64:Buffer.from('outro').toString('base64')}}),/difere/);
 assert.equal(e.api.reenviarArquivoOperacao({operacaoID:d.operacaoID,arquivo:d.arquivo}).estado,'CONCLUIDA');assert.equal(e.files.length,1);
});
test('falha após linha gravada e após histórico recupera sem duplicar nenhuma entidade',()=>{
 for(const sheet of ['Boletos','Historico']){
  const e=ambiente();e.prepare();const d=e.input(undefined,{fornecedorID:'',fornecedor:'Novo'});const finish=boomOnce(e,(p,n,r,c)=>p==='after-write'&&n===sheet&&r>1&&c===1);
  assert.equal(e.api.cadastrarBoleto(d).estado,'PENDENTE_REVISAO');finish();assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'CONCLUIDA');assert.equal(e.api.obterDados().boletos.length,5);assert.equal(e.rows('Fornecedores').length,3);assert.equal(e.rows('Historico').length,1);assert.equal(e.files.length,1);
 }
});
test('pagar um de dois boletos iguais após ordenar linhas não troca sua identidade',()=>{
 const e=ambiente();e.prepare();const b=first(e),d=e.payInput(b);const s=e.ss.getSheetByName('Boletos');[s.cells[1],s.cells[2]]=[s.cells[2],s.cells[1]];
 assert.equal(e.api.marcarComoPago(d).estado,'CONCLUIDA');const atual=e.api.obterDados().boletos;assert.equal(atual.find(r=>r.id===b.id).pago,true);assert.equal(atual.find(r=>r.id!==b.id&&r.fornecedor===b.fornecedor).pago,false);assert.equal(atual.find(r=>r.id===b.id).pagoEm,'2026-10-01');assert.equal(e.api.marcarComoPago(d).estado,'CONCLUIDA');assert.equal(e.rows('Historico').length,1);
});
test('pagamento efetivo difere do nominal e desfazer preserva histórico',()=>{
 const e=ambiente();e.prepare();let b=first(e);const d=e.payInput(b,{valorPagoCentavos:360000,comprovanteURL:'https://example.com/prova'});e.api.marcarComoPago(d);b=first(e);assert.equal(b.valor,3500.99);assert.equal(b.valorPago,3600);assert.equal(b.comprovante,'https://example.com/prova');const undo=e.payInput(b);assert.equal(e.api.desfazerPagamento(undo).estado,'CONCLUIDA');b=first(e);assert.equal(b.pago,false);assert.equal(b.pagoEm,'');assert.equal(b.valorPago,null);assert.equal(e.rows('Historico').length,2);assert.ok(e.rows('Historico')[1].AlteracoesJSON.includes('3600'));
});
test('ficha antiga e edição manual anterior ao pedido são recusadas',()=>{
 const e=ambiente();e.prepare();const b=first(e),d=e.payInput(b);e.api.marcarComoPago(d);assert.throws(()=>e.api.desfazerPagamento(e.payInput(b)),/mudou/);
 const f=ambiente();f.prepare();const x=first(f),t=f.table('Boletos');t.aba.cells[1][t.cols.Valor-1]=3700;assert.throws(()=>f.api.marcarComoPago(f.payInput(x)),/mudou/);
});
test('escrita parcial do pagamento retoma células e versão sem repetir histórico',()=>{
 const e=ambiente();e.prepare();const b=first(e),d=e.payInput(b);const finish=boomOnce(e,(p,n,r,c)=>p==='after-write'&&n==='Boletos'&&r===2&&c===4);
 assert.equal(e.api.marcarComoPago(d).estado,'PENDENTE_REVISAO');finish();assert.equal(e.rows('Boletos')[0].Pago,'SIM');assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'CONCLUIDA');assert.equal(first(e).versao,2);assert.equal(first(e).pagoEm,'2026-10-01');assert.equal(e.rows('Historico').length,1);
});
test('mudança externa durante pendência é preservada e bloqueia retomada',()=>{
 const e=ambiente();e.prepare();const d=e.payInput(first(e));const finish=boomOnce(e,(p,n,r,c)=>p==='after-write'&&n==='Boletos'&&r===2&&c===4);e.api.marcarComoPago(d);finish();const t=e.table('Boletos');t.aba.cells[1][t.cols.Valor-1]=9999;const r=e.api.retomarOperacao(d.operacaoID);assert.equal(r.estado,'PENDENTE_REVISAO');assert.match(r.erro,/mudaram/);assert.equal(t.aba.cells[1][t.cols.Valor-1],9999);
});
test('sem identidade/permissão, data inválida e URL não HTTPS não produzem efeitos',()=>{
 for(const opt of [{identity:''},{identity:'outro@example.com'}]){const e=ambiente(opt);assert.throws(()=>e.api.prepararBase(),/não autorizado/);assert.equal(e.writes,0);assert.equal(e.ss.sheets.length,2);}
 const e=ambiente();e.prepare();for(const extra of [{dataPagamento:'2026-02-30'},{comprovanteURL:'javascript:alert(1)'},{valorPagoCentavos:-1}])assert.throws(()=>e.api.marcarComoPago(e.payInput(first(e),extra)));
 assert.equal(e.rows('Operacoes').length,0);e.folderError=true;assert.throws(()=>e.api.cadastrarBoleto(e.input()),/permissão/);assert.equal(e.rows('Operacoes').length,0);
});
test('data civil é preservada em fusos diferentes; centavos inteiros no cadastro',()=>{
 for(const tz of ['America/Sao_Paulo','UTC','Asia/Tokyo']){const e=ambiente({timezone:tz});e.prepare();const d=e.input(undefined,{valorCentavos:101,vencimento:'2026-12-31'});e.api.cadastrarBoleto(d);const b=e.api.obterDados().boletos.find(b=>b.valor===1.01);assert.equal(b.vencimento,'2026-12-31');}
});
test('consulta é somente leitura; resultado perdido não exige cadastrar outra vez',()=>{
 const e=ambiente();e.prepare();const d=e.input();e.api.cadastrarBoleto(d);const before=e.writes;assert.equal(e.api.consultarOperacao(d.operacaoID).estado,'CONCLUIDA');assert.equal(e.writes,before);assert.equal(e.files.length,1);
});
test('arquivo recuperado alterado e arquivos duplicados ficam pendentes sem descarte automático',()=>{
 const e=ambiente();e.prepare();const d=e.input();const finish=boomOnce(e,p=>p==='after-file');e.api.cadastrarBoleto(d);finish();e.files[0].bytes=[1,2,3];assert.equal(e.api.retomarOperacao(d.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(e.files.length,1);
 const f=ambiente();f.prepare();const x=f.input();const fin=boomOnce(f,p=>p==='after-file');f.api.cadastrarBoleto(x);fin();f.files.push({...f.files[0]});assert.equal(f.api.retomarOperacao(x.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(f.files.length,2);
});
test('trava ocupada não libera trava alheia nem grava',()=>{const e=ambiente();e.locked=true;assert.throws(()=>e.api.prepararBase(),/Lock ocupado/);assert.equal(e.locked,true);assert.equal(e.writes,0);});
test('conferência detecta mudança simultânea do legado e não anuncia preparação concluída',()=>{
 const e=ambiente();let changed=false;e.fail=(p,n,r,c)=>{if(!changed&&p==='after-write'&&n==='Boletos'&&r===2&&c===7){changed=true;e.ss.getSheetByName('Boletos').cells[1][1]=999;}};
 const res=e.api.prepararBase();assert.equal(res.pronta,false);assert.match(res.erro,/colunas legadas mudaram/);assert.notEqual(e.api.configLer_(e.table('Configuracoes'),'EstadoInicializacao'),'CONCLUIDA');assert.equal(e.ss.getSheetByName('Boletos').cells[1][1],999);
});
test('fornecedor com apóstrofo inicial permanece texto íntegro',()=>{
 const e=ambiente();e.prepare();const d=e.input(undefined,{fornecedorID:'',fornecedor:"'Nome"});assert.equal(e.api.cadastrarBoleto(d).estado,'CONCLUIDA');assert.equal(e.rows('Fornecedores').at(-1).FORNECEDORES,"'Nome");
});

