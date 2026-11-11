import test from "node:test";
import assert from "node:assert/strict";
import {createManifest,validateManifest} from "../../tools/a1-hml-ui-manifest.mjs";
const ID="11111111-2222-4333-8444-555555555555";
test("A1 manifesto local: sem publicacao e sem segredo",()=>{
 const m=createManifest(ID);
 assert.equal(validateManifest(m),true);
 assert.equal(m.name,"lunaris-licita-hml");
 assert.equal(m.keep_vars,true);
 assert.equal(m.observability.enabled,true);
 assert.equal(m.observability.logs.enabled,true);
 assert.deepEqual(m.assets.run_worker_first,["/*","!/assets/*"]);
 assert.equal(m.assets.binding,"ASSETS");
 assert.equal(m.d1_databases[0].database_name,"lunaris-licita-hml");
 assert.equal(m.r2_buckets[0].bucket_name,"lunaris-licita-hml-anexos");
 assert.equal(m.workers_dev,false);
 assert.equal(m.preview_urls,false);
 assert.equal(m.vars,undefined);
});
test("A1 manifesto: rejeita IDs falsos e desvios de seguranca",()=>{
 for(const id of ["","invalido","00000000-0000-4000-8000-000000000000"])
  assert.throws(()=>createManifest(id));
 for(const overrides of [
  {name:"lunaris-licita"},{workers_dev:true},{preview_urls:true},{keep_vars:false},{observability:{enabled:false,logs:{enabled:false}}},
  {vars:{ACCESS_AUD:"publicado"}},{routes:[{pattern:"*/*"}]},
  {assets:{binding:"ASSETS",run_worker_first:false}},
  {assets:{...createManifest(ID).assets,run_worker_first:true}},
  {assets:{...createManifest(ID).assets,run_worker_first:["/*"]}},
  {assets:{...createManifest(ID).assets,run_worker_first:["/*","!/api/*"]}},
  {assets:{...createManifest(ID).assets,run_worker_first:["/*","!/assets/*","!/api/*"]}},
  {d1_databases:[{binding:"DB",database_name:"lunaris-licita",database_id:ID}]},
  {r2_buckets:[{binding:"R2",bucket_name:"producao"}]}
 ]){
  assert.throws(()=>validateManifest({...createManifest(ID),...overrides}));
 }
});
