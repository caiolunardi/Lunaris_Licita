// F11 H1A: 93 NEXT em Miniflare/D1 LOCAL, 100% dados sintéticos.
// Não usa Cloudflare remoto, SQL privado, Google Drive, emails, flags ou deploy.
// Métricas de parede locais NÃO são cpuTimeMs de Workers Paid.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {webcrypto} from "node:crypto";
import {performance} from "node:perf_hooks";
import {Miniflare} from "miniflare";
import {buildLegacyImportPlan} from "../src/r7/legacy-import-plan.mjs";
import {batchStep,checkBatchPlan,F11_BATCH_SIZE} from "../src/r7/legacy-import-chunks.mjs";
import {verifyImport} from "../ui/worker/f11-legacy-import.mjs";
import {completeBook} from "../tests/fixtures/f11-book.mjs";

if(!globalThis.crypto)globalThis.crypto=webcrypto;
const COMPANY="f11-h1-synthetic-only";
const TARGET_ROWS=486;
const TARGET_NEXT=93;
const DB_ID="10000000-0000-4000-8000-000000000143";

function syntheticBook(){
 const book=completeBook();
 const notices=book.NotificacoesEnvios;
 const baseline=notices.rows[0].values;
 const idIndex=notices.headers.indexOf("EnvioID");
 const timeIndex=notices.headers.indexOf("Horario");
 assert.ok(idIndex>=0&&timeIndex>=0);
 for(let i=0;i<TARGET_ROWS-21;i++){
  const values=[...baseline];
  values[idIndex]="f11-h1-notice-"+String(i).padStart(4,"0");
  // 11:01 a 18:46; slots exclusivos e dentro do mesmo dia.
  values[timeIndex]=(661+i)/1440;
  notices.rows.push({line:i+3,values});
 }
 // O fixture-base contém 1 anexo sintético. A proporção inicial de avisos
 // históricos adiciona 3 SQL por linha: gera 1462 SQL = 92 NEXT, não 93.
 // Seis referências documentais adicionais exercitam o cadastro de anexos:
 // cada referência produz 2 SQL (legado_anexos_pendentes + migracao_itens).
 // Total: 1474 SQL = 93 NEXT, preservando exatamente 486 linhas de origem.
 const docs=[
  ["Licitacoes","ArquivoEditalURL","edital"],
  ["Empenhos","ArquivoURL","empenho"],
  ["Compras","ArquivoPedidoURL","pedido"],
  ["Envios","ArquivoDespachoURL","despacho"],
  ["NotasFiscais","ArquivoPDFURL","nota-fiscal"],
  ["Recebimentos","ComprovanteURL","comprovante"]
 ];
 for(const [tab,field,slug] of docs){
  const sheet=book[tab];
  assert.equal(sheet.rows.length,1,"fixture deve ter apenas uma linha nesta aba");
  const col=sheet.headers.indexOf(field);
  assert.ok(col>=0,"campo documental aprovado em "+tab+"."+field);
  sheet.rows[0].values[col]="drive://f11-h1-fixture/"+slug+".pdf";
 }
 return book;
}
function splitSQL(sql){
 const python=["import sqlite3,json,sys","buf='';out=[]",
  "for line in sys.stdin:","  if line.lstrip().startswith('--'):continue",
  "  buf+=line",
  "  if sqlite3.complete_statement(buf.strip()):out.append(buf.strip());buf=''",
  "if buf.strip():raise RuntimeError('SQL incompleto')",
  "print(json.dumps(out))"].join("\n");
 const bin=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
 return JSON.parse(execFileSync(bin,["-c",python],{
  input:sql,encoding:"utf8",windowsHide:true,maxBuffer:12*1024*1024
 }));
}
function percentile(values,p){
 const sorted=[...values].sort((a,b)=>a-b);
 const i=Math.max(0,Math.ceil(p/100*sorted.length)-1);
 return Math.round(sorted[i]*100)/100;
}

test("H1A: 486 registros fictícios, 93 NEXT reais em D1 Miniflare e FINISH fechado",
 {timeout:240000},async()=>{
 let mf;
 try{
  // Pré-validação pura: detectar volume/cenário inválido antes de aplicar M001–M018 locais.
  const plan=await buildLegacyImportPlan(syntheticBook(),{companyId:COMPANY});
  assert.equal(plan.summary.records,TARGET_ROWS);
  assert.equal(plan.summary.blocked,false,JSON.stringify(plan.summary.issues.slice(0,3)));
  assert.equal(plan.summary.financial.paymentsReview,0);
  assert.equal(plan.summary.attachmentsPending,7,"1 anexo-base + 6 links fictícios");
  const total=checkBatchPlan(plan);
  assert.equal(total,1474,"93 NEXT devem refletir SQL real do plano, não comandos artificiais");
  assert.equal(Math.ceil(total/F11_BATCH_SIZE),TARGET_NEXT,
   "Distribuição sintética deve representar 93 NEXT; revisar fixture, não reduzir gate");
  mf=new Miniflare({
   scriptPath:"web/ui/worker/test-local-entry.mjs",modules:true,
   modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],
   cf:false,compatibilityDate:"2026-08-06",
   d1Databases:{DB:DB_ID}
  });
  const db=await mf.getD1Database("DB");
  const names=readdirSync("migrations").filter(x=>/^00\d\d_.*\.sql$/.test(x)).sort();
  assert.equal(names.length,22,"M001–M022 devem estar disponíveis apenas no D1 local (M019/M020 = R160/R161)");
  assert.equal(names.at(-1),"0022_cotacao_compra.sql");assert.equal(names.at(-2),"0021_cotacao_revisoes.sql");assert.equal(names.at(-3),"0020_busca_sessoes.sql");assert.equal(names.at(-5),"0018_f11d_intencoes_pendentes.sql");
  for(const name of names){
   let i=0;
   for(const sql of splitSQL(readFileSync("migrations/"+name,"utf8"))){
    try{await db.prepare(sql).run();}
    catch(e){throw Error("LOCAL_MIGRATION_FAILED "+name+" #"+i+" "+String(e));}
    i++;
   }
  }
  await db.prepare("INSERT INTO empresas(id,nome) VALUES(?,?)")
   .bind(COMPANY,"H1 - tenant puramente fictício").run();
  // BEGIN: empresa inativa antes do primeiro NEXT.
  const begun=await db.batch([
   db.prepare("INSERT INTO f11_migracao_jobs(id,empresa_id,fingerprint,estado,"+
    "cursor,total_statements,total_registros,resumo_json,versao_plano) "+
    "VALUES(?,?,?,'EM_ANDAMENTO',0,?,?,?,'f11-legacy-v2-tenant-ids')")
    .bind(plan.lotId,COMPANY,plan.fingerprint,total,
     plan.summary.records,JSON.stringify(plan.summary)),
   db.prepare("UPDATE empresas SET ativo=0 WHERE id=? AND ativo=1").bind(COMPANY)
  ]);
  assert.ok(begun.every(x=>x.success===true&&x.meta?.changes===1));
  let cursor=0,successfulNext=0;
  const batchMs=[];
  while(cursor<total){
   const step=batchStep(plan,cursor);
   assert.equal(step.start,cursor);
   assert.ok(step.statements.length>0&&step.statements.length<=16);
   const statements=[
    db.prepare("INSERT INTO f11_migracao_passos "+
     "(id,empresa_id,job_id,numero,inicio,fim) VALUES(?,?,?,?,?,?)")
     .bind(plan.lotId+":"+step.start,COMPANY,plan.lotId,
      step.number,step.start,step.end),
    ...step.statements.map(x=>db.prepare(x.sql).bind(...x.args)),
    db.prepare("UPDATE f11_migracao_jobs SET cursor=? "+
     "WHERE id=? AND empresa_id=? AND cursor=? AND estado='EM_ANDAMENTO'")
     .bind(step.end,plan.lotId,COMPANY,cursor)
   ];
   const t0=performance.now();
   const result=await db.batch(statements);
   batchMs.push(performance.now()-t0);
   assert.equal(result.length,statements.length);
   assert.ok(result.every(x=>x.success===true),"NEXT deve fazer commit completo");
   assert.equal(result.at(-1)?.meta?.changes,1,"checkpoint CAS avançou exatamente uma vez");
   cursor=step.end;
   successfulNext++;
   const saved=await db.prepare("SELECT cursor,estado FROM f11_migracao_jobs "+
    "WHERE id=? AND empresa_id=?").bind(plan.lotId,COMPANY).first();
   assert.equal(saved.cursor,cursor);
   assert.equal(saved.estado,"EM_ANDAMENTO");
  }
  assert.equal(successfulNext,TARGET_NEXT);
  assert.equal(cursor,total);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM f11_migracao_passos "+
   "WHERE empresa_id=? AND job_id=?").bind(COMPANY,plan.lotId).first()).n,TARGET_NEXT);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM legado_linhas "+
   "WHERE empresa_id=?").bind(COMPANY).first()).n,TARGET_ROWS);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM notificacoes_envios "+
   "WHERE empresa_id=?").bind(COMPANY).first()).n,TARGET_ROWS-20);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM legado_anexos_pendentes "+
   "WHERE empresa_id=? AND lote_id=?").bind(COMPANY,plan.lotId).first()).n,7);
  assert.equal(await verifyImport(db,COMPANY,plan),true);
  const finish=await db.prepare("UPDATE f11_migracao_jobs SET estado='CONFERENCIA' "+
   "WHERE id=? AND empresa_id=? AND cursor=total_statements AND estado='EM_ANDAMENTO'")
   .bind(plan.lotId,COMPANY).run();
  assert.equal(finish.meta?.changes,1);
  const company=await db.prepare("SELECT ativo FROM empresas WHERE id=?")
   .bind(COMPANY).first();
  assert.equal(company.ativo,0,"FINISH não reativa tenant antes de PDFs/RELEASE");
  const fk=await db.prepare("PRAGMA foreign_key_check").all();
  assert.equal(fk.results.length,0);
  console.log("F11_H1A_93NEXT_LOCAL_PASS "+JSON.stringify({
   testMode:"MINIFLARE_LOCAL_ONLY",source:"SYNTHETIC_21_TABS",
   sourceRecords:TARGET_ROWS,sqlStatements:total,nextCalls:successfulNext,
   statementsPerNext:F11_BATCH_SIZE,checkpointFinal:cursor,
   persistedLegacyRows:TARGET_ROWS,pendingSyntheticAttachments:7,
   finalState:"CONFERENCIA",
   companyRemainsInactive:true,foreignKeyViolations:0,
   localWallMsP50:percentile(batchMs,50),
   localWallMsP95:percentile(batchMs,95),
   localWallMsP99:percentile(batchMs,99),
   cloudflareCpuMs:null,cloudflareCpu60sVerified:false,
   productionTouched:false,hmlTouched:false
  }));
 }finally{await mf?.dispose();}
});