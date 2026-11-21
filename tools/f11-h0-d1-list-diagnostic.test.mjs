// Diagnostico D1 --json, somente fixtures ficticias. Nunca chama Cloudflare.
import test from "node:test";
import assert from "node:assert/strict";
import {classifyD1List} from "./f11-h0-d1-list-diagnostic.mjs";
const P="11111111-1111-4111-8111-111111111111";
const H="22222222-2222-4222-8222-222222222222";
const row=(name,uuid)=>({name,uuid});
const prod=row("lunaris-licita-prod",P);
const hml=row("lunaris-licita-hml",H);
test("D1 list: correct prod and separate HML",()=>{
 const a=classifyD1List(JSON.stringify([prod,hml]),P);
 assert.equal(a.status,"HML_EXISTS_SEPARATE");
 assert.equal(a.prodUuidMatch,true);assert.equal(a.hmlSeparate,true);
});
test("D1 list: valid prod without HML is a distinct status",()=>{
 const a=classifyD1List(JSON.stringify([prod]),P);
 assert.equal(a.status,"HML_NOT_LISTED");
 assert.equal(a.hmlFound,false);
});
test("D1 list: prod absent is not asserted as an account swap",()=>{
 const a=classifyD1List(JSON.stringify([hml]),P);
 assert.equal(a.status,"PROD_NOT_LISTED");
 assert.equal(a.totalListed,1);assert.equal(a.prodFound,false);
});
test("D1 list: prod UUID mismatch is distinguished from missing name",()=>{
 const a=classifyD1List(JSON.stringify([row("lunaris-licita-prod",H)]),P);
 assert.equal(a.status,"PROD_UUID_MISMATCH");
 assert.equal(a.prodFound,true);assert.equal(a.prodUuidMatch,false);
});
test("D1 list: two names pointing at same D1 UUID fail closed",()=>{
 const a=classifyD1List(JSON.stringify([prod,row("lunaris-licita-hml",P)]),P);
 assert.equal(a.status,"HML_SHARED_WITH_PROD");
 assert.equal(a.hmlSeparate,false);
});
test("D1 list: duplicate names fail closed",()=>{
 const a=classifyD1List(JSON.stringify([prod,prod]),P);
 assert.equal(a.status,"DUPLICATE_NAMES");
});
test("D1 list: malformed schema is not mistaken for different account",()=>{
 const a=classifyD1List(JSON.stringify([{"name":"lunaris-licita-prod","id":P}]),P);
 assert.equal(a.status,"UNEXPECTED_RECORD_SHAPE");
});
test("D1 list: JSON wrapper result is supported when CLI provides it",()=>{
 const a=classifyD1List(JSON.stringify({result:[prod,hml]}),P);
 assert.equal(a.status,"HML_EXISTS_SEPARATE");
});
test("D1 list: CLI banner before JSON array is handled, no JSON echo",()=>{
 const a=classifyD1List("Wrangler warning only\n"+JSON.stringify([prod,hml]),P);
 assert.equal(a.status,"HML_EXISTS_SEPARATE");
 assert.ok(!JSON.stringify(a).includes(P));
});
test("D1 list: arbitrary bracket noise and truncated JSON rejected",()=>{
 assert.equal(classifyD1List("warning [foo]\n[invalid",P).status,"UNRECOGNIZED_FORMAT");
});
