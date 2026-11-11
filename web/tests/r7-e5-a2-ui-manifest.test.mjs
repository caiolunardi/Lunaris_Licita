import test from "node:test";
import assert from "node:assert/strict";
import {createA2Manifest,validateA2Manifest} from "../../tools/a2-hml-ui-manifest.mjs";
import {verifyA2Generated} from "../../tools/a2-hml-ui-preflight.mjs";
const UUID="6cdfe45a-c2f1-4b84-9c33-210795f8c141";
const make=()=>createA2Manifest(UUID);
const generated=()=>{
 const m=make();
 return {...m,main:"dist/worker/index.js",vars:{},triggers:{},
  r2_buckets:[],assets:{...m.assets,directory:"dist/client"}};
};
test("A2 manifest is restricted to HML, D1 and native static assets",()=>{
 const m=make();
 assert.equal(validateA2Manifest(m),true);
 assert.equal(m.name,"lunaris-licita-hml");
 assert.equal(m.r2_buckets,undefined);
 assert.deepEqual(m.assets.run_worker_first,["/*","!/assets/*"]);
 assert.equal(verifyA2Generated(m,generated()),true);
});
test("A2 refuses production and any accidental Cloudflare binding",()=>{
 for(const patch of [
  {name:"lunaris-licita"},{workers_dev:true},{preview_urls:true},
  {keep_vars:false},{r2_buckets:[{binding:"R2",bucket_name:"test"}]},
  {vars:{ACCESS_AUD:"do-not-store"}},{routes:[]},{triggers:{crons:[]}},
  {assets:{...make().assets,run_worker_first:true}},
  {main:"../../src/hml/index.mjs"}
 ]){
  assert.throws(()=>validateA2Manifest({...make(),...patch}),/A2_MANIFESTO_BLOQUEADO/);
 }
});
test("A2 validates effective Vite/Wrangler output; rejects dangerous drift",()=>{
 for(const patch of [
  {name:"lunaris-licita"},{d1_databases:[]},
  {r2_buckets:[{binding:"R2",bucket_name:"test"}]},
  {vars:{PRIVATE:"no"}},{triggers:{crons:[]}},
  {assets:{...generated().assets,run_worker_first:["/*"]}},
  {keep_vars:false},{services:[{binding:"OTHER",service:"bad"}]}
 ]){
  assert.throws(()=>verifyA2Generated(make(),{...generated(),...patch}),/A2_PREFLIGHT_BLOQUEADO/);
 }
});
