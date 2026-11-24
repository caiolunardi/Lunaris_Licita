#!/usr/bin/env node
// F11 H1C: purely OFFLINE/READ-ONLY lab safety gate.
// Never provisions Workers, D1, routes or credentials.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";

const DUMMY="00000000-0000-4000-8000-000000000000";
const LAB="lunaris-licita-f11-h1c-lab";
const DB_NAME="lunaris-licita-f11-h1c-unprovisioned";
const LAB_KEYS=["compatibility_date","d1_databases","limits","main","name",
 "preview_urls","workers_dev"].sort();

export function inspectH1CLab({prodConfig,hmlConfig,labConfig,entry}){
 const issues=[];
 let prod,hml,lab;
 try{
  prod=JSON.parse(prodConfig);hml=JSON.parse(hmlConfig);lab=JSON.parse(labConfig);
 }catch{
  return {status:"H1C_LAB_NOT_SAFE",issues:["invalid_json"],cpuMs:null,
   remotelyDeployed:false,labProvisioned:false};
 }
 if(prod?.name!=="lunaris-licita"||
    prod?.d1_databases?.length!==1||
    prod.d1_databases[0]?.database_name!=="lunaris-licita-prod"||
    prod.d1_databases[0]?.database_id!=="8f844480-af15-4917-9d48-1a0b40e9f7ec"||
    prod?.limits?.cpu_ms!==60000)
  issues.push("production_reference_or_cpu_changed");
 if(Object.keys(prod?.vars||{}).some(x=>/(?:F11|SINGLE_OPERATOR)/.test(x)))
  issues.push("production_f11_flag_present");
 if(hml?.name!=="lunaris-licita-hml"||
    hml?.d1_databases?.length!==1||
    hml.d1_databases[0]?.database_id!==DUMMY||
    hml?.workers_dev!==false||hml?.preview_urls!==false)
  issues.push("hml_isolation_changed");
 if(lab?.name!==LAB||lab?.name===prod?.name||lab?.name===hml?.name||
    lab?.main!=="./web/src/h1c/index.mjs"||
    lab?.compatibility_date!==prod?.compatibility_date)
  issues.push("lab_identity_invalid");
 if(lab?.workers_dev!==false||lab?.preview_urls!==false||
    Object.keys(lab||{}).sort().join("|")!==LAB_KEYS.join("|"))
  issues.push("lab_endpoint_or_extra_config");
 if(lab?.limits?.cpu_ms!==60000||
    Object.keys(lab?.limits||{}).sort().join("|")!=="cpu_ms")
  issues.push("lab_cpu_not_60000");
 if(!Array.isArray(lab?.d1_databases)||lab.d1_databases.length!==1||
    lab.d1_databases[0]?.binding!=="DB"||
    lab.d1_databases[0]?.database_id!==DUMMY||
    lab.d1_databases[0]?.database_name!==DB_NAME||
    Object.keys(lab.d1_databases[0]||{}).sort().join("|")!=="binding|database_id|database_name")
  issues.push("lab_d1_not_placeholder");
 if(typeof entry!=="string"||
    !entry.includes('error:"f11_h1c_not_ready"')||
    !/status:\s*503/.test(entry)||
    /import\s|from\s+["']|\.DB\b|\.R2\b|env\.|fetch\(\s*["']/.test(entry))
  issues.push("lab_runtime_not_disabled");
 return {
  status:issues.length?"H1C_LAB_NOT_SAFE":"H1C_LAB_OFFLINE_SAFE",
  issues,
  cpuMs:lab?.limits?.cpu_ms===60000?60000:null,
  remotelyDeployed:false,labProvisioned:false,
  safeToDeployNow:false,remoteCpuMeasured:false
 };
}

function read(path){return readFileSync(new URL("../"+path,import.meta.url),"utf8");}
const isMain=!!process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isMain){
 const info=inspectH1CLab({
  prodConfig:read("wrangler.jsonc"),
  hmlConfig:read("wrangler.hml.jsonc"),
  labConfig:read("wrangler.f11-h1c.lab.jsonc"),
  entry:read("web/src/h1c/index.mjs")
 });
 console.log("F11_H1C_OFFLINE_READINESS "+JSON.stringify(info));
 if(info.status!=="H1C_LAB_OFFLINE_SAFE")process.exitCode=1;
 else console.log("F11_H1C_NO_REMOTE_ACTIONS: laboratório está propositalmente bloqueado");
}
