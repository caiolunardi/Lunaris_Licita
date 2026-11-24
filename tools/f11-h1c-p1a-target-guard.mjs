#!/usr/bin/env node
// R146 H1C-P1A — validates account inventory before/after ONE isolated D1 creation.
// Never writes Cloudflare. Never echoes other database IDs or raw Wrangler output.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve,join} from "node:path";
import {inspectH1CLab} from "./f11-h1c-isolation-guard.mjs";

const PROD="lunaris-licita-prod";
const HML="lunaris-licita-hml";
const R142="lunaris-licita-r142-restore-20261123-2566ac5a";
const PREFIX="lunaris-licita-f11-h1c-";
const TARGET=/^lunaris-licita-f11-h1c-[0-9]{8}-[a-f0-9]{8}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const failure=status=>({ok:false,status});

function parseList(raw){
 if(typeof raw!=="string"||raw.length>2_000_000)return null;
 const clean=raw.replace(/\u001b\[[0-9;]*m/g,"").trim();
 const candidates=[clean];
 if(!clean.startsWith("[")){
  const i=clean.indexOf("\n[");
  if(i>=0)candidates.push(clean.slice(i+1).trim());
 }
 for(const candidate of candidates){
  try{
   let rows=JSON.parse(candidate);
   if(!Array.isArray(rows)&&rows&&typeof rows==="object"&&Array.isArray(rows.result))
    rows=rows.result;
   if(!Array.isArray(rows)||rows.length<3||rows.length>10000)return null;
   if(!rows.every(r=>r&&typeof r==="object"&&!Array.isArray(r)&&
     typeof r.name==="string"&&UUID.test(r.uuid||"")))return null;
   return rows;
  }catch{ /* Accept only recognizable Wrangler JSON formats. */ }
 }
 return null;
}

export function inspectH1CD1List(raw,{
 target,phase,prodUuid,r142Uuid,expectedCreatedUuid=null
}={}){
 if(!TARGET.test(target||"")||!["before","after"].includes(phase)||
    !UUID.test(prodUuid||"")||!UUID.test(r142Uuid||"")||
    (expectedCreatedUuid!==null&&!UUID.test(expectedCreatedUuid)))
  return failure("INVALID_GUARD_ARGUMENTS");
 const rows=parseList(raw);
 if(!rows)return failure("D1_LIST_UNRECOGNIZED");
 if(new Set(rows.map(x=>x.name)).size!==rows.length||
    new Set(rows.map(x=>x.uuid.toLowerCase())).size!==rows.length)
  return failure("D1_LIST_DUPLICATE_NAME_OR_UUID");
 const prod=rows.find(x=>x.name===PROD);
 const hml=rows.find(x=>x.name===HML);
 const r142=rows.find(x=>x.name===R142);
 if(!prod||prod.uuid.toLowerCase()!==prodUuid.toLowerCase()||
    !hml||!r142||r142.uuid.toLowerCase()!==r142Uuid.toLowerCase())
  return failure("PROD_HML_R142_IDENTITY_UNVERIFIED");
 const excluded=new Set([prodUuid.toLowerCase(),hml.uuid.toLowerCase(),r142Uuid.toLowerCase()]);
 if(excluded.size!==3)return failure("PROD_HML_R142_NOT_DISTINCT");
 const labs=rows.filter(x=>x.name.startsWith(PREFIX));
 if(phase==="before"){
  if(labs.length!==0)return failure("H1C_LAB_ALREADY_EXISTS_NO_CREATE");
  return {ok:true,status:"TARGET_NAME_AVAILABLE_AND_BASES_ISOLATED"};
 }
 if(labs.length!==1||labs[0].name!==target)return failure("H1C_POSTCREATE_TARGET_NOT_UNIQUE");
 const newId=labs[0].uuid.toLowerCase();
 if(excluded.has(newId))return failure("H1C_CREATED_ID_COLLISION");
 if(expectedCreatedUuid!==null&&newId!==expectedCreatedUuid.toLowerCase())
  return failure("H1C_CREATED_ID_CHANGED");
 return {ok:true,status:"H1C_D1_CREATED_ISOLATED",targetUuid:newId};
}

export function inspectH1CEmpty(raw){
 if(typeof raw!=="string"||raw.length>150000)return failure("D1_SQL_JSON_INVALID");
 let data;
 try{data=JSON.parse(raw.trim());}
 catch{return failure("D1_SQL_JSON_INVALID");}
 if(!Array.isArray(data)||data.length!==1)return failure("D1_SQL_RESULT_SHAPE_INVALID");
 const x=data[0];
 if(!x||x.success!==true||!Array.isArray(x.results)||
    x.results.length!==1||x.results[0]?.appTables!==0||
    x.meta?.changed_db!==false||x.meta?.rows_written!==0)
  return failure("D1_NOT_VERIFIED_EMPTY");
 return {ok:true,status:"NEW_D1_EMPTY_PASS",appTables:0};
}

function main(){
 let result;
 try{
  const mode=process.argv[2],target=process.argv[3];
  if(!["before","after","empty"].includes(mode))throw Error("BAD_MODE");
  if(mode==="empty"){
   result=inspectH1CEmpty(readFileSync(0,"utf8"));
  }else{
   const local=process.env.LOCALAPPDATA;
   if(!local)throw Error("NO_LOCALAPPDATA");
   const root=new URL("../",import.meta.url);
   const read=p=>readFileSync(new URL(p,root),"utf8");
   const prod=JSON.parse(read("wrangler.jsonc"));
   const lab=inspectH1CLab({
    prodConfig:JSON.stringify(prod),hmlConfig:read("wrangler.hml.jsonc"),
    labConfig:read("wrangler.f11-h1c.lab.jsonc"),entry:read("web/src/h1c/index.mjs")
   });
   if(lab.status!=="H1C_LAB_OFFLINE_SAFE")throw Error("LAB_GUARD_FAILED");
   const journal=JSON.parse(readFileSync(join(local,"LunarisLicita","R142","restore-state.json"),"utf8"));
   if(journal.targetName!==R142||!journal.restoreCloudVerified||
      !UUID.test(journal.targetUuid||""))throw Error("R142_JOURNAL_NOT_VERIFIED");
   result=inspectH1CD1List(readFileSync(0,"utf8"),{
    phase:mode,target,prodUuid:prod.d1_databases?.[0]?.database_id,
    r142Uuid:journal.targetUuid
   });
  }
 }catch{
  result=failure("H1C_GUARD_INPUT_UNAVAILABLE");
 }
 // The UUID returned after CREATE is printed only to the calling PowerShell
 // and written to the private local journal, never to Git or chat.
 console.log("F11_R146_TARGET_GUARD "+JSON.stringify(result));
 if(!result.ok)process.exitCode=4;
}
const isMain=!!process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isMain)main();
