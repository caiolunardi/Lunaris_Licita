// F3–F7: liberação de runtime produtivo sem bypass de JWT e sem alterar HML.
import test from "node:test";
import assert from "node:assert/strict";
import {LICITA_PROD_ORIGIN,LICITA_PROD_F1F2_ENABLE,
 A1_HML_ORIGIN,A1_HML_STAGE,A1_HML_ENABLE} from "../ui/worker/a1-runtime-gate.mjs";
import {a2RuntimeMode,a2HmlReady,A2_HML_ENABLED,A2_HML_STAGE,
 A2_HML_SCOPE,LICITA_PROD_F3F7_ENABLE} from "../ui/worker/a2-runtime-gate.mjs";

const db={prepare(){throw new Error("D1 não deve ser acessado pelo gate");},batch(){}};
const prod={DB:db,APP_ORIGIN:LICITA_PROD_ORIGIN,
 LICITA_PROD_F1F2_ENABLED:LICITA_PROD_F1F2_ENABLE,
 LICITA_PROD_F3F7_ENABLED:LICITA_PROD_F3F7_ENABLE};
const req=(origin=LICITA_PROD_ORIGIN)=>
 new Request(origin+"/api/v1/companies/empresa/finance/titles");

test("F3–F7 produtivas só entram com F1/F2, D1 e configuração explícita",()=>{
 for(const phase of ["F3","F4","F5","F6","F7"])
  assert.equal(a2RuntimeMode(req(),prod,phase),"prod");
 for(const patch of [
  {DB:undefined},{DB:{}},{LICITA_PROD_F1F2_ENABLED:undefined},
  {LICITA_PROD_F3F7_ENABLED:undefined},
  {LICITA_PROD_F3F7_ENABLED:"test_local_only"},
  {APP_ORIGIN:A1_HML_ORIGIN},{ACCESS_JWKS_PIN:"pin"},
  {A2_HML_STAGE:A2_HML_STAGE},{A2_HML_SCOPE:A2_HML_SCOPE},
  {F4_RUNTIME_ENABLED:"test_local_only"}
 ])assert.equal(a2RuntimeMode(req(),{...prod,...patch},"F3"),null);
 for(const host of [A1_HML_ORIGIN,"https://outro.lunaris.dev.br",
  "http://licita.lunaris.dev.br","https://licita.lunaris.dev.br:8443"])
  assert.equal(a2RuntimeMode(req(host),prod,"F3"),null);
});
test("A2 HML preserva contrato sintético e nunca se confunde com produção",()=>{
 const hml={DB:db,A1_HML_ORIGIN,APP_ORIGIN:A1_HML_ORIGIN,
  A1_HML_STAGE,A1_HML_ENABLED:A1_HML_ENABLE,
  A2_HML_ENABLED,A2_HML_STAGE,A2_HML_SCOPE};
 for(const phase of ["F3","F4","F5","F6","F7"])
  assert.equal(a2RuntimeMode(req(A1_HML_ORIGIN),hml,phase),"hml");
 assert.equal(a2HmlReady(req(A1_HML_ORIGIN),hml),true);
 assert.equal(a2HmlReady(req(),prod),false);
});
