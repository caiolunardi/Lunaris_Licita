import {linkedInventory,evidence} from "./evidence.mjs";
import {pinnedVersion,resumeAccess} from "./access-resume.mjs";
import {connectedProbe} from "./connection.mjs";
import {createServer,request,Agent} from "node:http";
import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {plan,verify} from "../h0/plan.mjs";
import {singleVersion,checkEdge,networkFailure,config,destination,identify,pinned,sample,membership,probe,probeWait,checkAccess,smoke} from "./plan.mjs";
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
  if(kind==="auth")assert.equal(c.ratelimits,undefined);
  else assert.deepEqual(c.ratelimits,[{name:"EXCHANGE_LIMIT",namespace_id:"16403",simple:{limit:20,period:60}}]);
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
  assert.throws(()=>evidence(query,p.ready,sample),/DIVERGENCIA_CONTAGENS/);
  const {insert,confirm}=membership(sample);
  db.exec("SAVEPOINT test; DELETE FROM hml_extension_guard");
  db.exec(insert);assert.equal(query(confirm)[0].total,0);db.exec("ROLLBACK TO test; RELEASE test");
  db.exec(insert);db.exec(insert);
  verify(query,linkedInventory(p.ready,sample));
  assert.equal(evidence(query,p.ready,sample).estado,"SEM_CONSENTIMENTO");
  assert.throws(()=>evidence(query,p.ready,{...sample,subject:"2".repeat(36)}),/DIVERGENCIA_VINCULO/);
  db.exec("SAVEPOINT extra; INSERT INTO empresas(id,nome) VALUES ('extra','Teste')");
  assert.throws(()=>evidence(query,p.ready,sample),/DIVERGENCIA_CONTAGENS/);
  db.exec("ROLLBACK TO extra; RELEASE extra");
  verify(query,[[confirm,[{total:1}],"VINCULO"],["PRAGMA foreign_key_check",[],"FK"],p.ready.at(-1)]);
  assert.equal(query("SELECT count(*) n FROM usuarios")[0].n,3);
  assert.equal(query("SELECT count(*) n FROM usuarios_empresas")[0].n,3);
 }finally{db.close();}
});
test("H1 · ensaio só aceita 429 do limitador após resposta própria",async()=>{
 let count=0;
 const fake=mock(edge,{EXCHANGE_LIMIT:{async limit(){return {success:++count<=20};}}});
 assert.equal(await probe(fake,async()=>{}),21);
 await assert.rejects(probe(fake));
 await assert.rejects(probe(async()=>Response.json({error:"other"},{status:429})));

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

test("H1 · sessão inválida e conta alheia não liberam publicação",()=>{
 assert.throws(()=>identify({loggedIn:false}),/SESSAO_SEM_CONTAS/);
 assert.throws(()=>identify({loggedIn:true,accounts:[]}),/SESSAO_SEM_CONTAS/);
 assert.throws(()=>identify({loggedIn:true,accounts:[{id:"9".repeat(32)}]}),/CONTA_DIVERGENTE/);
});
test("H1 · recusa histórico ambíguo, tráfego dividido, ID inválido e versão ausente",()=>{
 const version={version_id:"11111111-2222-3333-4444-555555555555",percentage:100};
 const item={versions:[version]};
 assert.equal(singleVersion([item]),version.version_id);
 for(const x of [null,[],[item,item],[{}],[{versions:[version,version]}],
  [{versions:[{...version,percentage:50}]}],[{versions:[{...version,version_id:"e800d704"}]}]])
  assert.throws(()=>singleVersion(x),/VERSAO_NAO_EXCLUSIVA/);
});
test("H1 · DNS, TLS e erros HTTP distintos, sem imprimir URL ou conteúdo",async()=>{
 for(const code of ["ENOTFOUND","EAI_AGAIN","ERR_TLS_CERT_ALTNAME_INVALID"])
  assert.equal(networkFailure({cause:{code}}),"REDE_"+code);
 assert.equal(networkFailure({cause:{code:"sensitive"}}),"REDE_INDISPONIVEL");
 assert.equal(networkFailure({name:"TimeoutError"}),"REDE_TIMEOUT");
 await checkEdge(mock(edge,{}));
 await assert.rejects(checkEdge(async()=>new Response("private",{status:404})),/BORDA_404_INESPERADO/);
 await assert.rejects(checkEdge(async()=>new Response("private",{status:503})),/BORDA_HTTP_503/);
});

test("H1 · sincronização tardia sem aumentar o limite nem as 26 chamadas",async()=>{
 assert.deepEqual([0,15000,15001,59000,60000].map(probeWait),[0,0,45999,2000,0]);
 for(const lag of [8000,24000,25000]){
  let count=0,elapsed=0;
  const send=mock(edge,{EXCHANGE_LIMIT:{async limit(){
   count++;
   return {success:elapsed<lag};
  }}});
  const result=probe(send,async ms=>{
   assert.ok(count>=20);
   assert.equal(ms,4000);
   elapsed+=ms;
  });
  if(lag<=24000)assert.equal(await result,20+lag/4000);
  else await assert.rejects(result,/LIMITE_NAO_COMPROVADO/);
  assert.equal(count,Math.min(26,20+lag/4000));
 }
});
test("H1 · recusa bloqueio de outra origem após resposta própria",async()=>{
 for(const other of [Response.json({error:"other"},{status:429}),new Response("html",{status:429})]){
  let calls=0;
  await assert.rejects(probe(async()=>++calls===1?Response.json({error:"h1_probe_only"},{status:403}):other),
   /RESPOSTA_DE_BORDA_INESPERADA/);
  assert.equal(calls,2);
 }
});

test("H1 · conexão única, localidade estável e relatório sem identificadores",async()=>{
 for(const scenario of ["ok","socket","colo","sem_colo","sem_limite"]){
  let n=0,connections=0,report;
  const server=createServer(async(req,res)=>{
   n++;
   let data="";
   for await(const part of req)data+=part;
   assert.equal(data,"{}");
   assert.equal(req.method,"POST");
   assert.equal(req.headers.authorization,undefined);
   assert.equal(req.headers.cookie,undefined);
   if(scenario==="socket")res.setHeader("connection","close");
   if(scenario!=="sem_colo")res.setHeader("cf-ray","private-"+(scenario==="colo"&&n>1?"XYZ":"ABC"));
   const limited=n>=22&&scenario!=="sem_limite";
   res.statusCode=limited?429:403;
   res.end(JSON.stringify({error:limited?"extension_rate_limited":"h1_probe_only"}));
  });
  server.on("connection",()=>connections++);
  const local=new Agent({keepAlive:true,maxSockets:1});
  try{
   await new Promise((done,fail)=>server.on("error",fail).listen(0,"127.0.0.1",done));
   const open=(dest,opts,cb)=>{
    assert.equal(dest,url);
    assert.equal(opts.rejectUnauthorized,true);
    assert.equal(opts.agent.maxSockets,1);
    return request({host:"127.0.0.1",port:server.address().port,...opts,agent:local},cb);
   };
   const result=connectedProbe(r=>{report=r;},open,async()=>{});
   if(scenario==="ok"){
    assert.equal(await result,22);
    assert.equal(connections,1);
    assert.equal(report.respostas,22);
    assert.equal(report.localidade,"ABC");
   }else{
    const reason={socket:/CONEXAO_MUDOU/,colo:/LOCALIDADE_MUDOU/,sem_colo:/LOCALIDADE_AUSENTE/,sem_limite:/LIMITE_NAO_COMPROVADO/};
    await assert.rejects(result,reason[scenario]);
    assert.equal(n,{socket:1,colo:2,sem_colo:1,sem_limite:26}[scenario]);
   }
   assert.deepEqual(Object.keys(report).sort(),["duracaoMs","localidade","respostas"]);
   assert.ok(!JSON.stringify(report).includes("private"));
  }finally{
   local.destroy();
   server.closeAllConnections();
   server.close();
  }
 }
});

test("H1 · retomada exige identificação integral das duas versões",()=>{
 assert.throws(()=>pinnedVersion("auth","ad67f14f-1111-4111-8111-111111111111"),/AUTH_DIVERGENTE/);
 assert.throws(()=>pinnedVersion("edge","e800d704-1111-4111-8111-111111111111"),/BORDA_DIVERGENTE/);
 assert.throws(()=>pinnedVersion("api",""),/COMPONENTE_INVALIDO/);
});
test("H1 · Access preservado, sem nova prova de carga ou publicação de auth",async()=>{
 const {ready}=plan();
 for(const scenario of ["ok","read","dns","edge","access","drift","existing","partial","after","changed","linked","missing"]){
  let versions=0,writes=0,deploys=0,reads=0,authorizations=0;
  const events=[];
  const op=resumeAccess({
   readOnly:scenario==="read",linked:["linked","missing"].includes(scenario),p:sample,ready,
   checkVersions(){
    versions++;
    if(scenario==="drift"&&versions===2||scenario==="changed"&&versions===3)throw Error("VERSAO_MUDOU");
   },
   query(sql){
    reads++;
    if(sql===membership(sample).confirm)return [{total:scenario==="partial"?0:1}];
    const snapshot=writes||scenario==="linked"?linkedInventory(ready,sample):ready;
    const row=snapshot.find(([q])=>q===sql);
    if(scenario==="existing"&&row[2]==="CONTAGENS")return [];
    return row[1];
   },
   async send(u,opt){
    assert.equal(opt.redirect,"manual");
    assert.equal(opt.credentials,"omit");
    assert.equal(opt.method,undefined);
    if(u===HML_API+"/api/v1/extension/me")return Response.json({error:"unknown_route"},{status:scenario==="edge"?401:404});
    assert.equal(u,HML_AUTH+"/extensao/conectados?companyId=h0-a");
    authorizations++;
    if(scenario==="dns")throw Error("REDE_ENOTFOUND");
    const issuer=scenario==="access"||scenario==="after"&&writes?"https://other.invalid":sample.issuer;
    return Response.redirect(issuer+"/cdn-cgi/access/login/"+new URL(HML_AUTH).hostname,302);
   },
   observe:(_,fn)=>fn(),
   link(sql){assert.equal(sql,membership(sample).insert);writes++;},
   activate(){deploys++;},
   emit:event=>events.push(event)
  });
  const errors={missing:/DIVERGENCIA_CONTAGENS/,dns:/REDE_ENOTFOUND/,edge:/BORDA_HTTP_401/,access:/ACCESS_NAO_COMPROVADO/,
   drift:/VERSAO_MUDOU/,existing:/DIVERGENCIA_CONTAGENS/,partial:/DIVERGENCIA_VINCULO/,
   after:/ACCESS_NAO_COMPROVADO/,changed:/VERSAO_MUDOU/};
  if(errors[scenario])await assert.rejects(op,errors[scenario]);
  else await op;
  assert.equal(writes,Number(["ok","partial","after","changed"].includes(scenario)),scenario);
  assert.equal(deploys,Number(scenario==="ok"||scenario==="linked"),scenario);
  if(scenario==="ok"){assert.equal(versions,3);assert.equal(authorizations,3);}
  if(scenario==="read"){assert.equal(reads,ready.length);assert.equal(events.at(-1),"H1_ACCESS_VERIFICADO");}
 }
});
