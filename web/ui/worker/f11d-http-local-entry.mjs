// EXCLUSIVAMENTE MINIFLARE LOCAL: este entrypoint nunca deve ser publicado.
// Exerce o mesmo handler F11D por HTTP Workerd com JWT publico sintetico.
// Google Drive e um adaptador em memoria; nenhuma chamada HTTP externa.
import {createF11AttachmentHandler} from "./f11-document-reconciliation.mjs";
import {sha256} from "./f8-drive-service.mjs";
import {authenticateAccess,verifyAccessToken} from "../../src/r7/security.mjs";
import {assertSessionActive} from "../../src/r7/iam.mjs";

const localDriveUpload=async(_db,_env,_company,request,_name,_mime,size,_doc,_version,digest)=>{
 const bytes=new Uint8Array(await request.arrayBuffer());
 if(bytes.byteLength!==size||await sha256(bytes)!==digest)
  throw Error("F11D_LOCAL_DRIVE_HASH_FAILURE");
 return "f11d-local-http-file";
};
export default {
 async fetch(request,env){
  // JWKS de teste e fornecida apenas por binding local; assinatura RS256
  // e claims Access sao verificados pelo modulo oficial de security.
  const keys=async()=>new Response(env.F11D_TEST_JWKS_PUBLIC,{
   status:200,headers:{"content-type":"application/json"}});
  // PROBE SEM SEGREDOS, somente neste entrypoint de teste Miniflare. Este
  // caminho nao existe no Worker publicado. Nao devolve token, JWK ou e-mail.
  if(new URL(request.url).pathname==="/__f11d_local_auth_probe"&&
   request.headers.get("x-f11d-local-probe")==="synthetic"&&
   typeof env.F11D_TEST_JWKS_PUBLIC==="string"){
   const report={urlOriginMatch:new URL(request.url).origin===env.APP_ORIGIN,
    originHeaderMatch:request.headers.get("origin")===env.APP_ORIGIN,
    jwtHeaderPresent:!!request.headers.get("cf-access-jwt-assertion"),
    directJwtVerified:false,jwksContainsKid:false,
    jwtVerified:false,sessionValid:false,adminMatched:false,
    stage:"initial",code:null};
   try{
    const parts=(request.headers.get("cf-access-jwt-assertion")||"").split(".");
    const h=parts.length===3?JSON.parse(atob(parts[0].replace(/-/g,"+").replace(/_/g,"/"))):null;
    const keys=JSON.parse(env.F11D_TEST_JWKS_PUBLIC).keys;
    report.jwksContainsKid=keys.some(k=>k.kid===h?.kid);
    await verifyAccessToken(request.headers.get("cf-access-jwt-assertion"),{
     issuer:env.ACCESS_TEAM_DOMAIN,audience:env.ACCESS_AUD,keys});
    report.directJwtVerified=true;
   }catch{/* do not bypass real handler or expose token */}

   try{
    report.stage="authenticate";
    const p=await authenticateAccess(request,env,keys);
    report.jwtVerified=true;
    report.stage="session";
    await assertSessionActive(env.DB,p);
    report.sessionValid=true;
    report.stage="membership";
    const row=await env.DB.prepare("SELECT u.id AS actor,e.ativo "+
     "FROM usuarios u JOIN usuarios_empresas ue ON ue.usuario_id=u.id "+
     "JOIN empresas e ON e.id=ue.empresa_id "+
     "WHERE u.access_issuer=? AND u.access_subject=? "+
     "AND u.email_normalizado=? AND u.ativo=1 "+
     "AND ue.empresa_id=? AND ue.ativo=1 AND ue.papel='ADMIN' LIMIT 1")
     .bind(p.issuer,p.subject,env.LICITA_SINGLE_OPERATOR_EMAIL,
      env.LICITA_SINGLE_OPERATOR_COMPANY_ID).first();
    report.adminMatched=!!row&&row.ativo===0&&
      p.email?.toLowerCase()===env.LICITA_SINGLE_OPERATOR_EMAIL;
    report.stage=report.adminMatched?"complete":"membership";
   }catch(e){report.code=typeof e?.code==="string"?e.code:
    (e instanceof Error?e.name:"unknown");}
   return new Response(JSON.stringify(report),{
    headers:{"content-type":"application/json; charset=utf-8",
     "cache-control":"no-store"}});
  }
  // Apenas Workerd de teste: observar o resultado D1 de nove statements,
  // sem registrar SQL, bindings, dados sensiveis, JWT ou bytes PDF.
  let localBatchDiagnostic=null;
  const db={
   prepare:sql=>env.DB.prepare(sql),
   batch:async statements=>{
    try{
     const response=await env.DB.batch(statements);
     if(statements.length===9)
      localBatchDiagnostic={kind:"returned",length:response?.length??null,
       steps:(response||[]).map((r,i)=>({step:i+1,
        success:r?.success===true,changes:r?.meta?.changes??null}))};
     return response;
    }catch(e){
     if(statements.length===9)
      localBatchDiagnostic={kind:"threw",name:e?.name||"unknown"};
     throw e;
    }
   }
  };
  const handler=createF11AttachmentHandler({fetchKeys:keys,
   uploadToDrive:localDriveUpload,
   findUploadedDriveFile:async()=>{throw Error("F11D_LOCAL_NO_REAL_DRIVE");}});
  const result=(await handler(request,{...env,DB:db}))??
   new Response("not_found",{status:404});
  if(!localBatchDiagnostic)return result;
  // Header redigido APENAS no ambiente de teste para facilitar inspeção do log.
  const headers=new Headers(result.headers);
  headers.set("x-f11d-local-batch-meta",JSON.stringify(localBatchDiagnostic));
  return new Response(result.body,{status:result.status,headers});
 }
};
