// C1A contract with the packaged 0.8.1. API boundary synthetic; real queue.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {sha} from "./c1a-gate.mjs";
const source=resolve("extension/prospect/queue.mjs");
const packaged=process.env.LICITA_PANEL_DIR?resolve(process.env.LICITA_PANEL_DIR,"queue.mjs"):source;
const {createQueue,jobsOf}=await import(pathToFileURL(packaged).href);
const fail=(code,status)=>Object.assign(new Error(code),{code,status});
function store(){const m=new Map();return {get:async k=>k===null?Object.fromEntries(m):m.has(k)?{[k]:structuredClone(m.get(k))}:{},set:async o=>{for(const [k,v] of Object.entries(o))m.set(k,structuredClone(v));},remove:async k=>m.delete(k)};}
async function run(first,recover=()=>({estado:"RECUPERADO"}),wakes=6){
 const local=store(),session=store();let t=1000000;
 const scope="a".repeat(64),calls=[],browser={storage:{local,session},alarms:{get:async()=>true,create:async()=>{},clear:async()=>{}}};
 const api={state:async()=>({scope}),confirm:async()=>({estado:"CADASTRADA",box:"B"}),finish:async()=>({}),upload:async(ref,box,n,recovery)=>{calls.push(n+(recovery?"R":""));if(n===1)return recovery?recover():first();return {estado:"IMPORTADO"};}};
 await session.set({"account:1":{ciphertext:"c",iv:"i"}});
 const q=createQueue(browser,{account:()=>api},()=>t+=50000);
 await q.enqueue({scope,pncpId:"00394452000103-1-026170/2026",box:{iv:"x"},selection:[1,2,3],sessionKey:"account:1",label:"x"});
 for(let i=0;i<wakes;i++)await q.wake();
 return {job:jobsOf(await local.get(null))[0],calls};
}
test("C1A: fila 0.8.1 empacotada isola a falha de um PDF e para nas falhas do lote",async()=>{
 assert.equal(sha(readFileSync(packaged)),sha(readFileSync(source)));
 for(const [code,status] of [["unavailable",415],["document_format_not_supported",415],["document_size_not_supported",413]]){
  const {job,calls}=await run(()=>{throw fail(code,status);});assert.equal(job.stage,"partial");assert.deepEqual(calls,["1","2","3"]);assert.equal(job.results[0].state,"INCOMPATIBLE");
 }
 for(const [code,status] of [["document_source_unavailable",503],["document_integrity_unconfirmed",409],["document_source_unconfirmed",409],["document_selection_stale",409]]){
  const {job,calls}=await run(()=>{throw fail(code,status);});assert.equal(job.stage,"partial");assert.deepEqual(calls,["1","2","3"]);assert.deepEqual(job.results[0],{n:1,state:"FAILED",reason:code});
 }
 for(const [code,status] of [["unavailable",503],["limit",429],["document_catalog_unconfirmed",409],["preview_changed",409],["session",401]]){
  const {job,calls}=await run(()=>{throw fail(code,status);});assert.equal(job.stage,"review");assert.deepEqual(calls,["1"]);assert.equal(job.results.length,0);
 }
 for(const code of ["document_upload_uncertain","network"]){
  const {job,calls}=await run(()=>{throw fail(code,code==="network"?0:409);});assert.equal(job.stage,"done");assert.deepEqual(calls,["1","1R","2","3"]);assert.equal(job.results[0].state,"RECUPERADO");
  const rejected=await run(()=>{throw fail(code,code==="network"?0:409);},()=>{throw fail("document_reconciliation_required",409);});assert.equal(rejected.job.stage,"partial");assert.deepEqual(rejected.calls,["1","1R","2","3"]);assert.equal(rejected.job.results[0].reason,"document_reconciliation_required");
 }
 const unknown=await run(()=>({estado:"FONTE_INDISPONIVEL"}));assert.equal(unknown.job.stage,"review");
 const known=await run(()=>({estado:"JA_IMPORTADO"}));assert.equal(known.job.stage,"done");assert.equal(known.job.results[0].state,"JA_IMPORTADO");
 const unsent=await run(()=>{throw fail("document_upload_uncertain",409);},()=>({estado:"SEM_ENVIO_CONFIRMADO"}));assert.equal(unsent.job.stage,"partial");assert.equal(unsent.job.results[0].reason,"not_sent");
 let tries=0;
 const busy=await run(()=>{if(++tries<3)throw fail("document_import_busy",409);return {estado:"IMPORTADO"};});assert.equal(busy.job.stage,"done");assert.deepEqual(busy.calls,["1","1","1","2","3"]);
 const stuck=await run(()=>{throw fail("document_import_busy",409);},undefined,20);assert.equal(stuck.job.stage,"review");assert.equal(stuck.job.reason,"document_import_busy");assert.equal(stuck.calls.length,7);
});
