// Public read-only probe, deliberately outside deterministic CI. No credentials, no redirects, no retries.
import {writeFileSync,readFileSync,existsSync} from "node:fs";
import {isAbsolute} from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {prepareSelectedDocuments,readSelectedPdf} from "../../../web/src/extension/document-preflight.mjs";
import {sha,probeGate} from "./c1a-gate.mjs";
const origin="https://pncp.gov.br",MAX=8388608,MAX_GETS=110;
const ids=["00394452000103-1-026170/2026","04884574000120-1-000053/2026","13183513000127-1-000223/2026","19463485000188-1-000030/2026","87592861000194-1-000509/2026","94235330000100-1-000007/2026","01567601000143-1-000365/2026","05491593000150-1-000024/2026","94309291000148-1-000241/2026","29525069000110-1-000025/2026","94187341000161-1-000197/2026","00489828000155-1-000813/2026","00488478000102-1-000363/2026","75101873000190-1-000659/2026"];
const parse=id=>{const m=/^(\d{14})-1-(\d{6})\/(\d{4})$/.exec(id);if(!m)throw Error("INVALID_ID");return {id,tail:"/orgaos/"+m[1]+"/compras/"+m[3]+"/"+Number(m[2])+"/arquivos"};};
export function catalogEntries(id,rows){
 const {tail}=parse(id);
 if(!Array.isArray(rows)||rows.length>500)return [];
 const docs=rows.map(d=>({sequencialDocumento:Number(d?.sequencialDocumento),ativo:d?.statusAtivo!==false,urlOficial:d?.url||d?.uri}));
 const envelope={importacaoDisponivel:false,cobertura:{arquivos:"completa"},contratacao:{identidade:{numeroControlePncp:id},documentos:docs}};
 const result=[];
 for(const d of docs){
  try{const [entry]=prepareSelectedDocuments(envelope,{pncpId:id,sequenciais:[d.sequencialDocumento]});
   if(entry.url===origin+"/pncp-api/v1"+tail+"/"+d.sequencialDocumento||entry.url===origin+"/api/pncp/v1"+tail+"/"+d.sequencialDocumento)result.push(entry);
  }catch{}
 }
 return result;
}
export async function readBounded(r,limit){
 const reader=r.body?.getReader();if(!reader)throw Error("NO_BODY");
 const chunks=[];let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>limit){await reader.cancel();throw Error("TOO_LARGE");}chunks.push(value);}return Buffer.concat(chunks,n);}
 finally{reader.releaseLock();}
}
export async function classify(id,entry,r){
 const rec={id,n:entry.sequencial,status:r.status,mime:(r.headers.get("content-type")||"").split(";")[0].trim().toLowerCase(),contentLength:r.headers.get("content-length"),contentEncoding:r.headers.get("content-encoding"),transferEncoding:r.headers.get("transfer-encoding")};
 if(r.status!==200||r.redirected){await r.body?.cancel();return {...rec,result:"UNAVAILABLE"};}
 let bytes;try{bytes=await readBounded(r,MAX);}catch(e){return {...rec,result:e.message==="TOO_LARGE"?"TOO_LARGE":"UNAVAILABLE"};}
 const magic=bytes.subarray(0,5).toString("latin1"),eof=bytes.subarray(-1024).includes(Buffer.from("%%EOF")),lengthOk=rec.contentLength===null||/^\d+$/.test(rec.contentLength)&&Number(rec.contentLength)===bytes.length;
 const base={...rec,magic,eof,lengthOk,size:bytes.length,sha256:sha(bytes)};
 if(magic!=="%PDF-")return {...base,result:"NON_PDF"};
 let accepted=false;
 try{
  const actual=await readSelectedPdf(entry,{fetchFn:async()=>new Response(bytes,{status:200,headers:r.headers}),sleep:async()=>{throw Error("NO_RETRY");}});
  accepted=actual.sha256===base.sha256&&actual.size===base.size;
 }catch{}
 return {...base,result:"PDF",integrityConflict:!accepted};
}
export async function main(args){
 const [out,extra]=args;if(!out||!isAbsolute(out)||existsSync(out))throw Error("Use absolute new output JSON path");
 const extraIds=extra?JSON.parse(readFileSync(extra,"utf8")):[];
 if(!Array.isArray(extraIds)||extraIds.length>16||extraIds.some(x=>typeof x!=="string"))throw Error("EXTRA_IDS");
 const targets=[...new Set([...ids,...extraIds])];targets.forEach(parse);
 const git=(...a)=>execFileSync("git",a,{encoding:"utf8"}).trim();
 const commit=git("rev-parse","HEAD");if(git("status","--porcelain","--untracked-files=no"))throw Error("DIRTY");
 const report={format:"LICITA-C1A-PNCP-1",commit,started:new Date().toISOString(),node:process.version,intervalMs:3000,maxAttempts:1,complete:false,catalogs:[],records:[]};
 let requests=0,blocked=false;
 const get=async(url,accept)=>{
  if(blocked||requests>=MAX_GETS)throw Error("STOP");
  if(requests)await new Promise(r=>setTimeout(r,3000));requests++;
  const r=await fetch(url,{method:"GET",redirect:"manual",credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(15000),headers:{accept}});
  if(r.status===429){blocked=true;await r.body?.cancel();throw Error("RATE_LIMIT_STOP");}
  return r;
 };
 const groups=[];
 try{
  for(const id of targets){
   if(blocked)break;
   try{const r=await get(origin+"/pncp-api/v1"+parse(id).tail,"application/json");if(r.status!==200){await r.body?.cancel();report.catalogs.push({id,status:r.status});continue;}
    const raw=JSON.parse((await readBounded(r,512000)).toString("utf8"));const rows=Array.isArray(raw)?raw:raw?.data??raw?.arquivos;
    const entries=catalogEntries(id,rows).slice(0,10);groups.push({id,entries});report.catalogs.push({id,status:200,count:entries.length});
   }catch{report.catalogs.push({id,result:"UNAVAILABLE"});}
  }
  // Round-robin to diversify contracts. Required case goes first each round.
  for(let round=0;round<10&&!blocked;round++){
   for(const g of groups){
    const entry=g.entries[round];if(!entry||blocked||report.records.length>=90||requests>=MAX_GETS)continue;
    try{const r=await get(entry.url,"application/pdf");report.records.push(await classify(g.id,entry,r));}
    catch{report.records.push({id:g.id,n:entry.sequencial,result:"UNAVAILABLE"});}
   }
   const ok=report.records.filter(x=>x.result==="PDF"&&!x.integrityConflict);
   if(new Set(ok.map(x=>x.sha256)).size>=30&&new Set(ok.map(x=>x.id)).size>=8&&ok.filter(x=>x.id===ids[0]).length>=3)break;
  }
  report.complete=!blocked;report.requests=requests;report.ended=new Date().toISOString();
  try{report.summary=probeGate(report,commit);report.verdict="PASS";}catch(e){report.verdict="BLOCKED";report.reason=e.message;}
 }finally{writeFileSync(out,JSON.stringify(report,null,2)+"\n",{flag:"wx"});}
 console.log(JSON.stringify({verdict:report.verdict,records:report.records.length,summary:report.summary,requests}));
 if(report.verdict!=="PASS")process.exitCode=1;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])await main(process.argv.slice(2));
