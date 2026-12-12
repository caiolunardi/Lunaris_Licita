// Offline candidate. The deployed H1 entry point never imports this module.
import h1 from "../h1-api.mjs";
import {callbacks,database,boundary,HML_API,failure} from "../shared.mjs";
import {authenticateExtension} from "../../src/extension/auth.mjs";
import {bad,bearer,json} from "../../src/extension/http.mjs";
import {isRead,readPortal} from "./portals.mjs";

export async function handleH2(request,env,send){
 try{
  const path=new URL(request.url).pathname;
  const route=path.slice("/api/v1/extension/".length);
  if(!isRead(route))return await h1.fetch(request,env);
  boundary(request,env,HML_API);
  const token=bearer(request),db=await database(env);
  const authorize=async scope=>{
   const actor=await authenticateExtension(db,token,scope,callbacks);
   if(actor.userId!=="h1-leitor"||actor.companyId!=="h0-a"||actor.role!=="CONSULTA")throw bad("forbidden",403);
   return actor;
  };
  return await readPortal(request,route,db,authorize,send);
 }catch(e){return failure(e);}
}
// No binding, URL parameter or runtime flag can turn on the candidate.
export default {fetch:()=>json({error:"hml_disabled"},503)};
