import test from "node:test";
import assert from "node:assert/strict";
import {buildProductionD1Manifest} from "../../tools/prod-d1-bind.mjs";
import {validateProductionIdentity,buildProductionBootstrapSql,
 verifyProductionBootstrapOffline} from "../../tools/prod-bootstrap.mjs";

const id="12a4f92b-180f-4ee1-aa12-70c715beeabe";
const original={
 name:"lunaris-licita",main:"./web/ui/worker/index.mjs",
 compatibility_date:"2026-11-06",workers_dev:false,preview_urls:false,
 assets:{directory:"./web/ui/dist/client",binding:"ASSETS",
 run_worker_first:["/api","/api/*","/health"],
 not_found_handling:"single-page-application"}
};
const input={
 issuer:"https://example-team.cloudflareaccess.com",
 subject:"user-subject-1234",email:"admin@example.org",
 userName:"Administrador Responsável",companyName:"Minha Empresa Ltda"
};
test("D1 produtivo liga somente banco real exclusivo; preserva Worker visual",()=>{
 const m=buildProductionD1Manifest(original,id);
 assert.equal(m.name,"lunaris-licita");
 assert.equal(m.main,original.main);
 assert.equal(m.d1_databases.length,1);
 assert.equal(m.d1_databases[0].binding,"DB");
 assert.equal(m.d1_databases[0].database_name,"lunaris-licita-prod");
 assert.equal(m.d1_databases[0].database_id,id);
 assert.equal(m.vars.APP_ORIGIN,"https://licita.lunaris.dev.br");
 assert.equal(m.vars.LICITA_PROD_F1F2_ENABLED,"f1_f2_live");
 assert.equal(m.vars.LICITA_PROD_F3F7_ENABLED,"f3_f7_live");
 assert.equal(m.keep_vars,true);
 assert.equal(m.r2_buckets,undefined);
 assert.deepEqual(original.d1_databases,undefined);
 assert.deepEqual(buildProductionD1Manifest(m,id),m);
});
test("D1 prod nunca aponta para HML, UUID zero ou bindings indevidos",()=>{
 for(const bad of ["27baeb94-1561-4737-85b0-96c86c92e4bd",
  "00000000-0000-4000-8000-000000000000","not-a-uuid"])
  assert.throws(()=>buildProductionD1Manifest(original,bad),/ID_D1_PRODUCAO_INVALIDO/);
 for(const patch of [
  {name:"lunaris-licita-hml"},{workers_dev:true},
  {main:"./web/src/hml/a2-ui-entry.mjs"},
  {r2_buckets:[{binding:"R2",bucket_name:"hml"}]},
  {d1_databases:[{binding:"DB",database_name:"lunaris-licita-hml",database_id:id}]},
  {vars:{ACCESS_JWKS_PIN:"forbidden"}}
 ])assert.throws(()=>buildProductionD1Manifest({...original,...patch},id));
});
test("primeiro ADMIN exige JWT Access verificado; não aceita placeholders",()=>{
 assert.equal(validateProductionIdentity(input).email,input.email);
 for(const patch of [
  {issuer:"https://evil.example"},{subject:"x"},
  {email:"admin@invalid.test"},{companyName:"TESTE - Empresa Azul"},
  {companyName:""},{userName:""}
 ])assert.throws(()=>validateProductionIdentity({...input,...patch}));
});
test("bootstrap de produção cria uma empresa, ADMIN e vínculo; escapa SQL",async()=>{
 const sql=buildProductionBootstrapSql(
  {...input,companyName:"Loja O'Reilly"},
  {companyId:"550e8400-e29b-41d4-a716-446655440000",
   userId:"550e8400-e29b-41d4-a716-446655440001"});
 assert.match(sql,/O''Reilly/);
 assert.ok(!sql.includes("TESTE - Empresa Azul"));
 assert.equal(await verifyProductionBootstrapOffline(sql),true);
});
