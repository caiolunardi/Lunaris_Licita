import {setTimeout as delay} from "node:timers/promises";
import {join} from "node:path";
import {check,hash,root,target,inventory} from "../h0/plan.mjs";
import {HML_AUTH,HML_API,EXTENSION_ID} from "../../../web/hml/shared.mjs";
const accountHash="15deb0c59ab2fb25138800030c89aa1148f7d9a592a69bb5e20e13df81818098";
const dbHash="8030182f2c807833c694456eefe606b29df506c762998a379e680a7d400ffbbb";
const profileHash="df979fd368940caae198a3eb3bd040af5e669cb814016df3d10061e83af9a56e";
export const sample={issuer:"https://test-h1.cloudflareaccess.com",aud:"a".repeat(64),subject:"11111111-1111-4111-8111-111111111111"};
export function checkProfile(p){
 check(/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(p?.issuer)&&
  /^[a-f0-9]{64}$/.test(p.aud)&&/^[a-f0-9-]{36}$/.test(p.subject),"PERFIL_INVALIDO");
}
export function pinned(p){
 checkProfile(p);
 check(hash(JSON.stringify(p))===profileHash,"PERFIL_DIVERGENTE");
 return p;
}
export function identify(accounts,explicit){
 check(accounts?.loggedIn!==false&&Array.isArray(accounts?.accounts)&&accounts.accounts.length>0,"SESSAO_SEM_CONTAS");
 const ids=accounts.accounts.map(a=>a?.id).filter(x=>typeof x==="string"&&hash(x)===accountHash);
 check(ids.length===1,"CONTA_DIVERGENTE");
 check(!explicit||explicit===ids[0],"CONTA_FIXADA_DIVERGENTE");
 return ids[0];
}
export function singleVersion(history){
 const items=Array.isArray(history)&&history.length===1&&history[0]?.versions;
 const item=Array.isArray(items)&&items.length===1&&items[0];
 check(item?.percentage===100&&typeof item.version_id==="string"&&
  /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(item.version_id),"VERSAO_NAO_EXCLUSIVA");
 return item.version_id;
}
export function networkFailure(e){
 const code=e?.cause?.code||e?.code;
 if(["ENOTFOUND","EAI_AGAIN","ECONNREFUSED","ETIMEDOUT","ECONNRESET","ENETUNREACH",
     "EHOSTUNREACH","UND_ERR_CONNECT_TIMEOUT","ERR_TLS_CERT_ALTNAME_INVALID",
     "UNABLE_TO_VERIFY_LEAF_SIGNATURE","CERT_HAS_EXPIRED","ERR_SSL_SSLV3_ALERT_HANDSHAKE_FAILURE",
     "UNABLE_TO_GET_ISSUER_CERT_LOCALLY","DEPTH_ZERO_SELF_SIGNED_CERT"].includes(code))return "REDE_"+code;
 return e?.name==="TimeoutError"?"REDE_TIMEOUT":"REDE_INDISPONIVEL";
}
export async function checkEdge(send){
 const r=await send(HML_API+"/api/v1/extension/me",{credentials:"omit",redirect:"manual"});
 check(r.status===404,"BORDA_HTTP_"+r.status);
 check((await r.json().catch(()=>null))?.error==="unknown_route","BORDA_404_INESPERADO");
}
export function destination(list){
 const db=inventory(list);
 check(db.current&&hash(db.current)===dbHash,"D1_DIVERGENTE");
 return db.current;
}
export function config(kind,account_id,database_id,p){
 checkProfile(p);
 check(["edge","api","auth"].includes(kind),"SUPERFICIE_INVALIDA");
 const auth=kind==="auth",entry=auth?"auth":"h1-"+kind;
 const c={name:"lunaris-licita-ext-"+(auth?"auth":"api")+"-hml",
  account_id,main:join(root,"web","hml",entry+".mjs"),compatibility_date:"2026-08-06",
  workers_dev:false,preview_urls:false,observability:{enabled:false},
  routes:[{pattern:new URL(auth?HML_AUTH:HML_API).hostname,custom_domain:true}]};
 if(!auth)c.ratelimits=[{name:"EXCHANGE_LIMIT",namespace_id:"16403",simple:{limit:20,period:60}}];
 if(kind!=="edge"){
  c.d1_databases=[{binding:"HML_DB",database_name:target,database_id}];
  c.vars={HML_STAGE:"H1_H2_READ_ONLY"};
  if(auth)Object.assign(c.vars,{ACCESS_TEAM_DOMAIN:p.issuer,ACCESS_AUD:p.aud});
 }
 return c;
}
// No real name or email. The Access identity is the signed issuer/subject pair.
export function membership(p){
 checkProfile(p);
 const guard="EXISTS(SELECT 1 FROM hml_extension_guard WHERE id=1 AND stage='H1_H2_READ_ONLY' AND client_id='"+EXTENSION_ID+"')"+
  " AND EXISTS(SELECT 1 FROM empresas WHERE id='h0-a' AND ativo=1)";
 const identity="id='h1-leitor' AND ativo=1 AND access_issuer='"+p.issuer+"' AND access_subject='"+p.subject+"'";
 const insert="INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado,nome) "+
  "SELECT 'h1-leitor','"+p.issuer+"','"+p.subject+"','h1@h0.invalid','Consulta H1' WHERE "+guard+
  " AND (SELECT count(*) FROM usuarios)=2 AND (SELECT count(*) FROM usuarios_empresas)=2;\n"+
  "INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) SELECT id,'h0-a','CONSULTA' FROM usuarios WHERE "+
  identity+" AND "+guard+" AND (SELECT count(*) FROM usuarios_empresas)=2;\n";
 const confirm="SELECT count(*) AS total FROM usuarios_empresas WHERE usuario_id IN (SELECT id FROM usuarios WHERE "+
  identity+") AND empresa_id='h0-a' AND ativo=1 AND papel='CONSULTA' AND "+
  "(SELECT count(*) FROM usuarios_empresas WHERE usuario_id='h1-leitor')=1";
 return {insert,confirm};
}
// Counters are approximate and synchronize in the background. Keep the
// original request budget. Leave time for propagation after the threshold.
export function probeWait(now){
 const offset=now%60000;
 return offset<=15000?0:60000-offset+1000;
}
export async function probe(send,wait=delay){
 const url=HML_API+"/api/v1/extension/auth/exchange";
 for(let n=1;n<=26;n++){
  if(n>20)await wait(4000);
  const r=await send(url,{method:"POST",headers:{"content-type":"application/json"},body:"{}",
    redirect:"manual",credentials:"omit"});
  const body=await r.json().catch(()=>null);
  if(n>1&&r.status===429&&body?.error==="extension_rate_limited")return n;
  check(r.status===403&&body?.error==="h1_probe_only","RESPOSTA_DE_BORDA_INESPERADA");
 }
 throw Error("LIMITE_NAO_COMPROVADO");
}
export async function checkAccess(send,p){
 const r=await send(HML_AUTH+"/extensao/conectados?companyId=h0-a",{redirect:"manual",credentials:"omit"});
 const dest=new URL(r.headers.get("location")||"/",HML_AUTH);
 check([302,303,307].includes(r.status)&&dest.origin===p.issuer&&
  dest.pathname==="/cdn-cgi/access/login/"+new URL(HML_AUTH).hostname,"ACCESS_NAO_COMPROVADO");
}
export async function smoke(send){
 for(const [path,method,status,code] of [["me","GET",401,"bearer_required"],["me","POST",405,"method_not_allowed"],
  ["pncp/preview","POST",404,"unknown_route"],["pncp/documents-import","POST",404,"unknown_route"]]){
  const r=await send(HML_API+"/api/v1/extension/"+path,{method,credentials:"omit",redirect:"manual"});
  check(r.status===status&&(await r.json()).error===code,"API_INESPERADA");
 }
}
