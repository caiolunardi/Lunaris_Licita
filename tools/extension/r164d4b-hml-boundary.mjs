// R164D.4B: executable PROPOSAL for two isolated HML surfaces.
// NOT a Worker, NOT authorization, NOT a deployable configuration.
// Passing this classifier never grants access. JWT/PKCE/Bearer/ACL validation
// by the reviewed handlers remains mandatory. The current local runtime is unchanged.
export const HML_AUTH="https://licita-ext-auth-hml.lunaris.dev.br";
export const HML_API="https://licita-ext-api-hml.lunaris.dev.br";
const WEB=new Map([
 ["/extensao/autorizar",new Set(["GET","POST"])],
 ["/extensao/receber",new Set(["GET"])],
 ["/extensao/conectados",new Set(["GET"])],
 ["/extensao/revogar",new Set(["POST"])]
]);
const API=new Map([
 ["/api/v1/extension/auth/exchange",["POST","PKCE"]],
 ["/api/v1/extension/me",["GET","BEARER"]],
 ["/api/v1/extension/auth/revoke",["POST","BEARER"]],
 ["/api/v1/extension/pncp/status",["POST","BEARER"]],
 ["/api/v1/extension/pncp/preview",["POST","BEARER"]],
 ["/api/v1/extension/pncp/documents-import",["POST","BEARER"]],
 ["/api/v1/extension/pncp/documents-reconcile",["POST","BEARER"]],
 ["/api/v1/extension/pncp/documents-status",["POST","BEARER"]],
 ["/api/v1/extension/pncp/documents-pending",["POST","BEARER"]],
 ["/api/v1/extension/pncp/documents-abandon",["POST","BEARER"]],
 ["/api/v1/extension/compras/resolve",["POST","BEARER"]]
]);
const fail=(reason,status)=>Object.freeze({eligible:false,reason,status});
const next=(gate)=>Object.freeze({eligible:true,gate});
export function classifyHmlRequest(request,extensionId){
 if(typeof extensionId!=="string"||!/^[a-p]{32}$/.test(extensionId))return fail("invalid_configuration",503);
 let url;try{url=new URL(request.url);}catch{return fail("invalid_url",400);}
 if(url.username||url.password||url.hash)return fail("invalid_url",400);
 if(![HML_AUTH,HML_API].includes(url.origin))return fail("unknown_origin",404);
 // Exact canonical paths only. Upstream normalization of raw paths must
 // also be verified against the real proxy in the HML acceptance run.
 const path=url.pathname,method=request.method,h=request.headers;
 if(url.origin===HML_AUTH){
  if(!WEB.has(path))return fail("unknown_route",404);
  if(!WEB.get(path).has(method))return fail("method_not_allowed",405);
  if(h.has("authorization")||h.has("cf-access-client-id")||h.has("cf-access-client-secret"))return fail("wrong_credential_surface",401);
  if(method==="POST"&&(url.search||h.get("origin")!==HML_AUTH))return fail("invalid_web_origin",403);
  if(!h.get("cf-access-jwt-assertion"))return fail("access_required",401);
  return next("VERIFY_ACCESS_JWT_AND_ROUTE_CONTRACT");
 }
 // No cookies, no Access JWT fallback, no shared service token in a client.
 if(url.search||h.has("cookie")||h.has("cf-access-jwt-assertion")||h.has("cf-access-client-id")||h.has("cf-access-client-secret"))return fail("wrong_credential_surface",401);
 if(!API.has(path))return fail("unknown_route",404);
 const [expected,gate]=API.get(path);
 if(method!==expected)return fail("method_not_allowed",405);
 const origin=h.get("origin");
 if(origin!==null&&origin!=="chrome-extension://"+extensionId)return fail("invalid_client_origin",403);
 // Origin and token syntax are not authentication. Extension HTTP requests
 // may omit Origin; a copied Origin can never substitute for PKCE/Bearer.
 if(gate==="PKCE"){
  if(h.has("authorization"))return fail("unexpected_authorization",401);
  if((h.get("content-type")||"").split(";")[0]!=="application/json")return fail("invalid_content_type",415);
  return next("VERIFY_ONE_TIME_CODE_PKCE_AND_RATE_LIMIT");
 }
 if(!/^Bearer [A-Za-z0-9_-]{43}$/.test(h.get("authorization")||""))return fail("bearer_required",401);
 if(method==="POST"&&path!=="/api/v1/extension/auth/revoke"&&(h.get("content-type")||"").split(";")[0]!=="application/json")return fail("invalid_content_type",415);
 return next("VERIFY_BEARER_SCOPE_SESSION_TENANT_ACL");
}
