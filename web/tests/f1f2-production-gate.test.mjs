// Contrato de liberação incremental F1/F2 em produção; testes sem Cloudflare e sem D1 remoto.
import test from "node:test";
import assert from "node:assert/strict";
import {a1RuntimeMode,A1_HML_ORIGIN,A1_HML_STAGE,A1_HML_ENABLE,
 LICITA_PROD_ORIGIN,LICITA_PROD_F1F2_ENABLE} from "../ui/worker/a1-runtime-gate.mjs";
import {createF1Handler} from "../ui/worker/f1-identity.mjs";
import {createF2Handler} from "../ui/worker/f2-cadastros.mjs";

const db={prepare(){throw new Error("D1 should not be queried without JWT");},batch(){}};
const prod={DB:db,APP_ORIGIN:LICITA_PROD_ORIGIN,
 LICITA_PROD_F1F2_ENABLED:LICITA_PROD_F1F2_ENABLE,
 ACCESS_TEAM_DOMAIN:"https://licita-example.cloudflareaccess.com",
 ACCESS_AUD:"aud-fixture"};
const request=(path,origin=LICITA_PROD_ORIGIN,init)=>
 new Request(origin+path,init);

test("produção F1/F2 somente no origin fixo, D1 e flag explícita",()=>{
 for(const phase of ["F1","F2"])
  assert.equal(a1RuntimeMode(request("/api/v1/me"),prod,phase),"prod");
 for(const patch of [
  {DB:undefined},{DB:{}},{APP_ORIGIN:A1_HML_ORIGIN},
  {LICITA_PROD_F1F2_ENABLED:undefined},
  {LICITA_PROD_F1F2_ENABLED:"f1_f2_only"},
  {A1_HML_ENABLED:A1_HML_ENABLE},
  {A1_HML_STAGE:A1_HML_STAGE},
  {ACCESS_JWKS_PIN:"temporary"},
  {F1_RUNTIME_ENABLED:"test_local_only"},
  {F3_RUNTIME_ENABLED:"test_local_only"}
 ])assert.equal(a1RuntimeMode(request("/api/v1/me"),{...prod,...patch},"F1"),null);
 for(const host of [A1_HML_ORIGIN,"https://outro.lunaris.dev.br",
  "http://licita.lunaris.dev.br","https://licita.lunaris.dev.br:8443"])
  assert.equal(a1RuntimeMode(request("/api/v1/me",host),prod,"F1"),null);
});
test("HML sintética e Workerd local continuam independentes da produção",()=>{
 const hml={DB:db,A1_HML_ORIGIN,APP_ORIGIN:A1_HML_ORIGIN,
  A1_HML_STAGE,A1_HML_ENABLED:A1_HML_ENABLE};
 assert.equal(a1RuntimeMode(request("/api/v1/me",A1_HML_ORIGIN),hml,"F1"),"hml");
 assert.equal(a1RuntimeMode(request("/api/v1/me",A1_HML_ORIGIN),hml,"F2"),"hml");
 assert.equal(a1RuntimeMode(request("/api/v1/me","https://licita.local.test"),
  {DB:db,F1_RUNTIME_ENABLED:"test_local_only"},"F1"),"local");
});
test("produção não lê D1 ou empresa sem JWT Access",async()=>{
 const f1=createF1Handler(),f2=createF2Handler();
 const user=await f1(request("/api/v1/me"),prod);
 const company=await f2(request("/api/v1/companies/teste/fornecedores"),prod);
 assert.equal(user.status,401);
 assert.equal(company.status,401);
 assert.equal((await user.json()).error,"access_token_required");
 assert.equal((await company.json()).error,"access_token_required");
});
test("produção permanece fechada quando binding ou ativação faltam",async()=>{
 const f1=createF1Handler(),f2=createF2Handler();
 for(const change of [{DB:undefined},{LICITA_PROD_F1F2_ENABLED:undefined}]){
  const env={...prod,...change};
  assert.equal((await f1(request("/api/v1/me"),env)).status,503);
  assert.equal((await f2(request("/api/v1/companies/teste/fornecedores"),env)).status,503);
 }
});
