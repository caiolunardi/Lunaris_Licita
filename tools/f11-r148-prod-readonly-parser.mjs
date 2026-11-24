#!/usr/bin/env node
// R148 production-only read-only SQL result sanitizer.
// Never prints company identifiers, email, tokens or raw Cloudflare JSON.
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {classifyD1List} from "./f11-h0-d1-list-diagnostic.mjs";

const fail=status=>({status,ok:false});
function oneResult(raw){
 if(typeof raw!=="string"||raw.length>250000)return null;
 try{
  const v=JSON.parse(raw.trim());
  if(!Array.isArray(v)||v.length!==1||
     !v[0]||v[0].success!==true||
     !Array.isArray(v[0].results)||v[0].results.length!==1||
     v[0].meta?.changed_db!==false||v[0].meta?.rows_written!==0)
   return null;
  return v[0].results[0];
 }catch{return null;}
}
const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=1_000_000;
export function prodReadOnlyInventory(raw,expectedProdUuid){
 const d=classifyD1List(raw,expectedProdUuid);
 return d.status==="HML_EXISTS_SEPARATE"&&d.prodUuidMatch&&d.hmlSeparate===true?
  {status:"PROD_D1_IDENTITY_PASS",ok:true}:
  fail("PROD_D1_IDENTITY_UNVERIFIED");
}
export function prodReadOnlySchema(raw){
 const r=oneResult(raw);
 if(!r||!count(r.f11Tables)||r.f11Tables>4)return fail("F11_SCHEMA_UNRECOGNIZED");
 return {status:r.f11Tables===4?"F11_SCHEMA_PRESENT":"F11_SCHEMA_MISSING",
  ok:true,f11Tables:r.f11Tables};
}
export function prodReadOnlyOccupancy(raw){
 const r=oneResult(raw);
 if(!r||!count(r.companies)||!count(r.activeCompanies)||
    !count(r.occupiedCompanies)||!count(r.domainRows)||
    r.activeCompanies>r.companies||r.occupiedCompanies>r.companies)
  return fail("PROD_OCCUPANCY_UNRECOGNIZED");
 return {
  status:"PROD_TENANT_OCCUPANCY_PASS",ok:true,
  matchedCompanies:r.companies,activeCompanies:r.activeCompanies,
  occupiedCompanies:r.occupiedCompanies,domainRows:r.domainRows,
  migrationDestinationReady:r.companies===1&&r.activeCompanies===1&&
    r.occupiedCompanies===0&&r.domainRows===0
 };
}
function main(){
 let result;
 try{
  const mode=process.argv[2],raw=readFileSync(0,"utf8");
  if(mode==="inventory"){
   const conf=JSON.parse(readFileSync(new URL("../wrangler.jsonc",import.meta.url),"utf8"));
   result=prodReadOnlyInventory(raw,conf.d1_databases?.[0]?.database_id);
  }else if(mode==="schema")result=prodReadOnlySchema(raw);
  else if(mode==="occupancy")result=prodReadOnlyOccupancy(raw);
  else result=fail("BAD_PARSER_MODE");
 }catch{result=fail("PARSER_INPUT_UNAVAILABLE");}
 console.log("F11_R148_READONLY_RESULT "+JSON.stringify(result));
 if(!result.ok)process.exitCode=4;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main();
