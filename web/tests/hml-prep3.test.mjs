import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash,createPublicKey} from "node:crypto";
import {HML_API,HML_AUTH,EXTENSION_ID,callbacks} from "../hml/shared.mjs";
import auth from "../hml/auth.mjs";
import api from "../hml/api.mjs";
import * as target from "../../extension/hml/target.mjs";

const config=name=>JSON.parse(readFileSync("web/hml/wrangler."+name+".jsonc","utf8"));
const exchange="auth/exchange",ip="192.0.2.1";
const request=(route=exchange,headers={},origin=HML_API)=>new Request(origin+"/api/v1/extension/"+route,{
 method:"POST",headers:{"content-type":"application/json",...headers},body:"{"});
const stage="H1_H2_READ_ONLY";
let calls=0;
const env={HML_STAGE:stage,HML_DB:{prepare(){calls++;throw Error();}},EXCHANGE_LIMIT:{limit(){calls++;throw Error();}}};

test("HML · ID do DER público, callback e origens fixados",()=>{
 const der=Buffer.from(readFileSync("extension/hml/public-key.b64","utf8").trim(),"base64");
 const key=createPublicKey({key:der,format:"der",type:"spki"});
 assert.equal(key.asymmetricKeyType,"rsa");
 assert.equal(key.asymmetricKeyDetails.modulusLength,2048);
 const id=createHash("sha256").update(der).digest("hex").slice(0,32).replace(/./g,c=>String.fromCharCode(97+parseInt(c,16)));
 assert.equal(EXTENSION_ID,id);
 assert.deepEqual(callbacks,["https://"+id+".chromiumapp.org/"]);
 assert.deepEqual({...target},{EXTENSION_ID:id,AUTH_ORIGIN:HML_AUTH,API_ORIGIN:HML_API,READ_ONLY:true});
});
test("HML · templates desligados, sem rota, segredo ou binding comercial",()=>{
 for(const surface of ["api","auth"]){
  const c=config(surface);
  const expected={name:"lunaris-licita-ext-"+surface+"-hml",main:surface+".mjs",
   compatibility_date:"2026-08-06",workers_dev:false,preview_urls:false,routes:[],
   vars:{HML_STAGE:"DISABLED"},d1_databases:[{binding:"HML_DB",database_name:"lunaris-licita-ext-hml",
    database_id:"H0_REQUIRED",migrations_dir:"../../migrations"}]};
  if(surface==="auth")Object.assign(expected.vars,{ACCESS_TEAM_DOMAIN:"H0_REQUIRED",ACCESS_AUD:"H0_REQUIRED"});
  else expected.ratelimits=[{name:"EXCHANGE_LIMIT",namespace_id:"16403",simple:{limit:20,period:60}}];
  assert.deepEqual(c,expected);
 }
});
test("HML · rejeita produção, superfícies trocadas, cookies, flag desligada e bindings extras",async()=>{
 for(const host of [HML_AUTH,"https://licita.lunaris.dev.br","https://licita.local.test"]){
  assert.equal((await api.fetch(request(exchange,{},host),env)).status,404);
 }
 assert.equal((await auth.fetch(request(),env)).status,404);
 for(const extra of [{HML_STAGE:"DISABLED"},{DB:{}},{DRIVE_TOKEN_ENCRYPTION_KEY:"x"},{EXTENSION_DOCUMENT_IMPORT_ENABLED:"test_local_only"}])
  assert.equal((await api.fetch(request(),{...env,...extra})).status,503);
 for(const h of [{cookie:"x"},{"cf-access-jwt-assertion":"x"},{authorization:"Bearer x"}])
  assert.equal((await api.fetch(request(exchange,h),env)).status,401);
 assert.equal((await api.fetch(request(exchange,{origin:HML_AUTH}),env)).status,403);
 assert.equal(calls,0);
});
test("HML · nenhum endpoint de documentos ou importação chega ao D1",async()=>{
 for(const action of ["import","documents-import","documents-reconcile","documents-abandon","documents-pending","documents-status"]){
  const r=await api.fetch(request("pncp/"+action,{authorization:"Bearer "+"a".repeat(43)}),env);
  assert.equal(r.status,404);
 }
 assert.equal(calls,0);
});
test("HML · origem do IP obrigatória e limite antes de ler JSON ou D1",async()=>{
 for(const h of [{},{"x-forwarded-for":ip},{"cf-connecting-ip":"256.1.1.1"},{"cf-connecting-ip":":::"},
    {"cf-connecting-ip":ip,"cf-worker":"subrequest.invalid"}]){
  assert.equal((await api.fetch(request(exchange,h),env)).status,403);
 }
 const keys=[];
 const send=(value,limit)=>api.fetch(request(exchange,{"cf-connecting-ip":value}),{...env,EXCHANGE_LIMIT:{limit}});
 for(const value of [ip,"192.0.2.2","2001:db8::1","2001:0DB8:0:0:0:0:0:1"]){
  const r=await send(value,({key})=>{keys.push(key);return {success:false};});
  assert.equal(r.status,429);
  assert.equal(r.headers.get("cache-control"),"no-store");
 }
 assert.notEqual(keys[0],keys[1]);
 assert.equal(keys[2],keys[3]);
 for(const k of keys)assert.match(k,/^[0-9a-f]{64}$/);
 for(const limit of [undefined,()=>null,()=>({success:1}),()=>{throw Error(ip);}]){
  const r=await send(ip,limit);
  assert.equal(r.status,503);
  assert.ok(!(await r.text()).includes(ip));
 }
 assert.equal((await send(ip,()=>({success:true}))).status,400);
 assert.equal(calls,0);
});
