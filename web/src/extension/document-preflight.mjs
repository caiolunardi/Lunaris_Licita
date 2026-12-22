// Laboratory PNCP selection and bounded PDF reader. No D1/Drive writes.
// Caller must provide a freshly verified server-side PNCP envelope, never browser metadata.
import {parsePncpId} from "./pncp.mjs";
import {identityKey} from "../pncp/endpoints.mjs";
import {SecurityError} from "../r7/security.mjs";
import {retryAfterSeconds,retryDelay} from "../pncp/retry.mjs";
import {codigoParaHttp,isRetryable} from "../pncp/errors.mjs";
const bad=(code="invalid_document_selection",status=400)=>new SecurityError(code,status);
const MAX=8*1024*1024;
const PDF_CAPACITIES=[32*1024,256*1024,2*1024*1024,MAX];
// Formatos que órgãos publicam no PNCP além do PDF. O Licita guarda e devolve o arquivo como
// anexo (octet-stream); nunca abre, descompacta ou executa o conteúdo.
export const ATTACHMENT_MIME=Object.freeze({pdf:"application/pdf",zip:"application/zip",rar:"application/vnd.rar","7z":"application/x-7z-compressed",
 docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
 pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",odt:"application/vnd.oasis.opendocument.text",
 ods:"application/vnd.oasis.opendocument.spreadsheet",doc:"application/msword",xls:"application/vnd.ms-excel",ppt:"application/vnd.ms-powerpoint",
 rtf:"application/rtf",jpg:"image/jpeg",png:"image/png"});
const suffix=title=>/\.([a-z0-9]{2,5})$/i.exec(String(title||"").trim())?.[1].toLowerCase()??null;
export const attachmentMime=name=>ATTACHMENT_MIME[suffix(name)]??null;
/** O título já declara um formato que o Licita não guarda? Sem sufixo conhecido, decide o conteúdo. */
export const refusedTitle=title=>/^(exe|msi|bat|cmd|js|html?|xml|csv|txt|gz|tar|p7s|dwg|mp4|avi)$/.test(suffix(title)??"");
// A assinatura do conteúdo decide a família; o título só escolhe entre formatos da mesma família.
function attachmentFormat(bytes,title){
 const head=Array.from(bytes.subarray(0,8),b=>b.toString(16).padStart(2,"0")).join(""),hint=suffix(title);
 if(head.startsWith("255044462d"))return "pdf";
 if(head.startsWith("504b0304"))return ["docx","xlsx","pptx","odt","ods"].includes(hint)?hint:"zip";
 if(head==="d0cf11e0a1b11ae1")return ["doc","xls","ppt"].includes(hint)?hint:null;
 if(head.startsWith("526172211a07"))return "rar";
 if(head.startsWith("377abcaf271c"))return "7z";
 if(head.startsWith("7b5c727466"))return "rtf";
 if(head.startsWith("ffd8ff"))return "jpg";
 if(head==="89504e470d0a1a0a")return "png";
 return null;
}
/** Nome legível a partir do título público: sem barras, controles ou extensão enganosa. */
export function attachmentName(title,n,format){
 let base=String(title||"").normalize("NFC").replace(/[\p{Cc}\p{Cf}\\/:*?"<>|]+/gu,"-").replace(/\s+/g," ").trim();
 if(attachmentMime(base))base=base.replace(/\.[a-z0-9]{2,5}$/i,"").trim();
 base=Array.from(base).slice(0,110).join("").replace(/[. ]+$/,"")||"Anexo";
 return String(n).padStart(2,"0")+" - "+base+"."+format;
}
export function prepareSelectedDocuments(envelope,input){
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).sort().join(",")!=="pncpId,sequenciais")throw bad();
 const id=parsePncpId(input.pncpId),ids=input.sequenciais;
 if(!Array.isArray(ids)||ids.length<1||ids.length>20||new Set(ids).size!==ids.length||ids.some(n=>!Number.isSafeInteger(n)||n<1))throw bad();
 if(!envelope||envelope.importacaoDisponivel!==false||envelope.cobertura?.arquivos!=="completa")throw bad("document_catalog_unconfirmed",409);
 let official;try{official=parsePncpId(envelope.contratacao?.identidade?.numeroControlePncp);}catch{throw bad("document_catalog_unconfirmed",409);}
 if(identityKey(id)!==identityKey(official))throw bad("document_catalog_unconfirmed",409);
 const docs=envelope.contratacao.documentos;
 if(!Array.isArray(docs)||docs.length>500)throw bad("document_catalog_unconfirmed",409);
 const prefix="/pncp-api/v1/orgaos/"+id.cnpj+"/compras/"+id.ano+"/"+id.sequencial+"/arquivos/";
 const alternate="/api/pncp/v1/orgaos/"+id.cnpj+"/compras/"+id.ano+"/"+id.sequencial+"/arquivos/";
 return ids.map(n=>{
  const found=docs.filter(d=>d?.sequencialDocumento===n);
  if(found.length!==1||found[0].ativo!==true)throw bad("document_selection_stale",409);
  let u;try{u=new URL(found[0].urlOficial);}catch{throw bad("document_source_unconfirmed",409);}
  if(u.origin!=="https://pncp.gov.br"||u.username||u.password||u.search||u.hash||![prefix+n,alternate+n].includes(u.pathname))throw bad("document_source_unconfirmed",409);
  return Object.freeze({identity:identityKey(id),sequencial:n,url:"https://pncp.gov.br"+u.pathname,title:typeof found[0].titulo==="string"?found[0].titulo:null});
 });
}
// Fetch only an already prepared entry, independently revalidate exact identity/path.
export async function readSelectedPdf(entry,{fetchFn=fetch,signal,deadline=Infinity,now=Date.now,
 sleep=waitFor,random=Math.random,attachments=false}={}){
 const stop=Math.min(now()+45000,deadline-20000);
 let last;
 for(let attempt=1;attempt<=3;attempt++){
  if(signal?.aborted||stop-now()<15000)throw last??bad("document_source_unavailable",503);
  try{return await readOnce(entry,fetchFn,signal,now,attachments);}
  catch(e){
   last=e;
   if(!e.retryDocument||attempt===3||signal?.aborted)throw e;
   const sec=e.retryAfterSec;
   if(sec!=null&&sec>10)throw e;
   const delay=retryDelay(attempt,sec,{bases:[2000,6000],maxRetryAfterMs:10000,random});
   if(stop-now()-delay<15000)throw e;
   await sleep(delay,signal);
  }
 }
 throw last;
}
function waitFor(ms,signal){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(bad("document_source_unavailable",503));return;}
  const abort=()=>{clearTimeout(timer);signal?.removeEventListener("abort",abort);reject(bad("document_source_unavailable",503));};
  const timer=setTimeout(()=>{signal?.removeEventListener("abort",abort);resolve();},ms);
  signal?.addEventListener("abort",abort,{once:true});
 });
}
const transient=(code="document_source_unavailable",status=503,sec=null)=>Object.assign(bad(code,status),{retryDocument:true,retryAfterSec:sec});
async function readOnce(entry,fetchFn,signal,now,attachments){
 const m=/^pncp:(\d{14}):(\d{4}):(\d{1,8})$/.exec(entry?.identity||"");
 const n=entry?.sequencial;
 if(!m||!Number.isSafeInteger(n)||n<1||Number(m[2])<2000||Number(m[2])>2100||Number(m[3])<1)throw bad();
 const tail="/orgaos/"+m[1]+"/compras/"+m[2]+"/"+Number(m[3])+"/arquivos/"+n;
 if(!["https://pncp.gov.br/pncp-api/v1"+tail,"https://pncp.gov.br/api/pncp/v1"+tail].includes(entry.url))throw bad("document_source_unconfirmed",409);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 const abort=()=>controller.abort();
 signal?.addEventListener("abort",abort,{once:true});if(signal?.aborted)abort();
 let reader,response;
 try{
  const r=response=await fetchFn(entry.url,{method:"GET",redirect:"manual",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",signal:controller.signal,headers:{accept:"application/pdf"}});
  if(r.redirected||r.status!==200){
   if(!r.redirected&&[429,502,503,504].includes(r.status)&&isRetryable(codigoParaHttp(r.status),r.status)){
    const rawRetry=r.headers.get("retry-after");
    const sec=retryAfterSeconds(rawRetry,now);
    if(r.status!==429||sec!==null)throw transient("document_source_unavailable",503,sec===null?null:Math.max(1,sec));
   }
   throw bad("document_source_unavailable",503);
  }
  const mime=(r.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
  if(attachments?!mime||/^(text\/|application\/(json|xml|xhtml))/.test(mime):!["application/pdf","application/octet-stream"].includes(mime))throw bad("document_format_not_supported",415);
  const raw=r.headers.get("content-length");
  if(raw!==null&&(!/^\d+$/.test(raw)||Number(raw)<5||Number(raw)>MAX))throw bad("document_size_not_supported",413);
  reader=r.body?.getReader();if(!reader)throw bad("document_source_unavailable",503);
  // Content-Length is a bound, never proof. With no length, allocate only
  // on demand. The four capacity tiers cap reallocation even for tiny chunks.
  const declared=raw===null?null:Number(raw);
  let buffer=new Uint8Array(declared??0),size=0;
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   if(!(value instanceof Uint8Array)||value.byteLength>MAX-size)throw bad("document_size_not_supported",413);
   const end=size+value.byteLength;
   if(declared!==null&&end>declared)throw bad("document_integrity_unconfirmed",409);
   if(end>buffer.length){
    const capacity=PDF_CAPACITIES.find(limit=>limit>=end);
    const next=new Uint8Array(capacity);
    next.set(buffer.subarray(0,size));
    buffer=next;
   }
   buffer.set(value,size);
   size=end;
  }
  if(size<5||(declared!==null&&declared!==size))throw transient("document_integrity_unconfirmed",409);
  const format=attachments?attachmentFormat(buffer.subarray(0,size),entry.title):"pdf";
  if(!format)throw bad("document_format_not_supported",415);
  if(format==="pdf"&&new TextDecoder().decode(buffer.subarray(0,5))!=="%PDF-")throw mime==="application/octet-stream"?bad("document_format_not_supported",415):bad("document_integrity_unconfirmed",409);
  // C1A candidate: EOF enforcement requires the 30-PDF external acceptance gate.
  // Com o tamanho declarado e conferido, a transferência está completa: PDF assinado ou com
  // dados após o marcador continua válido. Sem tamanho declarado, o marcador é a única evidência.
  if(format==="pdf"&&!(attachments&&declared!==null)&&!new TextDecoder().decode(buffer.subarray(Math.max(0,size-1024),size)).includes("%%EOF"))throw transient("document_integrity_unconfirmed",409);
  const bytes=buffer.subarray(0,size),digest=new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
  return {bytes,size,mime:ATTACHMENT_MIME[format],sha256:Array.from(digest,x=>x.toString(16).padStart(2,"0")).join(""),name:attachments?attachmentName(entry.title,n,format):"PNCP-"+m[1]+"-"+m[2]+"-"+Number(m[3])+"-anexo-"+n+".pdf"};
 }catch(e){controller.abort();try{if(reader)await reader.cancel();else await response?.body?.cancel();}catch{}
  if(e instanceof SecurityError)throw e;
  throw transient();
 }finally{clearTimeout(timer);signal?.removeEventListener("abort",abort);reader?.releaseLock();}
}
