// R163B: interface HTTP local; nenhuma ativação HML/PROD nesta rodada.
import {authenticateAccess,requireCompanyRole,SecurityError} from "../../src/r7/security.mjs";
import {assertSessionActive} from "../../src/r7/iam.mjs";
import {issueCode,exchangeCode,authenticateExtension,revokeExtension} from "../../src/extension/auth.mjs";
import {prepareConsent,limitExtension} from "../../src/extension/consent.mjs";
import {authorizationRequest,ID} from "../../src/extension/crypto.mjs";
import {statusPncp,previewPncp,parsePncpId} from "../../src/extension/pncp.mjs";
import {canImportDocuments,importOneDocument,adminPendingDocument,documentAttemptStatus} from "./r164b2-document-import.mjs";
import {createDocumentLimiter} from "../../src/extension/document-capacity.mjs";
import {resolveCompra} from "../../src/extension/compras.mjs";
import {a1RuntimeMode} from "./a1-runtime-gate.mjs";
const headers={"cache-control":"no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","x-frame-options":"DENY","content-security-policy":"default-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'"};
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{...headers,"content-type":"application/json; charset=utf-8"}});
const html=v=>new Response("<!doctype html><html lang='pt-BR'><meta charset='utf-8'><title>Lunaris Licita</title><main>"+v+"</main></html>",{headers:{...headers,"content-type":"text/html; charset=utf-8"}});
const escape=v=>String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const bad=(code="invalid_extension_request",status=400)=>new SecurityError(code,status);
const bearer=r=>{const m=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(r.headers.get("authorization")||"");if(!m)throw bad("invalid_extension_credential",401);return m[1];};
async function body(r,type,maxBytes=4096){
 if((r.headers.get("content-type")||"").split(";")[0]!==type)throw bad("invalid_content_type",415);
 const reader=r.body?.getReader();if(!reader)throw bad();
 const chunks=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel();throw bad("payload_too_large",413);}chunks.push(value);}}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 let raw;try{raw=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}catch{throw bad();}
 if(type==="application/json"){try{return JSON.parse(raw);}catch{throw bad();}}
 const p=new URLSearchParams(raw);if(new Set(p.keys()).size!==[...p.keys()].length)throw bad();return Object.fromEntries(p);
}
const webRoutes=new Set(["/extensao/autorizar","/extensao/receber","/extensao/conectados","/extensao/revogar"]);
const apiRoutes=new Set(["/api/v1/extension/auth/exchange","/api/v1/extension/me","/api/v1/extension/auth/revoke","/api/v1/extension/pncp/status","/api/v1/extension/pncp/preview","/api/v1/extension/pncp/import","/api/v1/extension/pncp/documents-import","/api/v1/extension/pncp/documents-reconcile","/api/v1/extension/pncp/documents-status","/api/v1/extension/pncp/documents-pending","/api/v1/extension/pncp/documents-abandon","/api/v1/extension/compras/resolve"]);
function params(u){if(new Set(u.searchParams.keys()).size!==[...u.searchParams.keys()].length)throw bad();return Object.fromEntries(u.searchParams);}
function hidden(o){return Object.entries(o).map(([k,v])=>'<input type="hidden" name="'+escape(k)+'" value="'+escape(v)+'">').join("");}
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
    const principal=await authenticateAccess(request,env,fetchKeys||fetch);
    await assertSessionActive(env.DB,principal);
    if(method==="POST"&&request.headers.get("origin")!==u.origin)throw bad("invalid_origin",403);
    if(path==="/extensao/autorizar"&&method==="GET"){
     const req=authorizationRequest(params(u),allowlist);
     const actor=await requireCompanyRole(env.DB,principal,req.companyId,"read");
     const consent=await prepareConsent(env.DB,principal,req,allowlist,env.EXTENSION_CONSENT_SECRET);
     const company=await env.DB.prepare("SELECT nome FROM empresas WHERE id=?").bind(actor.companyId).first();
     const user=await env.DB.prepare("SELECT nome,email_normalizado FROM usuarios WHERE id=?").bind(actor.userId).first();
     return html("<h1>Autorizar extensão</h1><p>Conta: "+escape(user.nome||user.email_normalizado)+"</p><p>Empresa: "+escape(company.nome)+"</p><p>Permissões: identificação, consulta e prévia"+(actor.role==="CONSULTA"?"":" e importação mediante confirmação")+".</p><form method='post' action='/extensao/autorizar'>"+hidden({...req,ticket:consent.ticket})+"<button name='consent' value='yes'>Autorizar extensão</button></form><p>Para cancelar, feche esta página.</p>");
    }
    if(path==="/extensao/autorizar"&&method==="POST"&&!u.search){
     const req=await body(request,"application/x-www-form-urlencoded");if(req.consent!=="yes")throw bad();delete req.consent;
     const ticket=req.ticket;delete req.ticket;
     const result=await issueCode(env.DB,principal,req,allowlist,ticket,env.EXTENSION_CONSENT_SECRET);
     return new Response(null,{status:303,headers:{...headers,location:result.callback}});
    }
    if(path==="/extensao/receber"&&method==="GET"){
     const p=params(u);if(Object.keys(p).sort().join(",")!=="companyId,pncpId")throw bad();
     const actor=await requireCompanyRole(env.DB,principal,p.companyId,"read");
     const id=parsePncpId(p.pncpId);
     return html("<h1>Contratação PNCP</h1><p>"+escape(id.numeroControlePncp)+"</p><p>Identidade recebida. Confira os dados oficiais no Radar. Nenhuma licitação foi criada.</p><a href='/api/v1/companies/"+encodeURIComponent(actor.companyId)+"/radar/contratacoes/"+id.cnpj+"/"+id.ano+"/"+id.sequencial+"'>Consultar ficha oficial</a>");
    }
    if(path==="/extensao/conectados"&&method==="GET"){
     const p=params(u);if(Object.keys(p).join(",")!=="companyId")throw bad();
     const actor=await requireCompanyRole(env.DB,principal,p.companyId,"read");
     const rows=await env.DB.prepare("SELECT c.id,c.expira,c.revogado,a.redirect_uri,CASE WHEN m.ativo=1 AND m.versao=a.membership_version AND m.papel=a.papel AND NOT EXISTS(SELECT 1 FROM r7_sessoes_revogadas s WHERE s.token_sha256=a.session_hash) THEN 1 ELSE 0 END AS vigente FROM extensao_credenciais c JOIN extensao_autorizacoes a ON a.id=c.autorizacao_id JOIN usuarios_empresas m ON m.usuario_id=a.usuario_id AND m.empresa_id=a.empresa_id WHERE a.usuario_id=? AND a.empresa_id=? ORDER BY c.emitido DESC LIMIT 100").bind(actor.userId,actor.companyId).all();
     return html("<h1>Aplicativos conectados</h1>"+rows.results.map(c=>"<p>"+escape(c.id)+" — "+(c.revogado?"Revogada":c.expira<=Date.now()/1000?"Expirada":!c.vigente||!allowlist.includes(c.redirect_uri)?"Inativa":"Ativa")+"<form method='post' action='/extensao/revogar'>"+hidden({companyId:actor.companyId,credentialId:c.id})+"<button>Revogar</button></form></p>").join(""));
    }
    if(path==="/extensao/revogar"&&method==="POST"&&!u.search){
     const p=await body(request,"application/x-www-form-urlencoded");if(Object.keys(p).sort().join(",")!=="companyId,credentialId"||!ID.test(p.credentialId))throw bad();
     const actor=await requireCompanyRole(env.DB,principal,p.companyId,"read");
     await env.DB.prepare("UPDATE extensao_credenciais SET revogado=? WHERE id=? AND revogado IS NULL AND autorizacao_id IN (SELECT id FROM extensao_autorizacoes WHERE usuario_id=? AND empresa_id=?)").bind(Math.floor(Date.now()/1000),p.credentialId,actor.userId,actor.companyId).run();
     return new Response(null,{status:303,headers:{...headers,location:"/extensao/conectados?companyId="+encodeURIComponent(actor.companyId)}});
    }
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
     const result=await withDocumentCapacity(env.DB,actor.userId,(checkDeadline,signal)=>
      importOneDocument(env.DB,env,input,{
       // Retain PNCP's shorter per-request timeout. Bound Drive I/O as well.
       authorize:()=>{checkDeadline();return authorize();},
       pncpFetch:(url,options)=>{checkDeadline();return sourceFetch(url,options);},
       driveFetch:(url,options)=>{checkDeadline();return driveFetch(url,{...options,signal});},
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
