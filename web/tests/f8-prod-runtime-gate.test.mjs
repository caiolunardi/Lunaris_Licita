import test from "node:test";
import assert from "node:assert/strict";
import {f8ProdRuntimeMode,F8_PROD_BUCKET_NAME,F8_PROD_READ_ONLY,F8_PROD_WRITE}
 from "../ui/worker/f8-prod-runtime-gate.mjs";
import {a2RuntimeMode} from "../ui/worker/a2-runtime-gate.mjs";
const baseOrigin="https://licita.lunaris.dev.br";
const db={prepare(){},batch(){}},r2={get(){},put(){}};
const base=()=>({
 DB:db,R2:r2,APP_ORIGIN:baseOrigin,
 LICITA_PROD_F1F2_ENABLED:"f1_f2_live",
 LICITA_PROD_F3F7_ENABLED:"f3_f7_live",
 LICITA_PROD_F8_BUCKET:F8_PROD_BUCKET_NAME,
 LICITA_PROD_F8_ENABLED:F8_PROD_READ_ONLY
});
const req=(url=baseOrigin+"/api/v1/companies/e1/files")=>new Request(url);
test("F8 PROD is strictly opt-in and does not grant write with read flag",()=>{
 const env=base();
 assert.equal(f8ProdRuntimeMode(req(),env),"prod_read");
 assert.equal(f8ProdRuntimeMode(req(),{...env,LICITA_PROD_F8_ENABLED:F8_PROD_WRITE}),"prod_write");
 assert.equal(f8ProdRuntimeMode(req(),{...env,LICITA_PROD_F8_ENABLED:undefined}),null);
 assert.equal(f8ProdRuntimeMode(req(),{...env,LICITA_PROD_F8_ENABLED:"true"}),null);
 assert.equal(f8ProdRuntimeMode(req(),{...env,LICITA_PROD_F8_ENABLED:"f8_r2_write_liv"}),null);
});
test("F8 PROD denies missing, wrong or HML R2 and hybrid Access/runtime",()=>{
 const env=base();
 const invalid=[
  {R2:undefined},{R2:{get(){}}},{R2:{put(){}}},
  {DB:{prepare(){}}},{DB:undefined},
  {LICITA_PROD_F8_BUCKET:undefined},{LICITA_PROD_F8_BUCKET:"lunaris-licita-hml"},
  {LICITA_PROD_F1F2_ENABLED:undefined},{LICITA_PROD_F3F7_ENABLED:"off"},
  {A1_HML_STAGE:"a1_hml_synthetic_only"},{A2_HML_ENABLED:"f3_f7_synthetic_only"},
  {A3_HML_STAGE:"a3_synthetic_documents"},
  {F8_RUNTIME_ENABLED:"test_local_only"},
  {ACCESS_JWKS_PIN:"synthetic"},{R7_RUNTIME_ENABLED:"test_local_only"},
  {DRIVE_ACCESS_TOKEN:"test"},{BACKUP_API_TOKEN:"test"}
 ];
 for(const overwrite of invalid)
  assert.equal(f8ProdRuntimeMode(req(),{...env,...overwrite}),null,JSON.stringify(overwrite));
});
test("F8 PROD requires exact HTTPS application origin and no URL credentials",()=>{
 const env=base();
 for(const url of [
  "http://licita.lunaris.dev.br/api/v1/companies/e1/files",
  "https://licita-hml.lunaris.dev.br/api/v1/companies/e1/files",
  "https://other.example.org/api/v1/companies/e1/files",
  "https://u:p@licita.lunaris.dev.br/api/v1/companies/e1/files",
  baseOrigin+"/api/v1/companies/e1/files#unexpected"
 ])assert.equal(f8ProdRuntimeMode(req(url),env),null,url);
});
test("F8 R2 binding does not disable production financial F3-F7",()=>{
 const env=base();
 assert.equal(a2RuntimeMode(req(),env,"F3"),"prod");
 assert.equal(a2RuntimeMode(req(),env,"F7"),"prod");
});
