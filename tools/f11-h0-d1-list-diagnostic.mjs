#!/usr/bin/env node
// H0: parse de `wrangler d1 list --json` vindo por STDIN, nunca grava nem
// imprime UUID, account_id, credenciais, outros nomes de bancos ou JSON bruto.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";

const PROD_NAME="lunaris-licita-prod";
const HML_NAME="lunaris-licita-hml";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function classifyD1List(raw,expectedUuid){
 const result={status:"UNRECOGNIZED_FORMAT",totalListed:null,prodFound:false,
  prodUuidMatch:false,hmlFound:false,hmlSeparate:null};
 if(typeof raw!=="string"||!UUID.test(expectedUuid||"")||raw.length>2_000_000)
  return result;
 // O --json normalmente retorna um ARRAY; algumas versoes podem emitir
 // avisos antes dele. Nao aceitar JSON arbitrario misturado com trechos.
 const clean=raw.replace(/\u001b\[[0-9;]*m/g,"").trim();
 const candidates=[clean];
 if(!clean.startsWith("[")){
  const idx=clean.indexOf("\n[");
  if(idx>=0)candidates.push(clean.slice(idx+1).trim());
 }
 let data=null;
 for(const value of candidates){
  try{data=JSON.parse(value);break;}catch{/* try only known CLI layout */}
 }
 if(data&&typeof data==="object"&&!Array.isArray(data)&&
    Array.isArray(data.result))data=data.result;
 if(!Array.isArray(data))return result;
 if(data.length>10_000)return result;
 if(!data.every(row=>row&&typeof row==="object"&&!Array.isArray(row)&&
  typeof row.name==="string"&&typeof row.uuid==="string"&&UUID.test(row.uuid)))
  return {...result,status:"UNEXPECTED_RECORD_SHAPE",totalListed:data.length};
 const prod=data.filter(row=>row.name===PROD_NAME);
 const hml=data.filter(row=>row.name===HML_NAME);
 result.totalListed=data.length;
 result.prodFound=prod.length===1;
 result.hmlFound=hml.length===1;
 if(prod.length>1||hml.length>1){
  result.status="DUPLICATE_NAMES";return result;
 }
 if(prod.length===0){
  result.status="PROD_NOT_LISTED";
  // Nao inferir que conta esta errada: pode ser escopo/credencial/listagem.
  return result;
 }
 result.prodUuidMatch=prod[0].uuid.toLowerCase()===expectedUuid.toLowerCase();
 if(!result.prodUuidMatch){result.status="PROD_UUID_MISMATCH";return result;}
 result.hmlSeparate=hml.length===0?null:
  hml[0].uuid.toLowerCase()!==prod[0].uuid.toLowerCase();
 if(result.hmlSeparate===false){result.status="HML_SHARED_WITH_PROD";return result;}
 result.status=hml.length===1?"HML_EXISTS_SEPARATE":"HML_NOT_LISTED";
 return result;
}

const main=!!process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(main){
 try{
  const root=JSON.parse(readFileSync(new URL("../wrangler.jsonc",import.meta.url),"utf8"));
  const expected=root?.d1_databases?.[0]?.database_id;
  const report=classifyD1List(readFileSync(0,"utf8"),expected);
  // A unica saída e o diagnostico redigido; nao imprimir o JSON de entrada.
  process.stdout.write("F11_H0_D1_LIST_DIAG "+JSON.stringify(report)+"\n");
  switch(report.status){
   case "HML_EXISTS_SEPARATE":
   case "HML_NOT_LISTED":process.exitCode=0;break;
   case "PROD_NOT_LISTED":process.exitCode=5;break;
   case "PROD_UUID_MISMATCH":process.exitCode=6;break;
   case "HML_SHARED_WITH_PROD":process.exitCode=7;break;
   default:process.exitCode=4;
  }
 }catch{
  process.stdout.write("F11_H0_D1_LIST_DIAG_FAILED: invalid input; no write\n");
  process.exitCode=4;
 }
}
