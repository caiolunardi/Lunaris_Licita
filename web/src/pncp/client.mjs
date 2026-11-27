// R160 — cliente HTTP do PNCP para o Workers Runtime (adaptado do Lunaris Órbita).
// Somente GET em URL oficial validada; redirect nunca seguido; leitura em streaming com teto de
// bytes (não carrega corpo gigante na memória); timeout; retry só para erro transitório, com
// backoff exponencial + jitter e respeito a Retry-After; concorrência limitada; deduplicação de
// chamadas idênticas em voo; orçamento de chamadas por execução; cache opcional injetado.
// Não contorna bloqueio da fonte: 401/403 não são repetidos e 429 respeita o tempo pedido.
import {assertOfficialUrl} from "./endpoints.mjs";
import {PncpError,codigoParaHttp} from "./errors.mjs";
export const PNCP_LIMITS=Object.freeze({timeoutMs:15_000,maxBytes:2_000_000,maxAttempts:3,
 maxConcurrency:2,maxRetryAfterMs:30_000,callBudget:40});
const USER_AGENT="LunarisLicita/1.0 (consulta publica PNCP)";
export function createPncpClient({fetchFn=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms)),now=()=>Date.now(),
 random=Math.random,cache=null,limits={},log=()=>{}}={}){
 const L={...PNCP_LIMITS,...limits};
 let active=0,calls=0;const queue=[],inflight=new Map(),logs=[];
 const acquire=()=>active<L.maxConcurrency?(active++,Promise.resolve()):new Promise(r=>queue.push(()=>{active++;r();}));
 const release=()=>{active--;const n=queue.shift();if(n)n();};
 const record=e=>{const x={...e,mensagem:String(e.mensagem||"").slice(0,240)};logs.push(x);log(x);};
 function backoff(attempt,retryAfterSec){
  if(retryAfterSec!=null&&Number.isFinite(retryAfterSec)&&retryAfterSec>=0)return Math.min(retryAfterSec*1000,L.maxRetryAfterMs);
  return Math.min(1000*2**(attempt-1),8000)+Math.floor(random()*200);
 }
 function retryAfter(h){
  if(!h)return null;const n=Number(h);if(Number.isFinite(n)&&n>=0)return n;
  const t=Date.parse(h);return Number.isNaN(t)?null:Math.max(0,Math.ceil((t-now())/1000));
 }
 async function readCapped(res){
  const declared=Number(res.headers.get("content-length"));
  if(Number.isFinite(declared)&&declared>L.maxBytes)
   throw new PncpError({codigo:"resposta_muito_grande",mensagemTecnica:"Content-Length acima do limite",httpStatus:res.status});
  if(!res.body){const b=new Uint8Array(await res.arrayBuffer());if(b.byteLength>L.maxBytes)
   throw new PncpError({codigo:"resposta_muito_grande",mensagemTecnica:"Resposta acima do limite",httpStatus:res.status});return b;}
  const reader=res.body.getReader(),parts=[];let total=0;
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;
   if(total>L.maxBytes){try{await reader.cancel();}catch{/* já encerrado */}
    throw new PncpError({codigo:"resposta_muito_grande",mensagemTecnica:"Resposta acima do limite",httpStatus:res.status});}
   parts.push(value);}
  const out=new Uint8Array(total);let o=0;for(const p of parts){out.set(p,o);o+=p.byteLength;}
  return out;
 }
 async function once(url,endpoint,{search,signal}){
  if(calls>=L.callBudget)throw new PncpError({codigo:"orcamento_esgotado",mensagemTecnica:"Orçamento de chamadas PNCP esgotado"});
  calls++;
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),L.timeoutMs);
  const onAbort=()=>ctrl.abort();signal?.addEventListener?.("abort",onAbort,{once:true});
  const started=now();
  try{
   let res;
   try{res=await fetchFn(url,{method:"GET",redirect:"manual",signal:ctrl.signal,
    headers:{accept:"application/json","user-agent":USER_AGENT}});}
   catch(e){throw new PncpError({codigo:ctrl.signal.aborted?"timeout":"fonte_indisponivel",
    mensagemTecnica:ctrl.signal.aborted?"Tempo esgotado na consulta PNCP":"Falha de rede ao consultar PNCP",cause:e});}
   if(res.status>=300&&res.status<400){
    const loc=res.headers.get("location");
    if(loc){try{assertOfficialUrl(new URL(loc,url).toString(),{search});}
     catch{throw new PncpError({codigo:"ssrf_bloqueado",mensagemTecnica:"Redirect para destino não oficial bloqueado",httpStatus:res.status});}}
    throw new PncpError({codigo:"fonte_indisponivel",mensagemTecnica:"Redirect inesperado (não seguido)",httpStatus:res.status});
   }
   let bytes;
   try{bytes=await readCapped(res);}
   catch(e){if(e instanceof PncpError)throw e;
    throw new PncpError({codigo:ctrl.signal.aborted?"timeout":"fonte_indisponivel",mensagemTecnica:"Falha ao ler a resposta PNCP",cause:e});}
   if(!res.ok){
    const codigo=codigoParaHttp(res.status);
    throw new PncpError({codigo,mensagemTecnica:"HTTP "+res.status+" em "+endpoint,httpStatus:res.status,
     caminhoFonte:endpoint,retryAfterSec:res.status===429?retryAfter(res.headers.get("retry-after")):null});
   }
   const type=res.headers.get("content-type");
   // 204/corpo vazio: lista vazia legítima em alguns endpoints de itens/arquivos.
   if(res.status===204||bytes.byteLength===0)return {status:res.status,json:null,rawText:"",bytes:0,ms:now()-started};
   if(type&&!/application\/json/i.test(type))
    throw new PncpError({codigo:"payload_invalido",mensagemTecnica:"Content-Type não JSON: "+type.slice(0,60),httpStatus:res.status});
   const rawText=new TextDecoder("utf-8",{fatal:false}).decode(bytes);
   let json;try{json=JSON.parse(rawText);}
   catch(e){throw new PncpError({codigo:"payload_invalido",mensagemTecnica:"JSON inválido na resposta PNCP",httpStatus:res.status,cause:e});}
   return {status:res.status,json,rawText,bytes:bytes.byteLength,ms:now()-started};
  }finally{clearTimeout(timer);signal?.removeEventListener?.("abort",onAbort);}
 }
 async function withRetry(url,endpoint,opts){
  let last=null;
  for(let attempt=1;attempt<=L.maxAttempts;attempt++){
   const t0=now();
   try{const r=await once(url,endpoint,opts);
    record({endpoint,httpStatus:r.status,ms:r.ms,tentativa:attempt,codigo:null,mensagem:"ok"});
    return {...r,tentativas:attempt};}
   catch(e){
    const err=e instanceof PncpError?e:new PncpError({codigo:"fonte_indisponivel",mensagemTecnica:"Falha inesperada",cause:e});
    record({endpoint,httpStatus:err.httpStatus,ms:now()-t0,tentativa:attempt,codigo:err.codigo,mensagem:err.message});
    last=err;
    if(!err.retryable||attempt>=L.maxAttempts||err.codigo==="orcamento_esgotado")throw err;
    if(err.retryAfterSec!=null&&err.retryAfterSec*1000>L.maxRetryAfterMs)throw err;
    await sleep(backoff(attempt,err.retryAfterSec));
   }
  }
  throw last;
 }
 async function getJson({url,endpoint,search=false,ttlMs=0,bypassCache=false,signal}){
  const u=assertOfficialUrl(url,{search}).toString();
  if(cache&&ttlMs>0&&!bypassCache){
   const hit=await cache.get(u);
   if(hit)return {status:200,json:hit.json,rawText:hit.rawText,fromCache:true,tentativas:0,url:u,endpoint};
  }
  if(inflight.has(u))return inflight.get(u);
  const p=(async()=>{
   await acquire();
   try{
    const r=await withRetry(u,endpoint,{search,signal});
    if(cache&&ttlMs>0&&r.json!==null)await cache.put(u,{json:r.json,rawText:r.rawText,endpoint},ttlMs).catch(()=>{});
    return {...r,fromCache:false,url:u,endpoint};
   }finally{release();}
  })();
  inflight.set(u,p);
  try{return await p;}finally{inflight.delete(u);}
 }
 return {getJson,get calls(){return calls;},logs};
}
