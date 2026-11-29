// F11 - SQLite/D1 Miniflare LOCAL: M001-M018, FKs, transacao e isolamento.
// Nenhum acesso a Cloudflare remoto, OAuth, email, Google Drive ou dados reais.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {webcrypto} from "node:crypto";
import {Miniflare} from "miniflare";
import {buildLegacyImportPlan} from "../src/r7/legacy-import-plan.mjs";
import {completeBook} from "../tests/fixtures/f11-book.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;

const dbID="10000000-0000-4000-8000-000000000116";
let mf,db;
const py=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
function splitSQL(source){
 const script=["import sqlite3,json,sys","s='';a=[]",
  "for line in sys.stdin:",
  "  if line.lstrip().startswith('--'):continue",
  "  s+=line",
  "  if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''",
  "if s.strip():raise RuntimeError('SQL incompleto')",
  "print(json.dumps(a))"].join("\n");
 return JSON.parse(execFileSync(py,["-c",script],{
  input:source,encoding:"utf8",maxBuffer:10*1024*1024}));
}
before(async()=>{
 mf=new Miniflare({scriptPath:"web/ui/worker/test-local-entry.mjs",modules:true,
  modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],cf:false,
  compatibilityDate:"2026-08-06",d1Databases:{DB:dbID}});
 db=await mf.getD1Database("DB");
 const names=readdirSync("migrations").filter(name=>/^00\d\d_.*\.sql$/.test(name)).sort();
 assert.equal(names.length,20,"M001 a M020 esperadas (M019 cache PNCP R160, M020 sessões do radar R161)");
 assert.ok(names.some(n=>n==="0015_financeiro_receitas_recorrentes_e_evidencias.sql"));
 assert.ok(names.some(n=>n==="0016_f11_legado_staging.sql"));
 assert.ok(names.some(n=>n==="0017_f11_lotes_retomaveis.sql"));
 assert.ok(names.some(n=>n==="0018_f11d_intencoes_pendentes.sql"));
 for(const name of names){
  let k=0;
  for(const sql of splitSQL(readFileSync("migrations/"+name,"utf8"))){
   try{await db.prepare(sql).run();}
   catch(e){throw Error(name+" #"+k+" : "+String(e));}
   k++;
  }
 }
 for(const [id,title] of [["test-tenant-1","TESTE - Destino F11"],
   ["test-tenant-2","TESTE - Outro tenant"]]){
   await db.prepare("INSERT INTO empresas(id,nome) VALUES(?,?)").bind(id,title).run();
 }
});
after(async()=>{await mf?.dispose();});
async function count(table,company="test-tenant-1"){
 return Number((await db.prepare("SELECT COUNT(*) AS n FROM "+table+" WHERE empresa_id=?")
 .bind(company).first()).n);
}
test("M016 preserves M015 and 21-tab staged relational import commits atomically",async()=>{
 const plan=await buildLegacyImportPlan(completeBook(),{companyId:"test-tenant-1"});
 assert.equal(plan.summary.records,21);
 assert.equal(plan.summary.blocked,false,JSON.stringify(plan.summary.issues));
 assert.ok(plan.statements.length>=65);
 const applied=await db.batch(plan.statements.map(st=>db.prepare(st.sql).bind(...st.args)));
 assert.equal(applied.length,plan.statements.length);
 assert.ok(applied.every(r=>r.success===true&&r.meta?.changes===1));
 assert.equal(await count("legado_linhas"),21);
 assert.equal(await count("migracao_referencias"),21);
 assert.equal(await count("notificacoes_envios"),1);
 assert.equal(await count("titulos_pagar"),1);
 assert.equal(await count("titulo_baixas"),1);
 assert.equal(await count("legado_anexos_pendentes"),1);
 assert.equal(await count("fluxo_receita_regras"),0);
 assert.equal(await count("fluxo_receita_lancamentos"),0);
 const balance=await db.prepare("SELECT SUM(valor_nominal_cent) AS n FROM titulos_pagar WHERE empresa_id=?")
 .bind("test-tenant-1").first();
 assert.equal(balance.n,10000);
 const audit=await db.prepare("SELECT COUNT(*) AS n FROM eventos_auditoria WHERE empresa_id=? AND origem_dado='LEGADO'")
 .bind("test-tenant-1").first();
 assert.equal(audit.n,1);
 const aviso=await db.prepare("SELECT ativo FROM notificacoes_preferencias WHERE empresa_id=?")
 .bind("test-tenant-1").first();
 assert.equal(aviso.ativo,0);
 const broken=await db.prepare("PRAGMA foreign_key_check").all();
 assert.equal(broken.results.length,0);
 const other=await count("legado_linhas","test-tenant-2");
 assert.equal(other,0);
});
test("second application of same fingerprint fails without creating duplicate entries",async()=>{
 const plan=await buildLegacyImportPlan(completeBook(),{companyId:"test-tenant-1"});
 await assert.rejects(
  ()=>db.batch(plan.statements.map(s=>db.prepare(s.sql).bind(...s.args))),
  /UNIQUE|constraint|failed/i);
 assert.equal(await count("legado_linhas"),21);
 assert.equal(await count("titulo_baixas"),1);
});
test("cross-tenant batch insert fails against composite staging FK",async()=>{
 await assert.rejects(()=>db.prepare(
  "INSERT INTO legado_linhas(id,empresa_id,lote_id,aba,id_origem,linha_planilha,sha256,dados_json,estado) "+
  "VALUES(?,?,?,?,?,?,?,?,?)").bind("forbidden-cross-tenant","test-tenant-2",
    "does-not-exist","Boletos","b1",2,"a".repeat(64),"{}","PENDENTE").run(),
  /FOREIGN KEY|constraint|failed/i);
 assert.equal(await count("legado_linhas","test-tenant-2"),0);
});

test("470 synthetic rows: a single D1 batch does not silently truncate",async()=>{
 const company="test-tenant-3";
 await db.prepare("INSERT INTO empresas(id,nome) VALUES(?,?)").bind(company,"TESTE - 470").run();
 const book=completeBook(),tab=book.NotificacoesEnvios;
 const original=tab.rows[0].values;
 const idIndex=tab.headers.indexOf("EnvioID"),timeIndex=tab.headers.indexOf("Horario");
 for(let i=0;i<449;i++){
  const values=[...original];
  values[idIndex]="synthetic-notice-"+i;
  values[timeIndex]=(661+i)/1440;
  tab.rows.push({line:i+3,values});
 }
 const plan=await buildLegacyImportPlan(book,{companyId:company});
 assert.equal(plan.summary.records,470);
 assert.equal(plan.summary.blocked,false,JSON.stringify(plan.summary.issues.slice(0,5)));
 assert.ok(plan.statements.length>=1400);
 const saved=await db.batch(plan.statements.map(x=>db.prepare(x.sql).bind(...x.args)));
 assert.equal(saved.length,plan.statements.length);
 assert.ok(saved.every(x=>x.success===true));
 assert.equal(await count("legado_linhas",company),470);
 assert.equal(await count("notificacoes_envios",company),450);
 // A origem "o1" existe nas duas empresas, mas IDs D1 jamais se sobrepoem.
 const firstOrg=await db.prepare("SELECT id FROM orgaos WHERE empresa_id=?")
  .bind("test-tenant-1").first();
 const secondOrg=await db.prepare("SELECT id FROM orgaos WHERE empresa_id=?")
  .bind(company).first();
 assert.ok(firstOrg?.id&&secondOrg?.id);
 assert.notEqual(firstOrg.id,secondOrg.id);
 const secondLic=await db.prepare("SELECT orgao_id FROM licitacoes WHERE empresa_id=?")
  .bind(company).first();
 assert.equal(secondLic.orgao_id,secondOrg.id);
 const preserved=await db.prepare("SELECT id_origem,id_destino FROM legado_linhas "+
  "WHERE empresa_id=? AND aba='Orgaos' LIMIT 1").bind(company).first();
 assert.equal(preserved.id_origem,"o1");
 assert.equal(preserved.id_destino,secondOrg.id);
 const secondBill=await db.prepare("SELECT id FROM titulos_pagar WHERE empresa_id=?")
  .bind(company).first();
 const secondPayment=await db.prepare("SELECT titulo_id FROM titulo_baixas WHERE empresa_id=?")
  .bind(company).first();
 assert.equal(secondPayment.titulo_id,secondBill.id);
 assert.equal(await count("legado_linhas","test-tenant-1"),21,
  "segunda empresa nao altera a primeira");
 assert.equal(await count("legado_linhas","test-tenant-2"),0);
 const integrity=await db.prepare("PRAGMA foreign_key_check").all();
 assert.equal(integrity.results.length,0);
});
