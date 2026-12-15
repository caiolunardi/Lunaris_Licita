import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createDocumentLimiter} from "../src/extension/document-capacity.mjs";
import {readSelectedPdf} from "../src/extension/document-preflight.mjs";

const busy={status:409,code:"document_import_busy"};
function fixture(t) {
 const sql=new DatabaseSync(":memory:");
 t.after(()=>sql.close());
 sql.exec("CREATE TABLE usuarios(id TEXT PRIMARY KEY); INSERT INTO usuarios VALUES ('u1'),('u2'),('u3');");
 const ddl=readFileSync("tests/fixtures/r164b2-pncp-documents.sql","utf8");
 sql.exec(ddl.match(/CREATE TABLE pncp_document_slots [^;]+;/)[0]);
 // Execute the actual capacity SQL against SQLite. Workerd coverage is separate.
 const db={prepare:query=>({bind:(...args)=>({
  first:async()=>sql.prepare(query).get(...args),
  run:async()=>sql.prepare(query).run(...args)
 })})};
 const slots=()=>sql.prepare("SELECT * FROM pncp_document_slots ORDER BY usuario_id").all();
 return {db,sql,slots};
}

test("F08: uma vaga por usuário entre instâncias, duas por instância, sem espera oculta",async t=>{
 const {db,slots}=fixture(t),run=createDocumentLimiter(),other=createDocumentLimiter();
 const entered=Promise.withResolvers(),release=Promise.withResolvers();
 const first=run(db,"u1",async()=>{entered.resolve();await release.promise;});
 await entered.promise;
 try{
  const unexpected=async()=>assert.fail("admission bypass");
  const attempts=Array.from({length:19},(_,i)=>assert.rejects((i%2?run:other)(db,"u1",unexpected),busy));
  await Promise.all(attempts);
  await run(db,"u2",async()=>{
   assert.equal(slots().length,2);
   await assert.rejects(run(db,"u3",unexpected),busy);
  });
  assert.equal(slots().length,1);
 }finally{release.resolve();await first;}
 assert.deepEqual(slots(),[]);
 await assert.rejects(run(db,"u1",async()=>{throw Error("source failed");}),/source failed/);
 assert.deepEqual(slots(),[]);
 assert.equal(await run(db,"u1",async()=>42),42);
});

test("F08: conclusão tardia não remove a reserva sucessora e erro SQL falha fechado",async t=>{
 const {db,sql,slots}=fixture(t),first=createDocumentLimiter(),second=createDocumentLimiter();
 const entered=Promise.withResolvers(),release=Promise.withResolvers();
 const old=first(db,"u1",async()=>{entered.resolve();await release.promise;});
 await entered.promise;
 const ticket=slots()[0].ticket;
 sql.exec("UPDATE pncp_document_slots SET expira=unixepoch()-1");
 try{
  await second(db,"u1",async()=>{
   const current=slots()[0].ticket;
   assert.notEqual(current,ticket);
   release.resolve();await old;
   assert.equal(slots()[0].ticket,current);
  });
 }finally{release.resolve();await old;}
 assert.equal(slots().length,0);
 sql.exec("DROP TABLE pncp_document_slots");
 await assert.rejects(first(db,"u1",()=>assert.fail("unexpected download")),/no such table/);
});

const entry={identity:"pncp:11222333000144:2026:1",sequencial:1,
 url:"https://pncp.gov.br/pncp-api/v1/orgaos/11222333000144/compras/2026/1/arquivos/1"};
const MAX=8*1024*1024;
function pdf(bytes,declared,onCancel) {
 const headers={"content-type":"application/pdf"};
 if(declared!==null)headers["content-length"]=String(declared);
 let offset=0;
 return new Response(new ReadableStream({
  pull(c) {
   if(offset===bytes.length)return c.close();
   const part=bytes.subarray(offset,offset+(offset===0?3:32768));
   offset+=part.length;c.enqueue(part);
  },
  cancel:onCancel
 },{highWaterMark:0}),{headers});
}
test("F08: PDF fragmentado, alocação proporcional, bytes e hash exatos inclusive com 8 MiB",async()=>{
 for(const size of [4096,32769,262145,2097153,MAX]){
  const bytes=new Uint8Array(size).fill(17);bytes.set(new TextEncoder().encode("%PDF-"));
  // Synthetic complete envelope; keep the exact allocation, length and hash assertions.
  bytes.set(new TextEncoder().encode("\n%%EOF"),size-6);
  const hash=createHash("sha256").update(bytes).digest("hex");
  for(const declared of [null,size]){
   const out=await readSelectedPdf(entry,{fetchFn:async()=>pdf(bytes,declared)});
   assert.equal(out.size,size);assert.equal(out.sha256,hash);
   assert.deepEqual(out.bytes,bytes);
   assert.ok(out.bytes.buffer.byteLength<=(declared??Math.min(MAX,8*size)));
   assert.equal((await new Request("https://licita.local.test/",{method:"POST",body:out.bytes}).arrayBuffer()).byteLength,size);
  }
 }
});
test("F08: tamanho declarado menor e excesso sem Content-Length cancelam leitura",async()=>{
 const bytes=new Uint8Array(MAX+1);bytes.set(new TextEncoder().encode("%PDF-"));
 for(const [declared,status] of [[6,409],[null,413]]){
  let cancelled=false;
  await assert.rejects(readSelectedPdf(entry,{fetchFn:async()=>pdf(bytes,declared,()=>{cancelled=true;})}),{status});
  assert.equal(cancelled,true);
 }
});
