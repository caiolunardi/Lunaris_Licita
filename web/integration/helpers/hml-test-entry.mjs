// Synthetic workerd adapter only. Neither Wrangler entry imports this fixture.
import auth from "../../hml/auth.mjs";
import api from "../../hml/api.mjs";
import {HML_AUTH} from "../../hml/shared.mjs";
export default {
 fetch(request,env){
  if(new URL(request.url).origin===HML_AUTH)return auth.fetch(request,env);
  return api.fetch(request,{
   HML_STAGE:env.HML_STAGE,HML_DB:env.HML_DB,
   EXCHANGE_LIMIT:{limit:async({key})=>({success:/^[0-9a-f]{64}$/.test(key)})}
  });
 }
};
