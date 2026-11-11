import test from "node:test";
import assert from "node:assert/strict";
import {createF1Handler,initialProductionReadiness} from "../ui/worker/f1-identity.mjs";
import {LICITA_PROD_ORIGIN,LICITA_PROD_F1F2_ENABLE} from "../ui/worker/a1-runtime-gate.mjs";

const req=(path="/health",origin=LICITA_PROD_ORIGIN)=>new Request(origin+path);
const database=(tables=49,hasAdmin=false)=>({
 prepare(sql) {
  assert.match(sql,/sqlite_master/);
  assert.match(sql,/usuarios_empresas/);
  return {first:async()=>({tables,admin_exists:hasAdmin?1:0})};
 },
 batch(){}
});
const prod=(db=database())=>({
 DB:db, APP_ORIGIN:LICITA_PROD_ORIGIN,
 LICITA_PROD_F1F2_ENABLED:LICITA_PROD_F1F2_ENABLE,
 ACCESS_TEAM_DOMAIN:"https://team-example.cloudflareaccess.com",
 ACCESS_AUD:"audience-example"
});
test("health PROD descreve schema e primeiro ADMIN sem revelar identidades",async()=>{
 const status=await initialProductionReadiness(req(),prod());
 assert.deepEqual(status,{
  status:"ok",phase:"prod_initialization",databaseSchema:"installed",
  accessConfiguration:"present",firstAdministrator:"missing",ready:false
 });
 assert.ok(!JSON.stringify(status).includes("team-example"));
 assert.ok(!JSON.stringify(status).includes("audience-example"));
});
test("health só marca ready após schema, Access e ADMIN",async()=>{
 const good=await initialProductionReadiness(req(),prod(database(49,true)));
 assert.equal(good.ready,true);
 for(const env of [
  prod(database(47,true)),
  {...prod(database(49,true)),ACCESS_AUD:undefined},
  {...prod(database(49,true)),DB:{prepare(){throw Error("db_down")},batch(){}}}
 ])assert.equal((await initialProductionReadiness(req(),env)).ready,false);
});
test("health sem binding produtivo continua visual, HML não vira PROD",async()=>{
 const result=await initialProductionReadiness(req(),{});
 assert.deepEqual(result,{status:"ok",phase:"f0_visual_only",connected:false});
 assert.deepEqual(await initialProductionReadiness(
  req("/health","https://licita-hml.lunaris.dev.br"),prod()),
  {status:"ok",phase:"f0_visual_only",connected:false});
});
test("roteador F1 publica health GET e HEAD sem token ou informação pessoal",async()=>{
 const handler=createF1Handler();
 const env=prod(database(49,true));
 const res=await handler(req(),env);
 assert.equal(res.status,200);
 assert.equal((await res.json()).ready,true);
 assert.equal((await handler(new Request(LICITA_PROD_ORIGIN+"/health",{method:"HEAD"}),env)).status,200);
 assert.equal((await handler(new Request(LICITA_PROD_ORIGIN+"/health",{method:"POST"}),env)).status,405);
});
