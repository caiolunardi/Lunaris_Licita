import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {f11ProdReleaseGate,f11ProdReleaseLockInfo} from "../ui/worker/f11-prod-release-gate.mjs";

const PROD="https://licita.lunaris.dev.br";
const path="/api/v1/companies/synthetic-company";
const ALLOWED=[["GET","legacy-import-batch/progress"],["POST","legacy-import-batch/preview"],
 ["POST","legacy-import-batch/begin"],["POST","legacy-import-batch/next"],["POST","legacy-import-batch/finish"],
 ["GET","legacy-attachments/list"],["GET","legacy-attachments/progress"],
 ["POST","legacy-attachments/upload"],["POST","legacy-attachments/recover"]];
const METHODS=["GET","POST","PUT","PATCH","DELETE","HEAD","OPTIONS"];
const req=(sub,method="GET",host=PROD)=>new Request(host+path+"/"+sub,{method});
test("R155: compile-time allowlist with RELEASE locked, not bypassable via Worker vars",()=>{
 const info=f11ProdReleaseLockInfo();
 assert.equal(info.locked,false);assert.equal(info.writesLocked,false);
 assert.equal(info.releaseLocked,true);assert.equal(info.bypassableByEnv,false);
 assert.deepEqual(info.allowed.sort(),ALLOWED.map(([m,r])=>m+" "+r).sort());
 const src=readFileSync(new URL("../ui/worker/f11-prod-release-gate.mjs",import.meta.url),"utf8");
 assert.match(src,/const F11_PRODUCTION_RELEASE_LOCKED=true;/);
 assert.doesNotMatch(src.replace(/\/\/.*$/gm,""),/\benv\b|process\.|globalThis|headers\.get/,"lock must not read runtime env or headers");
});
test("RELEASE is blocked for every method, host, case and nesting, before JWT or D1",async()=>{
 for(const sub of ["legacy-import-batch/release","legacy-import-batch/release/","legacy-import-batch/RELEASE",
  "legacy-import-batch/release/x","legacy-import/release","legacy-attachments/release"])
  for(const method of METHODS)for(const host of [PROD,"https://other.example"]){
   const r=f11ProdReleaseGate(req(sub,method,host));
   assert.equal(r?.status,503,sub+" "+method);
   assert.equal((await r.json()).error,"f11_production_release_locked");
  }
});
test("only the explicit route+method allowlist reaches the handlers",()=>{
 for(const [method,sub] of ALLOWED){
  assert.equal(f11ProdReleaseGate(req(sub,method)),null,method+" "+sub);
  for(const other of METHODS.filter(m=>m!==method))
   assert.equal(f11ProdReleaseGate(req(sub,other))?.status,503,other+" "+sub);
 }
});
test("atomic legacy-import alternative stays blocked (preview, apply, status)",async()=>{
 for(const a of ["preview","apply","status","commit",""])for(const method of METHODS){
  const r=f11ProdReleaseGate(req("legacy-import/"+a,method));
  assert.equal(r?.status,503,a+" "+method);
  assert.equal((await r.json()).error,"f11_production_write_locked");
 }
 assert.equal(f11ProdReleaseGate(req("legacy-import","POST"))?.status,503);
});
test("unknown, trailing-slash, nested or case-changed F11 sub-paths are refused (fail-closed)",()=>{
 for(const p of ["legacy-import-batch","legacy-import-batch/","legacy-import-batch/begin/",
  "legacy-import-batch/abort","legacy-import-batch/progress/x","legacy-import-batch/BEGIN",
  "legacy-attachments/commit","legacy-attachments/list/","legacy-attachments/upload/x","legacy-attachments"]){
  for(const method of ["GET","POST"])
   assert.equal(f11ProdReleaseGate(req(p,method))?.status,503,p+" "+method);
 }
});
test("F1–F9 and unrelated API routes do not match lock",()=>{
 for(const path of ["/health","/api/v1/accounts","/api/v1/companies/c1/licitacoes",
  "/api/v1/companies/c1/financial","/api/v1/companies/c1/legacy-export",
  "/api/v1/companies/c1/legacy-imported","/"]){
  for(const method of ["GET","POST"])
   assert.equal(f11ProdReleaseGate(new Request(PROD+path,{method})),null);
 }
});
test("malformed company ids never match a valid company route",()=>{
 assert.equal(f11ProdReleaseGate(new Request(PROD+"/api/v1/companies/!bad/legacy-import-batch/release",{method:"POST"})),null);
 assert.equal(f11ProdReleaseGate(new Request(PROD+"/api/v1/companies/c1/legacy-import-batch/release",{method:"POST"})).status,503);
});
