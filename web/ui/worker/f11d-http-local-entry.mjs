// EXCLUSIVAMENTE MINIFLARE LOCAL: este entrypoint nunca deve ser publicado.
// Exerce o mesmo handler F11D por HTTP Workerd com JWT publico sintetico.
// Google Drive e um adaptador em memoria; nenhuma chamada HTTP externa.
import {createF11AttachmentHandler} from "./f11-document-reconciliation.mjs";
import {sha256} from "./f8-drive-service.mjs";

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
  const handler=createF11AttachmentHandler({fetchKeys:keys,
   uploadToDrive:localDriveUpload,
   findUploadedDriveFile:async()=>{throw Error("F11D_LOCAL_NO_REAL_DRIVE");}});
  return (await handler(request,env))??new Response("not_found",{status:404});
 }
};
