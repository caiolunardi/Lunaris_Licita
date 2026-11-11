// First productive administrator: self-inspection endpoint cannot grant ADMIN.
import test from "node:test";
import assert from "node:assert/strict";
import {createF1Handler} from "../ui/worker/f1-identity.mjs";
import {A1_HML_ORIGIN,A1_HML_STAGE,A1_HML_ENABLE,LICITA_PROD_ORIGIN,
 LICITA_PROD_F1F2_ENABLE} from "../ui/worker/a1-runtime-gate.mjs";

const db={prepare(){throw new Error("D1 must not be queried before JWT");},batch(){}};
const prod={DB:db,APP_ORIGIN:LICITA_PROD_ORIGIN,
 LICITA_PROD_F1F2_ENABLED:LICITA_PROD_F1F2_ENABLE,
 ACCESS_TEAM_DOMAIN:"https://example-team.cloudflareaccess.com",
 ACCESS_AUD:"aud-fixture"};
const url=origin=>new Request(origin+"/api/v1/setup/identity");
test("a rota de identidade preparatória exige JWT em produção",async()=>{
 const f1=createF1Handler();
 const res=await f1(url(LICITA_PROD_ORIGIN),prod);
 assert.equal(res.status,401);
 assert.deepEqual(await res.json(),{error:"access_token_required"});
});
test("a rota não funciona em HML, sem flags ou sem DB",async()=>{
 const f1=createF1Handler(),hml={
  DB:db,A1_HML_ORIGIN,APP_ORIGIN:A1_HML_ORIGIN,
  A1_HML_STAGE,A1_HML_ENABLED:A1_HML_ENABLE
 };
 assert.equal((await f1(url(A1_HML_ORIGIN),hml)).status,404);
 for(const patch of [{DB:undefined},{LICITA_PROD_F1F2_ENABLED:undefined}]){
  assert.equal((await f1(url(LICITA_PROD_ORIGIN),{...prod,...patch})).status,503);
 }
});
test("endpoint não permite mutações, query ou origem cruzada",async()=>{
 const f1=createF1Handler();
 const wrongMethod=new Request(LICITA_PROD_ORIGIN+"/api/v1/setup/identity",{method:"POST"});
 assert.equal((await f1(wrongMethod,prod)).status,405);
 assert.equal((await f1(new Request(LICITA_PROD_ORIGIN+
  "/api/v1/setup/identity?x=1"),prod)).status,404);
 assert.equal((await f1(url("https://another.invalid"),prod)).status,503);
});
