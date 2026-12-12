import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {plan,verify} from "../h0/plan.mjs";
import {config,destination,identify,pinned,sample,membership,probe,checkAccess,smoke} from "./plan.mjs";
import {HML_AUTH,HML_API} from "../../../web/hml/shared.mjs";
import api from "../../../web/hml/h1-api.mjs";
import edge from "../../../web/hml/h1-edge.mjs";
import auth from "../../../web/hml/auth.mjs";
const mock=(fn,env)=>async(url,opt)=>fn.fetch(new Request(url,{...opt,headers:{...opt.headers,"cf-connecting-ip":"192.0.2.1"}}),env);
const url=HML_API+"/api/v1/extension/auth/exchange";
const post={method:"POST",body:"{}",headers:{"content-type":"application/json"}};
test("H1 · recusa conta, banco e perfil não conferidos",()=>{
 assert.throws(()=>identify({accounts:[{id:"a".repeat(32)}]}));
 assert.throws(()=>destination([]));
 assert.throws(()=>pinned(sample));
 assert.throws(()=>membership({...sample,subject:"'"}));
 assert.throws(()=>config("prod","","",sample));
});
test("H1 · domínios fixos, prova sem D1, nenhum preview ou segredo gravado",()=>{
 for(const kind of ["edge","api","auth"]){
  const c=config(kind,"a","d",sample);
  assert.equal(c.workers_dev,false);assert.equal(c.preview_urls,false);
  assert.deepEqual(c.routes,[{pattern:new URL(kind==="auth"?HML_AUTH:HML_API).hostname,custom_domain:true}]);
  assert.equal(!!c.ratelimits,kind!=="auth");
  if(kind!=="edge")assert.equal(c.d1_databases[0].database_name,"lunaris-licita-ext-hml");
  else assert.ok(!c.vars&&!c.d1_databases);
  assert.ok(!JSON.stringify(c).includes("EXTENSION_CONSENT_SECRET"));
 }
});
test("H1 · usuário exclusivo, sem tocar nos vínculos de H0, sem elevação ou segunda carga",()=>{
 const p=plan(),db=new DatabaseSync(":memory:");
 try{
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)");
  for(const f of p.migrations){db.exec(f.sql);db.prepare("INSERT INTO d1_migrations(name) VALUES (?)").run(f.name);}
  db.exec(p.setup);
  const query=q=>db.prepare(q).all();
  verify(query,p.ready);
  const {insert,confirm}=membership(sample);
  db.exec("SAVEPOINT test; DELETE FROM hml_extension_guard");
  db.exec(insert);assert.equal(query(confirm)[0].total,0);db.exec("ROLLBACK TO test; RELEASE test");
  db.exec(insert);db.exec(insert);
  verify(query,[[confirm,[{total:1}],"VINCULO"],["PRAGMA foreign_key_check",[],"FK"],p.ready.at(-1)]);
  assert.equal(query("SELECT count(*) n FROM usuarios")[0].n,3);
  assert.equal(query("SELECT count(*) n FROM usuarios_empresas")[0].n,3);
 }finally{db.close();}
});
test("H1 · ensaio só aceita 429 do limitador após resposta própria",async()=>{
 let count=0;
 const fake=mock(edge,{EXCHANGE_LIMIT:{async limit(){return {success:++count<=20};}}});
 assert.equal(await probe(fake),21);
 await assert.rejects(probe(fake));
 await assert.rejects(probe(async()=>Response.json({error:"other"},{status:429})));
 await assert.rejects(probe(mock(edge,{EXCHANGE_LIMIT:{limit:async()=>({success:true})}})));
 assert.equal((await mock(edge,{HML_DB:{},EXCHANGE_LIMIT:{}})(url,post)).status,503);
});
test("H1 · falha fechada sem Access ou redirecionamento alheio",async()=>{
 const go=dest=>async()=>new Response(null,{status:302,headers:{location:dest}});
 const path="/cdn-cgi/access/login/"+new URL(HML_AUTH).hostname;
 await checkAccess(go(sample.issuer+path),sample);
 await assert.rejects(checkAccess(go(sample.issuer+path+"-outro"),sample));
 await assert.rejects(checkAccess(go("https://other.invalid"+path),sample));
 await assert.rejects(checkAccess(async()=>new Response(""),sample));
 assert.equal((await auth.fetch(new Request(HML_AUTH+"/extensao/conectados?companyId=h0-a"),{})).status,401);
});
test("H1 · sem bearer, métodos indevidos e endpoints de H2/H3 bloqueados antes do banco",async()=>{
 let touches=0;
 const env={HML_STAGE:"H1_H2_READ_ONLY",HML_DB:{prepare(){touches++;throw Error();}},EXCHANGE_LIMIT:{limit(){return {success:false};}}};
 const send=mock(api,env);
 await smoke(send);
 const r=await send(url,post);
 assert.equal(r.status,429);
 assert.equal(touches,0);
});
