// A1 HML: UI F1/F2 e API no MESMO origin, exclusivamente em homologacao.
// NUNCA usar este entrypoint no Worker de producao ou em workers.dev.
// Cloudflare Access All traffic deve proteger tambem os assets em edge.
// O manifest local (nao versionado) exige assets.run_worker_first=true.
import {createA1HmlHandler} from "./a1-candidate.mjs";
import {a1IsHmlReady} from "../../ui/worker/a1-runtime-gate.mjs";

const API=createA1HmlHandler();
const ORIGIN="https://licita-hml.lunaris.dev.br";
const PAGES=new Set(["/identidade","/orgaos","/fornecedores"]);
const ASSET=/^\/assets\/[A-Za-z0-9][A-Za-z0-9._/-]{0,250}$/;
const BLOCK_HEADERS={
 "cache-control":"private, no-store, max-age=0",
 "content-type":"application/json; charset=utf-8",
 "x-content-type-options":"nosniff",
 "x-robots-tag":"noindex, nofollow, noarchive",
 "content-security-policy":"default-src 'none'; frame-ancestors 'none'"
};
const deny=req=>new Response(req.method==="HEAD"?null:'{"error":"hml_not_ready"}',
 {status:503,headers:BLOCK_HEADERS});

export default {
 async fetch(request,env) {
  let url;
  try{url=new URL(request.url);}catch{return deny(request);}
  // Inclui /assets e /identidade: nenhum asset pode responder num host alternativo.
  if(url.origin!==ORIGIN||!a1IsHmlReady(request,env))return deny(request);
  if(url.pathname.startsWith("/api/"))return API(request,env);
  if(request.method!=="GET"&&request.method!=="HEAD")return deny(request);
  if(url.pathname==="/"&&!url.search) {
   return Response.redirect(ORIGIN+"/identidade",302);
  }
  const page=url.pathname.replace(/\/$/,"");
  const isPage=PAGES.has(page);
  const isAsset=ASSET.test(url.pathname);
  if(!isPage&&!isAsset)return deny(request);
  if(!env.ASSETS||typeof env.ASSETS.fetch!=="function")return deny(request);
  // Mesmo com single-page-application, nao devolver index.html para assets
  // ausentes nem publicar rotas futuras por fallback.
  try{
   const response=await env.ASSETS.fetch(request);
   // Cloudflare Static Assets usa ETag + revalidacao condicional (HTTP 304).
   // Response.ok=false para 304, mas 304 NAO e falha: browser reaproveita
   // seu JS/CSS cacheado. Antes este caso virava 503 e quebrava o reload.
   const isConditional=request.headers.has("if-none-match")||
    request.headers.has("if-modified-since");
   if(isAsset&&isConditional&&response?.status===304){
    const headers=new Headers(response.headers);
    headers.set("x-robots-tag","noindex, nofollow, noarchive");
    headers.set("x-content-type-options","nosniff");
    return new Response(null,{status:304,headers});
   }
   if(!response?.ok){
    // Diagnostico sem caminho, query, JWT ou identificadores pessoais:
    // se nao for revalidacao 304, distinguir asset ausente/erro interno.
    if(isAsset)console.warn("A1_HML_STATIC_DIAG","asset_unavailable",
      response?.status===304?"unconditional_304":response?.status??"missing_response");
    return deny(request);
   }
   if(isAsset&&(response.headers.get("content-type")||"").toLowerCase().includes("text/html")){
    console.warn("A1_HML_STATIC_DIAG","asset_html_fallback");
    return deny(request);
   }
   const headers=new Headers(response.headers);
   headers.set("x-robots-tag","noindex, nofollow, noarchive");
   headers.set("x-content-type-options","nosniff");
   if(isPage)headers.set("cache-control","private, no-store, max-age=0");
   return new Response(request.method==="HEAD"?null:response.body,
    {status:response.status,headers});
  }catch{return deny(request);}
 }
};
