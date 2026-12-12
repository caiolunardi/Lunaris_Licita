import {boundary,callbacks,database,failure,HML_API} from "./shared.mjs";
import {exchangeCode,authenticateExtension,revokeExtension} from "../src/extension/auth.mjs";
import {sha256} from "../src/extension/crypto.mjs";
import {limitExtension} from "../src/extension/consent.mjs";
import {statusPncp,previewPncp} from "../src/extension/pncp.mjs";
import {resolveCompra} from "../src/extension/compras.mjs";
import {bad,json,bearer,body} from "../src/extension/http.mjs";

const root="/api/v1/extension/";
const reads=new Map([
 ["pncp/status",["pncp:status",60]],
 ["pncp/preview",["pncp:preview",12]],
 ["compras/resolve",["pncp:status",20]]
]);
function clientIp(headers){
 const ip=headers.get("cf-connecting-ip")||"";
 if(!headers.has("cf-worker")){
  if(/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip)&&ip.split(".").every(x=>Number(x)<=255&&String(Number(x))===x))return ip;
  if(ip.includes(":")&&/^[0-9a-f:.]{2,45}$/i.test(ip)){
   try{return new URL("https://["+ip+"]/").hostname;}catch{}
  }
 }
 throw bad("client_ip_unavailable",403);
}
export async function limitExchange(request,env){
 // Before body parsing or any D1 access. Never trust X-Forwarded-For.
 const key=await sha256("hml-exchange:"+clientIp(request.headers));
 const result=await env.EXCHANGE_LIMIT.limit({key});
 if(result?.success===false)throw bad("extension_rate_limited",429);
 if(result?.success!==true)throw bad("limit_unavailable",503);
}
function publicReader(origin,send){
 return async(raw,options)=>{
  const u=new URL(raw);
  if(u.origin!==origin||u.username||u.password||u.hash||options.method!=="GET"||
     options.redirect!=="manual")throw bad("source_unavailable",503);
  const response=await send(u.href,{method:"GET",redirect:"manual",credentials:"omit",
   headers:{accept:"application/json"},signal:options.signal});
  if(response.redirected||(response.status>=300&&response.status<400))throw bad("source_unavailable",503);
  return response;
 };
}

export async function handleApi(request,env,send){
 try{
  const path=boundary(request,env,HML_API);
  if(!path.startsWith(root))throw bad("unknown_route",404);
  const route=path.slice(root.length);
  if(route==="auth/exchange"){
   await limitExchange(request,env);
   const input=await body(request,"application/json");
   const grant=await exchangeCode(await database(env),input,callbacks);
   if(grant.scopes.includes("pncp:import"))throw bad("forbidden",403);
   return json(grant);
  }
  // Explicit H1/H2 subset, independent of the wider H3/H4 classifier.
  if(!reads.has(route)&&route!=="me"&&route!=="auth/revoke")throw bad("unknown_route",404);
  const [scope,budget]=reads.get(route)||["extension:identify"];
  const token=bearer(request),db=await database(env);
  const authorize=()=>authenticateExtension(db,token,scope,callbacks);
  const actor=await authorize();
  if(route==="me")return json({userId:actor.userId,companyId:actor.companyId,role:actor.role});
  if(route==="auth/revoke")return json(await revokeExtension(db,token));
  const compras=route==="compras/resolve";
  await limitExtension(db,compras?"compras:resolve":scope,[actor.userId,actor.companyId],budget);
  const input=await body(request,"application/json",8192);
  const pncpFetch=publicReader("https://pncp.gov.br",send);
  const comprasFetch=publicReader("https://dadosabertos.compras.gov.br",send);
  let result;
  if(compras)result=await resolveCompra(db,actor,input,{comprasFetch,pncpFetch});
  else if(route==="pncp/status")result=await statusPncp(db,actor,input);
  else result={...await previewPncp(input,{pncpFetch}),documentImportAvailable:false};
  await authorize();
  return json(result);
 }catch(e){return failure(e);}
}
export default {fetch(request,env){return handleApi(request,env,fetch);}};
