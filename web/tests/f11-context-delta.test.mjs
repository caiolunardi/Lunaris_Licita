// Comparador do contexto deve rejeitar novas falhas, mesmo quando a base é antiga.
import test from "node:test";
import assert from "node:assert/strict";
import {newContextErrors,auditContextDelta} from "../../tools/f11-context-delta-check.mjs";

test("context delta preserva multiplicidade e distingue erros antigos dos novos",()=>{
 const base=["a: missing","b: invalid","b: invalid"];
 const current=["b: invalid","b: invalid","a: missing"];
 assert.deepEqual(newContextErrors(base,current),[]);
 assert.deepEqual(newContextErrors(base,[...current,"c: mismatch"]),["c: mismatch"]);
 assert.deepEqual(newContextErrors(base,["b: invalid","b: invalid","b: invalid"]),[
  "b: invalid"]);
});
test("context delta nunca equivale a aprovação irrestrita da biblioteca histórica",()=>{
 const validate=(_config,files)=>({
  errors:files.errorList,checked:{applications:1,rounds:files.rounds,files:files.rounds+4}
 });
 const result=auditContextDelta(
  {config:{},files:{errorList:["legacy: old"],rounds:100}},
  {config:{},files:{errorList:["legacy: old"],rounds:104}},validate);
 assert.equal(result.baselineErrors,1);
 assert.equal(result.currentErrors,1);
 assert.deepEqual(result.newErrors,[]);
 const bad=auditContextDelta(
  {config:{},files:{errorList:["legacy: old"],rounds:100}},
  {config:{},files:{errorList:["legacy: old","new: bad"],rounds:104}},validate);
 assert.deepEqual(bad.newErrors,["new: bad"]);
});
