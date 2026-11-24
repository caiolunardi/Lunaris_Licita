import test from "node:test";
import assert from "node:assert/strict";
import {prodReadOnlyInventory,prodReadOnlySchema,prodReadOnlyOccupancy}
 from "./f11-r148-prod-readonly-parser.mjs";
const PROD="11111111-1111-4111-8111-111111111111";
const HML="22222222-2222-4222-8222-222222222222";
const d1=[{name:"lunaris-licita-prod",uuid:PROD},
 {name:"lunaris-licita-hml",uuid:HML}];
const wrap=results=>JSON.stringify([{success:true,results:[results],
 meta:{changed_db:false,rows_written:0}}]);
test("D1 PROD and HML identities are confirmed, no account info emitted",()=>{
 assert.deepEqual(prodReadOnlyInventory(JSON.stringify(d1),PROD),
  {status:"PROD_D1_IDENTITY_PASS",ok:true});
});
test("D1 wrong account or HML sharing UUID is no-go",()=>{
 assert.equal(prodReadOnlyInventory(JSON.stringify(d1),HML).ok,false);
 assert.equal(prodReadOnlyInventory(JSON.stringify([d1[0],{...d1[1],uuid:PROD}]),PROD).ok,false);
});
test("D1 inventory malformed or echoed tokens is rejected",()=>{
 assert.equal(prodReadOnlyInventory("secret-token",PROD).ok,false);
});
test("schema 0 means migrations not yet applied; still safe dark deploy candidate",()=>{
 assert.deepEqual(prodReadOnlySchema(wrap({f11Tables:0})),
  {status:"F11_SCHEMA_MISSING",ok:true,f11Tables:0});
});
test("schema 4 indicates presence of four F11 tables, not migration proof",()=>{
 assert.deepEqual(prodReadOnlySchema(wrap({f11Tables:4})),
  {status:"F11_SCHEMA_PRESENT",ok:true,f11Tables:4});
});
test("partial/invalid schema is reported without leaking SQL",()=>{
 assert.equal(prodReadOnlySchema(wrap({f11Tables:2})).f11Tables,2);
 for(const raw of ["invalid",wrap({f11Tables:9}),
  JSON.stringify([{success:true,results:[{f11Tables:0}],
   meta:{changed_db:true,rows_written:1}}])]){
  assert.equal(prodReadOnlySchema(raw).ok,false);
 }
});
test("zero occupied target company is a migration destination candidate",()=>{
 assert.deepEqual(prodReadOnlyOccupancy(wrap({
  companies:1,activeCompanies:1,occupiedCompanies:0,domainRows:0
 })),{
  status:"PROD_TENANT_OCCUPANCY_PASS",ok:true,
  matchedCompanies:1,activeCompanies:1,
  occupiedCompanies:0,domainRows:0,migrationDestinationReady:true
 });
});
test("occupied operator companies block migration readiness without names",()=>{
 const result=prodReadOnlyOccupancy(wrap({
  companies:1,activeCompanies:1,occupiedCompanies:1,domainRows:4
 }));
 assert.equal(result.ok,true);
 assert.equal(result.migrationDestinationReady,false);
 assert.ok(!JSON.stringify(result).includes("lunaris.licitacoes"));
});
test("multiple tenants or no authenticated tenant do not claim ready",()=>{
 for(const scenario of [
  {companies:0,activeCompanies:0,occupiedCompanies:0,domainRows:0},
  {companies:2,activeCompanies:2,occupiedCompanies:0,domainRows:0},
  {companies:1,activeCompanies:0,occupiedCompanies:0,domainRows:0}
 ]){
  assert.equal(prodReadOnlyOccupancy(wrap(scenario)).migrationDestinationReady,false);
 }
});
test("untrusted occupancy or write-like metadata fails closed",()=>{
 for(const raw of [wrap({companies:"1",activeCompanies:1,occupiedCompanies:0,domainRows:0}),
  wrap({companies:1,activeCompanies:2,occupiedCompanies:0,domainRows:0}),
  JSON.stringify([{success:true,results:[{companies:1,activeCompanies:1,occupiedCompanies:0,domainRows:0}],
   meta:{changed_db:true,rows_written:1}}])]){
  assert.equal(prodReadOnlyOccupancy(raw).ok,false);
 }
});
