import test from "node:test";
import assert from "node:assert/strict";
import {prepareSelectedDocuments,readSelectedPdf} from "../src/extension/document-preflight.mjs";
const pncpId="11222333000144-1-000001/2026",prefix="https://pncp.gov.br/pncp-api/v1/orgaos/11222333000144/compras/2026/1/arquivos/";
const doc=(n,over={})=>({sequencialDocumento:n,ativo:true,urlOficial:prefix+n,...over});
const env=(docs,coverage="completa")=>({importacaoDisponivel:false,cobertura:{arquivos:coverage},contratacao:{identidade:{numeroControlePncp:pncpId},documentos:docs}});
const select=(docs,sequenciais)=>prepareSelectedDocuments(env(docs),{pncpId,sequenciais});
test("R164B.2: plano inclui somente selecionados e preserva identidade",()=>{
 const plan=select([doc(1),doc(2),doc(3)],[3,1]);assert.deepEqual(plan.map(x=>x.sequencial),[3,1]);assert.ok(plan.every(x=>x.identity==="pncp:11222333000144:2026:1"));assert.ok(!plan.some(x=>x.url===prefix+2));
});
test("R164B.2: seleção estrita, sem metadados do navegador",()=>{
 for(const seq of [[],[1,1],["1"],[0],Array.from({length:21},(_,i)=>i+1)])assert.throws(()=>select([doc(1)],seq));
 assert.throws(()=>prepareSelectedDocuments(env([doc(1)]),{pncpId,sequenciais:[1],url:prefix+1}));
});
test("R164B.2: catálogo parcial, obsoleto, inativo e ambiguo bloqueados",()=>{
 assert.throws(()=>prepareSelectedDocuments(env([doc(1)],"parcial"),{pncpId,sequenciais:[1]}));
 for(const docs of [[],[doc(1),doc(1)],[doc(1,{ativo:false})],[doc(1,{urlOficial:"https://evil.invalid"})],[doc(1,{urlOficial:prefix+"2"})]])assert.throws(()=>select(docs,[1]));
});
test("R164B.2: leitura PDF limitada, hash e nome determinístico",async()=>{
 const [entry]=select([doc(1),doc(2)],[2]);
 const payload="%PDF-1.7\nsynthetic\n%%EOF";
 const got=await readSelectedPdf(entry,{fetchFn:async(u,o)=>{assert.equal(u,prefix+2);assert.equal(o.redirect,"manual");assert.equal(o.credentials,"omit");return new Response(payload,{headers:{"content-type":"application/pdf"}});}});
 assert.equal(new TextDecoder().decode(got.bytes),payload);assert.equal(got.size,payload.length);assert.match(got.sha256,/^[0-9a-f]{64}$/);assert.equal(got.name,"PNCP-11222333000144-2026-1-anexo-2.pdf");
});
test("R164B.2: bloqueia URL forjada, MIME incompatível, conteúdo falso e tamanho",async()=>{
 const [entry]=select([doc(1)],[1]);
 await assert.rejects(()=>readSelectedPdf({...entry,url:"https://evil.invalid"},{fetchFn:async()=>assert.fail("unexpected fetch")}));
 for(const [body,headers,status] of [["%PDF-1.7",{"content-type":"text/html"},415],["<html>",{"content-type":"application/pdf"},409],["%PDF-1.7",{"content-type":"application/pdf","content-length":"8388609"},413],["%PDF-1.7",{"content-type":"application/pdf","content-length":"99"},409],[new Uint8Array(8388609),{"content-type":"application/pdf"},413]])await assert.rejects(()=>readSelectedPdf(entry,{fetchFn:async()=>new Response(body,{headers}),sleep:async()=>{}}),{status});
});

test("C1A: PNCP octet-stream chunked, MIME allowlist and completeness",async()=>{
 const [entry]=select([doc(1)],[1]);
 const payload="%PDF-1.5\nsynthetic\n%%EOF\n";
 for(const mime of ["application/octet-stream","Application/PDF; charset=binary"]){
  const file=await readSelectedPdf(entry,{fetchFn:async()=>new Response(new TextEncoder().encode(payload),{headers:{"content-type":mime}})});
  assert.equal(file.size,payload.length);
  assert.equal(file.mime,"application/pdf");
 }
 for(const mime of [null,"text/html","application/json","application/zip"]){
  let calls=0;await assert.rejects(readSelectedPdf(entry,{fetchFn:async()=>{calls++;return new Response(new TextEncoder().encode(payload),{headers:mime?{"content-type":mime}:{}});}}),{status:415});assert.equal(calls,1);
 }
 let calls=0;
 await assert.rejects(readSelectedPdf(entry,{sleep:async()=>{},fetchFn:async()=>{calls++;return new Response("%PDF-1.5\ntruncated",{headers:{"content-type":"application/octet-stream"}});}}),{code:"document_integrity_unconfirmed"});
 assert.equal(calls,3);
 calls=0;await assert.rejects(readSelectedPdf(entry,{fetchFn:async()=>{calls++;return new Response("PKfake%%EOF",{headers:{"content-type":"application/octet-stream"}});}}),{status:415,code:"document_format_not_supported"});assert.equal(calls,1);
});
test("C1A: retry scoped to binary GET, deadlines and Retry-After",async()=>{
 const [entry]=select([doc(1)],[1]);const pdf=()=>new Response("%PDF-1.5\n%%EOF",{headers:{"content-type":"application/octet-stream"}});
 let t=0,calls=0;const waits=[];
 const options={now:()=>t,random:()=>0.5,sleep:async ms=>{waits.push(ms);t+=ms;}};
 await readSelectedPdf(entry,{...options,fetchFn:async()=>++calls<3?new Response(null,{status:503}):pdf()});
 assert.equal(calls,3);assert.deepEqual(waits,[2000,6000]);
 for(const [status,headers] of [[403,{}],[302,{location:"https://evil.invalid"}],[429,{"retry-after":"11"}],[429,{}],[500,{}]]){
  calls=0;await assert.rejects(readSelectedPdf(entry,{...options,fetchFn:async()=>{calls++;return new Response(null,{status,headers});}}),{status:503});assert.equal(calls,1);
 }
 calls=0;t=0;waits.length=0;
 await readSelectedPdf(entry,{...options,fetchFn:async()=>++calls===1?new Response(null,{status:429,headers:{"retry-after":"3"}}):pdf()});
 assert.deepEqual(waits,[3000]);
 calls=0;t=0;await assert.rejects(readSelectedPdf(entry,{...options,deadline:34000,fetchFn:async()=>{calls++;return pdf();}}),{status:503});assert.equal(calls,0);
 calls=0;t=0;await assert.rejects(readSelectedPdf(entry,{...options,fetchFn:async()=>{calls++;t+=15000;return new Response(null,{status:503});}}),{status:503});assert.equal(calls,2);
});

test("C1A-R1: retry-after zero ou passado tem piso, data usa relógio injetado",async()=>{
 const [entry]=select([doc(1)],[1]);let t=Date.UTC(2026,11,15),calls=0;const waits=[];
 for(const h of ["0","-1",new Date(t-10000).toUTCString()]){
  calls=0;waits.length=0;
  await readSelectedPdf(entry,{now:()=>t,sleep:async ms=>{waits.push(ms);t+=ms;},fetchFn:async()=>++calls===1?new Response(null,{status:429,headers:{"retry-after":h}}):new Response("%PDF-1.5\n%%EOF",{headers:{"content-type":"application/octet-stream"}})});
  assert.equal(calls,2);assert.deepEqual(waits,[1000]);
 }
});
