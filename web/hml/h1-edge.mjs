// Temporary rate-limit check. No database, credentials or external fetch.
import {classifyHmlRequest,HML_API} from "../../tools/extension/r164d4b-hml-boundary.mjs";
import {EXTENSION_ID,failure} from "./shared.mjs";
import {limitExchange} from "./api.mjs";
import {json} from "../src/extension/http.mjs";
export default {
 async fetch(request,env){
  if(request.url!==HML_API+"/api/v1/extension/auth/exchange"||
     !classifyHmlRequest(request,EXTENSION_ID).eligible)return json({error:"unknown_route"},404);
  if(Object.keys(env).length!==1||!env.EXCHANGE_LIMIT)return json({error:"hml_disabled"},503);
  try{
   await limitExchange(request,env);
   return json({error:"h1_probe_only"},403);
  }catch(e){return failure(e);}
 }
};
