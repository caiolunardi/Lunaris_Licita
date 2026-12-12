// H1 exposes only authentication. H2 needs a separately reviewed publication.
import {handleApi} from "./api.mjs";
import {json} from "../src/extension/http.mjs";
const routes=new Set(["auth/exchange","auth/revoke","me"].map(p=>"/api/v1/extension/"+p));
export default {
 fetch(request,env){
  if(!routes.has(new URL(request.url).pathname))return json({error:"unknown_route"},404);
  return handleApi(request,env,()=>{throw Error("H1_NO_EGRESS");});
 }
};
