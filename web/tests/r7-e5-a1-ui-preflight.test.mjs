import test from "node:test";
import assert from "node:assert/strict";
import {createManifest} from "../../tools/a1-hml-ui-manifest.mjs";
import {verifyGenerated} from "../../tools/a1-hml-ui-preflight.mjs";
const ID="11111111-2222-4333-8444-555555555555";
const input=createManifest(ID);
const good={...input,main:"./index.js",assets:{...input.assets,directory:"./client"}};
test("A1 output Vite valido apenas com Worker, vars, DB, R2, SPA e gate corretos",()=>{
 assert.equal(verifyGenerated(input,good),true);
 // Vite/Wrangler serializa defaults vazios: equivalem a ausencia
 // somente quando NAO incluem variavel nem agenda.
 assert.equal(verifyGenerated(input,{...good,vars:{},triggers:{}}),true);
 assert.equal(verifyGenerated(input,{...good,vars:{}}),true);
 assert.equal(verifyGenerated(input,{...good,triggers:{}}),true);
 for(const bad of [
  {name:"lunaris-licita"},{keep_vars:false},{observability:{enabled:false,logs:{enabled:false}}},{observability:{enabled:true,logs:{enabled:false}}},{vars:{APP_ORIGIN:"https://prod.example"}},
  {vars:{ACCESS_AUD:"unexpected"}},{vars:[]},{vars:null},
  {triggers:{crons:["*/5 * * * *"]}},{triggers:{crons:[]}},{triggers:[]},{triggers:null},
  {workers_dev:true},{preview_urls:true},
  {assets:{...good.assets,run_worker_first:false}},
  {assets:{...good.assets,run_worker_first:true}},
  {assets:{...good.assets,run_worker_first:["/*"]}},
  {assets:{...good.assets,run_worker_first:["/*","!/api/*"]}},
  {assets:{...good.assets,run_worker_first:["/*","!/assets/*","!/api/*"]}},
  {d1_databases:[{...good.d1_databases[0],database_id:"aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"}]},
  {r2_buckets:[{binding:"R2",bucket_name:"bucket-prod"}]},
  {routes:["*/*"]},{env:{production:{}}}
 ])assert.throws(()=>verifyGenerated(input,{...good,...bad}));
});
