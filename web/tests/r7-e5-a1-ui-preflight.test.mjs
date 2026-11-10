import test from "node:test";
import assert from "node:assert/strict";
import {createManifest} from "../../tools/a1-hml-ui-manifest.mjs";
import {verifyGenerated} from "../../tools/a1-hml-ui-preflight.mjs";
const ID="11111111-2222-4333-8444-555555555555";
const input=createManifest(ID);
const good={...input,main:"./index.js",assets:{...input.assets,directory:"./client"}};
test("A1 output Vite valido apenas com Worker, vars, DB, R2, SPA e gate corretos",()=>{
 assert.equal(verifyGenerated(input,good),true);
 for(const bad of [
  {name:"lunaris-licita"},{keep_vars:false},{vars:{APP_ORIGIN:"https://prod.example"}},
  {workers_dev:true},{preview_urls:true},
  {assets:{...good.assets,run_worker_first:false}},
  {d1_databases:[{...good.d1_databases[0],database_id:"aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"}]},
  {r2_buckets:[{binding:"R2",bucket_name:"bucket-prod"}]},
  {routes:["*/*"]},{env:{production:{}}}
 ])assert.throws(()=>verifyGenerated(input,{...good,...bad}));
});
