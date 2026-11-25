// F11E — EXCLUSIVAMENTE MINIFLARE LOCAL (pipeline Docker do migrador).
// NUNCA publicar: nao e importado por index.mjs nem citado em wrangler*.jsonc.
// Exerce os MESMOS handlers F11B (legacy-import-batch) e F11D
// (legacy-attachments) com JWT Access RS256 sintetico e D1 local.
// Google Drive e um adaptador em memoria; nenhuma chamada HTTP externa.
import {createF11BatchHandler} from "./f11-batched-import.mjs";
import {createF11AttachmentHandler} from "./f11-document-reconciliation.mjs";
import {sha256} from "./f8-drive-service.mjs";

const LOCAL_MARKER="miniflare_local_f11e";
const localDriveUpload=async(_db,_env,_company,request,_name,_mime,size,_doc,_version,digest)=>{
 const bytes=new Uint8Array(await request.arrayBuffer());
 if(bytes.byteLength!==size||await sha256(bytes)!==digest)
  throw Error("F11E_LOCAL_DRIVE_HASH_FAILURE");
 return "f11e-local-memory-file";
};
// Injecao de falha SOMENTE local, por requisicao, para testar retomada:
//  before = o lote NEXT falha antes do commit (nada gravado);
//  after  = o lote NEXT e gravado e a resposta se perde (status incerto).
function faultyDb(db,fault){
 let used=false;
 return {
  prepare:sql=>db.prepare(sql),
  batch:async statements=>{
   if(fault&&!used&&statements.length>2){
    used=true;
    if(fault==="before")throw Error("F11E_LOCAL_FAULT_BEFORE_COMMIT");
    if(fault==="after"){await db.batch(statements);throw Error("F11E_LOCAL_FAULT_AFTER_COMMIT");}
   }
   return db.batch(statements);
  }
 };
}
export default {
 async fetch(request,env){
  if(env.F11E_LOCAL_ONLY!==LOCAL_MARKER||typeof env.F11E_TEST_JWKS_PUBLIC!=="string")
   return new Response(JSON.stringify({error:"f11e_local_entry_disabled"}),{status:503});
  const keys=async()=>new Response(env.F11E_TEST_JWKS_PUBLIC,{
   status:200,headers:{"content-type":"application/json"}});
  const fault=request.headers.get("x-f11e-local-fault");
  const scoped={...env,DB:faultyDb(env.DB,["before","after"].includes(fault)?fault:null)};
  const batch=createF11BatchHandler({fetchKeys:keys});
  const docs=createF11AttachmentHandler({fetchKeys:keys,uploadToDrive:localDriveUpload,
   findUploadedDriveFile:async()=>{throw Error("F11E_LOCAL_NO_REAL_DRIVE");}});
  return (await batch(request,scoped))??(await docs(request,scoped))??
   new Response(JSON.stringify({error:"not_found"}),{status:404});
 }
};
