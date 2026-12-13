// Isolated H3/H4 candidate. No production entry imports this module.
// The default export never accepts a request. Tests inject all I/O explicitly.
import {classifyHmlRequest,HML_API,HML_AUTH} from "../../../tools/extension/r164d4b-hml-boundary.mjs";
import {failure} from "../shared.mjs";
import {limitExchange} from "../api.mjs";
import {authenticateExtension,exchangeCode,revokeExtension} from "../../src/extension/auth.mjs";
import {webConsent} from "../../src/extension/web-consent.mjs";
import {limitExtension} from "../../src/extension/consent.mjs";
import {createDocumentLimiter} from "../../src/extension/document-capacity.mjs";
import {bad,bearer,body,json} from "../../src/extension/http.mjs";
import {adminPendingDocument,documentAttemptStatus,canImportDocuments,importOneDocument}
 from "../../ui/worker/r164b2-document-import.mjs";
import {selected,publicTransport,readPortal,isRead} from "./portals.mjs";
import {restrictedDrive,connection} from "./drive.mjs";

export const clientId="pjbdiomghcbjofgkhgkelakeibnmnbjp";
export const redirects=Object.freeze(["https://"+clientId+".chromiumapp.org/"]);
const actions=["import","status","reconcile","pending","abandon"];
const prefix="pncp/documents-";
const allowed={
 [HML_AUTH]:["HML_STAGE","HML_DB","ACCESS_TEAM_DOMAIN","ACCESS_AUD","EXTENSION_CONSENT_SECRET"],
 [HML_API]:["HML_STAGE","HML_DB","EXCHANGE_LIMIT","GOOGLE_DRIVE_CLIENT_ID","GOOGLE_DRIVE_CLIENT_SECRET","DRIVE_TOKEN_ENCRYPTION_KEY"]
};
const requireTrial=ok=>{if(!ok)throw bad("hml_disabled",503);};
function guardProfile(p){
 const valid=s=>typeof s==="string"&&/^[a-zA-Z0-9_-]{5,200}$/.test(s);
 requireTrial(p?.h1===true&&p.h2===true&&p.writeApproved===true&&
  (p.phase==="H3"||p.phase==="H4"&&p.h3===true)&&p.company==="hml-doc"&&
  valid(p.account)&&valid(p.root)&&Number.isSafeInteger(p.version)&&p.version>0&&
  typeof p.client==="string"&&p.client.length>5&&/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(p.issuer)&&
  /^[0-9a-f]{64}$/.test(p.audience)&&Number.isSafeInteger(p.until)&&p.until>Date.now());
}
async function authorizeEnvironment(request,origin,env,p){
 const u=new URL(request.url);
 if(u.origin!==origin)throw bad("unknown_origin",404);
 const decision=classifyHmlRequest(request,clientId);
 if(!decision.eligible)throw bad(decision.reason,decision.status);
 guardProfile(p);
 const keys=allowed[origin];
 requireTrial(env?.HML_STAGE===p.phase&&Object.keys(env).length===keys.length&&keys.every(k=>Object.hasOwn(env,k)&&env[k]));
 if(origin===HML_AUTH)requireTrial(env.ACCESS_TEAM_DOMAIN===p.issuer&&env.ACCESS_AUD===p.audience&&env.EXTENSION_CONSENT_SECRET.length>=43);
 else requireTrial(env.GOOGLE_DRIVE_CLIENT_ID===p.client&&typeof env.EXCHANGE_LIMIT.limit==="function");
 const db=env.HML_DB;
 await activeStage(db,p);
 return db;
}
async function activeStage(db,p){
 const marker=await db.prepare("SELECT stage,client_id FROM hml_extension_guard WHERE id=1 AND EXISTS "+
  "(SELECT 1 FROM d1_migrations WHERE name='0023_extensao_documental.sql') AND EXISTS "+
  "(SELECT 1 FROM empresas WHERE id='hml-doc' AND ativo=1)").first();
 requireTrial(marker?.stage===p.phase&&marker.client_id===clientId);
}
export function documentTrial(profile,{send,keys}){
 guardProfile(profile);
 const p=Object.freeze({...profile});
 requireTrial(typeof send==="function"&&typeof keys==="function");
 const capacity=createDocumentLimiter();
 async function auth(request,env){
  try{
   const path=new URL(request.url).pathname;
   if(!["/extensao/autorizar","/extensao/conectados","/extensao/revogar"].includes(path))throw bad("unknown_route",404);
   const db=await authorizeEnvironment(request,HML_AUTH,env,p);
   if(request.method==="GET"&&new URL(request.url).searchParams.get("companyId")!==p.company)throw bad("forbidden",403);
   if(request.method==="POST"){
    const form=await body(request.clone(),"application/x-www-form-urlencoded");
    if(form.companyId!==p.company)throw bad("forbidden",403);
   }
   const response=await webConsent(request,db,env,redirects,keys,false);
   const csp=response.headers.get("content-security-policy");
   if(csp)response.headers.set("content-security-policy",csp.replace("form-action 'self'","form-action 'self' "+redirects[0]));
   if(response.status===200&&path==="/extensao/autorizar"){
    const page=(await response.text()).replace("<h1>Autorizar extensão","<p>Homologação · Drive exclusivo de teste</p><h1>Autorizar extensão");
    return new Response(page,{headers:response.headers});
   }
   return response;
  }catch(e){return failure(e);}
 }
 async function api(request,env){
  try{
   const route=new URL(request.url).pathname.slice("/api/v1/extension/".length);
   const action=route.startsWith(prefix)?route.slice(prefix.length):null;
   if(action!==null&&(!actions.includes(action)||p.phase==="H3"&&!["import","status"].includes(action)))throw bad("unknown_route",404);
   if(route==="auth/exchange"){
    const decision=classifyHmlRequest(request,clientId);
    if(!decision.eligible||new URL(request.url).origin!==HML_API)throw bad("invalid_request",400);
    await limitExchange(request,env);
    const db=await authorizeEnvironment(request,HML_API,env,p);
    return json(await exchangeCode(db,await body(request,"application/json"),redirects));
   }
   const db=await authorizeEnvironment(request,HML_API,env,p);
   const token=bearer(request);
   async function authorize(scope="pncp:import"){
    guardProfile(p);
    const actor=await authenticateExtension(db,token,scope,redirects);
    if(actor.companyId!==p.company||!["OPERADOR","ADMIN"].includes(actor.role))throw bad("forbidden",403);
    return actor;
   }
   if(route==="auth/revoke"){
    await authorize("extension:identify");
    return json(await revokeExtension(db,token));
   }
   if(route==="me"){
    const {userId,companyId,role}=await authorize("extension:identify");
    return json({userId,companyId,role});
   }
   if(isRead(route))return await readPortal(request,route,db,authorize,send,{canImport:async(actor,id)=>{
    await connection(db,p);
    return canImportDocuments(db,actor,id);
   }});
   if(!action)throw bad("unknown_route",404);
   const actor=await authorize(),input=await body(request,"application/json");
   const item=selected(input);
   await limitExtension(db,action==="status"?"documents-status":"documents-import",
    [actor.userId,actor.companyId],action==="status"?60:20);
   if(action==="status")return json(await documentAttemptStatus(db,input,{authorize}));
   if(action==="pending"||action==="abandon")return json(await adminPendingDocument(db,input,{authorize,abandon:action==="abandon"}));
   if(typeof input.attemptId!=="string"||!input.attemptId)throw bad("attempt_required",400);
   await connection(db,p);
   const source=publicTransport(send,[item],input.sequencial);
   return json(await capacity(db,actor.userId,(checkDeadline,signal)=>{
    const live=async()=>{
     checkDeadline();
     await activeStage(db,p);
     const user=await authorize();
     checkDeadline();
     return user;
    };
    const drive=restrictedDrive(db,p,send,live);
    return importOneDocument(db,env,input,{
     authorize:live,reconcile:action==="reconcile",
     pncpFetch:(url,opt)=>{
      checkDeadline();
      return source(url,{...opt,signal:opt.signal?AbortSignal.any([signal,opt.signal]):signal});
     },
     driveFetch:(url,opt)=>drive(url,{...opt,signal})
    });
   }));
  }catch(e){return failure(e);}
 }
 return Object.freeze({auth,api});
}
export default {fetch:()=>json({error:"hml_disabled"},503)};
