// R160 — cache D1 de dados públicos do PNCP (M019) em Miniflare/D1 local M001–M019.
// Sem rede: o fetch é simulado. Prova TTL, versão do normalizador, limites, só host oficial e
// ausência de dados de empresa ou usuário na tabela.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {webcrypto} from "node:crypto";
import {Miniflare} from "miniflare";
import {createD1PncpCache,createPncpClient,CACHE_LIMITS} from "../src/pncp/index.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const py=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
const splitSQL=src=>JSON.parse(execFileSync(py,["-c",["import sqlite3,json,sys","s='';a=[]",
 "for line in sys.stdin:","  if line.lstrip().startswith('--'):continue","  s+=line",
 "  if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''","print(json.dumps(a))"].join("\n")],
 {input:src,encoding:"utf8",maxBuffer:12e6}));
let mf,db;
before(async()=>{
 mf=new Miniflare({modules:true,script:"export default{fetch(){return new Response('ok')}}",compatibilityDate:"2026-08-06",
  d1Databases:{DB:"16000000-0000-4000-8000-0000000000c1"}});
 db=await mf.getD1Database("DB");
 for(const n of readdirSync("migrations").filter(x=>/^00\d\d_.*\.sql$/.test(x)).sort())
  for(const sql of splitSQL(readFileSync("migrations/"+n,"utf8")))await db.prepare(sql).run();
});
after(async()=>{await mf?.dispose();});
const URL1="https://pncp.gov.br/api/consulta/v1/orgaos/27174101000135/compras/2025/64";
test("M019: tabela só aceita dado público do host oficial, com chave SHA-256 e expiração",async()=>{
 const cols=(await db.prepare("PRAGMA table_info(pncp_cache)").all()).results.map(c=>c.name);
 assert.deepEqual(cols,["chave","endpoint","url","versao_normalizador","conteudo_json","bytes","criado_em","expira_em"]);
 assert.ok(!cols.some(c=>/empresa|usuario|preco|estrategia/.test(c)));
 const ins=(chave,url,exp)=>db.prepare("INSERT INTO pncp_cache VALUES(?,?,?,?,?,?,?,?)")
  .bind(chave,"t",url,"v","{}",2,"2026-01-01T00:00:00Z",exp).run();
 await assert.rejects(ins("a".repeat(64),"https://evil.example/x","2026-01-02T00:00:00Z"));
 await assert.rejects(ins("x".repeat(64),URL1,"2026-01-02T00:00:00Z"));
 await assert.rejects(ins("b".repeat(64),URL1,"2025-01-01T00:00:00Z"),"expiração antes da criação");
});
test("cache D1: grava, serve antes do TTL, expira, separa versão do normalizador e ignora resposta gigante",async()=>{
 let t=Date.parse("2026-11-27T12:00:00Z");const now=()=>t;
 const cache=createD1PncpCache(db,{now});
 let n=0;const client=createPncpClient({cache,now,fetchFn:async()=>{n++;return new Response(JSON.stringify({n}),{headers:{"content-type":"application/json"}});}});
 assert.deepEqual((await client.getJson({url:URL1,endpoint:"detalhe",ttlMs:10*60_000})).json,{n:1});
 const hit=await client.getJson({url:URL1,endpoint:"detalhe",ttlMs:10*60_000});
 assert.equal(hit.fromCache,true);assert.equal(n,1);
 const row=await db.prepare("SELECT endpoint,url,bytes FROM pncp_cache WHERE url=?").bind(URL1).first();
 assert.deepEqual(row,{endpoint:"detalhe",url:URL1,bytes:7});
 t+=11*60_000;
 assert.deepEqual((await client.getJson({url:URL1,endpoint:"detalhe",ttlMs:10*60_000})).json,{n:2},"expirado não é servido");
 const other=createD1PncpCache(db,{now,version:"lunaris-pncp-normalizador-2"});
 assert.equal(await other.get(URL1),null,"versão nova do normalizador não reaproveita cache antigo");
 assert.equal(await cache.put(URL1+"/x",{rawText:"x".repeat(CACHE_LIMITS.maxBytes+1)},60_000),false);
 assert.equal(await cache.put(URL1+"/y",{rawText:""},60_000),false);
});
test("cache D1: escrita concorrente idempotente e limpeza oportunista de expirados",async()=>{
 let t=Date.parse("2026-11-28T00:00:00Z");const now=()=>t;
 const cache=createD1PncpCache(db,{now});
 await Promise.all([1,2,3,4].map(i=>cache.put(URL1+"?c=1",{rawText:JSON.stringify({i}),endpoint:"c"},60_000)));
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM pncp_cache WHERE url=?").bind(URL1+"?c=1").first()).n),1);
 for(let i=0;i<5;i++)await cache.put(URL1+"?old="+i,{rawText:"{}",endpoint:"c"},60_000);
 t+=2*60*60_000;
 await cache.put(URL1+"?new=1",{rawText:"{}",endpoint:"c"},60_000);
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM pncp_cache WHERE instr(url,?)>0").bind("?old=").first()).n),0);
});
