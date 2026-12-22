// R164C: Compras.gov.br is discovery only; PNCP remains canonical.
import {SecurityError} from "../r7/security.mjs";
import {parsePncpId,statusPncp} from "./pncp.mjs";
import {identityKey,RECENT_MODALITIES} from "../pncp/endpoints.mjs";
import {createPncpClient} from "../pncp/client.mjs";
import {contractDetail,findRecent} from "../pncp/service.mjs";
const endpoint="https://dadosabertos.compras.gov.br/modulo-contratacoes/1.1_consultarContratacoes_PNCP_14133_Id";
const uasgEndpoint="https://dadosabertos.compras.gov.br/modulo-uasg/1_consultarUasg";
// Compras.gov and PNCP number the procedures differently: 05 is Pregão here and 6 there.
const PNCP_MODALITY={3:4,5:6,6:8,7:9};
const bad=(code,status)=>new SecurityError(code,status);
export function parseCompraId(raw){
 const m=typeof raw==="string"&&/^(\d{6})(\d{2})(\d{5})(\d{4})$/.exec(raw);
 if(!m||Number(m[1])===0||Number(m[2])===0||Number(m[3])===0||Number(m[4])<2000||Number(m[4])>2100)throw bad("invalid_compra_id",400);
 return {compraId:raw,uasg:m[1],modalidade:Number(m[2]),numero:Number(m[3]),ano:Number(m[4])};
}
const unconfirmed=compraId=>({compraId,estado:"IDENTIDADE_NAO_CONFIRMADA",importacaoDisponivel:false});
const readCompra=(id,fetchFn)=>readOpenData(endpoint,{tipo:"idCompra",codigo:id.compraId},fetchFn);
async function readOpenData(base,query,fetchFn){
 const u=new URL(base);u.search=new URLSearchParams(query);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),6000);let reader;
 try{
  const r=await fetchFn(u.href,{method:"GET",redirect:"manual",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",signal:ctrl.signal,headers:{accept:"application/json"}});
  if(r.status===404||r.status===204)return null;
  if(!r.ok||r.redirected||!/^application\/json(?:\s*;|$)/i.test(r.headers.get("content-type")||""))throw bad("compras_source_unavailable",503);
  if(Number(r.headers.get("content-length"))>262144)throw bad("compras_source_unavailable",503);
  reader=r.body?.getReader();if(!reader)throw bad("compras_source_unavailable",503);
  const bytes=new Uint8Array(262144);let offset=0;
  for(;;){const {done,value}=await reader.read();if(done)break;if(!(value instanceof Uint8Array)||offset+value.byteLength>bytes.length)throw bad("compras_source_unavailable",503);bytes.set(value,offset);offset+=value.byteLength;}
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes.subarray(0,offset)));
 }catch(e){if(reader)try{await reader.cancel();}catch{}if(e instanceof SecurityError)throw e;throw bad("compras_source_unavailable",503);}
 finally{clearTimeout(timer);reader?.releaseLock();}
}
function sameNumber(v,n){return typeof v==="string"&&/^\d{1,5}$/.test(v)&&Number(v)===n;}
/**
 * O dadosabertos só passa a informar o vínculo depois que o edital circula. Antes disso, a própria
 * publicação no PNCP traz o endereço da compra no Compras.gov: UASG → CNPJ do órgão → publicações
 * recentes do órgão → exatamente uma com este idCompra, esta UASG e este número.
 */
async function recentPublication(id,comprasFetch,client){
 const v=await readOpenData(uasgEndpoint,{pagina:"1",codigoUasg:id.uasg,statusUasg:"true"},comprasFetch);
 const rows=Array.isArray(v?.resultado)?v.resultado.filter(r=>r?.codigoUasg===id.uasg):[];
 const cnpj=rows.length===1&&typeof rows[0].cnpjCpfOrgao==="string"&&/^\d{14}$/.test(rows[0].cnpjCpfOrgao)?rows[0].cnpjCpfOrgao:null;
 if(!cnpj)return null;
 const known=PNCP_MODALITY[id.modalidade];
 const same=raw=>{try{const u=new URL(raw);return u.origin==="https://cnetmobile.estaleiro.serpro.gov.br"&&u.searchParams.getAll("compra").join()===id.compraId;}catch{return false;}};
 for(const modality of known?[known]:RECENT_MODALITIES){
  let found;
  try{found=await findRecent(client,cnpj,modality,d=>same(d.linkSistemaOrigem)&&d.unidadeOrgao?.codigoUnidade===id.uasg&&sameNumber(d.numeroCompra,id.numero));}
  catch{throw bad("pncp_source_unavailable",503);}
  if(found)return found.row;
 }
 return null;
}
export async function resolveCompra(db,actor,body,{comprasFetch=fetch,pncpFetch=fetch,recentFallback=false}={}){
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).join(",")!=="compraId")throw bad("invalid_compra_request",400);
 const id=parseCompraId(body.compraId);
 const client=createPncpClient({fetchFn:pncpFetch,limits:recentFallback?{timeoutMs:15000,maxBytes:512000,maxAttempts:2,callBudget:16,maxConcurrency:1}:{timeoutMs:6000,maxBytes:262144,maxAttempts:1,callBudget:1,maxConcurrency:1}});
 const answer=async p=>{
  const pncpId=p.cnpj+"-1-"+String(p.sequencial).padStart(6,"0")+"/"+p.ano;
  const status=await statusPncp(db,actor,{pncpIds:[pncpId]});
  return {compraId:id.compraId,pncpId,estado:status.items[0].estado,importacaoDisponivel:false};
 };
 let v;
 try{v=await readCompra(id,comprasFetch);}catch(e){if(!recentFallback)throw e;v=null;}
 if(recentFallback&&(!v||(Array.isArray(v.resultado)&&!v.resultado.length))){
  const row=await recentPublication(id,comprasFetch,client);
  let p=null;try{p=row&&parsePncpId(row.numeroControlePNCP);}catch{/* identidade inválida */}
  return p&&row.orgaoEntidade.cnpj===p.cnpj&&row.anoCompra===p.ano&&row.sequencialCompra===p.sequencial?answer(p):unconfirmed(id.compraId);
 }
 // Require exactly one complete row; never choose the first among ambiguous rows.
 if(!v||!Array.isArray(v.resultado)||v.resultado.length!==1||v.totalRegistros!==1||v.totalPaginas!==1||v.paginasRestantes!==0)return unconfirmed(id.compraId);
 const row=v.resultado[0];
 if(!row||row.idCompra!==id.compraId||row.contratacaoExcluida!==false||row.unidadeOrgaoCodigoUnidade!==id.uasg||row.codigoModalidade!==id.modalidade||!sameNumber(row.numeroCompra,id.numero))return unconfirmed(id.compraId);
 let p;try{p=parsePncpId(row.numeroControlePNCP);}catch{return unconfirmed(id.compraId);}
 if(row.orgaoEntidadeCnpj!==p.cnpj||row.anoCompraPncp!==p.ano||row.sequencialCompraPncp!==p.sequencial)return unconfirmed(id.compraId);
 // Confirm the cross-reference with the separate official PNCP detail endpoint.
 let detail;try{detail=(await contractDetail(client,p,0,recentFallback)).json;}catch{throw bad("pncp_source_unavailable",503);}
 let official;try{official=parsePncpId(detail?.numeroControlePNCP);}catch{return unconfirmed(id.compraId);}
 if(identityKey(official)!==identityKey(p)||detail.orgaoEntidade?.cnpj!==p.cnpj||detail.anoCompra!==p.ano||detail.sequencialCompra!==p.sequencial||detail.unidadeOrgao?.codigoUnidade!==id.uasg||!sameNumber(detail.numeroCompra,id.numero))return unconfirmed(id.compraId);
 return answer(p);
}
