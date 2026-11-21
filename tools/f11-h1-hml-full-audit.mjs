#!/usr/bin/env node
// Rodada 140: HML D1 full-table COUNT + PRAGMA quick_check/foreign_key_check.
// Parse exclusivamente de JSON Wrangler via STDIN; sem dados de negocio.
// NUNCA usa API Cloudflare, credenciais, SQL de escrita ou banco PROD.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";

const MAX_OUTPUT=2_000_000;
const EXPECTED_TABLES=49;
const ID=/^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
function unpack(raw){
 if(typeof raw!=="string"||raw.length>MAX_OUTPUT)return null;
 let data;
 try{data=JSON.parse(raw.trim());}catch{return null;}
 if(!Array.isArray(data)||data.length!==1||data[0]?.success!==true||
   !Array.isArray(data[0].results))return null;
 return data[0].results;
}
function issue(status){return {status,readOnly:true,writes:false};}

// Mapear TODAS as 49 tabelas versionadas do schema HML observado.
// Os identificadores vem de sqlite_master, sao validados por allowlist
// de caracteres e quoted, nunca recebem valores nem payload do usuario.
export function planHmlCounts(raw){
 const rows=unpack(raw);
 if(!rows)return issue("SCHEMA_LIST_UNEXPECTED");
 if(rows.length!==EXPECTED_TABLES)return {...issue("SCHEMA_TABLE_COUNT_DRIFT"),observed:rows.length};
 const names=rows.map(r=>r?.name);
 if(names.some(n=>typeof n!=="string"||!ID.test(n))||
    new Set(names.map(n=>n.toLowerCase())).size!==names.length)
  return issue("UNSAFE_OR_DUPLICATE_TABLE_NAME");
 const sql="SELECT "+names.map((n,i)=>
  '(SELECT COUNT(*) FROM "'+n+'") AS c'+i).join(", ")+";";
 return {status:"PLAN_OK",readOnly:true,writes:false,
  expectedTables:EXPECTED_TABLES,names,countSql:sql};
}

export function summarizeHmlCounts(raw,joinedNames){
 const names=typeof joinedNames==="string"?joinedNames.split(","):[];
 if(names.length!==EXPECTED_TABLES||names.some(n=>!ID.test(n))||
   new Set(names.map(n=>n.toLowerCase())).size!==names.length)
  return issue("TABLE_LIST_MISMATCH");
 const rows=unpack(raw);
 if(!rows||rows.length!==1)return issue("COUNTS_RESULT_UNEXPECTED");
 const row=rows[0];
 const counts=[];
 for(let i=0;i<names.length;i++){
  const value=row?.["c"+i];
  if(!Number.isSafeInteger(value)||value<0)return issue("COUNTS_INVALID");
  counts.push(value);
 }
 const total=counts.reduce((sum,n)=>sum+n,0);
 if(!Number.isSafeInteger(total))return issue("TOTAL_COUNT_UNSAFE");
 const populated=names.flatMap((table,i)=>
  counts[i]>0?[{table,rows:counts[i]}]:[]);
 return {status:"COUNTS_OK",readOnly:true,writes:false,
  checkedTables:names.length,nonEmptyTables:populated.length,
  totalRowsAcrossTables:total,populated,
  allApplicationTablesEmpty:populated.length===0,
  businessContentRead:false,tableListOnly:true};
}
export function summarizeHmlQuickCheck(raw){
 const rows=unpack(raw);
 if(!rows||rows.length!==1||rows[0]?.quick_check!=="ok")
  return issue("QUICK_CHECK_FAILED_OR_UNEXPECTED");
 return {status:"QUICK_CHECK_OK",readOnly:true,writes:false};
}
export function summarizeHmlForeignKeys(raw){
 const rows=unpack(raw);
 if(!rows)return issue("FK_CHECK_UNEXPECTED");
 if(rows.length>0)return {...issue("FK_VIOLATIONS"),violations:rows.length};
 return {status:"FOREIGN_KEYS_OK",readOnly:true,writes:false,violations:0};
}
const main=!!process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(main){
 const mode=process.argv[2];
 let result;
 try{
  const raw=readFileSync(0,"utf8");
  if(mode==="plan")result=planHmlCounts(raw);
  else if(mode==="counts")result=summarizeHmlCounts(raw,process.argv[3]);
  else if(mode==="quick")result=summarizeHmlQuickCheck(raw);
  else if(mode==="fk")result=summarizeHmlForeignKeys(raw);
  else result=issue("INVALID_MODE");
 }catch{result=issue("INPUT_UNAVAILABLE");}
 // A modalidade "plan" e consumida internamente pelo PS, nunca imprimida
 // em caso de erro; nao contem linhas de negocio, apenas nomes de schema.
 const prefix=mode==="plan"?"F11_H1_HML_COUNT_PLAN":
  mode==="counts"?"F11_H1_HML_ALL_TABLE_COUNTS":
  mode==="quick"?"F11_H1_HML_QUICK_CHECK":"F11_H1_HML_FOREIGN_KEYS";
 process.stdout.write(prefix+" "+JSON.stringify(result)+"\n");
 const success=["PLAN_OK","COUNTS_OK","QUICK_CHECK_OK","FOREIGN_KEYS_OK"];
 if(!success.includes(result.status))process.exitCode=4;
}
