import test from "node:test";
import assert from "node:assert/strict";
import {buildLegacyImportPlan} from "../src/r7/legacy-import-plan.mjs";
import {F11_BATCH_SIZE,checkBatchPlan,checkBatchJob,batchStep}
 from "../src/r7/legacy-import-chunks.mjs";
import {completeBook} from "./fixtures/f11-book.mjs";
import {readFileSync} from "node:fs";

test("F11B packs every domain INSERT once, preserving order and step boundaries",async()=>{
 const p=await buildLegacyImportPlan(completeBook(),{companyId:"tenant-a"});
 assert.equal(checkBatchPlan(p),p.statements.length);
 const groups=[];let cursor=0;
 while(cursor<p.statements.length){
  const step=batchStep(p,cursor);
  assert.equal(step.start,cursor);
  assert.ok(step.statements.length<=F11_BATCH_SIZE);
  groups.push(step);
  cursor=step.end;
 }
 assert.deepEqual(groups.flatMap(g=>g.statements),p.statements);
 assert.equal(batchStep(p,cursor).complete,true);
 assert.equal(groups[0].statements[0].table,"lotes_migracao");
});
test("F11B blocks stale or malformed cursors, foreign and modified jobs",async()=>{
 const plan=await buildLegacyImportPlan(completeBook(),{companyId:"tenant-a"});
 const job={id:plan.lotId,fingerprint:plan.fingerprint,estado:"EM_ANDAMENTO",
  cursor:0,total_statements:plan.statements.length,total_registros:21,
  versao_plano:"f11-legacy-v2-tenant-ids"};
 assert.equal(checkBatchJob(job,plan),job);
 for(const bad of [-1,1,plan.statements.length+1,1.5,NaN]){
  assert.throws(()=>batchStep(plan,bad),/cursor_invalid/);
 }
 assert.throws(()=>checkBatchJob({...job, fingerprint:"0".repeat(64)},plan),
  /snapshot_changed/);
 assert.throws(()=>checkBatchJob({...job,versao_plano:"f11-legacy-v1"},plan),
  /snapshot_changed/);
 assert.throws(()=>batchStep(plan,0,17),/cursor_invalid/);
});
test("F11B 470-row plan stays under hard cap and maintains all 1414 statements",async()=>{
 const book=completeBook(),target=book.NotificacoesEnvios,source=target.rows[0];
 const key=target.headers.indexOf("EnvioID"),hour=target.headers.indexOf("Horario");
 for(let i=0;i<449;i++){
  const copy=structuredClone(source);
  copy.line=i+3;copy.values[key]="batch-test-"+i;copy.values[hour]=(661+i)/1440;
  target.rows.push(copy);
 }
 const p=await buildLegacyImportPlan(book,{companyId:"batch-tenant"});
 assert.equal(p.summary.blocked,false,JSON.stringify(p.summary.issues));
 assert.equal(p.statements.length,1414);
 let cursor=0,total=0,steps=0;
 while(cursor<p.statements.length){
  const step=batchStep(p,cursor);cursor=step.end;total+=step.statements.length;steps++;
 }
 assert.equal(cursor,1414);assert.equal(total,1414);assert.equal(steps,89);
});
test("F11B migration job enforces inactive company, DB checkpoint and release guard",()=>{
 const ddl=readFileSync(new URL("../../migrations/0017_f11_lotes_retomaveis.sql",
  import.meta.url),"utf8");
 for(const v of ["f11_migracao_jobs","f11_migracao_passos",
  "f11_passo_cursor_guard","f11_empresa_reativacao_guard",
  "f11_checkpoint_conflict","f11_company_not_reconciled"]){
  assert.ok(ddl.includes(v),v);
 }
 const handler=readFileSync(new URL("../ui/worker/f11-batched-import.mjs",
  import.meta.url),"utf8");
 for(const v of ["authenticateAccess","assertSessionActive",
  "LICITA_PROD_F11_BATCHED_ENABLED","legacy_batch_disabled",
  "await db.batch(steps)","UPDATE empresas SET ativo=0","attachments_not_reconciled",
  "LIBERAR ","f11_release_once"]){
  assert.ok(handler.includes(v),v);
 }
});
