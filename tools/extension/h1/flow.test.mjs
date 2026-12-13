// Offline only. Exercise the packaged HML client against the H1 entry points
// with an in-memory SQLite database and a local signing key.
import test,{after} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {generateKeyPairSync,sign} from "node:crypto";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {execFileSync} from "node:child_process";
import {plan} from "../h0/plan.mjs";
import {membership,sample} from "./plan.mjs";
import {evidence} from "./evidence.mjs";
import {handleAuth} from "../../../web/hml/auth.mjs";
import api from "../../../web/hml/h1-api.mjs";
import {HML_API,HML_AUTH,callbacks,EXTENSION_ID as id} from "../../../web/hml/shared.mjs";

// Use a single key across tests, just as the issuer cache does.
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const key={...publicKey.export({format:"jwk"}),kid:"fixture",alg:"RS256",use:"sig"};
function fixture(t){
 const {migrations,setup,ready}=plan();
 const sql=new DatabaseSync(":memory:");
 t.after(()=>sql.close());
 sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)");
 for(const m of migrations){
  sql.exec(m.sql);
  sql.prepare("INSERT INTO d1_migrations(name) VALUES (?)").run(m.name);
 }
 sql.exec(setup);
 sql.exec(membership(sample).insert);
 const db={
  prepare(q){
   const statement=sql.prepare(q);
   let args=[];
   return {
    bind(...values){args=values;return this;},
    all(){return this.run();},
    first(){return statement.get(...args)??null;},
    run(){
     const results=statement.all(...args);
     return {success:true,results,meta:{changes:sql.prepare("SELECT changes() n").get().n}};
    }
   };
  },
  batch(qs){
   sql.exec("BEGIN");
   try{const result=qs.map(q=>q.run());sql.exec("COMMIT");return result;}
   catch(e){sql.exec("ROLLBACK");throw e;}
  }
 };
 const encode=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
 const now=Math.floor(Date.now()/1000);
 function token(extra){
  const input=encode({alg:key.alg,kid:key.kid})+"."+encode({iss:sample.issuer,sub:sample.subject,
   aud:[sample.aud],iat:now-10,exp:now+1200,...extra});
  return input+"."+sign("RSA-SHA256",Buffer.from(input),privateKey).toString("base64url");
 }
 const shared={HML_DB:db,HML_STAGE:"H1_H2_READ_ONLY"};
 const auth=(url,claims={},form,origin=HML_AUTH)=>handleAuth(new Request(url,{method:form?"POST":"GET",
  headers:{"cf-access-jwt-assertion":token(claims),...(form?{origin,"content-type":"application/x-www-form-urlencoded"}:{})},
  body:form?new URLSearchParams(form):undefined}),{...shared,ACCESS_TEAM_DOMAIN:sample.issuer,
  ACCESS_AUD:sample.aud,EXTENSION_CONSENT_SECRET:"x".repeat(48)},async()=>Response.json({keys:[key]}));
 const client=(url,init)=>{
  assert.equal(new URL(url).origin,HML_API);
  return api.fetch(new Request(url,{...init,headers:{...init.headers,origin:"chrome-extension://"+id,"cf-connecting-ip":"192.0.2.7"}}),
   {...shared,EXCHANGE_LIMIT:{limit:()=>({success:true})}});
 };
 async function consent(url,cancel=false){
  const r=await auth(url);
  assert.equal(r.status,200);
  assert.equal(r.headers.get("referrer-policy"),"strict-origin");
  const page=await r.text();
  assert.match(page,/Homologação A/);
  assert.match(page,/Consulta H1/);
  assert.match(page,/Somente consulta/);
  if(cancel)return;
  const ticket=page.match(/name="ticket" value="([^"]+)"/)[1];
  const fields=Object.fromEntries([...page.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]*)">/g)].map(m=>[m[1],m[2]]));
  assert.deepEqual(fields,{...Object.fromEntries(new URL(url).searchParams),ticket});
  const form={...fields,consent:"yes"};
  const submit=origin=>auth(HML_AUTH+"/extensao/autorizar",{},form,origin);
  for(const origin of ["null","https://other.invalid"]){
   const refused=await submit(origin);
   assert.equal(refused.status,403);
   assert.equal((await refused.json()).error,"invalid_web_origin");
   assert.equal(sql.prepare("SELECT count(*) n FROM extensao_autorizacoes").get().n,0);
  }
  const post=await submit(HML_AUTH);
  assert.equal(post.headers.get("referrer-policy"),"no-referrer");
  assert.equal(post.status,303);
  return post.headers.get("location");
 }
 return {auth,client,consent,sql,report:()=>evidence(q=>sql.prepare(q).all(),ready,sample)};
}
let clientDir=process.env.H1_CLIENT_DIR;
if(!clientDir){
 const python=process.env.LICITA_PYTHON||"python3";
 clientDir=mkdtempSync(resolve(tmpdir(),"licita-h1-client-"));
 after(()=>rmSync(clientDir,{force:true,recursive:true}));
 execFileSync(python,["tools/extension/package-hml.py","--out",clientDir]);
 execFileSync(python,["-m","zipfile","-e",resolve(clientDir,"lunaris-licita-hml-0.5.10.zip"),clientDir]);
}
const load=name=>import(pathToFileURL(resolve(clientDir,name)).href);
const {createController}=await load("session.mjs");
const protocol=await load("protocol.mjs");
const target=await load("target.mjs");
assert.equal(target.EXTENSION_ID,id);
assert.equal(target.READ_ONLY,true);
assert.equal(target.API_ORIGIN,HML_API);
assert.equal(target.AUTH_ORIGIN,HML_AUTH);

test("H1 · pacote real, cancelamento, conexão de consulta e revogação auditável",async t=>{
 const {auth,consent,client,report,sql}=fixture(t);
 const connected=await auth(HML_AUTH+"/extensao/conectados?companyId=h0-a");
 assert.equal(connected.status,200);
 assert.equal(connected.headers.get("referrer-policy"),"strict-origin");
 let cancel=true;
 const state={};
 const chrome={runtime:{id},identity:{getRedirectURL:()=>callbacks[0],launchWebAuthFlow:async({url})=>{
  const result=await consent(url,cancel);
  if(cancel)throw Error("cancelled");
  return result;
 }},storage:{session:{setAccessLevel:async()=>{},get:async()=>state,set:async obj=>Object.assign(state,obj),remove:async k=>delete state[k]}}};
 const popup={id,url:"chrome-extension://"+id+"/popup.html"};
 const dispatch=createController({chrome,fetchFn:client});
 const connect=()=>dispatch({type:"connect",companyId:"h0-a"},popup);
 assert.equal((await connect()).ok,false);
 assert.deepEqual(state,{});
 assert.equal(report().estado,"SEM_CONSENTIMENTO");
 cancel=false;
 assert.equal((await connect()).connected,true);
 assert.deepEqual((await dispatch({type:"state"},popup)).actor,{userId:"h1-leitor",companyId:"h0-a",role:"CONSULTA"});
 assert.equal(report().estado,"DESCONECTAR");
 const token=state["licita.session"].token;
 assert.equal((await dispatch({type:"disconnect"},popup)).revoked,true);
 assert.deepEqual(state,{});
 assert.equal((await client(HML_API+"/api/v1/extension/me",{headers:{authorization:"Bearer "+token}})).status,401);
 assert.deepEqual(report(),{estado:"EMISSAO_E_REVOGACAO_CONFIRMADAS",autorizacoes:1,emitidas:1,revogadas:1,emPrazo:0,eventos:3});
 sql.exec("INSERT INTO extensao_eventos(autorizacao_id,acao,instante) SELECT id,'AUTORIZADA',emitido FROM extensao_autorizacoes");
 assert.throws(report,/EVIDENCIA_DIVERGENTE/);
});

test("H1 · identidade, expiração, empresa, PKCE, código único e bloqueio de H2",async t=>{
 const {auth,consent,client,report}=fixture(t);
 const flow=await protocol.authorization("h0-a",callbacks[0]);
 assert.equal((await auth(flow.url,{aud:["other"]})).status,401);
 assert.equal((await auth(flow.url,{exp:Math.floor(Date.now()/1000)-1})).status,401);
 assert.equal((await auth(flow.url,{sub:"other"})).status,403);
 assert.equal((await auth((await protocol.authorization("h0-b",callbacks[0])).url)).status,403);
 const input=protocol.callback(await consent(flow.url),flow);
 const post=(route,body,headers={})=>client(HML_API+"/api/v1/extension/"+route,
  {method:"POST",headers:{"content-type":"application/json",...headers},body:JSON.stringify(body)});
 const exchange=x=>post("auth/exchange",x);
 assert.equal((await exchange({...input,code_verifier:protocol.randomSecret()})).status,401);
 assert.equal(report().estado,"TROCA_PENDENTE");
 const response=await exchange(input);
 assert.equal(response.status,200);
 const grant=await response.json();
 assert.equal((await exchange(input)).status,401);
 assert.ok(grant.expires_in>0&&grant.expires_in<=1200);
 assert.ok(!grant.scopes.includes("pncp:import"));
 for(const route of ["pncp/preview","compras/resolve","pncp/documents-import","pncp/documents-pending","pncp/documents-abandon"])
  assert.equal((await post(route,{},{authorization:"Bearer "+grant.access_token})).status,404);
 assert.equal(report().emitidas,1);
 const future=Date.now()+1300_000;
 t.mock.method(Date,"now",()=>future);
 const expired=await client(HML_API+"/api/v1/extension/me",{headers:{authorization:"Bearer "+grant.access_token}});
 assert.equal(expired.status,401);
});
