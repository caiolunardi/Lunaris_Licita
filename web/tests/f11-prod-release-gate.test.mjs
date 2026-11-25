import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {f11ProdReleaseGate,f11ProdReleaseLockInfo} from "../ui/worker/f11-prod-release-gate.mjs";

const PROD="https://licita.lunaris.dev.br";
const path="/api/v1/companies/synthetic-company";
const WRITE_LOCK="f11_production_write_locked";
test("R154: F11 write lock is compile-time and cannot be opened via Worker vars",()=>{
 assert.deepEqual(f11ProdReleaseLockInfo(),{
  locked:false,writesLocked:true,bypassableByEnv:false,mode:"PRODUCTION_F11_READ_ONLY"
 });
 const src=readFileSync(new URL("../ui/worker/f11-prod-release-gate.mjs",import.meta.url),"utf8");
 assert.match(src,/const F11_PRODUCTION_WRITES_LOCKED=true;/);
 assert.doesNotMatch(src.replace(/\/\/.*$/gm,""),/\benv\b|process\.|globalThis/,"lock must not read runtime env");
});
test("F11 writes blocked before JWT or D1: BEGIN, NEXT, FINISH, RELEASE, apply, upload, recover",async()=>{
 const writes=["legacy-import/apply","legacy-import-batch/begin","legacy-import-batch/next",
  "legacy-import-batch/finish","legacy-import-batch/release","legacy-attachments/upload",
  "legacy-attachments/recover"];
 for(const w of writes)for(const method of ["GET","POST","PUT","DELETE"]){
  const r=f11ProdReleaseGate(new Request(PROD+path+"/"+w,{method}));
  assert.equal(r?.status,503,w+" "+method);
  assert.equal((await r.json()).error,WRITE_LOCK);
 }
});
test("unknown, trailing-slash or nested F11 sub-paths are treated as writes (fail-closed)",()=>{
 for(const p of ["legacy-import","legacy-import/","legacy-import/preview/","legacy-import/commit",
  "legacy-import-batch/progress/x","legacy-import-batch/abort","legacy-attachments/commit",
  "legacy-attachments/list/","legacy-import-batch/PROGRESS"]){
  assert.equal(f11ProdReleaseGate(new Request(PROD+path+"/"+p,{method:"POST"}))?.status,503,p);
 }
});
test("F11 read-only routes reach their handlers (which keep Access/ACL/flags)",()=>{
 for(const p of ["legacy-import/preview","legacy-import/status","legacy-import-batch/preview",
  "legacy-import-batch/progress","legacy-attachments/list","legacy-attachments/progress"])
  assert.equal(f11ProdReleaseGate(new Request(PROD+path+"/"+p)),null,p);
});
test("F1–F9 and unrelated API routes do not match lock",()=>{
 for(const path of ["/health","/api/v1/accounts","/api/v1/companies/c1/licitacoes",
  "/api/v1/companies/c1/financial","/api/v1/companies/c1/legacy-export",
  "/api/v1/companies/c1/legacy-imported","/"]){
  assert.equal(f11ProdReleaseGate(new Request(PROD+path)),null);
 }
});
test("host or env variables cannot bypass the code-level write lock",()=>{
 for(const host of ["https://licita.lunaris.dev.br","https://other.example"]){
  assert.equal(f11ProdReleaseGate(new Request(host+path+"/legacy-import-batch/begin")).status,503);
 }
});
test("missing or malformed company ids never unlock a known valid company",()=>{
 assert.equal(f11ProdReleaseGate(new Request(PROD+"/api/v1/companies/c1/legacy-import-batch/begin")).status,503);
 assert.equal(f11ProdReleaseGate(new Request(PROD+"/api/v1/companies/!bad/legacy-import-batch/begin")),null);
});
