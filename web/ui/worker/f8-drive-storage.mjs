// F8: configura Drive por empresa. A autorização de arquivos NÃO é o login Cloudflare Access.
// Nada publica token de renovação ou a chave AES no navegador.
import {authenticateAccess,requireCompanyRole,SecurityError} from "../../src/r7/security.mjs";
import {assertSessionActive} from "../../src/r7/iam.mjs";
import {a2CompanyIsSynthetic} from "./a2-runtime-gate.mjs";
import {DomainError,strictlyObject} from "../../src/r7/domain.mjs";
import {driveConnectionMode,sha256,getConnection,connectionPublic,beginOAuth,
 finishOAuth,chooseFolder,createDriveFolder,accessToken} from "./f8-drive-service.mjs";
const ROUTE=/^\/api\/v1\/companies\/([A-Za-z0-9_-]{1,128})\/storage(?:\/(oauth-start|folder|create-folder|picker-session))?$/;
const CALLBACK="/api/v1/drive/oauth/callback";
const H={"cache-control":"private, no-store, max-age=0","vary":"cf-access-jwt-assertion",
 "x-content-type-options":"nosniff","x-frame-options":"DENY",
 "referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; frame-ancestors 'none'"};
const CODES=new Set(["drive_unconfigured","drive_not_connected","drive_oauth_invalid",
 "drive_oauth_state_invalid","drive_refresh_missing","drive_connection_conflict",
 "drive_folder_not_writable","drive_id_invalid","drive_version_invalid",
 "drive_reconnect_requires_migration","drive_account_switch_denied",
 "drive_account_unavailable","drive_account_invalid","drive_object_unavailable",
 "drive_token_unavailable","drive_token_rejected","drive_token_invalid","drive_reconnect_required",
 "drive_crypto_unavailable","drive_folder_name_invalid","drive_folder_create_failed",
 "drive_folder_creation_uncertain","drive_folder_already_configured",
 "forbidden","invalid_origin","drive_unavailable"]);
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{...H,
 "content-type":"application/json; charset=utf-8"}});}
function error(e){
 if(e instanceof DomainError||e instanceof SecurityError){
  return json({error:CODES.has(e.code)?e.code:"request_rejected"},
   e.status>=400&&e.status<=503?e.status:400);
 }
 return json({error:"drive_unavailable"},503);
}
function postOrigin(req,env){
 if(req.headers.get("origin")!==env.APP_ORIGIN||new URL(req.url).origin!==env.APP_ORIGIN)
  throw new SecurityError("invalid_origin",403);
}
// Google inclui 'iss' (RFC 9207) no redirect OAuth. Validar o emissor
// exatamente, sem permitir callbacks arbitrarios ou parametros inesperados.
export function parseDriveOAuthCallback(url){
 const params=url.searchParams;
 const state=params.get("state"),code=params.get("code");
 if(!state||!code||params.getAll("state").length!==1||
  params.getAll("code").length!==1||
  [...params.keys()].some(k=>!["state","code","scope","authuser","prompt","iss"].includes(k))||
  (params.has("iss")&&(params.getAll("iss").length!==1||
   params.get("iss")!=="https://accounts.google.com")))
  throw new DomainError("drive_oauth_invalid",400);
 return {state,code};
}
async function body(req){
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get("content-type")||""))
  throw new DomainError("invalid_content_type",415);
 const raw=await req.text();
 if(new TextEncoder().encode(raw).length>2048)throw new DomainError("invalid_body",413);
 try{return JSON.parse(raw);}catch{throw new DomainError("invalid_json",400);}
}
export function createDriveStorageHandler({fetchKeys,googleFetch}={}){
 return async(request,env)=>{
  const u=new URL(request.url),match=ROUTE.exec(u.pathname);
  if(!match&&u.pathname!==CALLBACK)return null;
  const isCallback=u.pathname===CALLBACK;
  try{
   const runtime=driveConnectionMode(request,env);
   if(!runtime)throw new DomainError("drive_unconfigured",503);
   if(!["GET","POST"].includes(request.method))
    return json({error:"method_not_allowed"},405);
   const principal=await authenticateAccess(request,env,fetchKeys||fetch);
   await assertSessionActive(env.DB,principal);
   let company=match?.[1],oauth;
   if(isCallback){
    if(request.method!=="GET")return json({error:"method_not_allowed"},405);
    oauth=parseDriveOAuthCallback(u);
    const record=await env.DB.prepare("SELECT empresa_id FROM f8_drive_oauth_pending "+
     "WHERE state_sha256=?").bind(await sha256(oauth.state)).first();
    if(!record)throw new DomainError("drive_oauth_state_invalid",403);
    company=record.empresa_id;
   }else if(u.search)throw new DomainError("invalid_query",400);
   const actor=await requireCompanyRole(env.DB,principal,company,"approve");
   if(runtime==="hml"&&!await a2CompanyIsSynthetic(env.DB,company))
    throw new SecurityError("hml_synthetic_company_required",403);
   if(isCallback){
    await finishOAuth(env.DB,env,oauth.state,oauth.code,
      company,actor.userId,googleFetch||fetch);
    return new Response(null,{status:303,headers:{...H,location:"/configuracoes?drive=connected"}});
   }
   const action=match[2]||"status";
   if(action==="status"&&request.method==="GET")
    return json(connectionPublic(await getConnection(env.DB,company)));
   if(action==="picker-session"&&request.method==="GET"){
    const result=await accessToken(env.DB,env,company,googleFetch||fetch);
    if(!env.DRIVE_PICKER_API_KEY||!/^[0-9]{5,30}$/.test(env.GOOGLE_DRIVE_APP_ID||""))
     throw new DomainError("drive_unconfigured",503);
    return json({accessToken:result.token,expiresIn:result.expiresIn,
     apiKey:env.DRIVE_PICKER_API_KEY,appId:env.GOOGLE_DRIVE_APP_ID});
   }
   if(request.method!=="POST")return json({error:"method_not_allowed"},405);
   postOrigin(request,env);
   if(action==="oauth-start"){
    const data=await body(request);
    strictlyObject(data,new Set());
    return json(await beginOAuth(env.DB,env,company,actor.userId),201);
   }
   if(action==="folder"){
    const data=await body(request);
    strictlyObject(data,new Set(["folderId","expectedVersion"]));
    return json(await chooseFolder(env.DB,env,company,actor.userId,
      data.folderId,data.expectedVersion,googleFetch||fetch));
   }
   if(action==="create-folder"){
    const data=await body(request);
    strictlyObject(data,new Set(["name","expectedVersion"]));
    if(runtime==="hml"&&(typeof data.name!=="string"||!data.name.startsWith("TESTE - ")))
     throw new SecurityError("hml_synthetic_folder_required",403);
    return json(await createDriveFolder(env.DB,env,company,actor.userId,
      data.name,data.expectedVersion,googleFetch||fetch),201);
   }
   return json({error:"method_not_allowed"},405);
  }catch(e){return error(e);}
 };
}
