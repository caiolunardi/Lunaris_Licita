// F11 H1B: synthetic-only tests for read-only Wrangler JSON sanitization.
import test from "node:test";
import assert from "node:assert/strict";
import {inspectDeployment,inspectVersion} from "./f11-h1b-readonly-parser.mjs";
const A="11111111-1111-4111-8111-111111111111";
const B="22222222-2222-4222-8222-222222222222";
test("one active version 100% from Wrangler deployment API JSON",()=>{
 assert.deepEqual(inspectDeployment({id:"unrelated",versions:[
  {version_id:A,percentage:100,vars:[{secret:"NEVER_ECHO"}]}
 ]}),{status:"DEPLOYMENTS_IDENTIFIED",versions:[{id:A,percentage:100}]});
});
test("two active versions return both percentages and no secrets",()=>{
 const input={result:{versions:[
  {version_id:A,percentage:75}, {version_id:B,percentage:25}
 ]},bindings:{secret_text:"SENSITIVE_TEST"}};
 const report=inspectDeployment(input);
 assert.equal(report.versions.length,2);
 assert.ok(!JSON.stringify(report).includes("SENSITIVE"));
});
test("unknown deployment shape fails closed",()=>{
 assert.equal(inspectDeployment({id:A}).status,"SHAPE_NOT_RECOGNIZED");
});
test("wrong percent, UUID, duplicate version, empty versions fail closed",()=>{
 for(const json of [
  {versions:[{version_id:A,percentage:33}]},
  {versions:[{version_id:"NOT_UUID",percentage:100}]},
  {versions:[{version_id:A,percentage:50},{version_id:A,percentage:50}]},
  {versions:[]}
 ]) assert.notEqual(inspectDeployment(json).status,"DEPLOYMENTS_IDENTIFIED");
});
test("cpu 60000 read from explicit version limits and only CPU exposed",()=>{
 const input={id:A,limits:{cpu_ms:60000},
  bindings:[{type:"plain_text",name:"GOOGLE_DRIVE_CLIENT_SECRET",text:"SENSITIVE_TEST"}]};
 const info=inspectVersion(input);
 assert.deepEqual(info,{status:"CPU_DECLARED_IN_VERSION_METADATA",cpuMs:60000});
 assert.ok(!JSON.stringify(info).includes("SENSITIVE"));
});
test("version without CPU limit never implies 60000 or even 30000",()=>{
 const info=inspectVersion({id:A,metadata:{bindings:[{secret:"SENSITIVE_TEST"}]}});
 assert.deepEqual(info,{status:"CPU_NOT_EXPOSED_IN_VERSION_VIEW",cpuMs:null});
});
test("version data nested under result/settings accepted without printing raw",()=>{
 assert.deepEqual(inspectVersion({result:{settings:{limits:{cpu_ms:30000}}}}),
  {status:"CPU_DECLARED_IN_VERSION_METADATA",cpuMs:30000});
});
test("invalid or conflicting CPU setting rejects version",()=>{
 for(const json of [
  {limits:{cpu_ms:"60000"}},
  {limits:{cpu_ms:0}},
  {limits:{cpu_ms:400000}},
  {limits:{cpu_ms:60000},metadata:{limits:{cpu_ms:30000}}}
 ])assert.equal(inspectVersion(json).status,"CPU_VALUE_UNUSABLE");
});
