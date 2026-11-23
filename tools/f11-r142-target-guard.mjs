#!/usr/bin/env node
// R142: verifica lista D1 sem revelar UUIDs de PROD/HML ou linhas de negócio.
// Prefixo fixo, anti-colisao, identidade PROD exata e isolamento da HML.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import {classifyD1List} from "./f11-h0-d1-list-diagnostic.mjs";

const VALID_TARGET=/^lunaris-licita-r142-restore-[0-9]{8}-[a-f0-9]{8}$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const failure=(status)=>({status,ok:false});

export function inspectR142Target(raw,target,phase,expectedProdUuid,expectedTargetUuid=null){
 if(!VALID_TARGET.test(target||"")||!["before","after"].includes(phase))
  return failure("BAD_TARGET_OR_PHASE");
 if(phase==="after"&&expectedTargetUuid!==null&&!UUID.test(expectedTargetUuid))
  return failure("BAD_EXPECTED_TARGET_UUID");
 const basic=classifyD1List(raw,expectedProdUuid);
 if(basic.status!=="HML_EXISTS_SEPARATE"||!basic.prodUuidMatch)
  return failure("PROD_HML_IDENTITY_UNVERIFIED");
 const clean=raw.replace(/\u001b\[[0-9;]*m/g,"").trim();
 const variants=[clean];
 const pivot=clean.indexOf("\n[");
 if(!clean.startsWith("[")&&pivot>=0)variants.push(clean.slice(pivot+1).trim());
 let rows;
 for(const s of variants){try{rows=JSON.parse(s);break;}catch{ /* CLI banner */ }}
 if(rows&&typeof rows==="object"&&!Array.isArray(rows)&&Array.isArray(rows.result))
  rows=rows.result;
 if(!Array.isArray(rows)||!rows.every(x=>x&&typeof x==="object"&&UUID.test(x.uuid)&&typeof x.name==="string"))
  return failure("BAD_LIST");
 const prod=rows.find(x=>x.name==="lunaris-licita-prod");
 const hml=rows.find(x=>x.name==="lunaris-licita-hml");
 const targets=rows.filter(x=>x.name===target);
 if(!prod||!hml||targets.length>1)return failure("DUPLICATE_OR_ABSENT_BASE");
 if(phase==="before"){
  if(targets.length)return failure("TARGET_ALREADY_EXISTS");
  return {status:"TARGET_NAME_AVAILABLE",ok:true,sourceDatabasesDistinct:true};
 }
 if(targets.length!==1)return failure("TARGET_NOT_FOUND_AFTER_CREATE");
 const id=targets[0].uuid.toLowerCase();
 if(id===prod.uuid.toLowerCase()||id===hml.uuid.toLowerCase())
  return failure("TARGET_SHARES_SOURCE_UUID");
 if(expectedTargetUuid!==null&&id!==expectedTargetUuid.toLowerCase())
  return failure("TARGET_UUID_CHANGED");
 // uuid é consumido só pelo script local e gravado em journal privado.
 return {status:"TARGET_CREATED_SEPARATE",ok:true,targetUuid:id,sourceDatabasesDistinct:true};
}
const main=!!process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(main){
 let out;
 try{
  const expectedProd=JSON.parse(readFileSync(new URL("../wrangler.jsonc",import.meta.url),"utf8"))?.d1_databases?.[0]?.database_id;
  out=inspectR142Target(readFileSync(0,"utf8"),process.argv[2],process.argv[3],expectedProd,process.argv[4]||null);
 }catch{out=failure("R142_LIST_UNAVAILABLE");}
 // O stdout é capturado sem eco por PowerShell; jamais publicar UUIDs de conta.
 process.stdout.write("F11_R142_TARGET_GUARD "+JSON.stringify(out)+"\n");
 if(!out.ok)process.exitCode=4;
}
