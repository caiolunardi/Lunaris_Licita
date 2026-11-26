import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {f11ProdReleaseGate,f11ProdReleaseLockInfo,f11GateDecision,F11_GATE_MODES} from "../ui/worker/f11-prod-release-gate.mjs";

const PROD="https://licita.lunaris.dev.br";
const path="/api/v1/companies/synthetic-company";
const P=sub=>path+"/"+sub;
const METHODS=["GET","POST","PUT","PATCH","DELETE","HEAD","OPTIONS"];
const READ=[["GET","legacy-import-batch/progress"],["GET","legacy-attachments/list"],["GET","legacy-attachments/progress"]];
const CONTENT=["legacy-attachments/content/ref_1","legacy-attachments/content/f11_abc-DEF"];
const WRITES=[["POST","legacy-import-batch/preview"],["POST","legacy-import-batch/begin"],["POST","legacy-import-batch/next"],
 ["POST","legacy-import-batch/finish"],["POST","legacy-attachments/upload"],["POST","legacy-attachments/recover"],
 ["POST","legacy-import/preview"],["POST","legacy-import/apply"],["POST","legacy-import"],["GET","legacy-import/status"]];
const RELEASES=["legacy-import-batch/release","legacy-import-batch/release/","legacy-import-batch/RELEASE",
 "legacy-import-batch/release/x","legacy-import/release","legacy-attachments/release"];
const FAILCLOSED=["legacy-import-batch","legacy-import-batch/","legacy-import-batch/begin/","legacy-import-batch/abort",
 "legacy-import-batch/progress/x","legacy-import-batch/BEGIN","legacy-attachments/commit","legacy-attachments/list/",
 "legacy-attachments/upload/x","legacy-attachments","legacy-attachments/content","legacy-attachments/content/",
 "legacy-attachments/content/a/b","legacy-attachments/content/../list","legacy-attachments/CONTENT/x",
 "legacy-attachments/content/"+"x".repeat(129),"legacy-attachments/content/a.b"];

test("R156: modo de codigo fechado, nao contornavel por env/headers, nunca o modo de importacao R155",()=>{
 const src=readFileSync(new URL("../ui/worker/f11-prod-release-gate.mjs",import.meta.url),"utf8");
 const mode=/const F11_GATE_MODE="([A-Z0-9_]+)";/.exec(src)?.[1];
 assert.ok(["R156_VERIFICACAO","R156_RELEASE","ENCERRADO"].includes(mode),"modo ativo invalido: "+mode);
 assert.doesNotMatch(src.replace(/\/\/.*$/gm,""),/\benv\b|process\.|globalThis|headers\.get/,"lock must not read runtime env or headers");
 const info=f11ProdReleaseLockInfo();
 assert.equal(info.mode,mode);assert.equal(info.bypassableByEnv,false);
 assert.equal(info.releaseLocked,mode!=="R156_RELEASE");
 assert.equal(info.locked,mode==="ENCERRADO");
 // Modo desconhecido = ENCERRADO (fail-closed).
 assert.equal(f11GateDecision("QUALQUER","GET",P("legacy-import-batch/progress")),"f11_production_routes_locked");
});
test("R156_VERIFICACAO: somente leitura (PROGRESS, list, progress, content); RELEASE e escritas travados",()=>{
 const d=(m,s)=>f11GateDecision("R156_VERIFICACAO",m,P(s));
 for(const [m,s] of READ){assert.equal(d(m,s),null,m+" "+s);for(const o of METHODS.filter(x=>x!==m))assert.equal(d(o,s),"f11_production_write_locked",o+" "+s);}
 for(const s of CONTENT){assert.equal(d("GET",s),null,s);for(const o of METHODS.filter(x=>x!=="GET"))assert.ok(d(o,s),o+" "+s);}
 for(const [m,s] of WRITES)for(const o of METHODS)assert.equal(d(o,s),"f11_production_write_locked",o+" "+s+" ("+m+")");
 for(const s of RELEASES)for(const o of METHODS)assert.equal(d(o,s),"f11_production_release_locked",o+" "+s);
 for(const s of FAILCLOSED)for(const o of ["GET","POST"])assert.ok(d(o,s),o+" "+s);
});
test("R156_RELEASE: acrescenta EXATAMENTE POST legacy-import-batch/release; demais escritas seguem travadas",()=>{
 const d=(m,s)=>f11GateDecision("R156_RELEASE",m,P(s));
 assert.equal(d("POST","legacy-import-batch/release"),null);
 for(const o of METHODS.filter(x=>x!=="POST"))assert.equal(d(o,"legacy-import-batch/release"),"f11_production_release_locked",o);
 for(const s of RELEASES.slice(1))for(const o of METHODS)assert.equal(d(o,s),"f11_production_release_locked",o+" "+s);
 for(const [m,s] of READ)assert.equal(d(m,s),null,s);
 for(const s of CONTENT)assert.equal(d("GET",s),null,s);
 for(const [,s] of WRITES)for(const o of METHODS)assert.equal(d(o,s),"f11_production_write_locked",o+" "+s);
 for(const s of FAILCLOSED)for(const o of ["GET","POST"])assert.ok(d(o,s),o+" "+s);
});
test("ENCERRADO: toda rota F11 (inclusive leitura e RELEASE) -> 503 f11_production_routes_locked",()=>{
 for(const s of [...READ.map(x=>x[1]),...CONTENT,...WRITES.map(x=>x[1]),...RELEASES,...FAILCLOSED])
  for(const o of METHODS)assert.equal(f11GateDecision("ENCERRADO",o,P(s)),"f11_production_routes_locked",o+" "+s);
});
test("R155_IMPORTACAO (historico) preserva a allowlist auditada e mantem o RELEASE travado",()=>{
 const d=(m,s)=>f11GateDecision("R155_IMPORTACAO",m,P(s));
 for(const [m,s] of [...READ,...WRITES.slice(0,6)])assert.equal(d(m,s),null,s);
 for(const s of RELEASES)assert.equal(d("POST",s),"f11_production_release_locked",s);
 for(const s of CONTENT)assert.equal(d("GET",s),"f11_production_write_locked",s);
 assert.deepEqual(Object.keys(F11_GATE_MODES).sort(),["ENCERRADO","R155_IMPORTACAO","R156_RELEASE","R156_VERIFICACAO"]);
});
test("gate ativo responde 503 JSON antes de JWT/D1 e nao intercepta F1–F9",async()=>{
 const mode=f11ProdReleaseLockInfo().mode;
 for(const host of [PROD,"https://other.example"]){
  const r=f11ProdReleaseGate(new Request(host+P("legacy-import-batch/begin"),{method:"POST"}));
  assert.equal(r.status,503);
  assert.equal((await r.json()).error,mode==="ENCERRADO"?"f11_production_routes_locked":"f11_production_write_locked");
  assert.equal(r.headers.get("cache-control"),"private, no-store, max-age=0");
 }
 for(const p of ["/health","/api/v1/accounts","/api/v1/companies/c1/licitacoes","/api/v1/companies/c1/financial",
  "/api/v1/companies/c1/legacy-export","/api/v1/companies/c1/legacy-imported","/"])
  for(const method of ["GET","POST"])assert.equal(f11ProdReleaseGate(new Request(PROD+p,{method})),null,p);
 // ids de empresa malformados nao casam rota de empresa valida
 assert.equal(f11ProdReleaseGate(new Request(PROD+"/api/v1/companies/!bad/legacy-import-batch/release",{method:"POST"})),null);
});
