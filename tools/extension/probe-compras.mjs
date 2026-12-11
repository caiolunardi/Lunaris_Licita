// Optional public read-only check; only use with approved public purchase ID.
// No DB, no credential, no Drive. No retries. Output excludes full official payload.
import {resolveCompra,parseCompraId} from "../../web/src/extension/compras.mjs";
const id=process.argv[2];parseCompraId(id);
if(process.argv.length!==3)throw Error("Usage: node tools/extension/probe-compras.mjs <public compraId>");
const db={prepare(sql){if(!sql.startsWith("WITH requested"))throw Error("Unexpected query");return {bind(){return {all:async()=>({results:[]})};}};}};
try{
 const r=await resolveCompra(db,{companyId:"probe-only",userId:"probe-only",issuer:"probe-only",subject:"probe-only"},{compraId:id});
 console.log(JSON.stringify({source:"public_read_only",compraId:id,pncpId:r.pncpId??null,identityConfirmed:!!r.pncpId,localStatus:"NOT_CHECKED",result:r.pncpId?"CONFIRMED":"UNCONFIRMED"}));
 if(!r.pncpId)process.exitCode=2;
}catch(e){console.log(JSON.stringify({source:"public_read_only",compraId:id,result:"UNAVAILABLE",code:e.code||"unknown"}));process.exitCode=2;}
