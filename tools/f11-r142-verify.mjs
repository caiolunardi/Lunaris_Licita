#!/usr/bin/env node
// R142: valida SOMENTE agregados de D1 restaurado, nunca ecoa linhas/PII.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";

const EXPECTED_SCHEMA={appTables:49,triggers:255,indexes:58,views:4};
const EXPECTED_COUNTS={empresas:3,usuarios_empresas:3,usuarios:1,operacoes:1,fornecedores:1,eventos_auditoria:1};
const fail=(status)=>({status,ok:false});
function rowsFrom(raw){
 if(typeof raw!=="string"||raw.length>500000)return null;
 let parsed;
 try{parsed=JSON.parse(raw.trim());}catch{return null;}
 if(!Array.isArray(parsed)||parsed.length!==1||parsed[0]?.success!==true||
   !Array.isArray(parsed[0]?.results))return null;
 return parsed[0].results;
}
export function inspectR142Result(raw,mode){
 if(!["empty","schema","rows","quick","integrity","fk"].includes(mode))
  return fail("INVALID_MODE");
 const rows=rowsFrom(raw);
 if(!rows)return fail("D1_RESPONSE_INVALID");
 if(mode==="fk"){
  if(rows.length)return {...fail("FOREIGN_KEY_VIOLATIONS"),violationCount:rows.length};
  return {status:"FK_PASS",ok:true,violations:0};
 }
 if(rows.length!==1||!rows[0]||typeof rows[0]!=="object")
  return fail("D1_RESULT_SHAPE_INVALID");
 const r=rows[0];
 if(mode==="quick"||mode==="integrity"){
  const key=mode==="quick"?"quick_check":"integrity_check";
  if(r?.[key]!=="ok")return fail(mode.toUpperCase()+"_FAILED");
  return {status:mode.toUpperCase()+"_PASS",ok:true};
 }
 if(mode==="empty"){
  if(!Number.isSafeInteger(r.appTables)||r.appTables!==0)
   return fail("TARGET_NOT_EMPTY");
  return {status:"NEW_DB_EMPTY_PASS",ok:true};
 }
 const expected=mode==="schema"?EXPECTED_SCHEMA:EXPECTED_COUNTS;
 const safe=Object.fromEntries(Object.keys(expected).map(k=>[k,r[k]]));
 if(!Object.entries(expected).every(([k,v])=>Number.isSafeInteger(r[k])&&r[k]===v))
  return {...fail(mode.toUpperCase()+"_MISMATCH"),observed:safe};
 return {status:mode.toUpperCase()+"_PASS",ok:true,counts:safe};
}
const main=!!process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(main){
 let out;
 try{out=inspectR142Result(readFileSync(0,"utf8"),process.argv[2]);}
 catch{out=fail("UNAVAILABLE");}
 process.stdout.write("F11_R142_VERIFY "+JSON.stringify(out)+"\n");
 if(!out.ok)process.exitCode=4;
}
