import {statusPncp,previewPncp,parsePncpId} from "../../src/extension/pncp.mjs";
import {resolveCompra} from "../../src/extension/compras.mjs";
import {limitExtension} from "../../src/extension/consent.mjs";
import {bad,body,json} from "../../src/extension/http.mjs";
import {urlContractDetail,urlContractFiles,urlContractItemCount,urlContractItems} from "../../src/pncp/endpoints.mjs";

import {createPncpClient,normalizeContract,identityKey} from "../../src/pncp/index.mjs";

// Reviewed cross-portal correspondences and document trials only.
// Direct H2 reads derive the two official JSON endpoints from the chosen ID.
export const cases=Object.freeze([
 Object.freeze({id:"MAPA-2026",compraId:"13000705900012026",pncpId:"00396895000125-1-000049/2026"}),
 Object.freeze({id:"PF-RN-2025",compraId:"20039405900052025",pncpId:"00394494000136-1-001468/2025"})
]);
const compras="https://dadosabertos.compras.gov.br/modulo-contratacoes/1.1_consultarContratacoes_PNCP_14133_Id";
export function selected(input){
 const item=cases.find(c=>c.pncpId===input?.pncpId);
 if(!item)throw bad("case_not_approved",403);
 return item;
}
export function publicTransport(send,allowed=cases,sequence=null){
 const urls=new Set(),pdfs=new Set();
 for(const entry of allowed){
  const p=parsePncpId(entry.pncpId);
  urls.add(compras+"?tipo=idCompra&codigo="+entry.compraId);
  for(const make of [urlContractDetail,urlContractFiles,urlContractItemCount])urls.add(make(p).url);
  for(let page=1;page<=28;page++)urls.add(urlContractItems(p,page,50).url);
  if(Number.isSafeInteger(sequence)&&sequence>0){
   const file=urlContractFiles(p).url+"/"+sequence;
   pdfs.add(file);pdfs.add(file.replace("/api/pncp/v1/","/pncp-api/v1/"));
  }
 }
 return guarded(send,urls,pdfs);
}
function guarded(send,urls,pdfs=new Set()){
 return async(raw,opts={})=>{
  const u=new URL(raw),binary=pdfs.has(u.href);
  if((!binary&&!urls.has(u.href))||opts.method!=="GET"||opts.redirect!=="manual"||
   (opts.credentials!==undefined&&opts.credentials!=="omit"))throw bad("source_not_approved",403);
  const r=await send(u.href,{method:"GET",redirect:"manual",credentials:"omit",cache:"no-store",
   referrerPolicy:"no-referrer",signal:opts.signal,headers:{accept:binary?"application/pdf":"application/json"}});
  if(r.redirected||r.status>=300&&r.status<400)throw bad("source_unavailable",503);
  return r;
 };
}

// Read the file catalogue without crawling the items of large tenders.
// No PDF, user-supplied URL, credentials, redirects or cross-portal lookup.
async function catalogue(data,send){
 if(!data||typeof data!=="object"||Array.isArray(data)||Object.keys(data).join()!=="pncpId")
  throw bad("invalid_pncp_request",400);
 const id=parsePncpId(data.pncpId),detail=urlContractDetail(id),files=urlContractFiles(id);
 const client=createPncpClient({fetchFn:guarded(send,new Set([detail.url,files.url])),
  limits:{callBudget:2,maxAttempts:1,maxBytes:512000,timeoutMs:6500}});
 async function read(endpoint){
  try{return await client.getJson(endpoint);}
  catch(e){
   if(e.httpStatus===429)throw bad("rate_limited",429);
   if(endpoint===detail&&e.httpStatus===404)throw bad("pncp_not_found",404);
   throw bad("pncp_unavailable",503);
  }
 }
 const {json:contract}=await read(detail);
 let official;
 try{official=parsePncpId(contract?.numeroControlePNCP);}
 catch{throw bad("pncp_identity_mismatch",503);}
 if(identityKey(official)!==identityKey(id)||contract.orgaoEntidade?.cnpj!==id.cnpj||
    contract.anoCompra!==id.ano||contract.sequencialCompra!==id.sequencial)
  throw bad("pncp_identity_mismatch",503);
 const {json:raw,status}=await read(files);
 const rows=status===204?[]:Array.isArray(raw)?raw:
  [raw?.data,raw?.arquivos,raw?.items,raw?.itens].find(Array.isArray);
 if(!rows||rows.length>500||rows.some(row=>!row||typeof row!=="object"||Array.isArray(row)))
  throw bad("invalid_pncp_catalogue",503);
 const partial=!Array.isArray(raw)&&(raw?.paginasRestantes>0||raw?.totalPaginas>1||raw?.totalRegistros>rows.length);
 const cobertura={itens:"nao_consultados",arquivos:partial?"parcial":"completa",paginasItens:0};
 const {contratacao}=await normalizeContract({contratacao:contract,itens:[],arquivos:rows},{cobertura});
 const documentos=contratacao.documentos.map(({sequencialDocumento,titulo,tipo,ativo,urlOficial})=>
  ({sequencialDocumento,titulo,tipo,ativo,urlOficial}));
 return {contratacao:{identidade:{numeroControlePncp:official.numeroControlePncp},documentos},
  cobertura,importacaoDisponivel:false,documentImportAvailable:false};
}

const rules=new Map([
 ["compras/resolve",["pncp:status",20]],
 ["pncp/status",["pncp:status",60]],
 ["pncp/preview",["pncp:preview",12]]
]);
export const isRead=route=>rules.has(route);
export async function readPortal(request,route,db,authorize,send,{directPncp=false,canImport=async()=>false}={}){
 const [scope,limit]=rules.get(route);
 const actor=await authorize(scope);
 await limitExtension(db,route.replace("/",":"),[actor.userId,actor.companyId],limit);
 const data=await body(request,"application/json",8192);
 let result;
 if(route==="compras/resolve"){
  const item=cases.find(c=>c.compraId===data?.compraId);
  if(!item)throw bad("case_not_approved",403);
  const transport=publicTransport(send,[item]);
  result=await resolveCompra(db,actor,data,{comprasFetch:transport,pncpFetch:transport});
  if(result.pncpId&&result.pncpId!==item.pncpId)throw bad("identity_mismatch",409);
 }else if(route==="pncp/status"){
  if(!Array.isArray(data?.pncpIds)||data.pncpIds.length>2)throw bad("invalid_pncp_request",400);
  if(!directPncp)for(const pncpId of data.pncpIds)selected({pncpId});
  result=await statusPncp(db,actor,data);
 }else if(directPncp){
  result=await catalogue(data,send);
 }else{
  const item=selected(data);
  result=await previewPncp(data,{pncpFetch:publicTransport(send,[item])});
  result={...result,documentImportAvailable:await canImport(actor,item.pncpId)};
 }
 await authorize(scope);
 return json(result);
}
