import test from "node:test";
import assert from "node:assert/strict";
import {documentMessage,projectDocuments,selectedDocuments,pncpMessage,randomSecret} from "../../extension/chrome/protocol.mjs";
import {createController} from "../../extension/chrome/session.mjs";
const id="a".repeat(32),ctl="11222333000144-1-000001/2026",url="https://pncp.gov.br/pncp-api/v1/orgaos/11222333000144/compras/2026/1/arquivos/";
const sender={id,frameId:0,url:"chrome-extension://"+id+"/documents.html?"+new URLSearchParams({pncpId:ctl}),tab:{id:2}};
const portal={id,frameId:0,url:"https://pncp.gov.br/app/editais/11222333000144/2026/1",tab:{id:1}};
const review={...portal,url:"chrome-extension://"+id+"/review.html?"+new URLSearchParams({pncpId:ctl})};
const doc=(n,over={})=>({sequencialDocumento:n,titulo:"Anexo "+n,tipo:"Edital",ativo:true,urlOficial:url+n,...over});
const envelope=(docs,coverage="completa")=>({contratacao:{identidade:{numeroControlePncp:ctl},documentos:docs},cobertura:{arquivos:coverage},importacaoDisponivel:false});
test("R164B.1: página confiável e identidade vinculada à URL",()=>{
 const m={type:"documents-list",pncpId:ctl};assert.equal(documentMessage(m,sender,id),true);
 for(const s of [portal,{...sender,frameId:1},{...sender,id:"b".repeat(32)},{...sender,url:sender.url+"&pncpId="+ctl},{...sender,url:sender.url.replace("documents.html","popup.html")}])assert.equal(documentMessage(m,s,id),false);
 assert.equal(documentMessage({...m,pncpId:"11222333000144-1-2/2026"},sender,id),false);
 assert.equal(documentMessage({...m,companyId:"e2"},sender,id),false);
 assert.equal(pncpMessage({type:"pncp-documents",pncpId:ctl},portal,id),false);
 assert.equal(pncpMessage(m,portal,id),false);
});
test("R164B.1: catálogo oficial, seleção inicial vazia e seleção parcial",()=>{
 const c=projectDocuments(envelope([doc(1),doc(2),doc(3)]),ctl);
 assert.deepEqual(selectedDocuments(c,[]),[]);assert.deepEqual(selectedDocuments(c,["row-0","row-2"]),[1,3]);
 assert.deepEqual(selectedDocuments(c,c.documents.map(d=>d.key)),[1,2,3]);
 assert.ok(c.documents.every(d=>d.estadoImportacao==="NAO_VERIFICADO"));assert.equal(c.importacaoDisponivel,false);
 assert.throws(()=>selectedDocuments(c,["row-0","row-0"]));assert.throws(()=>selectedDocuments(c,["missing"]));
});
test("R164B.1: URLs arbitrárias, outra contratação, inativos e ambiguidade",()=>{
 const c=projectDocuments(envelope([doc(1),doc(2,{urlOficial:"https://evil.invalid/file"}),doc(3,{urlOficial:url.replace("/2026/1/","/2026/2/")+"3"}),doc(4,{ativo:false}),doc(5),doc(5),doc(null),doc(6,{urlOficial:url+"6?redirect=x"}),doc(7,{urlOficial:url+"8"})]),ctl);
 assert.deepEqual(c.documents.filter(d=>d.selecionavel).map(d=>d.sequencialDocumento),[1]);
 for(const d of c.documents.slice(1))assert.throws(()=>selectedDocuments(c,[d.key]));
});
test("R164B.1: cobertura parcial, limites e identidade oficial divergente",()=>{
 assert.equal(projectDocuments(envelope([],"parcial"),ctl).cobertura,"parcial");
 assert.throws(()=>projectDocuments(envelope(Array.from({length:501},(_,i)=>doc(i+1))),ctl));
 assert.throws(()=>projectDocuments(envelope([doc(1)]),"11222333000144-1-2/2026"));
 assert.throws(()=>projectDocuments({...envelope([]),importacaoDisponivel:true},ctl));
});
test("R164B.1: worker consulta prévia, não divulga credencial nem dados internos",async()=>{
 const token=randomSecret(),stored={"licita.session":{token,expires:999999,companyId:"e1"}},requests=[],opened=[];
 const chrome={runtime:{id,getURL:p=>"chrome-extension://"+id+"/"+p},storage:{session:{setAccessLevel:async()=>{},get:async()=>stored,remove:async k=>delete stored[k]}},tabs:{create:async o=>opened.push(o.url)}};
 const fetchFn=async(u,o)=>{requests.push({u,o});assert.equal(o.headers.authorization,"Bearer "+token);if(u.endsWith("/me"))return Response.json({companyId:"e1",userId:"u1",role:"OPERADOR"});return Response.json({...envelope([doc(1,{privateId:"SECRET_INTERNAL"})]),privateId:"SECRET_INTERNAL"});};
 const d=createController({chrome,fetchFn,now:()=>1});
 assert.deepEqual(await d({type:"pncp-documents",pncpId:ctl},review),{ok:true,opened:true});
 assert.equal(opened[0],sender.url);const r=await d({type:"documents-list",pncpId:ctl},sender);
 assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.catalog.documents.length,1);
 assert.ok(!JSON.stringify(r).includes(token));assert.ok(!JSON.stringify(r).includes("SECRET_INTERNAL"));
 assert.deepEqual(JSON.parse(requests[1].o.body),{pncpId:ctl});
 assert.equal((await d({type:"documents-import",pncpId:ctl,documentIds:[1]},sender)).error,"forbidden");assert.equal(requests.length,2);
});
test("R164B.1: sem sessão, nenhuma consulta ou abertura",async()=>{
 const chrome={runtime:{id},storage:{session:{setAccessLevel:async()=>{},get:async()=>({}),remove:async()=>{}}}};
 const d=createController({chrome,fetchFn:async()=>assert.fail("unexpected fetch")});
 assert.equal((await d({type:"pncp-documents",pncpId:ctl},review)).error,"unauthorized");
 assert.equal((await d({type:"documents-list",pncpId:ctl},sender)).error,"unauthorized");
});
