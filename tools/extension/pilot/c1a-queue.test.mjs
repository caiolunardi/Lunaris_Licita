// C1A contract with the packaged 0.9.0. API boundary synthetic; real queue.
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
const marks={1:"m1",2:"m2",3:"m3"},fingerprint="f";
const seen=(over={})=>({box:{iv:"new"},fingerprint,missing:false,documents:[1,2,3].map(n=>({n,mark:marks[n]})),...over});
async function run(first,recover=()=>({estado:"RECUPERADO"}),wakes=30,{confirm=()=>({estado:"CADASTRADA",box:"B"}),preview=()=>seen(),age=0,review={fingerprint,marks},hook}={}){
 const local=store(),session=store();let t=1000000,confirms=0;
 const scope="a".repeat(64),calls=[],steps=[],browser={storage:{local,session},alarms:{get:async()=>true,create:async()=>{},clear:async()=>{}},runtime:{getPlatformInfo(){}}};
 const api={state:async()=>({scope}),preview:async()=>{steps.push("preview");return preview();},confirm:async(ref,box)=>{steps.push("confirm:"+box.iv);return confirm(++confirms);},finish:async()=>{steps.push("finish");return {};},
  upload:async(ref,box,n,recovery)=>{calls.push(n+(recovery?"R":""));if(n===1)return recovery?recover():first();return {estado:"IMPORTADO"};}};
 await session.set({"account:1":{ciphertext:"c",iv:"i"}});
 const q=createQueue(browser,{account:()=>api},()=>t);
 await q.enqueue({scope,pncpId:"00394452000103-1-026170/2026",box:{iv:"x"},selection:[1,2,3],sessionKey:"account:1",label:"x",...review});
 t+=age;
 for(let i=0;i<wakes;i++){await q.wake();t+=60000;await hook?.({i,session});}
 return {job:jobsOf(await local.get(null))[0],calls,steps};
}
const refuse=(code,status)=>()=>{throw fail(code,status);};
const reasons=job=>job.results.map(r=>[r.n,r.state,r.reason]);
test("C1A: fila 0.9.0 empacotada é a do código-fonte",()=>assert.equal(sha(readFileSync(packaged)),sha(readFileSync(source))));
test("fila 0.9.0 · recusa definitiva fica só no arquivo, sem repetir",async()=>{
 for(const [code,status] of [["unavailable",415],["document_format_not_supported",415],["document_size_not_supported",413]]){
  const {job,calls}=await run(refuse(code,status));
  assert.equal(job.stage,"partial");assert.deepEqual(calls,["1","2","3"]);assert.deepEqual(job.results[0],{n:1,state:"INCOMPATIBLE",reason:code});
 }
 for(const code of ["document_source_unconfirmed","document_selection_stale"]){
  const {job,calls}=await run(refuse(code,409));
  assert.equal(job.stage,"partial");assert.deepEqual(calls,["1","2","3"]);assert.deepEqual(job.results[0],{n:1,state:"FAILED",reason:code});
 }
});
test("fila 0.9.0 · falha passageira do PNCP: o arquivo vai para o fim e tem três tentativas",async()=>{
 for(const [code,status] of [["document_source_unavailable",503],["document_integrity_unconfirmed",409],["document_source_changed",409]]){
  const {job,calls}=await run(refuse(code,status));
  assert.equal(job.stage,"partial");assert.deepEqual(calls,["1","2","3","1","1"]);assert.deepEqual(reasons(job).at(-1),[1,"FAILED",code]);
 }
 let tries=0;
 const back=await run(()=>{if(++tries<3)throw fail("document_source_unavailable",503);return {estado:"IMPORTADO"};});
 assert.equal(back.job.stage,"done");assert.deepEqual(back.calls,["1","2","3","1","1"]);assert.equal(back.job.retryAt,undefined);
});
test("fila 0.9.0 · envio incerto é conferido antes de qualquer repetição",async()=>{
 for(const [code,status] of [["document_upload_uncertain",409],["network",0]]){
  const {job,calls}=await run(refuse(code,status));
  assert.equal(job.stage,"done");assert.deepEqual(calls,["1","1R","2","3"]);assert.equal(job.results[0].state,"RECUPERADO");
  const rejected=await run(refuse(code,status),refuse("document_reconciliation_required",409));
  assert.equal(rejected.job.stage,"partial");assert.deepEqual(rejected.calls,["1","1R","2","3","1","1R","1","1R"]);
  assert.deepEqual(reasons(rejected.job).at(-1),[1,"FAILED","document_reconciliation_required"]);
 }
 const unsent=await run(refuse("document_upload_uncertain",409),()=>({estado:"SEM_ENVIO_CONFIRMADO"}));
 assert.equal(unsent.job.stage,"partial");assert.equal(unsent.job.results.at(-1).reason,"not_sent");
 let sent=0;
 const later=await run(()=>{if(!sent++)throw fail("network",0);return {estado:"IMPORTADO"};},()=>({estado:"SEM_ENVIO_CONFIRMADO"}));
 assert.equal(later.job.stage,"done");assert.deepEqual(later.calls,["1","1R","2","3","1"]);
});
test("fila 0.9.0 · serviço ocupado aguarda com limite; bloqueio de acesso para o lote na hora",async()=>{
 for(const [code,status] of [["unavailable",503],["extension_rate_limited",429],["document_import_busy",409],["document_catalog_unconfirmed",409]]){
  let tries=0;
  const busy=await run(()=>{if(++tries<3)throw fail(code,status);return {estado:"IMPORTADO"};});
  assert.equal(busy.job.stage,"done",code);assert.deepEqual(busy.calls,["1","1","1","2","3"]);
  const stuck=await run(refuse(code,status));
  assert.equal(stuck.job.stage,"review");assert.equal(stuck.calls.length,7);assert.equal(stuck.steps.at(-1),"finish");
  assert.equal(stuck.job.reason,status===429?"limit":code==="unavailable"?"unknown":code);
 }
 for(const [code,status,reason] of [["preview_changed",409,"preview_changed"],["session",401,"session"],["forbidden",403,"session"]]){
  const {job,calls}=await run(refuse(code,status));
  assert.equal(job.stage,"review");assert.equal(job.reason,reason);assert.deepEqual(calls,["1"]);assert.equal(job.results.length,0);
 }
 assert.equal((await run(()=>({estado:"FONTE_INDISPONIVEL"}))).job.stage,"review");
 const known=await run(()=>({estado:"JA_IMPORTADO"}));assert.equal(known.job.stage,"done");assert.equal(known.job.results[0].state,"JA_IMPORTADO");
});
test("fila 0.9.0 · prévia vencida é refeita só quando nada do que foi conferido mudou",async()=>{
 const sent=()=>({estado:"IMPORTADO"});
 const fresh=await run(sent);assert.deepEqual(fresh.steps,["confirm:x","finish"]);
 const old=await run(sent,undefined,30,{age:600000});
 assert.equal(old.job.stage,"done");assert.deepEqual(old.steps,["preview","confirm:new","finish"]);
 for(const change of [{fingerprint:"g"},{documents:[1,2].map(n=>({n,mark:marks[n]}))},{documents:[1,2,3].map(n=>({n,mark:"z"}))}]){
  const stop=await run(sent,undefined,30,{age:600000,preview:()=>seen(change)});
  assert.equal(stop.job.stage,"review");assert.equal(stop.job.reason,"preview_changed");assert.deepEqual(stop.steps,["preview"]);assert.deepEqual(stop.calls,[]);
 }
 // A job queued by 0.8.1 has no fingerprint: never confirm for the person.
 const legacy=await run(sent,undefined,30,{age:600000,review:{}});assert.equal(legacy.job.reason,"preview_changed");assert.deepEqual(legacy.calls,[]);
 // Files not listed right now is a source problem, not a change.
 let asked=0;
 const listed=await run(sent,undefined,30,{age:600000,preview:()=>++asked===1?seen({missing:true,documents:[]}):seen()});
 assert.equal(listed.job.stage,"done");assert.deepEqual(listed.steps,["preview","preview","confirm:new","finish"]);
});
test("fila 0.9.0 · resposta do cadastro perdida encontra a ficha em vez de parar ou duplicar",async()=>{
 const lost=await run(()=>({estado:"IMPORTADO"}),undefined,30,{confirm:n=>{if(n===1)throw fail("network",0);return {estado:"JA_CADASTRADA",box:"B"};}});
 assert.equal(lost.job.stage,"done");assert.equal(lost.job.record,"JA_CADASTRADA");assert.deepEqual(lost.steps,["confirm:x","preview","confirm:new","finish"]);
 const expired=await run(()=>({estado:"IMPORTADO"}),undefined,30,{confirm:n=>{if(n===1)throw fail("expired",409);return {estado:"CADASTRADA",box:"B"};}});
 assert.equal(expired.job.stage,"done");
 const down=await run(()=>({estado:"IMPORTADO"}),undefined,40,{confirm:refuse("pncp_unavailable",503)});
 assert.equal(down.job.stage,"review");assert.equal(down.job.reason,"pncp_unavailable");assert.equal(down.steps.filter(s=>s.startsWith("confirm")).length,7);
 const refused=await run(()=>({}),undefined,30,{confirm:refuse("drive_root_unavailable",409)});
 assert.equal(refused.job.stage,"review");assert.equal(refused.job.reason,"drive_root_unavailable");assert.deepEqual(refused.steps,["confirm:x"]);
});
test("fila 0.9.0 · trocar a conta no meio interrompe sem enviar com a outra",async()=>{
 const {job,calls}=await run(refuse("document_source_unavailable",503),undefined,10,{hook:({i,session})=>i===0?session.set({"account:1":{ciphertext:"other",iv:"i"}}):null});
 assert.equal(job.stage,"review");assert.equal(job.reason,"session");assert.deepEqual(calls,["1","2","3","1"]);
});
