// R157 — Worker PRODUTIVO (web/ui/worker/index.mjs) em Miniflare LOCAL com Google Drive SIMULADO.
// Nenhuma rede: todo fetch de saida do Worker passa por `outboundService` (Google OAuth/Drive e JWKS
// Access sinteticos). Usado pelo teste F8 Drive (dados sinteticos) e pelo ensaio F8 do migrador
// (copia descartavel do backup). Nunca contata Cloudflare nem Google.
import {Miniflare} from "miniflare";
import {webcrypto,randomBytes,createHash} from "node:crypto";
import {ISSUER,AUDIENCE} from "./local-d1.mjs";

export const PROD_ORIGIN="https://licita.lunaris.dev.br";
export const LOCAL_REFRESH="refresh-local-sintetico-r157";
const b64u=b=>Buffer.from(b).toString("base64url");
export const sha256hex=b=>createHash("sha256").update(b).digest("hex");
export function localKey(){return b64u(randomBytes(32));}
// Mesmo formato de seal() do Worker (AES-GCM, AAD = contexto), com chave LOCAL.
export async function sealLocal(keyB64u,value,context){
 const key=await webcrypto.subtle.importKey("raw",Buffer.from(keyB64u,"base64url"),"AES-GCM",false,["encrypt"]);
 const iv=randomBytes(12);
 const ct=await webcrypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode(context)},key,
  new TextEncoder().encode(value));
 return {ciphertext:b64u(new Uint8Array(ct)),iv:b64u(iv)};
}
// Google Drive simulado: arquivos por id, falhas/adulteracoes controladas e registro de toda chamada.
export function fakeGoogle({jwks,files=new Map()}){
 const log=[],fail=new Set(),tamper=new Set();let seq=0;const pending=new Map();
 const json=(d,s=200,h={})=>new Response(JSON.stringify(d),{status:s,headers:{"content-type":"application/json",...h}});
 async function handler(request){
  const u=new URL(request.url);
  log.push({method:request.method,host:u.host,path:u.pathname,query:u.search});
  if(u.host===new URL(ISSUER).host&&u.pathname==="/cdn-cgi/access/certs")return new Response(jwks,{headers:{"content-type":"application/json"}});
  if(/\/permissions/.test(u.pathname))return json({error:"proibido_no_ensaio"},403);
  if(u.host==="oauth2.googleapis.com"&&u.pathname==="/token"&&request.method==="POST"){
   const body=new URLSearchParams(await request.text());
   if(body.get("grant_type")!=="refresh_token"||body.get("refresh_token")!==LOCAL_REFRESH)return json({error:"invalid_grant"},400);
   return json({access_token:"at-local",expires_in:3600});
  }
  if(request.headers.get("authorization")!=="Bearer at-local"&&u.host==="www.googleapis.com"&&request.method!=="PUT")
   return json({error:"unauthorized"},401);
  if(u.host==="www.googleapis.com"&&u.pathname==="/upload/drive/v3/files"&&request.method==="POST"){
   const id="local-up-"+(++seq)+"-"+randomBytes(4).toString("hex");pending.set(id,true);
   return new Response(null,{status:200,headers:{location:"https://www.googleapis.com/upload/drive/v3/files?upload_id="+id}});
  }
  if(u.host==="www.googleapis.com"&&u.pathname==="/upload/drive/v3/files"&&request.method==="PUT"){
   const id=u.searchParams.get("upload_id");if(!pending.delete(id))return json({error:"no_session"},404);
   const bytes=new Uint8Array(await request.arrayBuffer());files.set(id,bytes);
   return json({id,name:"x",size:String(bytes.byteLength),mimeType:request.headers.get("content-type")});
  }
  const m=/^\/drive\/v3\/files\/([A-Za-z0-9_-]+)$/.exec(u.pathname);
  if(u.host==="www.googleapis.com"&&m&&request.method==="GET"){
   const id=m[1];
   if(fail.has(id))return json({error:"backendError"},503);
   const b=files.get(id);if(!b)return json({error:"notFound"},404);
   if(u.searchParams.get("alt")==="media"){
    const out=tamper.has(id)?Uint8Array.from(b,(x,i)=>i===b.length-1?x^1:x):b;
    return new Response(out,{status:200,headers:{"content-type":"application/octet-stream","content-length":String(out.byteLength)}});
   }
   return json({id,name:"x",mimeType:"application/pdf",size:String(b.byteLength)});
  }
  return json({error:"rota_nao_simulada"},404);
 }
 return {handler,log,files,fail,tamper};
}
export function prodBindings({key,extra={}}){
 return {APP_ORIGIN:PROD_ORIGIN,ACCESS_TEAM_DOMAIN:ISSUER,ACCESS_AUD:AUDIENCE,
  LICITA_PROD_F1F2_ENABLED:"f1_f2_live",LICITA_PROD_F3F7_ENABLED:"f3_f7_live",LICITA_PROD_F9_ENABLED:"f9_tools_live",
  LICITA_PROD_ACCOUNT_MANAGEMENT_ENABLED:"accounts_v1",LICITA_PROD_INCOME_ENABLED:"finance_income_v1",
  LICITA_DRIVE_CONNECT_ENABLED:"f8_drive_connect_v1",LICITA_PROD_F8_DRIVE_ENABLED:"f8_drive_live",
  GOOGLE_DRIVE_CLIENT_ID:"local-client-id",GOOGLE_DRIVE_CLIENT_SECRET:"local-client-secret",
  GOOGLE_DRIVE_APP_ID:"000000000000",DRIVE_PICKER_API_KEY:"local-sem-valor",DRIVE_TOKEN_ENCRYPTION_KEY:key,...extra};
}
export async function openProdLocal({persist,key,google,extra={},dbId="00000000-0000-4000-8000-0000000f8a57"}){
 const mf=new Miniflare({scriptPath:"web/ui/worker/index.mjs",modules:true,
  modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],compatibilityDate:"2026-07-30",cf:false,
  d1Databases:{DB:dbId},...(persist?{d1Persist:persist}:{}),
  bindings:Object.fromEntries(Object.entries(prodBindings({key,extra})).filter(([,v])=>v!==undefined)),
  outboundService:google.handler});
 await mf.ready;
 return {mf,db:await mf.getD1Database("DB"),dispatch:(p,init)=>mf.dispatchFetch(PROD_ORIGIN+p,init),dispose:()=>mf.dispose()};
}
