// R164C: Compras.gov.br is discovery only; PNCP remains canonical.
import {SecurityError} from "../r7/security.mjs";
import {parsePncpId,statusPncp} from "./pncp.mjs";
import {identityKey,urlContractDetail} from "../pncp/endpoints.mjs";
import {createPncpClient} from "../pncp/client.mjs";
const endpoint="https://dadosabertos.compras.gov.br/modulo-contratacoes/1.1_consultarContratacoes_PNCP_14133_Id";
const bad=(code,status)=>new SecurityError(code,status);
export function parseCompraId(raw){
 const m=typeof raw==="string"&&/^(\d{6})(\d{2})(\d{5})(\d{4})$/.exec(raw);
 if(!m||Number(m[1])===0||Number(m[2])===0||Number(m[3])===0||Number(m[4])<2000||Number(m[4])>2100)throw bad("invalid_compra_id",400);
 return {compraId:raw,uasg:m[1],modalidade:Number(m[2]),numero:Number(m[3]),ano:Number(m[4])};
}
const unconfirmed=compraId=>({compraId,estado:"IDENTIDADE_NAO_CONFIRMADA",importacaoDisponivel:false});
async function readCompra(id,fetchFn){
 const u=new URL(endpoint);u.search=new URLSearchParams({tipo:"idCompra",codigo:id.compraId});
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
export async function resolveCompra(db,actor,body,{comprasFetch=fetch,pncpFetch=fetch}={}){
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).join(",")!=="compraId")throw bad("invalid_compra_request",400);
 const id=parseCompraId(body.compraId),v=await readCompra(id,comprasFetch);
 // Require exactly one complete row; never choose the first among ambiguous rows.
 if(!v||!Array.isArray(v.resultado)||v.resultado.length!==1||v.totalRegistros!==1||v.totalPaginas!==1||v.paginasRestantes!==0)return unconfirmed(id.compraId);
 const row=v.resultado[0];
 if(!row||row.idCompra!==id.compraId||row.contratacaoExcluida!==false||row.unidadeOrgaoCodigoUnidade!==id.uasg||row.codigoModalidade!==id.modalidade||!sameNumber(row.numeroCompra,id.numero))return unconfirmed(id.compraId);
 let p;try{p=parsePncpId(row.numeroControlePNCP);}catch{return unconfirmed(id.compraId);}
 if(row.orgaoEntidadeCnpj!==p.cnpj||row.anoCompraPncp!==p.ano||row.sequencialCompraPncp!==p.sequencial)return unconfirmed(id.compraId);
 // Confirm the cross-reference with the separate official PNCP detail endpoint.
 let detail;try{const client=createPncpClient({fetchFn:pncpFetch,limits:{timeoutMs:6000,maxBytes:262144,maxAttempts:1,callBudget:1,maxConcurrency:1}});detail=(await client.getJson(urlContractDetail(p))).json;}catch{throw bad("pncp_source_unavailable",503);}
 let official;try{official=parsePncpId(detail?.numeroControlePNCP);}catch{return unconfirmed(id.compraId);}
 if(identityKey(official)!==identityKey(p)||detail.orgaoEntidade?.cnpj!==p.cnpj||detail.anoCompra!==p.ano||detail.sequencialCompra!==p.sequencial||detail.unidadeOrgao?.codigoUnidade!==id.uasg||!sameNumber(detail.numeroCompra,id.numero))return unconfirmed(id.compraId);
 const pncpId=p.cnpj+"-1-"+String(p.sequencial).padStart(6,"0")+"/"+p.ano;
 const status=await statusPncp(db,actor,{pncpIds:[pncpId]});
 return {compraId:id.compraId,pncpId,estado:status.items[0].estado,importacaoDisponivel:false};
}
