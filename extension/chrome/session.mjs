import {API_ORIGIN,EXTENSION_ID,READ_ONLY} from "./target.mjs";
import {documentAction} from "./document-actions.mjs";
import {ORIGIN,authorization,callback,tokenResponse,identity,allowedMessage,pncpMessage,pncpId,publicStatus,documentMessage,projectDocuments,comprasMessage,reviewMessage,publicCompra,fail} from "./protocol.mjs";
const KEY="licita.session";
export function createController({chrome,fetchFn=fetch,now=()=>Date.now()}){
 // Isolate private reads by type. Queue at most one additional read. Never
 // buffer a write or a tab-opening gesture for later execution.
 const lanes=new Map();
 let changingSession=false;
 async function schedule(type,run){
  if(changingSession)throw fail("busy");
  if(type==="connect"||type==="disconnect"){
   if(type==="connect"&&lanes.size)throw fail("busy");
   changingSession=true;
   try{
    // Drain already started requests before clearing the token. No new work
    // crosses this boundary and a late 401 cannot erase a new connection.
    await Promise.allSettled([...lanes.values()].map(lane=>lane.tail));
    return await run();
   }finally{changingSession=false;}
  }
  const read=["state","pncp-status","compras-status","documents-list","documents-pending","documents-status"].includes(type);
  const navigation=type.endsWith("-open")||type.endsWith("-documents");
  const key=read?type:navigation?"navigation":"document-write";
  const lane=lanes.get(key)||{count:0,tail:Promise.resolve()};
  if(lane.count>=(read?2:1))throw fail("busy");
  lane.count++;
  lanes.set(key,lane);
  const result=lane.tail.then(run);
  lane.tail=result.catch(()=>{});
  try{return await result;}
  finally{if(--lane.count===0)lanes.delete(key);}
 }
 const storage=chrome.storage.session;
 const ready=storage.setAccessLevel({accessLevel:"TRUSTED_CONTEXTS"});
 const clear=()=>storage.remove(KEY);
 async function read(){
  const s=(await storage.get(KEY))[KEY];
  if(!s||typeof s.token!=="string"||!Number.isFinite(s.expires)||s.expires<=now()){await clear();return null;}
  return s;
 }
 async function api(path,{token,body,method="POST",maxBytes=16384}={}){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
  try{
   const r=await fetchFn(API_ORIGIN+path,{method,credentials:"omit",redirect:"error",cache:"no-store",referrerPolicy:"no-referrer",signal:ctrl.signal,headers:{accept:"application/json",...(token?{authorization:"Bearer "+token}:{}),...(body?{"content-type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
   if(READ_ONLY&&!r.ok&&["/api/v1/extension/pncp/status","/api/v1/extension/pncp/preview","/api/v1/extension/compras/resolve"].includes(path)){
    const code=({403:"forbidden",404:"not_found",502:"source_unavailable",503:"source_unavailable",504:"source_unavailable"})[r.status];
    if(code)throw fail(code);
   }
   if(!r.ok&&r.status!==409)throw fail(r.status===401?"unauthorized":r.status===429?"rate_limited":"unavailable");
   if(r.status===409)maxBytes=1024;
   const reader=r.body?.getReader();if(!reader)throw fail("invalid_response");
   let size=0,parts=[];
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel();throw fail("invalid_response");}parts.push(value);}}finally{reader.releaseLock();}
   const bytes=new Uint8Array(size);let at=0;for(const p of parts){bytes.set(p,at);at+=p.byteLength;}
   const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
   if(r.status===409)throw fail(data?.error==="document_import_busy"?"busy":"reconciliation_required");
   return data;
  }catch(e){
   if(READ_ONLY&&ctrl.signal.aborted)throw fail("timeout");
   throw e;
  }finally{clearTimeout(timer);}
 }
 const me=s=>api("/api/v1/extension/me",{method:"GET",token:s.token});
 async function disconnect(){
  const s=await read();await clear();
  if(!s)return {connected:false,revoked:true};
  try{const v=await api("/api/v1/extension/auth/revoke",{token:s.token});return {connected:false,revoked:v?.revoked===true};}
  catch{return {connected:false,revoked:false};}
 }
 async function connect(companyId){
  if(await read())throw fail("disconnect_first");
  const flow=await authorization(companyId,chrome.identity.getRedirectURL());
  const raw=await chrome.identity.launchWebAuthFlow({url:flow.url,interactive:true});
  const payload=callback(raw,flow);
  const s=tokenResponse(await api("/api/v1/extension/auth/exchange",{body:payload}),now());
  try{
   const actor=identity(await me(s),companyId);
   await storage.set({[KEY]:{...s,companyId}});
   return {connected:true,actor,expires:s.expires};
  }catch(e){await clear();try{await api("/api/v1/extension/auth/revoke",{token:s.token});}catch{}throw e;}
 }
 async function state(){
  const s=await read();if(!s)return {connected:false};
  try{return {connected:true,actor:identity(await me(s),s.companyId),expires:s.expires};}
  catch(e){if(e.code==="unauthorized"){await clear();return {connected:false};}throw e;}
 }
 async function portal(m){
  const s=await read();if(!s)throw fail("unauthorized");
  try{
   if(m.type.startsWith("compras-")){
    const result=publicCompra(await api("/api/v1/extension/compras/resolve",{token:s.token,body:{compraId:m.compraId}}),m.compraId);
    if(m.type==="compras-status"||result.estado==="IDENTIDADE_NAO_CONFIRMADA")return {compra:result};
    if(m.type==="compras-documents"){
     identity(await me(s),s.companyId);
     await chrome.tabs.create({url:chrome.runtime.getURL("documents.html")+"?"+new URLSearchParams({pncpId:result.pncpId})});
    }else{
     const actor=identity(await me(s),s.companyId),u=new URL("/extensao/receber",ORIGIN);
     u.search=new URLSearchParams({companyId:actor.companyId,pncpId:result.pncpId});
     await chrome.tabs.create({url:u.href});
    }
    return {opened:true,compra:result};
   }
   if(m.type==="pncp-documents"){
    identity(await me(s),s.companyId);
    const url=chrome.runtime.getURL("documents.html")+"?"+new URLSearchParams({pncpId:pncpId(m.pncpId)});
    await chrome.tabs.create({url});return {opened:true};
   }
   if(m.type.startsWith("documents-")&&m.type!=="documents-list")
    return await documentAction(m,s,me,api);
   if(m.type==="documents-list"){
    const id=pncpId(m.pncpId);
    const v=await api("/api/v1/extension/pncp/preview",{token:s.token,body:{pncpId:id},maxBytes:2000000});
    return {catalog:projectDocuments(v,id)};
   }
   if(m.type==="pncp-open"){
    const actor=identity(await me(s),s.companyId);
    const u=new URL("/extensao/receber",ORIGIN);
    u.search=new URLSearchParams({companyId:actor.companyId,pncpId:pncpId(m.pncpId)});
    await chrome.tabs.create({url:u.href});
    return {opened:true};
   }
   const ids=[...new Set(m.pncpIds.map(pncpId))];
   const v=await api("/api/v1/extension/pncp/status",{token:s.token,body:{pncpIds:ids}});
   return {items:publicStatus(v,ids)};
  }catch(e){if(e.code==="unauthorized")await clear();throw e;}
 }
 return async function dispatch(m,sender){
  if(READ_ONLY&&(chrome.runtime.id!==EXTENSION_ID||
    (typeof m?.type==="string"&&m.type.startsWith("documents-")&&m.type!=="documents-list")))
   return {ok:false,error:"forbidden"};
  // Public content scripts may request ONLY neutral navigation. No session read,
  // API call, conditional result, or shared busy state on this path.
  if(pncpMessage(m,sender,chrome.runtime.id)||comprasMessage(m,sender,chrome.runtime.id)){
   const q=m.type==="pncp-review"?{pncpId:pncpId(m.pncpId)}:{compraId:m.compraId};
   try{await chrome.tabs.create({url:chrome.runtime.getURL("review.html")+"?"+new URLSearchParams(q)});}catch{}
   return {ok:true};
  }
  const isPortal=reviewMessage(m,sender,chrome.runtime.id)||documentMessage(m,sender,chrome.runtime.id);
  if(!isPortal&&!allowedMessage(m,sender,chrome.runtime.id))return {ok:false,error:"forbidden"};
  try{
   const result=await schedule(m.type,async()=>{
    await ready;
    if(isPortal)return portal(m);
    if(m.type==="connect")return connect(m.companyId);
    return m.type==="disconnect"?disconnect():state();
   });
   return {ok:true,...result};
  }
  catch(e){const code=["timeout","not_found","source_unavailable","busy","invalid_request","invalid_callback","invalid_response","unauthorized","rate_limited","unavailable","reconciliation_required","disconnect_first","forbidden"].includes(e?.code)?e.code:"unavailable";return {ok:false,error:code};}
 };
}
