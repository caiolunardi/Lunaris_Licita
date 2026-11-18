import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {LEGACY_FIELD_KEYS} from "../src/r7/legacy-field-keys.mjs";
import {IMPORT_ORDER,cents,thousandths,civil,hhmm}
 from "../src/r7/legacy-import-transform.mjs";
import {buildLegacyImportPlan} from "../src/r7/legacy-import-plan.mjs";
import {importRuntimeAllowed,createF11ImportHandler} from "../ui/worker/f11-legacy-import.mjs";

import {completeBook} from "./fixtures/f11-book.mjs";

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
  readFileSync(new URL("../../migrations/0016_f11_legado_staging.sql",import.meta.url),"utf-8")].join("\n");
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

test("F11 preview blocks missing NOT NULL fields before D1 apply",async()=>{
 const book=completeBook(),headers=book.Boletos.headers;
 book.Boletos.rows[0].values[headers.indexOf("TipoBoleto")]=null;
 const plan=await buildLegacyImportPlan(book,{companyId:"test-tenant-1"});
 assert.equal(plan.summary.blocked,true);
 assert.ok(plan.summary.issues.some(x=>x.code==="schema_required_null_tipo"));
});
test("historical notification unique collision blocks preview",async()=>{
 const book=completeBook(),row=book.NotificacoesEnvios.rows[0],copy=structuredClone(row);
 copy.line=row.line+1;
 copy.values[book.NotificacoesEnvios.headers.indexOf("EnvioID")]="historical-second-id";
 book.NotificacoesEnvios.rows.push(copy);
 const plan=await buildLegacyImportPlan(book,{companyId:"test-tenant-1"});
 assert.equal(plan.summary.blocked,true);
 assert.ok(plan.summary.issues.some(x=>x.code==="duplicate_historical_notification_slot"));
 assert.equal(plan.summary.records,22);
});
test("empty physical rows do not inflate sourceCounts",async()=>{
 const book=completeBook();
 book.Orgaos.rows.push({line:900,values:book.Orgaos.headers.map(()=>null)});
 const plan=await buildLegacyImportPlan(book,{companyId:"test-tenant-1"});
 assert.equal(plan.summary.records,21);
 assert.equal(plan.summary.sourceCounts.Orgaos,1);
});
test("destination occupancy gate checks M015 and previous documents",()=>{
 const code=readFileSync(new URL("../ui/worker/f11-legacy-import.mjs",import.meta.url),"utf8");
 for(const name of ["fluxo_receita_regras","fluxo_receita_lancamentos",
  "fluxo_receita_eventos","financeiro_anexos","documentos","notificacoes_envios",
  "lotes_migracao"])assert.ok(code.includes("FROM "+name+" WHERE empresa_id=?"));
 assert.ok(code.includes(".bind(...Array(21).fill(company))"));
});

test("identidades D1 F11 são únicas por empresa/aba, mantendo IDs de origem e FKs",async()=>{
 const book=completeBook();
 const [a,b,aAgain]=await Promise.all([
  buildLegacyImportPlan(book,{companyId:"test-tenant-1"}),
  buildLegacyImportPlan(book,{companyId:"test-tenant-3"}),
  buildLegacyImportPlan(book,{companyId:"test-tenant-1"})
 ]);
 const entries=(plan,table)=>plan.statements.filter(s=>s.table===table).map(s=>{
  const keys=s.sql.slice(s.sql.indexOf("(")+1,s.sql.indexOf(")")).split(",");
  assert.ok(keys,"cols: "+table);
  return Object.fromEntries(keys.map((key,index)=>[key,s.args[index]]));
 });
 const first=entries(a,"orgaos")[0],other=entries(b,"orgaos")[0];
 const firstLic=entries(a,"licitacoes")[0],otherLic=entries(b,"licitacoes")[0];
 const firstBill=entries(a,"titulos_pagar")[0],firstPayment=entries(a,"titulo_baixas")[0];
 const firstLedger=entries(a,"legado_linhas").find(x=>x.aba==="Orgaos");
 const origin=entries(a,"migracao_referencias").find(x=>x.tipo_origem==="Orgaos");
 assert.notEqual(first.id,other.id,"PK global jamais reutilizada");
 assert.match(first.id,/^f11_[a-f0-9]{60}$/);
 assert.equal(first.id,entries(aAgain,"orgaos")[0].id,"determinismo");
 assert.equal(firstLic.orgao_id,first.id);
 assert.equal(otherLic.orgao_id,other.id);
 assert.equal(firstLedger.id_origem,"o1");
 assert.equal(firstLedger.id_destino,first.id);
 assert.equal(origin.id_origem_estavel,"o1");
 assert.equal(origin.id_destino,first.id);
 assert.equal(firstPayment.titulo_id,firstBill.id);
 assert.equal(a.fingerprint,b.fingerprint,"mesma planilha, fingerprint da fonte igual");
 assert.notEqual(a.lotId,b.lotId,"lote de cada empresa independente");
 const allIds=entries(a,"orgaos").concat(entries(a,"fornecedores"),
  entries(a,"licitacoes"),entries(a,"operacoes")).map(x=>x.id);
 assert.equal(new Set(allIds).size,allIds.length,"IDs distintos entre abas");
});
