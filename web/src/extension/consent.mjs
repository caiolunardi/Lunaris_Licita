// Signed consent. No raw session token or signing key persisted.
import {SecurityError,requireCompanyRole} from "../r7/security.mjs";
import {authorizationRequest,sha256,randomSecret} from "./crypto.mjs";
const enc=new TextEncoder(),reject=()=>new SecurityError("invalid_consent",403);
const b64=b=>btoa(String.fromCharCode(...b)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
const un64=s=>Uint8Array.from(atob(s.replaceAll("-","+").replaceAll("_","/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
async function key(secret){
 if(typeof secret!=="string"||secret.length<43)throw new SecurityError("extension_not_configured",503);
 return crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
}
export const grantScopes=role=>role==="CONSULTA"?["extension:identify","pncp:status","pncp:preview"]:["extension:identify","pncp:status","pncp:preview","pncp:import"];
async function context(db,principal,req,readOnly){
 const actor=await requireCompanyRole(db,principal,req.companyId,"read");
 const row=await db.prepare("SELECT versao,papel FROM usuarios_empresas WHERE usuario_id=? AND empresa_id=? AND ativo=1").bind(actor.userId,actor.companyId).first();
 if(!row||row.papel!==actor.role)throw reject();
 return {userId:actor.userId,companyId:actor.companyId,role:actor.role,version:row.versao,session:principal.tokenSha256,request:req,scopes:grantScopes(readOnly?"CONSULTA":actor.role)};
}
export async function prepareConsent(db,principal,input,allowlist,secret,readOnly=false){
 const req=authorizationRequest(input,allowlist),ctx=await context(db,principal,req,readOnly);
 const payload=b64(enc.encode(JSON.stringify({...ctx,nonce:randomSecret(),exp:Math.floor(Date.now()/1000)+300})));
 return {ticket:payload+"."+b64(new Uint8Array(await crypto.subtle.sign("HMAC",await key(secret),enc.encode(payload)))),ctx};
}
export async function verifyConsent(db,principal,input,ticket,allowlist,secret,readOnly=false){
 const req=authorizationRequest(input,allowlist),ctx=await context(db,principal,req,readOnly);
 if(typeof ticket!=="string"||ticket.length>4096||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(ticket))throw reject();
 const [p,s]=ticket.split(".");
 let v;
 try{
  if(!await crypto.subtle.verify("HMAC",await key(secret),un64(s),enc.encode(p)))throw reject();
  v=JSON.parse(new TextDecoder().decode(un64(p)));
 }catch(e){if(e instanceof SecurityError)throw e;throw reject();}
 if(!Number.isInteger(v.exp)||v.exp<=Math.floor(Date.now()/1000)||v.exp>Math.floor(Date.now()/1000)+300||
  Object.keys(ctx).some(k=>JSON.stringify(ctx[k])!==JSON.stringify(v[k])))throw reject();
 return {...ctx,consentHash:await sha256(p)};
}
export async function limitExtension(db,operation,identity,max){
 // One durable row per principal/operation; fixed window, atomic increment.
 const k=await sha256(JSON.stringify([operation,identity])),window=Math.floor(Date.now()/60000);
 const r=await db.prepare("INSERT INTO extensao_limites(chave,janela,total) VALUES(?,?,1) ON CONFLICT(chave) DO UPDATE SET janela=excluded.janela,total=CASE WHEN extensao_limites.janela=excluded.janela THEN extensao_limites.total+1 ELSE 1 END WHERE extensao_limites.janela<excluded.janela OR (extensao_limites.janela=excluded.janela AND extensao_limites.total<?)").bind(k,window,max).run();
 if(r.meta.changes!==1)throw new SecurityError("extension_rate_limited",429);
}
