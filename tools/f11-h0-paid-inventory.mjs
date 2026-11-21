#!/usr/bin/env node
// F11/H0: inventario estritamente OFFLINE; NAO chama Wrangler, HTTP, D1 ou Google.
// Compativel com Node 22+ / PowerShell 5.1. Nunca altera config nem segredos.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {inspectHmlIsolation,HML_DUMMY_D1_ID,HML_DUMMY_R2_NAME}
 from "./check-hml-isolation.mjs";

export function inspectF11H0Offline(sources){
 const guard=inspectHmlIsolation({
  productionConfig:sources.productionConfig,hmlConfig:sources.hmlConfig,
  hmlCode:sources.hmlCode,ci:sources.ci,gitignore:sources.gitignore
 });
 let prod,hml;
 try{
  prod=JSON.parse(sources.productionConfig);
  hml=JSON.parse(sources.hmlConfig);
 }catch{
  return {staticSafety:"FAIL",issues:["invalid_json_config"],hmlRemoteReady:false,
   paidAccountConfirmedRemotely:false,paidCpu60sConfirmedRemotely:false};
 }
 const prodBinding=prod?.d1_databases?.[0],hmlBinding=hml?.d1_databases?.[0],
  hmlBucket=hml?.r2_buckets?.[0];
 const prodCpu=prod?.limits?.cpu_ms??null;
 const info={
  staticSafety:guard.ok?"PASS":"FAIL",
  issues:guard.issues,
  production:{
   worker:prod.name,
   d1Name:prodBinding?.database_name??null,
   hasRealD1:!!prodBinding?.database_id&&prodBinding.database_id!==HML_DUMMY_D1_ID,
   cpuLimitInRepoMs:Number.isInteger(prodCpu)?prodCpu:null,
   cpu60sDeclaredInRepo:prodCpu===60000
  },
  hml:{
   worker:hml.name,
   mainIsDisabled:hml.main==="./web/src/hml/index.mjs"&&
    sources.hmlCode.includes('"hml_not_ready"'),
   d1IsPlaceholder:hmlBinding?.database_id===HML_DUMMY_D1_ID,
   r2IsPlaceholder:hmlBucket?.bucket_name===HML_DUMMY_R2_NAME,
   noPublicEndpoints:hml.workers_dev===false&&hml.preview_urls===false&&
    !Object.hasOwn(hml,"routes")&&!Object.hasOwn(hml,"route"),
   remoteReady:false
  },
  constraints:{
   userReportedPlan:"Workers Paid USD5 monthly",
   paidAccountConfirmedRemotely:false,
   configuredCpu60SecondsConfirmedRemotely:false,
   localRepoShows60s:prodCpu===60000,
   note:"Dashboard/versao publicada podem divergir de wrangler.jsonc; nao inferir plano real."
  },
  gates:{
   h0Static:guard.ok?"PASS":"FAIL",
   h0CloudflareInventory:"PENDING_REMOTE_READ_ONLY",
   h1PaidCpu93Next:"PENDING_ISOLATED_EXECUTION",
   h2RealAccessDrive:"PENDING_ISOLATED_EXECUTION",
   h3BackupRestore:"PENDING_ISOLATED_EXECUTION",
   beginProduction:"NO_GO"
  }
 };
 return info;
}

function read(path){
 return readFileSync(new URL("../"+path,import.meta.url),"utf8");
}
const isMain=process.argv[1]&&fileURLToPath(import.meta.url)===
 fileURLToPath(new URL("file://"+process.argv[1].replaceAll("\\","/")));
if(isMain){
 const audit=inspectF11H0Offline({
  productionConfig:read("wrangler.jsonc"),
  hmlConfig:read("wrangler.hml.jsonc"),
  hmlCode:read("web/src/hml/index.mjs"),
  ci:read(".github/workflows/quality.yml"),
  gitignore:read(".gitignore")
 });
 process.stdout.write("F11_H0_OFFLINE_INVENTORY "+JSON.stringify(audit)+"\n");
 if(audit.staticSafety!=="PASS")process.exitCode=1;
 else{
  process.stdout.write("F11_H0_STATIC_SAFETY_PASS: config local isolado; nenhum acesso remoto\n");
  process.stdout.write("F11_H0_REMOTE_NOT_READY: D1/R2 HML placeholders; CPU Paid efetiva nao verificada\n");
 }
}
