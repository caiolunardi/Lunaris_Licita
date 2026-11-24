// F11 H0: prova offline, sem Wrangler CLI, APIs externas, D1 ou writes.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inspectF11H0Offline} from "./f11-h0-paid-inventory.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const baseline=()=>({
 productionConfig:read("wrangler.jsonc"),
 hmlConfig:read("wrangler.hml.jsonc"),
 hmlCode:read("web/src/hml/index.mjs"),
 ci:read(".github/workflows/quality.yml"),
 gitignore:read(".gitignore")
});
const replaceConfig=(input,key,transform)=>{
 const v=JSON.parse(input[key]);transform(v);
 return {...input,[key]:JSON.stringify(v)};
};
test("H0: isolation remains enforced with disabled HML placeholders",()=>{
 const a=inspectF11H0Offline(baseline());
 assert.equal(a.staticSafety,"PASS",JSON.stringify(a.issues));
 assert.equal(a.hml.mainIsDisabled,true);
 assert.equal(a.hml.d1IsPlaceholder,true);
 assert.equal(a.hml.r2IsPlaceholder,true);
 assert.equal(a.hml.noPublicEndpoints,true);
 assert.equal(a.hml.remoteReady,false);
 assert.equal(a.gates.h0CloudflareInventory,"PENDING_REMOTE_READ_ONLY");
 assert.equal(a.gates.beginProduction,"NO_GO");
});
test("H0: user-reported Paid plan does not prove 60s deployment CPU",()=>{
 const a=inspectF11H0Offline(baseline());
 assert.equal(a.constraints.userReportedPlan,"Workers Paid USD5 monthly");
 assert.equal(a.constraints.paidAccountConfirmedRemotely,false);
 assert.equal(a.constraints.configuredCpu60SecondsConfirmedRemotely,false);
 assert.equal(a.production.cpuLimitInRepoMs,60000);
 assert.equal(a.production.cpu60sDeclaredInRepo,true);
 assert.equal(a.constraints.localRepoShows60s,true);
});
test("H0: even a 60s setting in repo does not certify live runtime",()=>{
 const config=replaceConfig(baseline(),"productionConfig",
  v=>{v.limits={cpu_ms:60000};});
 const a=inspectF11H0Offline(config);
 assert.equal(a.staticSafety,"PASS",JSON.stringify(a.issues));
 assert.equal(a.production.cpuLimitInRepoMs,60000);
 assert.equal(a.production.cpu60sDeclaredInRepo,true);
 assert.equal(a.constraints.configuredCpu60SecondsConfirmedRemotely,false);
});
test("H0: production D1 shared with HML is rejected",()=>{
 const s=baseline(),prod=JSON.parse(s.productionConfig);
 const changed=replaceConfig(s,"hmlConfig",h=>{
  h.d1_databases[0].database_id=prod.d1_databases[0].database_id;
 });
 const a=inspectF11H0Offline(changed);
 assert.equal(a.staticSafety,"FAIL");
 assert.ok(a.issues.includes("hml_d1_not_placeholder"));
});
test("H0: public HML route or real R2 is rejected",()=>{
 const s=replaceConfig(baseline(),"hmlConfig",h=>{
  h.workers_dev=true;h.r2_buckets[0].bucket_name="actual-bucket";
 });
 const a=inspectF11H0Offline(s);
 assert.equal(a.staticSafety,"FAIL");
 assert.ok(a.issues.includes("hml_r2_not_placeholder"));
 assert.ok(a.issues.includes("hml_identity_or_endpoint_invalid"));
});
test("H0: importing production routes into dormant HML is rejected",()=>{
 const s=replaceConfig(baseline(),"hmlConfig",h=>{
  h.routes=[{pattern:"licita.lunaris.dev.br/*",zone_name:"lunaris.dev.br"}];
 });
 const a=inspectF11H0Offline(s);
 assert.equal(a.staticSafety,"FAIL");
 assert.ok(a.issues.includes("hml_forbidden_routes"));
});
test("H0: future accidental active import in placeholder worker is rejected",()=>{
 const s=baseline();
 const a=inspectF11H0Offline({
  ...s,hmlCode:s.hmlCode+'\n// createR7Handler enabled accidentally'
 });
 assert.equal(a.staticSafety,"FAIL");
 assert.ok(a.issues.includes("hml_runtime_not_disabled"));
});
