import {classifyHmlRequest,HML_AUTH,HML_API} from "../../tools/extension/r164d4b-hml-boundary.mjs";
import {SecurityError} from "../src/r7/security.mjs";
import {bad,json} from "../src/extension/http.mjs";

export const EXTENSION_ID="cmkpblfelhlaknkgieinkbjehklcbkec";
export const callbacks=Object.freeze(["https://"+EXTENSION_ID+".chromiumapp.org/"]);
export {HML_AUTH,HML_API};
const stage="H1_H2_READ_ONLY";
const bindings={
 [HML_AUTH]:["HML_STAGE","HML_DB","ACCESS_TEAM_DOMAIN","ACCESS_AUD","EXTENSION_CONSENT_SECRET"],
 [HML_API]:["HML_STAGE","HML_DB","EXCHANGE_LIMIT"]
};
export function boundary(request,env,origin){
 const url=new URL(request.url);
 if(url.origin!==origin)throw bad("unknown_origin",404);
 const decision=classifyHmlRequest(request,EXTENSION_ID);
 if(!decision.eligible)throw bad(decision.reason,decision.status);
 const keys=bindings[origin];
 if(env?.HML_STAGE!==stage||!env.HML_DB||Object.keys(env).some(k=>!keys.includes(k))||
    keys.some(k=>!Object.hasOwn(env,k)))throw bad("hml_disabled",503);
 return url.pathname;
}
export async function database(env){
 const row=await env.HML_DB.prepare(
  "SELECT stage,client_id FROM hml_extension_guard WHERE id=1 AND EXISTS "+
  "(SELECT 1 FROM d1_migrations WHERE name='0023_extensao_documental.sql')").first();
 if(row?.stage!==stage||row.client_id!==EXTENSION_ID)throw bad("hml_disabled",503);
 return env.HML_DB;
}
export function failure(e){
 return e instanceof SecurityError?json({error:e.code},e.status):json({error:"extension_unavailable"},503);
}
