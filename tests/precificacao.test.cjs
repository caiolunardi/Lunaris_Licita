/** Auditoria: matemática independente, snapshots e falhas de persistência; sem acessar contas ou planilhas reais. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {ambiente,Sheet}=require('./servicos-simulados.cjs');
const {parse}=require('acorn');
const motor=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'../appsscript/PrecificacaoMotor.gs'),'utf8'),motor);
/** Premissas sintéticas: custo total de R$ 1.120 e incidência de 10% sobre venda. */
function entrada(extra={}){return {quantidade:'10',custoUnitario:'100,00',freteCompra:{valor:'50',modo:'TOTAL'},outrosCustos:{valor:'2',modo:'UNITARIO'},custosCompra:[{nome:'Compra',percentual:'5'}],custosVenda:[{nome:'Venda',percentual:'10'}],objetivo:{tipo:'MARGEM',valor:'20'},...extra};}
/** DTO com identidade de intenção nova; o servidor deve calcular sem confiar em resultado recebido. */
function pedido(extra={}){return {operacaoID:crypto.randomUUID(),entrada:entrada(),metadados:{descricao:'Ar-condicionado',fornecedor:'Friopeças',referencia:'Pregão 2026',observacoes:'Instalação incluída'},...extra};}
/** Copia somente a saída JSON para comparações sem diferença entre realms de VM. */
function calc(e){return JSON.parse(JSON.stringify(motor.calcularCotacaoPreco_(e)));}

test('motor usa sintaxe ES2019 sem literais BigInt recusados pelo editor Apps Script',()=>{
 // Reproduz a incompatibilidade sintática; este parser conservador não substitui execução no Google.
 assert.throws(()=>parse('const inteiro = 10n;', {ecmaVersion:2019}), SyntaxError);
 for(const nome of ['PrecificacaoMotor.gs','PrecificacaoMotorCliente.html']){
  const texto=fs.readFileSync(path.join(__dirname,'../appsscript',nome),'utf8');
  const fonte=nome.endsWith('.html')?texto.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]:texto;
  assert.doesNotThrow(()=>parse(fonte,{ecmaVersion:2019}),nome+': sintaxe incompatível');
 }
});

test('margem sobre receita: custo 1120, venda 1600, taxa 160 e lucro 320',()=>{
 const r=calc(entrada()).resultado;
 assert.equal(r.custoEfetivoTotalCentavos,112000);assert.equal(r.precoVendaUnitarioCentavos,16000);assert.equal(r.receitaTotalCentavos,160000);
 assert.equal(r.custosVendaTotalCentavos,16000);assert.equal(r.lucroTotalCentavos,32000);assert.equal(r.lucroUnitarioCentavos,3200);assert.equal(r.margemPercentual,20);
 assert.ok(Math.abs(r.lucroSobreCustoPercentual-28.5714285714)<1e-8);
});
test('lucro nominal por unidade e total confere a meta no lote',()=>{
 const a=calc(entrada({objetivo:{tipo:'LUCRO_UNITARIO',valor:'5'}})).resultado;
 assert.equal(a.precoVendaUnitarioCentavos,13000);assert.equal(a.lucroTotalCentavos,5000);
 const b=calc(entrada({objetivo:{tipo:'LUCRO_TOTAL',valor:'25'}})).resultado;
 assert.equal(b.precoVendaUnitarioCentavos,12723);assert.equal(b.lucroTotalCentavos,2507);
});
test('regressão de centavos: mínimo do lote de 10 não pode esconder prejuízo',()=>{
 const e=entrada({custoUnitario:'1000',freteCompra:{valor:0},outrosCustos:{valor:0},custosVenda:[{nome:'Venda',percentual:5}],objetivo:{tipo:'MINIMO'}});
 const r=calc(e).resultado;assert.equal(r.precoMinimoUnitarioCentavos,110527);assert.equal(r.lucroTotalCentavos,6);assert.equal(r.temPrejuizo,false);
 const abaixo=calc({...e,objetivo:{tipo:'TESTAR_PRECO',valor:'1105,26'}}).resultado;
 assert.equal(abaixo.lucroTotalCentavos,-3);assert.equal(abaixo.lucroUnitarioCentavos,0);assert.equal(abaixo.temPrejuizo,true);
});
test('testar preço pode mostrar perda e não modifica o mínimo',()=>{
 const r=calc(entrada({objetivo:{tipo:'TESTAR_PRECO',valor:'100'}})).resultado;
 assert.equal(r.lucroTotalCentavos,-22000);assert.equal(r.temPrejuizo,true);assert.ok(r.precoMinimoUnitarioCentavos>r.precoVendaUnitarioCentavos);
});
test('quantidade fracionária, frete por unidade e arredondamento monetário explícito',()=>{
 const r=calc(entrada({quantidade:'0,125',custoUnitario:'10',freteCompra:{valor:'1',modo:'UNITARIO'},outrosCustos:{valor:0},custosCompra:[{nome:'Compra',percentual:1}],custosVenda:[],objetivo:{tipo:'MINIMO'}})).resultado;
 assert.equal(r.compraTotalCentavos,125);assert.equal(r.custosCompraTotalCentavos,1);assert.equal(r.freteCompraTotalCentavos,13);assert.equal(r.custoEfetivoTotalCentavos,139);
 assert.equal(r.receitaTotalCentavos,139);assert.equal(r.lucroTotalCentavos,0);
});
test('taxas de mesma base conciliam todos os centavos sem arredondar cada linha isolada',()=>{
 const r=calc(entrada({quantidade:1,custoUnitario:'0,01',freteCompra:{valor:0},outrosCustos:{valor:0},custosCompra:[{nome:'A',percentual:50},{nome:'B',percentual:50}],custosVenda:[{nome:'C',percentual:25},{nome:'D',percentual:25}],objetivo:{tipo:'TESTAR_PRECO',valor:'0,01'}})).resultado;
 assert.equal(r.custosCompraTotalCentavos,1);assert.equal(r.custosCompraDetalhes.reduce((s,x)=>s+x.valorCentavos,0),1);
 assert.equal(r.custosVendaTotalCentavos,1);assert.equal(r.custosVendaDetalhes.reduce((s,x)=>s+x.valorCentavos,0),1);
 assert.equal(r.lucroTotalCentavos,-2);
});
test('zero custo e preço zero não inventam porcentagens com denominador zero',()=>{
 const e=entrada({quantidade:1,custoUnitario:0,freteCompra:{valor:0},outrosCustos:{valor:0},custosCompra:[],custosVenda:[],objetivo:{tipo:'MINIMO'}});
 const r=calc(e).resultado;assert.equal(r.precoVendaUnitarioCentavos,0);assert.equal(r.margemPercentual,null);assert.equal(r.lucroSobreCustoPercentual,null);
 const meta=calc({...e,objetivo:{tipo:'MARGEM',valor:10}}).resultado;assert.ok(meta.receitaTotalCentavos>0);assert.ok(meta.margemPercentual>=10);
});
test('decimal brasileiro é exato e limites/precisão/percentuais inviáveis são recusados',()=>{
 assert.equal(calc(entrada({custoUnitario:'R$ 1.234,56'})).entrada.custoUnitarioCentavos,123456);
 assert.equal(calc(entrada({custoUnitario:'1.000'})).entrada.custoUnitarioCentavos,100000);
 for(const e of [{quantidade:0},{quantidade:-1},{quantidade:'1,0001'},{custoUnitario:''},{custoUnitario:'1,001'},{custoUnitario:'1e2'},{custoUnitario:Infinity},{custoUnitario:'999999999999999999999999'},{freteCompra:{valor:1,modo:'OUTRO'}},{custosVenda:[{nome:'A',percentual:100}]},{custosCompra:[{nome:'A',percentual:-1}]},{objetivo:{tipo:'MARGEM',valor:90}},{objetivo:{tipo:'LUCRO_TOTAL',valor:-1}},{objetivo:{tipo:'DESCONHECIDO'}}])assert.throws(()=>calc(entrada(e)));
});
test('metas e mínimo conferidos com uma matriz de 160 cenários de arredondamento',()=>{
 for(let i=1;i<=40;i++){
  const e=entrada({quantidade:String(i%7+1),custoUnitario:((i*137)%50000/100).toFixed(2),freteCompra:{valor:(i%4)/100},outrosCustos:{valor:0},custosCompra:[{nome:'Compra',percentual:String(i%17)}],custosVenda:[{nome:'Venda',percentual:String((i*7)%60)}]});
  const minimo=calc({...e,objetivo:{tipo:'MINIMO'}}).resultado;
  assert.ok(minimo.lucroTotalCentavos>=0);
  if(minimo.precoMinimoUnitarioCentavos>0)assert.ok(calc({...e,objetivo:{tipo:'TESTAR_PRECO',valor:((minimo.precoMinimoUnitarioCentavos-1)/100).toFixed(2)}}).resultado.lucroTotalCentavos<0);
  const m=calc({...e,objetivo:{tipo:'MARGEM',valor:20}}).resultado;assert.ok(m.lucroTotalCentavos*100>=m.receitaTotalCentavos*20);
  const u=calc({...e,objetivo:{tipo:'LUCRO_UNITARIO',valor:'0,03'}}).resultado;assert.ok(u.lucroTotalCentavos>=3*u.quantidade);
  const t=calc({...e,objetivo:{tipo:'LUCRO_TOTAL',valor:'0,07'}}).resultado;assert.ok(t.lucroTotalCentavos>=7);
 }
});
test('cliente gerado usa exatamente o motor do servidor e permanece serializável',()=>{
 const client=vm.createContext({window:{}}),html=fs.readFileSync(path.join(__dirname,'../appsscript/PrecificacaoMotorCliente.html'),'utf8');
 vm.runInContext(html.replace(/^<script>\s*/,'').replace(/<\/script>\s*$/,''),client);
 assert.deepEqual(JSON.parse(JSON.stringify(client.window.LunarisPrecificacaoMotor.calcular(entrada()))),calc(entrada()));
});
test('salvamento recalcula, registra snapshot e mesmo pedido não duplica linha nem histórico',()=>{
 const e=ambiente();e.prepare();const p=pedido({resultado:{lucroTotalCentavos:999999999}});
 assert.equal(e.api.salvarCotacaoPreco(p).estado,'CONCLUIDA');assert.equal(e.api.salvarCotacaoPreco(p).estado,'CONCLUIDA');
 assert.equal(e.rows('CotacoesPrecos').length,1);assert.equal(e.rows('Historico').length,1);
 const r=e.rows('CotacoesPrecos')[0];assert.equal(r.LucroTotal,320);assert.equal(JSON.parse(r.ResultadoJSON).lucroTotalCentavos,32000);
 assert.throws(()=>e.api.salvarCotacaoPreco({...p,entrada:entrada({custoUnitario:101})}),/conteúdo diferente/);
 assert.equal(Object.hasOwn(e.api.obterFluxoOperacional().tabelas,'CotacoesPrecos'),false);
});
test('falha após cotação/histórico: retomada preserva um único snapshot e consulta só confirma conclusão',()=>{
 for(const alvo of ['CotacoesPrecos','Historico']){
  const e=ambiente();e.prepare();const p=pedido();let once=false;
  e.fail=(fase,n,r)=>{if(!once&&fase==='after-write'&&n===alvo&&r>1){once=true;throw Error('Interrupção');}};
  assert.equal(e.api.salvarCotacaoPreco(p).estado,'PENDENTE_REVISAO');assert.ok(once);e.fail=null;
  assert.equal(e.api.listarCotacoesPrecos({}).total,0);assert.throws(()=>e.api.consultarCotacaoPreco(e.rows('CotacoesPrecos')[0].CotacaoPrecoID),/conferência/);
  assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'CONCLUIDA');assert.equal(e.api.salvarCotacaoPreco(p).estado,'CONCLUIDA');
  assert.equal(e.rows('CotacoesPrecos').length,1);assert.equal(e.rows('Historico').length,1);assert.equal(e.api.listarCotacoesPrecos({}).total,1);
 }
});
test('edição externa durante pedido pendente é preservada e impede conclusão falsa',()=>{
 const e=ambiente();e.prepare();const p=pedido();let once=false;
 e.fail=(fase,n,r)=>{if(!once&&fase==='after-write'&&n==='CotacoesPrecos'&&r>1){once=true;throw Error('Interrupção');}};
 assert.equal(e.api.salvarCotacaoPreco(p).estado,'PENDENTE_REVISAO');e.fail=null;
 e.table('CotacoesPrecos').aba.getRange(2,e.table('CotacoesPrecos').cols.Descricao).setValue('Edição manual');
 assert.equal(e.api.retomarOperacao(p.operacaoID).estado,'PENDENTE_REVISAO');assert.equal(e.rows('CotacoesPrecos')[0].Descricao,'Edição manual');assert.equal(e.api.listarCotacoesPrecos({}).total,0);
});
test('busca sem acentos combina termos, pagina e consulta o resultado histórico sem recalcular',()=>{
 const e=ambiente();e.prepare();
 for(let i=0;i<17;i++)assert.equal(e.api.salvarCotacaoPreco(pedido({metadados:{descricao:'Cotação '+i,fornecedor:'Friopeças',referencia:'Pregão Águas',observacoes:'Instalação especial'}})).estado,'CONCLUIDA');
 const a=e.api.listarCotacoesPrecos({busca:'FRIOPECAS aguas instalacao',pagina:0}),b=e.api.listarCotacoesPrecos({busca:'FRIOPECAS aguas instalacao',pagina:1});
 assert.equal(a.total,17);assert.equal(a.cotacoes.length,15);assert.equal(a.temMais,true);assert.equal(b.cotacoes.length,2);assert.equal(b.temMais,false);
 assert.equal(new Set([...a.cotacoes,...b.cotacoes].map(c=>c.id)).size,17);assert.equal(e.api.listarCotacoesPrecos({busca:'semresultado'}).total,0);
 const c=e.api.consultarCotacaoPreco(a.cotacoes[0].id);assert.equal(c.resultado.lucroTotalCentavos,32000);assert.equal(c.entrada.objetivo.tipo,'MARGEM');
 assert.throws(()=>e.api.listarCotacoesPrecos({pagina:-1}),/Página/);
});
test('nova cotação conserva a origem e texto com fórmula permanece literal',()=>{
 const e=ambiente();e.prepare();e.api.salvarCotacaoPreco(pedido());const anterior=JSON.stringify(e.rows('CotacoesPrecos')[0]),id=e.rows('CotacoesPrecos')[0].CotacaoPrecoID;
 const p=pedido({metadados:{descricao:'=IMPORTXML("x")',cotacaoOrigemID:id}});assert.equal(e.api.salvarCotacaoPreco(p).estado,'CONCLUIDA');
 assert.equal(JSON.stringify(e.rows('CotacoesPrecos')[0]),anterior);assert.equal(e.rows('CotacoesPrecos')[1].CotacaoOrigemID,id);
 assert.equal(e.table('CotacoesPrecos').aba.getRange(3,e.table('CotacoesPrecos').cols.Descricao).getFormulas()[0][0],'');
 assert.throws(()=>e.api.salvarCotacaoPreco(pedido({metadados:{descricao:'Teste',cotacaoOrigemID:'ausente'}})),/não encontrada/);
});
test('autorização precede qualquer abertura da planilha em todos os endpoints novos',()=>{
 for(const nome of ['salvarCotacaoPreco','listarCotacoesPrecos','consultarCotacaoPreco']){
  const e=ambiente({identity:'outro@example.com'});let open=0;e.fail=fase=>{if(fase==='open')open++;};
  assert.throws(()=>e.api[nome](nome==='salvarCotacaoPreco'?pedido():{}));assert.equal(open,0);assert.equal(e.writes,0);
 }
});
test('migração aditiva 1 para 4 mantém boletos, IDs e demais abas; repetir preserva cotações',()=>{
 const e=ambiente();e.prepare();const antes=JSON.stringify(e.rows('Boletos'));e.api.configDefinir_(e.table('Configuracoes'),'VersaoEsquema','1');
 e.ss.sheets=e.ss.sheets.filter(s=>s.name!=='CotacoesPrecos');assert.equal(e.prepare().pronta,true);assert.equal(e.ss.sheets.length,21);assert.equal(JSON.stringify(e.rows('Boletos')),antes);
 assert.equal(e.api.configLer_(e.table('Configuracoes'),'VersaoEsquema'),'4');e.api.salvarCotacaoPreco(pedido());const cotacoes=JSON.stringify(e.rows('CotacoesPrecos'));e.prepare();assert.equal(JSON.stringify(e.rows('CotacoesPrecos')),cotacoes);
});
test('aba homônima incompatível bloqueia preparação antes de escrever',()=>{
 const e=ambiente();e.ss.sheets.push(new Sheet(e,'CotacoesPrecos',[['Anotações'],['Preservar']]));
 assert.equal(e.api.prepararBase().estado,'PRECISA_REVISAO');assert.equal(e.writes,0);assert.equal(e.ss.getSheetByName('CotacoesPrecos').cells[1][0],'Preservar');
});
