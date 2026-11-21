#!/usr/bin/env node
// H1 HML: resultado exclusivamente agregado de SELECTs em tabelas conhecidas.
// NUNCA imprime linha de negocio, UUID, nomes de outras tabelas ou payload bruto.
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";

const FIELDS=["empresas","usuarios","vinculos","operacoes","documentos","titulos"];
export function classifyHmlOccupancy(raw){
 const fail=(status)=>({status,readOnly:true,completeDatabaseAudit:false,
  migrationsApplied:false,writes:false});
 if(typeof raw!=="string"||raw.length>500_000)return fail("UNEXPECTED_OUTPUT");
 let data;
 try{data=JSON.parse(raw.trim());}catch{return fail("UNEXPECTED_OUTPUT");}
 if(!Array.isArray(data)||data.length!==1||data[0]?.success!==true||
  !Array.isArray(data[0]?.results)||data[0].results.length!==1)
  return fail("UNEXPECTED_RESULT");
 const r=data[0].results[0];
 if(!r||typeof r!=="object"||Array.isArray(r)||
    !FIELDS.every(f=>Number.isSafeInteger(r[f])&&r[f]>=0))
  return fail("UNEXPECTED_COUNTS");
 const counts=Object.fromEntries(FIELDS.map(f=>[f,r[f]]));
 const nonempty=FIELDS.filter(f=>counts[f]>0);
 // Se tudo deu zero, SOMENTE as seis tabelas consultadas estao vazias.
 return {status:nonempty.length?"HML_SAMPLE_HAS_ROWS":"HML_SAMPLE_EMPTY",
  readOnly:true,
  counts,checkedTables:FIELDS.length,
  completeDatabaseAudit:false,migrationsApplied:false,writes:false};
}
const main=!!process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(main){
 try{
  const report=classifyHmlOccupancy(readFileSync(0,"utf8"));
  process.stdout.write("F11_H1_HML_OCCUPANCY_DIAG "+JSON.stringify(report)+"\n");
  if(!["HML_SAMPLE_EMPTY","HML_SAMPLE_HAS_ROWS"].includes(report.status))
   process.exitCode=4;
 }catch{
  process.stdout.write("F11_H1_HML_OCCUPANCY_UNAVAILABLE: no writes\n");
  process.exitCode=4;
 }
}
