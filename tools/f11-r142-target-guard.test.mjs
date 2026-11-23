// R142: somente fixtures e identificadores ficticios, sem Cloudflare.
import test from "node:test";
import assert from "node:assert/strict";
import {inspectR142Target} from "./f11-r142-target-guard.mjs";
const PROD="11111111-1111-4111-8111-111111111111";
const HML="22222222-2222-4222-8222-222222222222";
const TMP="33333333-3333-4333-8333-333333333333";
const ANOTHER="44444444-4444-4444-8444-444444444444";
const TARGET="lunaris-licita-r142-restore-20261123-a1b2c3d4";
const base=[{name:"lunaris-licita-prod",uuid:PROD},{name:"lunaris-licita-hml",uuid:HML}];
const withTarget=uuid=>JSON.stringify([...base,{name:TARGET,uuid}]);
test("pre: PROD/HML corretos e target ausente",()=>{
 assert.equal(inspectR142Target(JSON.stringify(base),TARGET,"before",PROD).status,"TARGET_NAME_AVAILABLE");
});
test("pre: nao permite reaproveitar nome de banco existente",()=>{
 assert.equal(inspectR142Target(withTarget(TMP),TARGET,"before",PROD).status,"TARGET_ALREADY_EXISTS");
});
test("post: banco criado unico e segregado",()=>{
 const x=inspectR142Target(withTarget(TMP),TARGET,"after",PROD);
 assert.equal(x.status,"TARGET_CREATED_SEPARATE");
 assert.equal(x.targetUuid,TMP);
});
test("post: UUID do target vinculado ao journal nao pode mudar",()=>{
 const x=inspectR142Target(withTarget(TMP),TARGET,"after",PROD,ANOTHER);
 assert.equal(x.status,"TARGET_UUID_CHANGED");
});
test("post: UUID do target nunca igual PROD",()=>{
 assert.equal(inspectR142Target(withTarget(PROD),TARGET,"after",PROD).status,"TARGET_SHARES_SOURCE_UUID");
});
test("post: UUID do target nunca igual HML",()=>{
 assert.equal(inspectR142Target(withTarget(HML),TARGET,"after",PROD).status,"TARGET_SHARES_SOURCE_UUID");
});
test("post: DB ausente depois de create falha",()=>{
 assert.equal(inspectR142Target(JSON.stringify(base),TARGET,"after",PROD).status,"TARGET_NOT_FOUND_AFTER_CREATE");
});
test("post: nomes duplicados falham fechados",()=>{
 const x=inspectR142Target(JSON.stringify([...base,{name:TARGET,uuid:TMP},{name:TARGET,uuid:ANOTHER}]),TARGET,"after",PROD);
 assert.equal(x.status,"DUPLICATE_OR_ABSENT_BASE");
});
test("pre/post: target sem prefixo restrito rejeitado",()=>{
 for(const t of ["lunaris-licita-prod","lunaris-licita-hml","other-db","lunaris-licita-r142-restore-20261123-a1b2c3d4;DROP"])
  assert.equal(inspectR142Target(JSON.stringify(base),t,"before",PROD).status,"BAD_TARGET_OR_PHASE");
});
test("pre: UUID PROD divergente aborta",()=>{
 assert.equal(inspectR142Target(JSON.stringify(base),TARGET,"before",ANOTHER).status,"PROD_HML_IDENTITY_UNVERIFIED");
});
test("pre: HML ausente aborta",()=>{
 assert.equal(inspectR142Target(JSON.stringify(base.slice(0,1)),TARGET,"before",PROD).status,"PROD_HML_IDENTITY_UNVERIFIED");
});
test("pre: saida invalida nao e repetida",()=>{
 const x=inspectR142Target("secret-token",TARGET,"before",PROD);
 assert.equal(x.ok,false);
 assert.ok(!JSON.stringify(x).includes("secret-token"));
});
