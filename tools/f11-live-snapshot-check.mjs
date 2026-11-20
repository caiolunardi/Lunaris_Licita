#!/usr/bin/env node
// F11C: auditoria 100% LOCAL do snapshot privado. Nao acessa D1, Cloudflare,
// Google, rede, nem grava arquivos. Nunca imprime linhas ou dados pessoais.
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {createHash,webcrypto} from "node:crypto";
import {inspectLegacyWorkbook} from "../web/src/r7/legacy-snapshot-core.mjs";
import {buildLegacyImportPlan} from "../web/src/r7/legacy-import-plan.mjs";
import {checkBatchPlan,F11_BATCH_SIZE} from "../web/src/r7/legacy-import-chunks.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const MAX_BYTES=1500000;
const path=process.argv[2];
if(!path||process.argv.length!==3){
 console.error("Uso: node tools/f11-live-snapshot-check.mjs <caminho-privado-rows.json>");
 process.exit(2);
}
async function main(){
 const bytes=readFileSync(resolve(path));
 if(bytes.byteLength<20||bytes.byteLength>MAX_BYTES)
  throw Error("f11_snapshot_size_out_of_range");
 let book;try{book=JSON.parse(bytes.toString("utf8"));}
 catch{throw Error("f11_snapshot_invalid_json");}
 const integrity=await inspectLegacyWorkbook(book);
 const plan=await buildLegacyImportPlan(book,{companyId:"f11_readonly_audit"});
 const summary=plan.summary;
 let count=0;
 if(!summary.blocked)count=checkBatchPlan(plan);
 const report={
  mode:"LOCAL_READ_ONLY",
  sourceFileBytes:bytes.byteLength,
  fileSha256:createHash("sha256").update(bytes).digest("hex"),
  tabs:integrity.tabs,fields:integrity.schemaFields,
  rows:summary.records,quarantined:integrity.quarantined,
  attachmentReferences:summary.attachmentsPending,
  financial:summary.financial,
  notificationsHistorical:summary.sourceCounts.NotificacoesEnvios||0,
  warnings:summary.warnings.map(x=>({tab:x.tab,line:x.line,code:x.code})),
  issues:summary.issues.map(x=>({tab:x.tab,line:x.line,code:x.code})),
  blocked:summary.blocked,
  sqlStatements:count,
  estimatedNextRequests:count?Math.ceil(count/F11_BATCH_SIZE):null,
  migrationExecuted:false,networkUsed:false
 };
 console.log("F11_PRIVATE_SNAPSHOT_AUDIT "+JSON.stringify(report));
 if(integrity.quarantined||summary.blocked){
  console.error("F11_PRIVATE_SNAPSHOT_BLOCKED: corrigir fonte, nao iniciar BEGIN");
  process.exitCode=1;return;
 }
 console.log("F11_PRIVATE_SNAPSHOT_PREVIEW_LOCAL_PASS");
 if(summary.financial.paymentsReview>0)
  console.log("F11_RELEASE_PENDING_FINANCIAL: "+summary.financial.paymentsReview+
   " pagamento(s) exigem revisao; nao iniciar BEGIN PROD");
 if(summary.attachmentsPending>0)
  console.log("F11_RELEASE_PENDING_ATTACHMENTS: "+summary.attachmentsPending+
   " referencia(s) exigem copia e verificacao de bytes/hash; nao iniciar BEGIN PROD");
 console.log("F11_PREVIEW_NOT_PRODUCTION: validar em Worker Access/CPU e empresa vazia antes de gravar");
}
main().catch(e=>{console.error("F11_PRIVATE_SNAPSHOT_ERROR "+String(e?.message||e));process.exitCode=2;});
