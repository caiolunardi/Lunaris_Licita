// Apenas fixtures ficticias, sem dados remotos e sem rede.
import test from "node:test";
import assert from "node:assert/strict";
import {classifyHmlOccupancy} from "./f11-h1-hml-occupancy-diagnostic.mjs";
const empty={empresas:0,usuarios:0,vinculos:0,operacoes:0,documentos:0,titulos:0};
const wrap=(row,success=true)=>JSON.stringify([{success,results:[row]}]);
test("HML: six empty tables do NOT prove whole database empty",()=>{
 const r=classifyHmlOccupancy(wrap(empty));
 assert.equal(r.status,"HML_SAMPLE_EMPTY");
 assert.equal(r.checkedTables,6);
 assert.equal(r.completeDatabaseAudit,false);
 assert.equal(r.writes,false);
});
test("HML: existing business rows produce visible aggregate counts only",()=>{
 const r=classifyHmlOccupancy(wrap({...empty,empresas:2,documentos:3}));
 assert.equal(r.status,"HML_SAMPLE_HAS_ROWS");
 assert.equal(r.counts.empresas,2);
 assert.equal(r.counts.documentos,3);
});
test("HML: unsupported D1 response is fail-closed",()=>{
 assert.equal(classifyHmlOccupancy(wrap(empty,false)).status,"UNEXPECTED_RESULT");
});
test("HML: missing count is rejected without interpreting as zero",()=>{
 const v={...empty};delete v.documentos;
 assert.equal(classifyHmlOccupancy(wrap(v)).status,"UNEXPECTED_COUNTS");
});
test("HML: negative/decimal counts are rejected",()=>{
 assert.equal(classifyHmlOccupancy(wrap({...empty,usuarios:-1})).status,"UNEXPECTED_COUNTS");
 assert.equal(classifyHmlOccupancy(wrap({...empty,titulos:1.5})).status,"UNEXPECTED_COUNTS");
});
test("HML: extra PII fields are silently discarded",()=>{
 const r=classifyHmlOccupancy(wrap({...empty,email:"private@example.invalid",token:"secret"}));
 assert.equal(r.status,"HML_SAMPLE_EMPTY");
 assert.ok(!JSON.stringify(r).includes("private@example.invalid"));
 assert.ok(!JSON.stringify(r).includes("secret"));
});
test("HML: malformed JSON with token text is never echoed",()=>{
 const r=classifyHmlOccupancy("private-token SAMPLE");
 assert.equal(r.status,"UNEXPECTED_OUTPUT");
 assert.ok(!JSON.stringify(r).includes("private-token"));
});
test("HML: response containing more than one row rejected",()=>{
 const r=classifyHmlOccupancy(JSON.stringify([{success:true,results:[empty,empty]}]));
 assert.equal(r.status,"UNEXPECTED_RESULT");
});
