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
 for(const [body,headers,status] of [["%PDF-1.7",{"content-type":"text/html"},415],["<html>",{"content-type":"application/pdf"},409],["%PDF-1.7",{"content-type":"application/pdf","content-length":"8388609"},413],["%PDF-1.7",{"content-type":"application/pdf","content-length":"99"},409],[new Uint8Array(8388609),{"content-type":"application/pdf"},413]])await assert.rejects(()=>readSelectedPdf(entry,{fetchFn:async()=>new Response(body,{headers})}),{status});
});
