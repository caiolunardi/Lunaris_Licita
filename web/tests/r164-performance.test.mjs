import test from "node:test";
import assert from "node:assert/strict";
import {createController} from "../../extension/chrome/session.mjs";
import {randomSecret} from "../../extension/chrome/protocol.mjs";

const id = "a".repeat(32), pncpId = "11222333000144-1-000001/2026";
const url = "chrome-extension://" + id + "/";
const privatePage = page => ({id,frameId:0,tab:{id:1},url:url+page+".html?"+new URLSearchParams({pncpId})});
const docs = privatePage("documents"), review = privatePage("review"), popup = {id,url:url+"popup.html"};
const status = {type:"pncp-status",pncpIds:[pncpId]};
const operation = {type:"documents-import",pncpId,sequencial:1};
const statusResult = () => Response.json({importacaoDisponivel:false,items:[{pncpId,estado:"VINCULADA"}]});
const imported = () => Response.json({sequencial:1,estado:"IMPORTADO"});

function controller(fetchFn) {
 const stored = {"licita.session":{token:randomSecret(),companyId:"e1",expires:999999}};
 const session = {setAccessLevel:async()=>{},get:async()=>({...stored}),remove:async k=>delete stored[k]};
 const chrome = {runtime:{id,getURL:p=>url+p},storage:{session},tabs:{create:async()=>{}}};
 return createController({chrome,fetchFn,now:()=>1000});
}

test("F08: consulta privada lenta não impede importar documento", async () => {
 const entered=Promise.withResolvers(), release=Promise.withResolvers();
 const dispatch=controller(async path=>{
  if (path.endsWith("/status")) { entered.resolve(); await release.promise; return statusResult(); }
  assert.ok(path.endsWith("/documents-import"));
  return imported();
 });
 const reading=dispatch(status,review);
 await entered.promise;
 try {
  const result=await dispatch(operation,docs);
  assert.equal(result.ok,true,JSON.stringify(result));
  assert.equal(result.result.estado,"IMPORTADO");
 } finally { release.resolve(); await reading; }
});

test("F08: importação em curso permite leitura e navegação neutra, sem segunda escrita", async () => {
 const entered=Promise.withResolvers(), release=Promise.withResolvers();
 let writes=0;
 const dispatch=controller(async path=>{
  if(path.endsWith("/status"))return statusResult();
  writes++;entered.resolve();await release.promise;
  return imported();
 });
 const writing=dispatch(operation,docs);
 await entered.promise;
 try {
  assert.equal((await dispatch(status,review)).ok,true);
  const portal={...review,url:"https://pncp.gov.br/app/editais/11222333000144/2026/1"};
  assert.deepEqual(await dispatch({type:"pncp-review",pncpId},portal),{ok:true});
  assert.equal((await dispatch(operation,portal)).error,"forbidden");
  for (const type of ["documents-import","documents-reconcile","documents-abandon"]) {
   const m={...operation,type};
   if(type==="documents-abandon")m.jobId=crypto.randomUUID();
   assert.deepEqual(await dispatch(m,docs),{ok:false,error:"busy"});
  }
 } finally { release.resolve(); await writing; }
 assert.equal(writes,1);
 assert.equal((await dispatch(operation,docs)).ok,true);
 assert.equal(writes,2);
});

test("F08: fila limitada prossegue após falha e saída preserva a fronteira da sessão", async () => {
 const entered=Promise.withResolvers(), release=Promise.withResolvers(), calls=[];
 const dispatch=controller(async path=>{
  calls.push(path.split("/").pop());
  if(calls.length===1){entered.resolve();await release.promise;throw Error("offline");}
  if(path.endsWith("/revoke"))return Response.json({revoked:true});
  return statusResult();
 });
 const first=dispatch(status,review);
 await entered.promise;
 const second=dispatch(status,review);
 try {
  assert.equal((await dispatch(status,review)).error,"busy");
  assert.deepEqual(calls,["status"]);
  const closing=dispatch({type:"disconnect"},popup);
  assert.equal((await dispatch(operation,docs)).error,"busy");
  assert.equal((await dispatch({type:"connect",companyId:"e1"},popup)).error,"busy");
  release.resolve();
  assert.equal((await first).error,"unavailable");
  assert.equal((await second).ok,true);
  assert.equal((await closing).revoked,true);
  assert.equal((await dispatch(operation,docs)).error,"unauthorized");
  assert.deepEqual(calls,["status","status","revoke"]);
 } finally { release.resolve(); }
});

test("F08: recusa de capacidade é distinta de envio incerto e quota", async () => {
 for(const [status,error,expected] of [[409,"document_import_busy","busy"],[409,"document_upload_uncertain","reconciliation_required"],[429,"extension_rate_limited","rate_limited"]]){
  const dispatch=controller(async()=>Response.json({error},{status}));
  assert.deepEqual(await dispatch(operation,docs),{ok:false,error:expected});
 }
});

test("HML-Prep: consulta isolada após resposta perdida e durante a escrita",async()=>{
 const attemptId=crypto.randomUUID(), input={...operation,attemptId};
 const lookup={...input,type:"documents-status"};
 const entered=Promise.withResolvers(),release=Promise.withResolvers();
 const calls=[];
 let estado="PREPARACAO";
 const dispatch=controller(async (path,options)=>{
  const body=JSON.parse(options.body);
  calls.push(path.split("/").pop());
  assert.deepEqual(body,{pncpId,sequencial:1,attemptId});
  if(path.endsWith("/documents-import")){
   entered.resolve();await release.promise;throw Error("response lost");
  }
  return Response.json({attemptId,sequencial:1,estado,internal:"omit"});
 });
 const writing=dispatch(input,docs);await entered.promise;
 try{
  assert.deepEqual(await dispatch(lookup,docs),{ok:true,result:{sequencial:1,estado}});
 }finally{release.resolve();}
 assert.equal((await writing).error,"unavailable");
 estado="VERIFICADA";
 assert.deepEqual(await dispatch(lookup,docs),{ok:true,result:{sequencial:1,estado}});
 assert.deepEqual(calls,["documents-import","documents-status","documents-status"]);
});

test("HML-Prep: recusa consultas sem identidade, respostas trocadas e mensagens fora da página privada",async()=>{
 const attemptId=crypto.randomUUID(),lookup={...operation,type:"documents-status",attemptId};
 let requests=0;
 const dispatch=controller(async()=>{requests++;return Response.json({attemptId:crypto.randomUUID(),sequencial:1,estado:"VERIFICADA"});});
 for(const sender of [review,popup,{...docs,frameId:1},{...docs,url:"https://pncp.gov.br/app/editais"}])
  assert.equal((await dispatch(lookup,sender)).error,"forbidden");
 for(const msg of [{...lookup,attemptId:"invalid"},{...operation,type:"documents-status"},{...lookup,jobId:attemptId},{...lookup,companyId:"e2"}])
  assert.equal((await dispatch(msg,docs)).error,"forbidden");
 assert.equal(requests,0);
 assert.equal((await dispatch(lookup,docs)).error,"invalid_response");
 assert.equal(requests,1);
});
