// R164D.2 — bounded, one-shot public GET verification, no credentials or business database.
// Only the two reviewed institutional cases. No retries, no redirects, no binary downloads.
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolveCompra} from "../../web/src/extension/compras.mjs";
import {parsePncpId} from "../../web/src/extension/pncp.mjs";
import {urlContractDetail,urlContractFiles} from "../../web/src/pncp/endpoints.mjs";
const cases=JSON.parse(readFileSync(new URL("../../tests/fixtures/r164d2-public-cases.json",import.meta.url),"utf8"));
const stopped=new Set(),cap=262144;
let calls=0;
const compras="https://dadosabertos.compras.gov.br/modulo-contratacoes/1.1_consultarContratacoes_PNCP_14133_Id";
async function get(url){
 const u=new URL(url),note={endpoint:u.origin+u.pathname,status:null,result:"UNAVAILABLE"};
 if(stopped.has(u.origin)){note.result="RATE_LIMITED_NO_RETRY";return {note};}
 if(++calls>6)throw Error("Budget exceeded");
 let reader;
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),6000);
 try{
  const r=await fetch(u,{method:"GET",redirect:"error",credentials:"omit",cache:"no-store",signal:ctrl.signal,headers:{accept:"application/json"}});
  note.status=r.status;
  if(r.status===429){stopped.add(u.origin);note.result="RATE_LIMITED_NO_RETRY";return {note};}
  if(!r.ok||r.redirected){note.result="HTTP_NOT_CONFIRMED";return {note};}
  const mime=r.headers.get("content-type")||"";
  if(!/^application\/json(?:\s*;|$)/i.test(mime)||Number(r.headers.get("content-length"))>cap||!r.body){note.result="FORMAT_OR_SIZE_UNCONFIRMED";return {note};}
  reader=r.body.getReader();let size=0;const chunks=[];
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>cap){await reader.cancel();note.result="SIZE_LIMIT";return {note};}chunks.push(value);}
  const bytes=Buffer.concat(chunks),json=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  note.bytes=size;note.sha256=createHash("sha256").update(bytes).digest("hex");note.result="JSON_RECEIVED";
  return {note,bytes,json};
 }catch{note.result=ctrl.signal.aborted?"TIMEOUT":"FETCH_OR_PARSE_FAILED";return {note};}
 finally{if(reader)try{reader.releaseLock();}catch{}clearTimeout(timer);}
}
const identityFields=["idCompra","numeroControlePNCP","orgaoEntidadeCnpj","anoCompraPncp","sequencialCompraPncp","unidadeOrgaoCodigoUnidade","codigoModalidade","numeroCompra","contratacaoExcluida"];
const safeShape=(row,keys)=>Object.fromEntries(keys.map(k=>[k,{type:row?.[k]===null?"null":typeof row?.[k],present:!!row&&Object.hasOwn(row,k)}]));
const db={prepare(sql){if(!sql.startsWith("WITH requested"))throw Error("Unexpected query");return {bind(){return {all:async()=>({results:[]})};}};}};
const report={scope:"PUBLIC_READ_ONLY",date:new Date().toISOString(),cases:[],calls:0};
for(const c of cases){
 const p=parsePncpId(c.pncpId),u=new URL(compras);u.search=new URLSearchParams({tipo:"idCompra",codigo:c.compraId});
 const detailUrl=urlContractDetail(p).url,fromCompras=await get(u.href),fromPncp=await get(detailUrl);
 const cr=fromCompras.json,pr=fromPncp.json;
 const out={case:c.id,compraId:c.compraId,expectedPncpId:c.pncpId,compras:fromCompras.note,pncp:fromPncp.note,identity:"NOT_CONFIRMED",documents:"NOT_CHECKED"};
 if(cr)out.comprasShape={envelope:safeShape(cr,["resultado","totalRegistros","totalPaginas","paginasRestantes"]),row:safeShape(cr.resultado?.[0],identityFields)};
 if(pr)out.pncpShape={detail:safeShape(pr,["numeroControlePNCP","anoCompra","sequencialCompra","numeroCompra","orgaoEntidade","unidadeOrgao"]),unit:safeShape(pr.unidadeOrgao,["codigoUnidade"])};
 // Feed the exact live bytes through the production resolver; reject any unexpected request.
 const replay=(expected,captured)=>async url=>{if(new URL(url).href!==expected||!captured.bytes)throw Error("Unconfirmed source");return new Response(captured.bytes,{headers:{"content-type":"application/json"}});};
 if(fromCompras.bytes&&fromPncp.bytes){
  try{
   const r=await resolveCompra(db,{companyId:"probe-only",userId:"probe-only",issuer:"probe-only",subject:"probe-only"},{compraId:c.compraId},{comprasFetch:replay(u.href,fromCompras),pncpFetch:replay(detailUrl,fromPncp)});
   out.identity=r.pncpId===c.pncpId?"CONFIRMED":r.pncpId?"MISMATCH":"NOT_CONFIRMED";
  }catch(e){out.resolverError=e.code||"unavailable";}
 }
 if(pr?.numeroControlePNCP===c.pncpId&&pr.orgaoEntidade?.cnpj===p.cnpj&&pr.anoCompra===p.ano&&pr.sequencialCompra===p.sequencial){
  const cat=await get(urlContractFiles(p).url);out.catalog=cat.note;
  if(Array.isArray(cat.json)){
   const prefix="/pncp-api/v1/orgaos/"+p.cnpj+"/compras/"+p.ano+"/"+p.sequencial+"/arquivos/";
   const alt="/api/pncp/v1/orgaos/"+p.cnpj+"/compras/"+p.ano+"/"+p.sequencial+"/arquivos/";
   const active=cat.json.filter(d=>d?.statusAtivo!==false),seen=new Set();let eligible=0;
   for(const d of active){const n=Number(d?.sequencialDocumento);if(!Number.isSafeInteger(n)||n<1||seen.has(n))continue;seen.add(n);
    try{const v=new URL(d.url||d.uri);if(v.origin==="https://pncp.gov.br"&&!v.username&&!v.password&&!v.search&&!v.hash&&[prefix+n,alt+n].includes(v.pathname))eligible++;}catch{}
   }
   out.catalogSummary={count:cat.json.length,active:active.length,eligibleByCurrentUrlContract:eligible};
   out.documents=cat.json.length===0?"EMPTY_CATALOG":eligible>0?"ELIGIBLE_METADATA_FOUND":"METADATA_NOT_CONFIRMED";
  }
 }
 report.cases.push(out);
}
report.calls=calls;report.result=report.cases.every(c=>c.identity==="CONFIRMED"&&["EMPTY_CATALOG","ELIGIBLE_METADATA_FOUND"].includes(c.documents))?"PUBLIC_SOURCE_PASS":"PUBLIC_SOURCE_NOT_CONFIRMED";
const json=JSON.stringify(report,null,2)+"\n";
if(process.argv[2])writeFileSync(process.argv[2],json);
console.log(json);
if(report.result!=="PUBLIC_SOURCE_PASS")process.exitCode=2;
