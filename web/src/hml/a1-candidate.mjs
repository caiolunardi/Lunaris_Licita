// HML E5 A1: candidato não publicado; o entrypoint HML ativo continua 503.
import {createF1Handler} from "../../ui/worker/f1-identity.mjs";
import {createF2Handler} from "../../ui/worker/f2-cadastros.mjs";
import {a1IsHmlReady} from "../../ui/worker/a1-runtime-gate.mjs";
import {authenticateAccess,SecurityError} from "../r7/security.mjs";
import {assertSessionActive} from "../r7/iam.mjs";
const HEADERS=Object.freeze({"cache-control":"private, no-store, max-age=0",
 "content-type":"application/json; charset=utf-8","x-content-type-options":"nosniff",
 "x-frame-options":"DENY","referrer-policy":"no-referrer",
 "x-robots-tag":"noindex, nofollow, noarchive",
 "content-security-policy":"default-src 'none'; frame-ancestors 'none'"});
const ROUTES=[
 /^\/api\/v1\/me$/, /^\/api\/v1\/companies$/, /^\/api\/v1\/session\/logout$/,
 /^\/api\/v1\/a1\/bootstrap-identity$/,
 /^\/api\/v1\/companies\/[A-Za-z0-9_-]{1,128}\/context$/,
 /^\/api\/v1\/companies\/[A-Za-z0-9_-]{1,128}\/(?:orgaos|fornecedores)(?:\/[A-Za-z0-9_-]{1,128})?$/
];
const blocked=req=>new Response(req.method==="HEAD"?null:'{"error":"hml_not_ready"}',
 {status:503,headers:HEADERS});
export function createA1HmlHandler({fetchKeys}={}){
 const f1=createF1Handler({fetchKeys}),f2=createF2Handler({fetchKeys});
 return async function handle(request,env){
  let url;try{url=new URL(request.url);}catch{return blocked(request);}
  if(!ROUTES.some(re=>re.test(url.pathname))||!a1IsHmlReady(request,env))
   return blocked(request);
  // Leitura da propria identidade verificada (sem senha/JWT/e-mail) ANTES do
  // primeiro cadastro de usuario. Nunca cria ADMIN ou dados no D1.
  if(url.pathname==="/api/v1/a1/bootstrap-identity"){
   if(url.search||!["GET","HEAD"].includes(request.method.toUpperCase()))
    return blocked(request);
   let stage="jwt";
   try{
    const principal=await authenticateAccess(request,env,fetchKeys||fetch);
    stage="session_revocation";
    await assertSessionActive(env.DB,principal);
    stage="ok";
    const payload=JSON.stringify({verified:true,issuer:principal.issuer,
      subject:principal.subject,expiresAt:principal.expiresAt,
      purpose:"a1_hml_bootstrap_only"});
    return new Response(request.method==="HEAD"?null:payload,{status:200,headers:HEADERS});
   }catch(error){
    // Logs HML apenas por etapa e codigo de erro predefinido.
    // Nunca registrar JWT, claims, request, URLs, valores env ou stack.
    const code=error instanceof SecurityError?
      (["access_not_configured","access_token_required","access_keys_unavailable",
        "access_keys_invalid","invalid_token","invalid_session","session_revoked"]
       .includes(error.code)?error.code:"security_denied"):"unexpected_error";
    console.warn("A1_HML_AUTH_DIAG",stage,code);
    const status=error instanceof SecurityError?error.status:503;
    return new Response(request.method==="HEAD"?null:JSON.stringify({
      error:status===401?"invalid_token":status===503?"identity_unavailable":"forbidden"
    }),{status,headers:HEADERS});
   }
  }
  return await f2(request,env)??await f1(request,env);
 };
}
export default {fetch:createA1HmlHandler()};
