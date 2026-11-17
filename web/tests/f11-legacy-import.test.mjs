import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {LEGACY_FIELD_KEYS} from "../src/r7/legacy-field-keys.mjs";
import {IMPORT_ORDER,cents,thousandths,civil,hhmm}
 from "../src/r7/legacy-import-transform.mjs";
import {buildLegacyImportPlan} from "../src/r7/legacy-import-plan.mjs";
import {importRuntimeAllowed,createF11ImportHandler} from "../ui/worker/f11-legacy-import.mjs";

const tabs=Object.fromEntries(IMPORT_ORDER.map(t=>[t,{
 headers:LEGACY_FIELD_KEYS.filter(k=>k.startsWith(t+".")).map(x=>x.slice(t.length+1)),rows:[]
}]));
function fixture(){
 return structuredClone(tabs);
}
function add(book,tab,obj){
 book[tab].rows.push({line:book[tab].rows.length+2,
  values:book[tab].headers.map(k=>obj[k]??null)});
}
function completeBook(){
 const b=fixture();
 add(b,"Orgaos",{OrgaoID:"o1",Nome:"TESTE - órgão",Ativo:"SIM"});
 add(b,"Fornecedores",{FornecedorID:"f1",FORNECEDORES:"TESTE - fornecedor",Ativo:"SIM"});
 add(b,"Licitacoes",{LicitacaoID:"l1",OrgaoID:"o1",Numero:"1",Ano:2026,
  DecisaoParticipacao:"PENDENTE",SituacaoParticipacao:"EM_ANALISE"});
 add(b,"ItensLicitacao",{ItemLicitacaoID:"li1",LicitacaoID:"l1",
  NumeroItem:"1",QuantidadePrevista:5,Resultado:"GANHO"});
 add(b,"Empenhos",{EmpenhoID:"emp1",LicitacaoID:"l1",Numero:"NE-1",
  Ano:2026,ValorDocumento:100,Situacao:"CONFIRMADO"});
 add(b,"ItensEmpenho",{ItemEmpenhoID:"ei1",EmpenhoID:"emp1",
  ItemLicitacaoID:"li1",Quantidade:5,ValorUnitario:20});
 add(b,"Compras",{CompraID:"comp1",EmpenhoID:"emp1",
  FornecedorID:"f1",NumeroPedido:"P-1",Situacao:"CONFIRMADA"});
 add(b,"ItensCompra",{ItemCompraID:"ci1",CompraID:"comp1",
  ItemEmpenhoID:"ei1",Quantidade:5,ValorUnitario:20});
 add(b,"Envios",{EnvioID:"env1",EmpenhoID:"emp1",Situacao:"PLANEJADO"});
 add(b,"ItensEnvio",{ItemEnvioID:"evi1",EnvioID:"env1",ItemCompraID:"ci1",
  Quantidade:5,QuantidadeAceita:0,QuantidadeRecusada:0});
 add(b,"NotasFiscais",{NotaFiscalID:"nf1",EmpenhoID:"emp1",
  Numero:"NF-1",ValorDocumento:100,Situacao:"EMITIDA"});
 add(b,"ItensNotaFiscal",{ItemNotaFiscalID:"nfi1",NotaFiscalID:"nf1",
  ItemEmpenhoID:"ei1",Quantidade:5,ValorUnitario:20});
 add(b,"ContasRecorrentes",{RecorrenciaID:"rec1",Beneficiario:"TESTE - Rec",
  CategoriaDespesa:"INTERNET",Valor:100,DiaVencimento:15,PrimeiroVencimento:46306.5});
 add(b,"Boletos",{BoletoID:"bo1",Fornecedor:"TESTE - B",FornecedorID:"f1",
  Valor:100,Vencimento:46306.5,Pago:"SIM","Pago em":46307.5,
  ValorPago:100,Cancelado:"NÃO",TipoBoleto:"FORNECEDOR",
  Arquivo:"https://drive.google.com/file/d/legacy-example"});
 add(b,"ContasReceber",{ContaReceberID:"cr1",NotaFiscalID:"nf1",Parcela:1,
  ValorBruto:100,RetencaoPrevista:0,Cancelada:"NÃO"});
 add(b,"Recebimentos",{RecebimentoID:"reb1",ContaReceberID:"cr1",
  TipoMovimento:"RECEBIMENTO",DataCredito:46306.5,ValorRecebido:100,
  RetencaoConfirmada:0});
 add(b,"CotacoesPrecos",{CotacaoPrecoID:"cot1",Descricao:"TESTE - Cot",
  LicitacaoID:"l1",ItemLicitacaoID:"li1",Quantidade:5,CustoUnitario:10,
  LucroTotal:-3});
 add(b,"Operacoes",{OperacaoID:"op1",Tipo:"PAGAR_BOLETO",Estado:"CONCLUIDA"});
 add(b,"Historico",{EventoID:"h1",TipoEntidade:"Boleto",EntidadeID:"bo1",
  Acao:"PAGAR_BOLETO",LicitacaoID:"l1"});
 add(b,"Configuracoes",{Chave:"alerta_antigo",Valor:"sim",Tipo:"texto"});
 add(b,"NotificacoesEnvios",{EnvioID:"sent:1",DataReferencia:46311,Horario:0.4583333333333333,
  Destinatario:"recipient@example.com",Estado:"ENVIADO",QuantidadeBoletos:1,
  TotalCentavos:10000});
 return b;
}
test("F11 source contract 21 tabs and exactly 350 fields",()=>{
 assert.equal(IMPORT_ORDER.length,21);
 assert.equal(LEGACY_FIELD_KEYS.length,350);
 assert.equal(new Set(LEGACY_FIELD_KEYS).size,350);
});
test("decimal cents/quantities and Excel dates never round silently",()=>{
 assert.equal(cents(3193.33,"Boletos","Valor"),319333);
 assert.equal(cents("R$ 1.234,56","Boletos","Valor"),123456);
 assert.equal(thousandths(2.125,"ItensCompra","Quantidade"),2125);
 assert.equal(civil(46306.5,"Boletos","Vencimento"),"2026-10-11");
 assert.equal(hhmm(0.625,"NotificacoesEnvios","Horario"),"15:00");
 assert.throws(()=>cents(1.005,"Boletos","Valor"),/precision_loss/);
 assert.throws(()=>thousandths(2.0001,"ItensCompra","Quantidade"),/precision_loss/);
 assert.throws(()=>civil("2026-02-30","Boletos","Vencimento"),/bad_civil_date/);
});
test("D1 plan maps all 21 tabs, original ledger, payments and archives",async()=>{
 const plan=await buildLegacyImportPlan(completeBook(),{companyId:"test-tenant-1"});
 assert.equal(plan.summary.records,21);
 assert.equal(plan.summary.issues.length,0);
 assert.equal(plan.summary.blocked,false);
 assert.equal(plan.summary.financial.titles,1);
 assert.equal(plan.summary.financial.paymentsRecognized,1);
 assert.equal(plan.summary.financial.totalNominalCent,10000);
 assert.equal(plan.summary.financial.totalRecognizedPaidCent,10000);
 assert.equal(plan.summary.attachmentsPending,1);
 assert.equal(plan.summary.domain.legado_linhas,21);
 assert.equal(plan.summary.domain.notificacoes_envios,1);
 assert.equal(plan.summary.domain.eventos_auditoria,1);
 assert.equal(plan.summary.domain.titulo_baixas,1);
 assert.equal(plan.summary.domain.legado_anexos_pendentes,1);
 assert.equal(plan.summary.sendEmail,false);
 assert.equal(plan.summary.migrationExecuted,false);
 assert.equal(plan.statements[0].table,"lotes_migracao");
 const receipt=plan.statements.find(s=>s.table==="notificacoes_preferencias");
 assert.equal(receipt.args[receipt.sql.split("(")[1].split(")")[0].split(",").indexOf("ativo")],0);
 assert.equal(plan.statements.every(s=>s.sql.startsWith("INSERT INTO ")),true);
 assert.equal(plan.statements.filter(s=>s.table==="configuracoes").length,0);
});
test("batch plan names only columns present in approved D1 schema",async()=>{
 const plan=await buildLegacyImportPlan(completeBook(),{companyId:"test-tenant-1"});
 const schema=[readFileSync(new URL("../../migrations/0001_ddl_v1.sql",import.meta.url),"utf-8"),
  readFileSync(new URL("../../migrations/0015_f11_legado_staging.sql",import.meta.url),"utf-8")].join("\n");
 const tables=new Map([...schema.matchAll(/CREATE TABLE ([a-z_0-9]+) \(([\s\S]*?)\n\) STRICT;/g)]
  .map(m=>[m[1],new Set([...m[2].matchAll(
   /^\s*([a-z_][a-z_0-9]+) (?:TEXT|INTEGER|REAL)(?:\s|,)/gm)].map(x=>x[1]))]));
 for(const st of plan.statements){
  const parsed=/^INSERT INTO ([a-z0-9_]+) \(([^)]+)\) VALUES/.exec(st.sql);
  assert.ok(parsed,st.sql.slice(0,120));
  const cols=tables.get(parsed[1]);
  assert.ok(cols,"unknown table "+parsed[1]);
  for(const col of parsed[2].split(","))assert.ok(cols.has(col),"unknown "+parsed[1]+"."+col);
  assert.equal(st.args.length,parsed[2].split(",").length);
 }
});
test("source key and cross-FK problems block import, no partial plan acceptance",async()=>{
 const broken=completeBook();
 const index=broken.Licitacoes.headers.indexOf("OrgaoID");
 broken.Licitacoes.rows[0].values[index]="nonexistent";
 const result=await buildLegacyImportPlan(broken,{companyId:"test-tenant-1"});
 assert.equal(result.summary.blocked,true);
 assert.equal(result.summary.issues.some(x=>x.code==="unresolved_fk_OrgaoID"),true);
 const repeated=completeBook();
 repeated.Orgaos.rows.push(structuredClone(repeated.Orgaos.rows[0]));
 const duplicates=await buildLegacyImportPlan(repeated,{companyId:"test-tenant-1"});
 assert.equal(duplicates.summary.blocked,true);
 assert.equal(duplicates.summary.issues.some(x=>x.code==="duplicate_stable_id"),true);
});
test("incomplete paid legacy bill is preserved but never fabricated as settled",async()=>{
 const source=completeBook(),before=source.Boletos.rows[0].values;
 source.Boletos.rows[0].values[source.Boletos.headers.indexOf("ValorPago")]=null;
 const plan=await buildLegacyImportPlan(source,{companyId:"test-tenant-1"});
 assert.equal(plan.summary.financial.paymentsReview,1);
 assert.equal(plan.summary.financial.paymentsRecognized,0);
 assert.equal(plan.summary.domain.titulo_baixas||0,0);
 assert.equal(plan.summary.domain.titulos_pagar,1);
});
test("ambiguous paid bill is counted in nominal total, not payment total",async()=>{
 const book=completeBook(),h=book.Boletos.headers;
 book.Boletos.rows[0].values[h.indexOf("ValorPago")]=null;
 const plan=await buildLegacyImportPlan(book,{companyId:"test-tenant-1"});
 assert.equal(plan.summary.financial.titles,1);
 assert.equal(plan.summary.financial.totalNominalCent,10000);
 assert.equal(plan.summary.financial.totalRecognizedPaidCent,0);
 assert.equal(plan.summary.financial.paymentsReview,1);
 assert.equal(plan.summary.domain.titulo_baixas||0,0);
});
test("reject very large source in first atomic release rather than silently truncate",async()=>{
 const book=completeBook();
 const headers=book.Orgaos.headers;
 for(let i=1;i<=750;i++){
  const row=[...book.Orgaos.rows[0].values];
  row[headers.indexOf("OrgaoID")]="extra-"+i;
  book.Orgaos.rows.push({line:i+2,values:row});
 }
 const result=await buildLegacyImportPlan(book,{companyId:"test-tenant-1"});
 assert.equal(result.summary.blocked,true);
 assert.ok(result.summary.issues.some(x=>x.code==="snapshot_exceeds_atomic_import_limit"));
});
test("no preview/import route bypasses explicit production Cloudflare gates",async()=>{
 const request=new Request("https://licita.lunaris.dev.br/api/v1/companies/acme/legacy-import/apply",
 {method:"POST",headers:{"content-type":"application/json","origin":"https://licita.lunaris.dev.br"},
 body:JSON.stringify({book:completeBook(),confirm:"IMPORTAR 21 REGISTROS"})});
 let dbCalls=0;
 const env={APP_ORIGIN:"https://licita.lunaris.dev.br",DB:{
  prepare(){dbCalls++;throw Error("must not reach D1")},
  batch(){dbCalls++;throw Error("must not batch")}}};
 assert.equal(importRuntimeAllowed(request,env,"acme"),false);
 const response=await createF11ImportHandler()(request,env);
 assert.equal(response.status,503);
 assert.deepEqual(await response.json(),{error:"legacy_import_disabled"});
 assert.equal(dbCalls,0);
});
