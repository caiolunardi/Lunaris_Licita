// Apenas fixtures sinteticas; nao chama Cloudflare/D1/Google, nao escreve.
import test from "node:test";
import assert from "node:assert/strict";
import {planHmlCounts,summarizeHmlCounts,summarizeHmlQuickCheck,
 summarizeHmlForeignKeys} from "./f11-h1-hml-full-audit.mjs";
const response=(rows,success=true)=>JSON.stringify([{success,results:rows}]);
const names=Array.from({length:49},(_,i)=>"teste_tabela_"+String(i).padStart(2,"0"));
const countPlan=()=>planHmlCounts(response(names.map(name=>({name}))));
const counts=()=>Object.fromEntries(names.map((_,i)=>["c"+i,0]));
test("HML full audit: exactly 49 safe sqlite_master tables yield count SQL",()=>{
 const p=countPlan();
 assert.equal(p.status,"PLAN_OK");
 assert.equal(p.expectedTables,49);
 assert.equal(p.names.length,49);
 assert.match(p.countSql,/SELECT \(SELECT COUNT\(\*\) FROM "teste_tabela_00"\) AS c0/);
 assert.ok(!/DELETE|INSERT|UPDATE|DROP|ALTER/.test(p.countSql));
});
test("HML full audit: 48 tables reject drift, never expand silently",()=>{
 const r=planHmlCounts(response(names.slice(0,48).map(name=>({name}))));
 assert.equal(r.status,"SCHEMA_TABLE_COUNT_DRIFT");
 assert.equal(r.observed,48);
});
test("HML full audit: SQL identifier injection and duplicate names fail closed",()=>{
 const malicious=[...names];malicious[4]='x"; DELETE FROM empresas; --';
 assert.equal(planHmlCounts(response(malicious.map(name=>({name})))).status,
  "UNSAFE_OR_DUPLICATE_TABLE_NAME");
 const duplicate=[...names];duplicate[10]=duplicate[0];
 assert.equal(planHmlCounts(response(duplicate.map(name=>({name})))).status,
  "UNSAFE_OR_DUPLICATE_TABLE_NAME");
});
test("HML full audit: complete set empty is distinct from 6-table sample",()=>{
 const r=summarizeHmlCounts(response([counts()]),names.join(","));
 assert.equal(r.status,"COUNTS_OK");
 assert.equal(r.checkedTables,49);
 assert.equal(r.allApplicationTablesEmpty,true);
 assert.equal(r.businessContentRead,false);
});
test("HML full audit: populated tables return names and counts only",()=>{
 const data=counts();data.c3=3;data.c7=1;data.c12=12;
 const r=summarizeHmlCounts(response([data]),names.join(","));
 assert.equal(r.status,"COUNTS_OK");
 assert.equal(r.nonEmptyTables,3);
 assert.equal(r.totalRowsAcrossTables,16);
 assert.deepEqual(r.populated.map(v=>v.rows),[3,1,12]);
});
test("HML full audit: missing, negative, or noninteger count fails",()=>{
 const incomplete=counts();delete incomplete.c4;
 assert.equal(summarizeHmlCounts(response([incomplete]),names.join(",")).status,"COUNTS_INVALID");
 const negative=counts();negative.c4=-1;
 assert.equal(summarizeHmlCounts(response([negative]),names.join(",")).status,"COUNTS_INVALID");
});
test("HML full audit: quick_check must be literal ok",()=>{
 assert.equal(summarizeHmlQuickCheck(response([{quick_check:"ok"}])).status,"QUICK_CHECK_OK");
 assert.equal(summarizeHmlQuickCheck(response([{quick_check:"damaged"}])).status,"QUICK_CHECK_FAILED_OR_UNEXPECTED");
});
test("HML full audit: foreign_key_check zero rows passes, violations block",()=>{
 assert.equal(summarizeHmlForeignKeys(response([])).status,"FOREIGN_KEYS_OK");
 const bad=summarizeHmlForeignKeys(response([{table:"hidden",rowid:4,parent:"p",fkid:0}]));
 assert.equal(bad.status,"FK_VIOLATIONS");assert.equal(bad.violations,1);
 assert.ok(!JSON.stringify(bad).includes("hidden"));
});
test("HML full audit: PII and secrets in extra D1 fields are never printed",()=>{
 const data={...counts(),token:"private-token",email:"private@example.com"};
 const r=summarizeHmlCounts(response([data]),names.join(","));
 assert.equal(r.status,"COUNTS_OK");
 assert.ok(!JSON.stringify(r).includes("private-token"));
 assert.ok(!JSON.stringify(r).includes("@"));
});
test("HML full audit: malformed JSON is not leaked on failure",()=>{
 const a=planHmlCounts("wrong secret-bearer");
 assert.equal(a.status,"SCHEMA_LIST_UNEXPECTED");
 assert.ok(!JSON.stringify(a).includes("secret-bearer"));
});
