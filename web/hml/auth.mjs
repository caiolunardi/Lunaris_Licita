import {boundary,callbacks,database,failure,HML_AUTH} from "./shared.mjs";
import {webConsent} from "../src/extension/web-consent.mjs";
import {bad} from "../src/extension/http.mjs";

export async function handleAuth(request,env,fetchKeys){
 try{
  boundary(request,env,HML_AUTH);
  if(typeof env.EXTENSION_CONSENT_SECRET!=="string"||env.EXTENSION_CONSENT_SECRET.length<43||
     !env.ACCESS_AUD||env.ACCESS_AUD==="H0_REQUIRED")throw bad("hml_disabled",503);
  // Verify the Access JWT, session, membership and signed consent even after classification.
  const response=await webConsent(request,await database(env),env,callbacks,fetchKeys,true);
  // Chrome may enforce form-action again on the consent redirect.
  const csp=response.headers.get("content-security-policy");
  if(csp)response.headers.set("content-security-policy",csp.replace("form-action 'self'","form-action 'self' "+callbacks[0]));
  return response;
 }catch(e){return failure(e);}
}
export default {fetch(request,env){return handleAuth(request,env,fetch);}};
