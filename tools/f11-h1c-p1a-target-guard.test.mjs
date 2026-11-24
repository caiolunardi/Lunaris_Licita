// R146 H1C P1A: synthetic/no-cloud pre-create and post-create safety tests.
import test from "node:test";
import assert from "node:assert/strict";
import {inspectH1CD1List,inspectH1CEmpty} from "./f11-h1c-p1a-target-guard.mjs";
const PROD="11111111-1111-4111-8111-111111111111";
const HML="22222222-2222-4222-8222-222222222222";
const R142="33333333-3333-4333-8333-333333333333";
const NEW="44444444-4444-4444-8444-444444444444";
const TARGET="lunaris-licita-f11-h1c-20261124-abcdef12";
const bases=[
 {name:"lunaris-licita-prod",uuid:PROD},
 {name:"lunaris-licita-hml",uuid:HML},
 {name:"lunaris-licita-r142-restore-20261123-2566ac5a",uuid:R142}
];
const opts=(phase="before",target=TARGET)=>({phase,target,prodUuid:PROD,r142Uuid:R142});
const run=(rows,options=opts())=>inspectH1CD1List(JSON.stringify(rows),options);
test("precreate: PROD/HML/R142 verified, no H1C, available",()=>{
 assert.deepEqual(run(bases),{ok:true,status:"TARGET_NAME_AVAILABLE_AND_BASES_ISOLATED"});
});
test("precreate: existing H1C of any name blocks new create",()=>{
 assert.equal(run([...bases,{name:"lunaris-licita-f11-h1c-20261123-fedcba98",uuid:NEW}]).status,
  "H1C_LAB_ALREADY_EXISTS_NO_CREATE");
});
test("precreate: chosen name already used blocks",()=>{
 assert.equal(run([...bases,{name:TARGET,uuid:NEW}]).ok,false);
});
test("precreate: fails when R142 is absent or UUID different",()=>{
 assert.equal(run(bases.slice(0,2)).status,"D1_LIST_UNRECOGNIZED");
 assert.equal(run([...bases.slice(0,2),{...bases[2],uuid:NEW}]).status,
  "PROD_HML_R142_IDENTITY_UNVERIFIED");
});
test("precreate: PROD identity must match exact config UUID",()=>{
 assert.equal(run(bases,{...opts(),prodUuid:NEW}).status,"PROD_HML_R142_IDENTITY_UNVERIFIED");
});
test("precreate: rejects HML/PROD/R142 shared UUID, duplicate records",()=>{
 assert.equal(run([{...bases[0]}, {...bases[1],uuid:PROD},bases[2]]).status,
  "D1_LIST_DUPLICATE_NAME_OR_UUID");
 assert.equal(run([...bases,bases[0]]).status,"D1_LIST_DUPLICATE_NAME_OR_UUID");
});
test("precreate: rejects other names, invalid target, SQL injection",()=>{
 for(const name of ["lunaris-licita-prod","lunaris-licita-f11-h1c-lab",
  "lunaris-licita-f11-h1c-20261124-abcdef12;DROP"]){
  assert.equal(run(bases,opts("before",name)).status,"INVALID_GUARD_ARGUMENTS");
 }
});
test("precreate: invalid JSON, unexpected fields, duplicate UUIDs",()=>{
 assert.equal(inspectH1CD1List("token/secret",opts()).status,"D1_LIST_UNRECOGNIZED");
 assert.equal(run([...bases,{name:"another-db",uuid:PROD}]).status,"D1_LIST_DUPLICATE_NAME_OR_UUID");
});
test("precreate: Wrangler wrapper JSON result accepted",()=>{
 const parsed=inspectH1CD1List(JSON.stringify({result:bases}),opts());
 assert.equal(parsed.ok,true);
});
test("postcreate: exactly one isolated new DB is accepted",()=>{
 const r=run([...bases,{name:TARGET,uuid:NEW}],opts("after"));
 assert.deepEqual(r,{ok:true,status:"H1C_D1_CREATED_ISOLATED",targetUuid:NEW});
});
test("postcreate: rejects absent, extra or differently named H1C",()=>{
 assert.equal(run(bases,opts("after")).status,"H1C_POSTCREATE_TARGET_NOT_UNIQUE");
 assert.equal(run([...bases,{name:"lunaris-licita-f11-h1c-20261123-abcdabcd",uuid:NEW}],opts("after")).status,
  "H1C_POSTCREATE_TARGET_NOT_UNIQUE");
});
test("postcreate: journal UUID match when provided",()=>{
 const data=[...bases,{name:TARGET,uuid:NEW}];
 assert.equal(run(data,{...opts("after"),expectedCreatedUuid:NEW}).ok,true);
 assert.equal(run(data,{...opts("after"),expectedCreatedUuid:"55555555-5555-4555-8555-555555555555"}).status,
  "H1C_CREATED_ID_CHANGED");
});
test("empty: accepts SELECT with zero tables and read-only metadata",()=>{
 const result=inspectH1CEmpty(JSON.stringify([{
  results:[{appTables:0}],success:true,meta:{changed_db:false,rows_written:0}
 }]));
 assert.deepEqual(result,{ok:true,status:"NEW_D1_EMPTY_PASS",appTables:0});
});
test("empty: rejects populated, modified, failed, malformed output",()=>{
 for(const x of [
  [{results:[{appTables:1}],success:true,meta:{changed_db:false,rows_written:0}}],
  [{results:[{appTables:0}],success:true,meta:{changed_db:true,rows_written:1}}],
  [{results:[{appTables:0}],success:false,meta:{changed_db:false,rows_written:0}}],
  [{results:[],success:true,meta:{changed_db:false,rows_written:0}}],
  []
 ])assert.equal(inspectH1CEmpty(JSON.stringify(x)).ok,false);
 assert.equal(inspectH1CEmpty("not-json").ok,false);
});
