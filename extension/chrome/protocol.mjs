import {AUTH_ORIGIN,EXTENSION_ID,READ_ONLY} from "./target.mjs";
export const ORIGIN=AUTH_ORIGIN;
const ID=/^[a-zA-Z0-9_-]{1,128}$/;
const SECRET=/^[A-Za-z0-9_-]{43}$/;
const REDIRECT=/^https:\/\/[a-p]{32}\.chromiumapp\.org\/$/;
const b64=b=>btoa(String.fromCharCode(...b)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
export const randomSecret=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
export async function challenge(v){return b64(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))));}
export const fail=code=>Object.assign(new Error(code),{code});
export async function authorization(companyId,redirect){
 if(typeof companyId!=="string"||!ID.test(companyId)||!REDIRECT.test(redirect)||
    (READ_ONLY&&redirect!=="https://"+EXTENSION_ID+".chromiumapp.org/"))throw fail("invalid_request");
 const state=randomSecret(),verifier=randomSecret(),u=new URL("/extensao/autorizar",ORIGIN);
 u.search=new URLSearchParams({companyId,redirectUri:redirect,state,challenge:await challenge(verifier),method:"S256"});
 return {url:u.href,state,verifier,redirect};
}
export function callback(raw,flow){
 let u;try{u=new URL(raw);}catch{throw fail("invalid_callback");}
 const p=u.searchParams;
 if(u.origin+u.pathname!==flow.redirect||u.username||u.password||u.hash||
  [...p.keys()].sort().join(",")!=="code,state"||p.get("state")!==flow.state||!SECRET.test(p.get("code")||""))throw fail("invalid_callback");
 return {code:p.get("code"),code_verifier:flow.verifier,redirect_uri:flow.redirect};
}
export function tokenResponse(v,now){
 if(!v||!SECRET.test(v.access_token||"")||v.token_type!=="Bearer"||!Number.isInteger(v.expires_in)||v.expires_in<1||v.expires_in>3600||
 !Array.isArray(v.scopes)||!v.scopes.includes("extension:identify")||(READ_ONLY&&v.scopes.includes("pncp:import"))||v.scopes.some(s=>!["extension:identify","pncp:status","pncp:preview","pncp:import"].includes(s)))throw fail("invalid_response");
 return {token:v.access_token,expires:now+v.expires_in*1000};
}
export function identity(v,company){
 if(!v||typeof v.userId!=="string"||!ID.test(v.userId)||typeof v.companyId!=="string"||!ID.test(v.companyId)||v.companyId!==company||!["ADMIN","OPERADOR","CONSULTA"].includes(v.role))throw fail("invalid_response");
 return {userId:v.userId,companyId:v.companyId,role:v.role};
}
export function allowedMessage(m,sender,extensionId){
 if(!sender||sender.id!==extensionId||sender.url!=="chrome-extension://"+extensionId+"/popup.html"||sender.tab||!m||typeof m!=="object"||Array.isArray(m))return false;
 const keys=Object.keys(m).sort().join(",");
 return m.type==="connect"?keys==="companyId,type"&&typeof m.companyId==="string"&&ID.test(m.companyId):["state","disconnect"].includes(m.type)&&keys==="type";
}

export function pncpId(raw){
 if(typeof raw!=="string")throw fail("invalid_request");
 const m=/^(\d{14})-1-(\d{1,10})\/(\d{4})$/.exec(raw);
 if(!m||Number(m[3])<2000||Number(m[3])>2100||Number(m[2])<1||Number(m[2])>99999999)throw fail("invalid_request");
 return m[1]+"-1-"+String(Number(m[2])).padStart(6,"0")+"/"+m[3];
}
export function pncpFromUrl(raw){
 try{const u=new URL(raw),m=/^\/app\/editais\/(\d{14})\/(\d{4})\/(\d{1,10})\/?$/.exec(u.pathname);
  if(u.origin!=="https://pncp.gov.br"||u.username||u.password||u.search||u.hash||!m)return null;
  return pncpId(m[1]+"-1-"+m[3]+"/"+m[2]);
 }catch{return null;}
}
export function pncpMessage(m,sender,extensionId){
 if(!m||typeof m!=="object"||Array.isArray(m)||sender?.id!==extensionId||sender.frameId!==0||!Number.isInteger(sender.tab?.id)||Object.keys(m).sort().join(",")!=="pncpId,type"||m.type!=="pncp-review")return false;
 try{return pncpFromUrl(sender.url)===pncpId(m.pncpId);}catch{return false;}
}
export function publicStatus(v,ids){
 if(!v||v.importacaoDisponivel!==false||!Array.isArray(v.items)||v.items.length!==ids.length)throw fail("invalid_response");
 const found=new Map();
 for(const item of v.items){
  const id=pncpId(item.pncpId);
  if(!ids.includes(id)||found.has(id)||!["VINCULADA","NAO_CONFIRMADA"].includes(item.estado))throw fail("invalid_response");
  found.set(id,{pncpId:id,estado:item.estado});
 }
 return ids.map(id=>found.get(id));
}

export function documentMessage(m,sender,id){
 if(sender?.id!==id||sender.frameId!==0||!m||typeof m!=="object"||Array.isArray(m))return false;
 let u;try{u=new URL(sender.url);}catch{return false;}
 if(u.protocol!=="chrome-extension:"||u.hostname!==id||u.pathname!=="/documents.html"||u.hash||u.username||u.password)return false;
 if([...u.searchParams.keys()].join(",")!=="pncpId")return false;
 const keys=Object.keys(m).sort().join(",");
 if(m.type==="documents-list"){
  if(keys!=="pncpId,type")return false;
 }else{
  if(!Number.isSafeInteger(m.sequencial)||m.sequencial<1)return false;
  if(m.type==="documents-abandon"){
   if(keys!=="jobId,pncpId,sequencial,type"||typeof m.jobId!=="string"||!/^[0-9a-f-]{36}$/.test(m.jobId))return false;
  }else if(keys==="attemptId,pncpId,sequencial,type"){
   if(!["documents-import","documents-reconcile","documents-status"].includes(m.type)||
      typeof m.attemptId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(m.attemptId))return false;
  }else if(keys!=="pncpId,sequencial,type"||!["documents-import","documents-reconcile","documents-pending"].includes(m.type))return false;
 }
 try{return pncpId(u.searchParams.get("pncpId"))===pncpId(m.pncpId);}catch{return false;}
}
export function projectDocuments(v,requested){
 const id=pncpId(requested);
 if(!v||v.importacaoDisponivel!==false||pncpId(v.contratacao?.identidade?.numeroControlePncp)!==id||!Array.isArray(v.contratacao.documentos)||v.contratacao.documentos.length>500)throw fail("invalid_response");
 const [cnpj,,seqYear]=id.split("-"),[seq,year]=seqYear.split("/");
 const prefix="/pncp-api/v1/orgaos/"+cnpj+"/compras/"+year+"/"+Number(seq)+"/arquivos/";
 const alternate="/api/pncp/v1/orgaos/"+cnpj+"/compras/"+year+"/"+Number(seq)+"/arquivos/";
 const counts=new Map();
 for(const d of v.contratacao.documentos){const n=d?.sequencialDocumento;counts.set(n,(counts.get(n)||0)+1);}
 const documents=v.contratacao.documentos.map((d,i)=>{
  const n=d?.sequencialDocumento,valid=Number.isSafeInteger(n)&&n>0&&counts.get(n)===1;
  let url=null;
  if(valid&&typeof d.urlOficial==="string")try{
   const u=new URL(d.urlOficial);
   if(u.origin==="https://pncp.gov.br"&&!u.username&&!u.password&&!u.search&&!u.hash&&[prefix+n,alternate+n].includes(u.pathname))url=u.href;
  }catch{}
  return {key:"row-"+i,sequencialDocumento:valid?n:null,titulo:typeof d?.titulo==="string"?d.titulo.slice(0,500):"Documento sem título",tipo:typeof d?.tipo==="string"?d.tipo.slice(0,100):null,ativo:d?.ativo===true,urlOficial:url,selecionavel:valid&&d?.ativo===true&&!!url,estadoImportacao:"NAO_VERIFICADO"};
 });
 return {pncpId:id,documents,cobertura:v.cobertura?.arquivos==="completa"?"completa":"parcial",importacaoDisponivel:false,documentImportAvailable:v.documentImportAvailable===true&&v.cobertura?.arquivos==="completa"};
}
export function selectedDocuments(catalog,keys){
 if(!Array.isArray(keys)||new Set(keys).size!==keys.length)throw fail("invalid_request");
 return keys.map(key=>{const d=catalog.documents.find(x=>x.key===key);if(!d?.selecionavel)throw fail("invalid_request");return d.sequencialDocumento;});
}

export const COMPRAS_ORIGIN="https://cnetmobile.estaleiro.serpro.gov.br";
const COMPRAS_LIST="/comprasnet-web/public/compras",COMPRAS_LANDING="/comprasnet-web/public/landing";
export function compraId(raw){
 const m=typeof raw==="string"&&/^(\d{6})(\d{2})(\d{5})(\d{4})$/.exec(raw);
 if(!m||Number(m[1])===0||Number(m[2])===0||Number(m[3])===0||Number(m[4])<2000||Number(m[4])>2100)throw fail("invalid_request");
 return raw;
}
export function compraFromUrl(raw){
 try{const u=new URL(raw);if(u.origin!==COMPRAS_ORIGIN||u.username||u.password||u.hash)return null;
  const keys=[...u.searchParams.keys()].sort().join(",");
  if(!(u.pathname===COMPRAS_LIST+"/acompanhamento-compra"&&keys==="compra")&&!(u.pathname===COMPRAS_LANDING&&keys==="compra,destino"&&u.searchParams.get("destino")==="acompanhamento-compra"))return null;
  return compraId(u.searchParams.get("compra"));}catch{return null;}
}
export function comprasMessage(m,sender,id){
 if(!m||typeof m!=="object"||Array.isArray(m)||sender?.id!==id||sender.frameId!==0||!Number.isInteger(sender.tab?.id)||Object.keys(m).sort().join(",")!=="compraId,type"||m.type!=="compras-review")return false;
 try{return compraFromUrl(sender.url)===compraId(m.compraId);}catch{return false;}
}
// Private review is never web_accessible. The identity must match its own URL.
export function reviewMessage(m,sender,id){
 if(!m||typeof m!=="object"||Array.isArray(m)||sender?.id!==id||sender.frameId!==0)return false;
 try{
  const u=new URL(sender.url);
  if(u.protocol!=="chrome-extension:"||u.hostname!==id||u.pathname!=="/review.html"||u.hash||u.username||u.password)return false;
  const keys=[...u.searchParams.keys()].join(",");
  if(keys==="pncpId"){
   const target=pncpId(u.searchParams.get("pncpId"));
   if(m.type==="pncp-status")return Object.keys(m).sort().join(",")==="pncpIds,type"&&Array.isArray(m.pncpIds)&&m.pncpIds.length===1&&pncpId(m.pncpIds[0])===target;
   return ["pncp-open","pncp-documents"].includes(m.type)&&Object.keys(m).sort().join(",")==="pncpId,type"&&pncpId(m.pncpId)===target;
  }
  if(keys==="compraId")return ["compras-status","compras-open","compras-documents"].includes(m.type)&&Object.keys(m).sort().join(",")==="compraId,type"&&compraId(m.compraId)===compraId(u.searchParams.get("compraId"));
  return false;
 }catch{return false;}
}
export function publicCompra(v,requested){
 if(!v||v.compraId!==requested||v.importacaoDisponivel!==false)throw fail("invalid_response");
 if(v.estado==="IDENTIDADE_NAO_CONFIRMADA"&&!Object.hasOwn(v,"pncpId"))return {compraId:requested,estado:v.estado};
 if(!["VINCULADA","NAO_CONFIRMADA"].includes(v.estado))throw fail("invalid_response");
 return {compraId:requested,pncpId:pncpId(v.pncpId),estado:v.estado};
}
