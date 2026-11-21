#!/usr/bin/env node
// H1 precheck: recebe JSON de SELECT sqlite_master via Wrangler D1 --json.
// Nunca imprime SQL, UUID, resultados desconhecidos, nomes de tabela ou dados.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";

const KEYS=["appTables","f11Tables","hasEmpresas","hasOperacoes","triggers"];
export function classifyHmlSchema(raw){
 const bad=(status)=>({status,readOnly:true});
 if(typeof raw!=="string"||raw.length>500_000)return bad("UNEXPECTED_OUTPUT");
 let data;
 try{data=JSON.parse(raw.trim());}
 catch{return bad("UNEXPECTED_OUTPUT");}
 if(!Array.isArray(data)||data.length!==1||data[0]?.success!==true||
  !Array.isArray(data[0].results)||data[0].results.length!==1)
  return bad("UNEXPECTED_RESULT");
 const row=data[0].results[0];
 if(!row||typeof row!=="object"||Array.isArray(row)||
   !KEYS.every(k=>Number.isSafeInteger(row[k])&&row[k]>=0))
  return bad("UNEXPECTED_SCHEMA");
 if(row.f11Tables>4||row.hasEmpresas>1||row.hasOperacoes>1)
  return bad("INCONSISTENT_COUNTS");
 const out={
  status:row.appTables===0?"HML_NO_APP_SCHEMA":"HML_APP_SCHEMA_PRESENT",
  readOnly:true,
  appTables:row.appTables,
  f11Tables:row.f11Tables,
  hasEmpresas:row.hasEmpresas===1,
  hasOperacoes:row.hasOperacoes===1,
  triggers:row.triggers,
  businessRowsChecked:false,
  migrationsApplied:false,
  writes:false
 };
 return out;
}
const main=!!process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(main){
 try{
  const report=classifyHmlSchema(readFileSync(0,"utf8"));
  process.stdout.write("F11_H1_HML_SCHEMA_DIAG "+JSON.stringify(report)+"\n");
  if(!["HML_NO_APP_SCHEMA","HML_APP_SCHEMA_PRESENT"].includes(report.status))
   process.exitCode=4;
 }catch{
  process.stdout.write("F11_H1_HML_SCHEMA_UNAVAILABLE: no writes\n");
  process.exitCode=4;
 }
}
