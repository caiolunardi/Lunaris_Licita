// F11E — EXCLUSIVAMENTE MINIFLARE LOCAL (pipeline Docker do migrador).
// NUNCA publicar: nao e importado por index.mjs nem citado em wrangler*.jsonc.
// Exerce os MESMOS handlers F11B (legacy-import-batch) e F11D
// (legacy-attachments) com JWT Access RS256 sintetico e D1 local.
// Google Drive e um adaptador LOCAL sobre KV persistido (Miniflare); nenhuma
// chamada HTTP externa. Ele imita o contrato de driveUpload/findF11DriveCopy:
// grava bytes conferidos por tamanho+SHA-256 e localiza a copia pelo documentId.
import {createF11BatchHandler} from "./f11-batched-import.mjs";
import {createF11AttachmentHandler} from "./f11-document-reconciliation.mjs";
import {sha256} from "./f8-drive-service.mjs";
import {DomainError} from "../../src/r7/domain.mjs";

const LOCAL_MARKER="miniflare_local_f11e";
const MAX_CLOCK_OFFSET=60*60*1000;
function localDrive(kv,fault){
 return {
  async upload(_db,_env,company,request,name,mime,size,documentId,versionId,digest){
   if(fault==="drive-before")throw Error("F11E_LOCAL_FAULT_DRIVE_BEFORE");
   const bytes=new Uint8Array(await request.arrayBuffer());
   if(bytes.byteLength!==size||await sha256(bytes)!==digest)
    throw Error("F11E_LOCAL_DRIVE_HASH_FAILURE");
   const id="f11e-local-"+versionId;
   await kv.put("file:"+id,bytes);
   await kv.put("doc:"+documentId,JSON.stringify({id,company,name,mime,size,sha256:digest}));
   // drive-after: arquivo gravado e resposta perdida (estado incerto -> recover).
   if(fault==="drive-after")throw Error("F11E_LOCAL_FAULT_DRIVE_AFTER");
   return id;
  },
  async find(_db,_env,company,plan){
   const meta=JSON.parse(await kv.get("doc:"+plan.documentId)||"null");
   if(!meta||meta.company!==company||meta.name!==plan.name||meta.size!==plan.size||
    meta.sha256!==plan.sha256||meta.mime!=="application/pdf")
    throw Error("F11E_LOCAL_DRIVE_COPIA_NAO_ENCONTRADA");
   const stored=await kv.get("file:"+meta.id,"arrayBuffer");
   if(!stored||await sha256(new Uint8Array(stored))!==plan.sha256)
    throw Error("F11E_LOCAL_DRIVE_COPIA_DIVERGENTE");
   return meta.id;
  },
  // R156: leitura local (contrato de driveDownload: tamanho e SHA-256 conferidos).
  async download(_db,_env,company,fileId,size,digest){
   const stored=await kv.get("file:"+fileId,"arrayBuffer");
   const bytes=stored?new Uint8Array(stored):null;
   if(!bytes||bytes.byteLength!==size||await sha256(bytes)!==digest)
    throw new DomainError("drive_integrity_conflict",409);
   return bytes;
  }
 };
}
// Injecao de falha SOMENTE local, por requisicao, para testar retomada:
//  before = o D1.batch falha antes do commit (nada gravado);
//  after  = o D1.batch e gravado e a resposta se perde (status incerto).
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
  if(env.F11E_LOCAL_ONLY!==LOCAL_MARKER||typeof env.F11E_TEST_JWKS_PUBLIC!=="string"||!env.F11E_DRIVE)
   return new Response(JSON.stringify({error:"f11e_local_entry_disabled"}),{status:503});
  const keys=async()=>new Response(env.F11E_TEST_JWKS_PUBLIC,{
   status:200,headers:{"content-type":"application/json"}});
  const fault=request.headers.get("x-f11e-local-fault");
  const scoped={...env,DB:faultyDb(env.DB,["before","after"].includes(fault)?fault:null)};
  const drive=localDrive(env.F11E_DRIVE,["drive-before","drive-after"].includes(fault)?fault:null);
  const batch=createF11BatchHandler({fetchKeys:keys});
  const docs=createF11AttachmentHandler({fetchKeys:keys,uploadToDrive:drive.upload,
   findUploadedDriveFile:drive.find,downloadFromDrive:drive.download});
  const run=async()=>(await batch(request,scoped))??(await docs(request,scoped))??
   new Response(JSON.stringify({error:"not_found"}),{status:404});
  // Relogio deslocado SOMENTE local: permite exercitar a janela de assentamento
  // de 5 min do recover F11D sem esperar em tempo real. Restaurado ao final.
  const offset=Number(request.headers.get("x-f11e-local-clock-offset-ms")||0);
  if(!Number.isSafeInteger(offset)||offset<0||offset>MAX_CLOCK_OFFSET)
   return new Response(JSON.stringify({error:"f11e_clock_offset_invalid"}),{status:400});
  if(!offset)return run();
  const realNow=Date.now;
  Date.now=()=>realNow()+offset;
  try{return await run();}finally{Date.now=realNow;}
 }
};
