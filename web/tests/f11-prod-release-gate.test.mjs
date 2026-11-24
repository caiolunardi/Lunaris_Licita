import test from "node:test";
import assert from "node:assert/strict";
import {f11ProdReleaseGate,f11ProdReleaseLockInfo} from "../ui/worker/f11-prod-release-gate.mjs";

const PROD="https://licita.lunaris.dev.br";
const path="/api/v1/companies/synthetic-company";
test("F11 production compile-time lock cannot be opened via Worker vars",()=>{
 assert.deepEqual(f11ProdReleaseLockInfo(),{
  locked:true,bypassableByEnv:false,mode:"PRODUCTION_DARK_DEPLOY_ONLY"
 });
});
test("F11 legacy import preview, apply, status blocked before JWT or D1",async()=>{
 for(const action of ["preview","apply","status"]){
  const r=f11ProdReleaseGate(new Request(PROD+path+"/legacy-import/"+action));
  assert.equal(r.status,503);
  assert.equal((await r.json()).error,"f11_production_release_locked");
 }
});
test("F11 batch begin, next, finish, release, progress all disabled",()=>{
 for(const action of ["preview","begin","next","finish","release","progress"]){
  for(const method of ["GET","POST"]){
   const r=f11ProdReleaseGate(new Request(PROD+path+"/legacy-import-batch/"+action,{method}));
   assert.equal(r.status,503);
  }
 }
});
test("F11 document upload and recovery disabled",()=>{
 for(const action of ["list","upload","progress","recover"]){
  const r=f11ProdReleaseGate(new Request(PROD+path+"/legacy-attachments/"+action));
  assert.equal(r.status,503);
 }
});
test("F1–F9 and unrelated API routes do not match lock",()=>{
 for(const path of ["/health","/api/v1/accounts","/api/v1/companies/c1/licitacoes",
  "/api/v1/companies/c1/financial","/api/v1/companies/c1/legacy-export",
  "/api/v1/companies/c1/legacy-imported","/"]){
  assert.equal(f11ProdReleaseGate(new Request(PROD+path)),null);
 }
});
test("host or env variables cannot bypass the code-level lock",()=>{
 for(const host of ["https://licita.lunaris.dev.br","https://other.example"]){
  assert.equal(f11ProdReleaseGate(new Request(host+path+"/legacy-import-batch/begin")).status,503);
 }
});
test("missing or malformed company ids never unlock a known valid company",()=>{
 assert.equal(f11ProdReleaseGate(new Request(PROD+"/api/v1/companies/c1/legacy-import-batch/begin")).status,503);
 assert.equal(f11ProdReleaseGate(new Request(PROD+"/api/v1/companies/!bad/legacy-import-batch/begin")),null);
});
