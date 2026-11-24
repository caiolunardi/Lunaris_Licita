// R149 v2 diagnostic tests: synthetic private logs, no network or filesystem reads.
import test from "node:test";
import assert from "node:assert/strict";
import {inspectR149Log} from "./f11-r149-failure-diagnose.mjs";

const base=[
"### F11_UNIT_TESTS",
"unit tests pass",
"### F11D_INTEGRATION",
"F11D_HTTP_LOCAL_PREFLIGHT_PASS",
"F11D_HTTP_WORKERD_LOCAL_PASS",
"F11D_COMMIT_REGRESSION_RECHECK",
"F11D_LOCAL_PREFLIGHT_PASS"
].join("\n");
test("stage D1 batch is identified without repeating tests",()=>{
 const r=inspectR149Log(base+"\n>>> F11D Node: authorization, PDF and reconciliation mocks\n"+
   "# tests 2\n# pass 2\n# fail 0\n"+
   ">>> F11D D1 M018 + F11B BEGIN / FINISH / RELEASE + owners\n"+
   "not ok 1 - ERROR CONTA-lunaris.licitacoes@gmail.com\n"+
   "AssertionError [ERR_ASSERTION]: SQLITE_ERROR invalid data https://private.example/secret\n"+
   "# tests 5\n# pass 4\n# fail 1\n");
 assert.equal(r.lastNestedStep,"D1_BATCH_INTEGRATION");
 assert.ok(r.errorCategories.includes("ASSERTION_FAILED"));
 assert.ok(r.errorCategories.includes("SQLITE_FAILURE"));
 assert.equal(r.lastStepTapCounts.fail,1);
 assert.ok(!JSON.stringify(r).includes("lunaris.licitacoes@gmail.com"));
 assert.ok(!JSON.stringify(r).includes("private.example"));
 assert.equal(r.remoteActions,false);
});
test("context differential truly failing reports new errors without any raw text",()=>{
 const r=inspectR149Log(base+"\n"+
   ">>> F11D Node: authorization, PDF and reconciliation mocks\n"+
   ">>> F11D D1 M018 + F11B BEGIN / FINISH / RELEASE + owners\n"+
   ">>> F11D TypeScript\n"+
   ">>> F11D frontend build + bundle\n"+
   ">>> F11D Context differential\n"+
   'F11_CONTEXT_SNAPSHOT {"head":"aaaaaaaa","baselineErrors":41,"currentErrors":42,"newErrors":1}\n'+
   "F11_CONTEXT_REGRESSION stale secret token secret-xyz\n"+
   "Error: Command failed: node tools/f11-context-delta-check.mjs");
 assert.equal(r.lastNestedStep,"CONTEXT_DIFFERENTIAL");
 assert.deepEqual(r.context,{baselineErrors:41,currentErrors:42,newErrors:1});
 assert.ok(r.errorCategories.includes("CONTEXT_REGRESSION"));
 assert.ok(!JSON.stringify(r).includes("secret-xyz"));
 assert.ok(!JSON.stringify(r).includes("aaaaaaaa"));
});
test("mentions of D1_BATCH, tsc --noEmit or context inside successful tests are not false errors",()=>{
 const r=inspectR149Log(base+"\n"+
   ">>> F11D Node: authorization, PDF and reconciliation mocks\n"+
   "# F11D D1_BATCH test title passed\n"+
   ">>> F11D TypeScript\n"+
   "> tsc --noEmit\n"+
   "F11D TypeScript compiled\n"+
   ">>> F11D frontend build + bundle\n"+
   "F11D frontend build pass\n"+
   ">>> F11D Context differential\n"+
   'F11_CONTEXT_SNAPSHOT {"baselineErrors":22,"currentErrors":22,"newErrors":0}\n'+
   "F11_CONTEXT_DELTA_PASS\nF11D_LOCAL_SCOPED_GATES_PASS");
 assert.equal(r.lastNestedStep,"CONTEXT_DIFFERENTIAL");
 assert.equal(r.diagnostic,"NESTED_SUITE_PASS");
 assert.deepEqual(r.errorCategories,[]);
 assert.equal(r.context.newErrors,0);
});
test("first failing F11D test identified without echoing test details",()=>{
 const r=inspectR149Log(base+"\n"+
   ">>> F11D Node: authorization, PDF and reconciliation mocks\n"+
   "Error: Command failed: /private/bin/node.exe --test some.test.mjs");
 assert.equal(r.lastNestedStep,"DOCUMENT_AND_DRIVE_TESTS");
 assert.ok(r.errorCategories.includes("PROCESS_EXIT_FAILURE"));
 assert.ok(!JSON.stringify(r).includes("private/bin"));
});
test("no F11D section fails closed",()=>{
 assert.deepEqual(inspectR149Log("### unrelated\nerror private"),{status:"F11D_SECTION_NOT_FOUND"});
});
