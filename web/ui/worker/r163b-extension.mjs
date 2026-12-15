// R163B: interface HTTP local; nenhuma ativação HML/PROD nesta rodada.
import {SecurityError} from "../../src/r7/security.mjs";
import {exchangeCode,authenticateExtension,revokeExtension} from "../../src/extension/auth.mjs";
import {limitExtension} from "../../src/extension/consent.mjs";
import {statusPncp,previewPncp} from "../../src/extension/pncp.mjs";
import {canImportDocuments,importOneDocument,adminPendingDocument,documentAttemptStatus} from "./r164b2-document-import.mjs";
import {createDocumentLimiter} from "../../src/extension/document-capacity.mjs";
import {resolveCompra} from "../../src/extension/compras.mjs";
import {a1RuntimeMode} from "./a1-runtime-gate.mjs";
import {json,bad,bearer,body} from "../../src/extension/http.mjs";
const webRoutes=new Set(["/extensao/autorizar","/extensao/receber","/extensao/conectados","/extensao/revogar"]);
const apiRoutes=new Set(["/api/v1/extension/auth/exchange","/api/v1/extension/me","/api/v1/extension/auth/revoke","/api/v1/extension/pncp/status","/api/v1/extension/pncp/preview","/api/v1/extension/pncp/import","/api/v1/extension/pncp/documents-import","/api/v1/extension/pncp/documents-reconcile","/api/v1/extension/pncp/documents-status","/api/v1/extension/pncp/documents-pending","/api/v1/extension/pncp/documents-abandon","/api/v1/extension/compras/resolve"]);
import {webConsent} from "../../src/extension/web-consent.mjs";
export function createExtensionHandler({fetchKeys,pncpFetch,documentDriveFetch,comprasFetch}={}){
 const withDocumentCapacity=createDocumentLimiter();
 return async(request,env)=>{
  const u=new URL(request.url),path=u.pathname,method=request.method;
  if(!webRoutes.has(path)&&!apiRoutes.has(path))return null;
  try{
   if(a1RuntimeMode(request,env,"F1")!=="local"||env.EXTENSION_RUNTIME_ENABLED!=="test_local_only"||u.origin!=="https://licita.local.test"||u.origin!==env.APP_ORIGIN)throw bad("extension_disabled",503);
   // Native Worker fetch is opt-in ONLY inside the existing strict local gate.
   // The dedicated parity harness intercepts ALL outbound calls; flags alone do
   // not prove network isolation. Never activate this flag in a remote Worker.
   const parity=env.EXTENSION_NATIVE_FETCH_ENABLED==="workerd_lab_only";
   const sourceFetch=pncpFetch||(parity?fetch:undefined);
   const driveFetch=documentDriveFetch||(parity?fetch:undefined);
   const purchaseFetch=comprasFetch||(parity?fetch:undefined);
   const allowlist=String(env.EXTENSION_REDIRECT_URIS||"").split(",").filter(Boolean);
   if(webRoutes.has(path)){
    return await webConsent(request,env.DB,env,allowlist,fetchKeys||fetch,false);
   }else if(!u.search){
    // API local separada: não usar cookies ou JWT Access como credencial alternativa.
    if(path==="/api/v1/extension/auth/exchange"&&method==="POST"){
     return json(await exchangeCode(env.DB,await body(request,"application/json"),allowlist));
    }
    if(path==="/api/v1/extension/me"&&method==="GET"){
     const a=await authenticateExtension(env.DB,bearer(request),"extension:identify",allowlist);return json({userId:a.userId,companyId:a.companyId,role:a.role});
    }
    if(path==="/api/v1/extension/compras/resolve"&&method==="POST"){
     if(env.EXTENSION_COMPRAS_ENABLED!=="test_local_only")throw bad("compras_disabled",503);
     const token=bearer(request),actor=await authenticateExtension(env.DB,token,"pncp:status",allowlist);
     await limitExtension(env.DB,"compras:resolve",[actor.userId,actor.companyId],20);
     const result=await resolveCompra(env.DB,actor,await body(request,"application/json"),{comprasFetch:purchaseFetch,pncpFetch:sourceFetch});
     await authenticateExtension(env.DB,token,"pncp:status",allowlist);
     return json(result);
    }
    if(["/api/v1/extension/pncp/documents-import","/api/v1/extension/pncp/documents-reconcile","/api/v1/extension/pncp/documents-status","/api/v1/extension/pncp/documents-pending","/api/v1/extension/pncp/documents-abandon"].includes(path)&&method==="POST"){
     if(env.EXTENSION_DOCUMENT_IMPORT_ENABLED!=="test_local_only"||typeof driveFetch!=="function"||typeof sourceFetch!=="function")throw bad("document_import_disabled",503);
     const token=bearer(request),authorize=()=>authenticateExtension(env.DB,token,"pncp:import",allowlist),actor=await authorize();
     if(path.endsWith("/documents-status")){
      await limitExtension(env.DB,"documents-status",[actor.userId,actor.companyId],60);
      return json(await documentAttemptStatus(env.DB,await body(request,"application/json"),{authorize}));
     }
     await limitExtension(env.DB,"documents-import",[actor.userId,actor.companyId],20);
     if(path.endsWith("/documents-pending")||path.endsWith("/documents-abandon"))return json(await adminPendingDocument(env.DB,await body(request,"application/json"),{authorize,abandon:path.endsWith("/documents-abandon")}));
     const input=await body(request,"application/json");
     const result=await withDocumentCapacity(env.DB,actor.userId,(checkDeadline,signal,deadline)=>
      importOneDocument(env.DB,env,input,{
       // Retain PNCP's shorter per-request timeout. Bound Drive I/O as well.
       authorize:()=>{checkDeadline();return authorize();},
       pncpFetch:(url,options)=>{checkDeadline();return sourceFetch(url,options);},
       driveFetch:(url,options)=>{checkDeadline();return driveFetch(url,{...options,signal});},
       pdfReadOptions:{signal,deadline},
       reconcile:path.endsWith("/documents-reconcile")
      })
     );
     return json(result);
    }
    if(path.startsWith("/api/v1/extension/pncp/")&&method==="POST"){
     const scope=path.endsWith("/status")?"pncp:status":path.endsWith("/preview")?"pncp:preview":"pncp:import";
     const token=bearer(request),actor=await authenticateExtension(env.DB,token,scope,allowlist);
     if(scope==="pncp:import")return json({error:"r162_import_service_unverified",importacaoDisponivel:false},503);
     await limitExtension(env.DB,scope,[actor.userId,actor.companyId],scope==="pncp:preview"?12:60);
     const input=await body(request,"application/json",8192);
     const result=scope==="pncp:status"?await statusPncp(env.DB,actor,input):await previewPncp(input,{pncpFetch:sourceFetch});
     // Não entregar resultados a uma credencial revogada durante a operação.
     await authenticateExtension(env.DB,token,scope,allowlist);
     if(scope==="pncp:preview"&&env.EXTENSION_DOCUMENT_IMPORT_ENABLED==="test_local_only"&&typeof driveFetch==="function"&&typeof sourceFetch==="function"){
      let allowed=false;try{const writer=await authenticateExtension(env.DB,token,"pncp:import",allowlist);allowed=await canImportDocuments(env.DB,writer,input.pncpId);}catch{}
      result.documentImportAvailable=allowed;
     }
     return json(result);
    }
    if(path==="/api/v1/extension/auth/revoke"&&method==="POST")return json(await revokeExtension(env.DB,bearer(request)));
   }
   return json({error:"method_not_allowed"},405);
  }catch(e){return e instanceof SecurityError?json({error:e.code},e.status):json({error:"extension_unavailable"},503);}
 };
}
