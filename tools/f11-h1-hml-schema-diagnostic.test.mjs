// 100% fixtures, nenhum acesso ao Cloudflare, D1 ou rede.
import test from "node:test";
import assert from "node:assert/strict";
import {classifyHmlSchema} from "./f11-h1-hml-schema-diagnostic.mjs";
const make=(row,success=true)=>JSON.stringify([{success,results:[row]}]);
const valid={appTables:49,f11Tables:0,hasEmpresas:1,hasOperacoes:1,triggers:100};
test("H1 read-only schema: HML older schema disclosed as counts only",()=>{
 const x=classifyHmlSchema(make(valid));
 assert.equal(x.status,"HML_APP_SCHEMA_PRESENT");
 assert.equal(x.appTables,49);assert.equal(x.f11Tables,0);
 assert.equal(x.businessRowsChecked,false);assert.equal(x.writes,false);
});
test("H1 read-only schema: HML no application tables",()=>{
 const x=classifyHmlSchema(make({
  appTables:0,f11Tables:0,hasEmpresas:0,hasOperacoes:0,triggers:0}));
 assert.equal(x.status,"HML_NO_APP_SCHEMA");
});
test("H1 read-only schema: four F11 tables are reported",()=>{
 const x=classifyHmlSchema(make({...valid,appTables:53,f11Tables:4}));
 assert.equal(x.status,"HML_APP_SCHEMA_PRESENT");
 assert.equal(x.f11Tables,4);
});
test("H1 read-only schema: rejected D1 result remains fail closed",()=>{
 assert.equal(classifyHmlSchema(make(valid,false)).status,"UNEXPECTED_RESULT");
});
test("H1 read-only schema: incomplete rows rejected",()=>{
 assert.equal(classifyHmlSchema(make({appTables:49})).status,"UNEXPECTED_SCHEMA");
});
test("H1 read-only schema: incorrect or forged counts rejected",()=>{
 assert.equal(classifyHmlSchema(make({...valid,f11Tables:5})).status,"INCONSISTENT_COUNTS");
});
test("H1 read-only schema: invalid output never echoed",()=>{
 const secret="SECRET_JWT_DO_NOT_PRINT";
 const x=classifyHmlSchema("error "+secret);
 assert.equal(x.status,"UNEXPECTED_OUTPUT");
 assert.ok(!JSON.stringify(x).includes(secret));
});
test("H1 read-only schema: no business records or identifiers returned",()=>{
 const x=classifyHmlSchema(make({...valid,email:"secret@example.com",uuid:"secret-id"}));
 assert.equal(x.status,"HML_APP_SCHEMA_PRESENT");
 assert.ok(!JSON.stringify(x).includes("example.com"));
 assert.ok(!JSON.stringify(x).includes("secret-id"));
});
