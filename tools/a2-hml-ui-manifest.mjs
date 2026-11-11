// A2: manifest only in ignored local file, never tracked Wrangler production config.
import {mkdirSync,writeFileSync,readFileSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
export const A2_MANIFEST=resolve(ROOT,"web/ui/.wrangler/a2-hml.jsonc");
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ZERO="00000000-0000-4000-8000-000000000000";
const ROUTES=["/*","!/assets/*"];
export function createA2Manifest(databaseId){
 if(!UUID.test(databaseId||"")||databaseId===ZERO)throw Error("A2_D1_ID_INVALIDO");
 return {
  name:"lunaris-licita-hml",
  main:"../../src/hml/a2-ui-entry.mjs",
  compatibility_date:"2026-11-09",
  workers_dev:false,preview_urls:false,keep_vars:true,
  observability:{enabled:true,logs:{enabled:true}},
  assets:{binding:"ASSETS",not_found_handling:"single-page-application",
   run_worker_first:[...ROUTES]},
  d1_databases:[{binding:"DB",database_name:"lunaris-licita-hml",database_id:databaseId}]
  // No R2 binding: A2 explicitly denies document operations and R2 runtime.
 };
}
export function validateA2Manifest(m){
 if(!m||m.name!=="lunaris-licita-hml"||
  m.main!=="../../src/hml/a2-ui-entry.mjs"||m.workers_dev!==false||
  m.preview_urls!==false||m.keep_vars!==true||
  m.observability?.enabled!==true||m.observability?.logs?.enabled!==true||
  m.assets?.binding!=="ASSETS"||
  JSON.stringify(m.assets.run_worker_first)!==JSON.stringify(ROUTES)||
  m.assets?.not_found_handling!=="single-page-application"||
  m.d1_databases?.length!==1||m.d1_databases[0]?.binding!=="DB"||
  m.d1_databases[0].database_name!=="lunaris-licita-hml"||
  !UUID.test(m.d1_databases[0].database_id)||
  m.d1_databases[0].database_id===ZERO||
  ["r2_buckets","vars","env","routes","route","triggers","durable_objects",
   "services","queues","account_id","zone_id"].some(k=>m[k]!==undefined))
  throw Error("A2_MANIFESTO_BLOQUEADO");
 return true;
}
export function saveA2Manifest(databaseId){
 const m=createA2Manifest(databaseId);validateA2Manifest(m);
 mkdirSync(dirname(A2_MANIFEST),{recursive:true});
 writeFileSync(A2_MANIFEST,JSON.stringify(m,null,2)+"\n",{mode:0o600});
 return m;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  if(process.argv.length!==3||!process.argv[2].startsWith("--d1-id="))
   throw Error("USO: node tools/a2-hml-ui-manifest.mjs --d1-id=<UUID do D1 HML>");
  saveA2Manifest(process.argv[2].slice(8));
  console.log("A2_HML_MANIFEST_LOCAL_OK (SEM DEPLOY)");
 }catch(e){console.error(e.message);process.exitCode=1;}
}
