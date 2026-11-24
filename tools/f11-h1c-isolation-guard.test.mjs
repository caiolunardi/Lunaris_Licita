// Synthetic H1C isolation regression tests. No Cloudflare or internet access.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inspectH1CLab} from "./f11-h1c-isolation-guard.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
function baseline(){
 return {
  prodConfig:read("wrangler.jsonc"),
  hmlConfig:read("wrangler.hml.jsonc"),
  labConfig:read("wrangler.f11-h1c.lab.jsonc"),
  entry:read("web/src/h1c/index.mjs")
 };
}
function modify(field,callback){
 const info=baseline(),obj=JSON.parse(info[field]);
 callback(obj);info[field]=JSON.stringify(obj);return info;
}
const pass=info=>info.status==="H1C_LAB_OFFLINE_SAFE";
test("H1C baseline is intentionally disabled, 60s versioned but not deployed",()=>{
 const result=inspectH1CLab(baseline());
 assert.equal(pass(result),true,JSON.stringify(result.issues));
 assert.equal(result.cpuMs,60000);
 assert.equal(result.safeToDeployNow,false);
 assert.equal(result.remoteCpuMeasured,false);
 assert.equal(result.labProvisioned,false);
});
test("H1C prevents binding production D1",()=>{
 const result=inspectH1CLab(modify("labConfig",x=>
  x.d1_databases[0].database_id="8f844480-af15-4917-9d48-1a0b40e9f7ec"));
 assert.equal(pass(result),false);
 assert.ok(result.issues.includes("lab_d1_not_placeholder"));
});
test("H1C prevents binding pre-existing HML D1",()=>{
 const result=inspectH1CLab(modify("labConfig",x=>
  x.d1_databases[0].database_id="11111111-1111-4111-8111-111111111111"));
 assert.equal(pass(result),false);
 assert.ok(result.issues.includes("lab_d1_not_placeholder"));
});
test("H1C prevents public workers_dev, preview and routes",()=>{
 for(const mutation of [x=>x.workers_dev=true,x=>x.preview_urls=true,
  x=>x.routes=[{pattern:"example.com/*"}]]){
  const r=inspectH1CLab(modify("labConfig",mutation));
  assert.equal(pass(r),false);
  assert.ok(r.issues.includes("lab_endpoint_or_extra_config"));
 }
});
test("H1C prevents PROD worker name or frontend entry",()=>{
 for(const mutation of [x=>x.name="lunaris-licita",
  x=>x.main="./web/ui/worker/index.mjs"]){
  assert.equal(pass(inspectH1CLab(modify("labConfig",mutation))),false);
 }
});
test("H1C prevents extra secrets, vars, R2, assets, service bindings",()=>{
 for(const prop of ["vars","secrets","r2_buckets","assets","services"]){
  const r=inspectH1CLab(modify("labConfig",x=>x[prop]={}));
  assert.equal(pass(r),false);
 }
});
test("H1C requires exactly 60000ms in both configs",()=>{
 for(const val of [undefined,30000,300000]){
  const r=inspectH1CLab(modify("labConfig",x=>{
   if(val===undefined)delete x.limits;
   else x.limits.cpu_ms=val;
  }));
  assert.equal(pass(r),false);
 }
 const p=inspectH1CLab(modify("prodConfig",x=>x.limits.cpu_ms=30000));
 assert.equal(pass(p),false);
});
test("H1C fails if real HML id is inserted",()=>{
 assert.equal(pass(inspectH1CLab(modify("hmlConfig",x=>
  x.d1_databases[0].database_id="22222222-2222-4222-8222-222222222222"))),false);
});
test("H1C fails if F11 flags enabled on production",()=>{
 const r=inspectH1CLab(modify("prodConfig",x=>
  x.vars.LICITA_PROD_F11_BATCHED_ENABLED="f11_batches_v1"));
 assert.equal(pass(r),false);
});
test("H1C fails if worker entry starts querying D1 or returns 200",()=>{
 for(const injected of [
  baseline().entry+"\n// env.DB.prepare('SELECT 1')",
  baseline().entry.replace("status:503","status:200")
 ]){
  const r=inspectH1CLab({...baseline(),entry:injected});
  assert.equal(pass(r),false);
 }
});
test("H1C fails closed on malformed or missing lab JSON",()=>{
 for(const input of ['','{"name":"bad"}','[1,2]']){
  const r=inspectH1CLab({...baseline(),labConfig:input});
  assert.equal(pass(r),false);
 }
});
