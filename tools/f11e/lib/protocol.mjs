// F11E — cliente do protocolo F11B/F11D ja existente no Worker:
// PREVIEW -> BEGIN -> NEXT* -> FINISH -> (F11D anexos) -> RELEASE.
// Usado pelo migrador local (dispatchFetch Miniflare) e pelo promotor.
// Nao gera SQL: o servidor recalcula o plano a partir do snapshot em cada chamada.
export const F11_BATCH=16;
const RETRYABLE=/check_progress|checkpoint_changed/;

export function createApi({dispatch,origin,company,auth}){
 if(typeof dispatch!=="function")throw Error("F11E_DISPATCH_OBRIGATORIO");
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(company||""))throw Error("F11E_EMPRESA_ID_INVALIDO");
 const base=origin+"/api/v1/companies/"+company;
 async function call(path,{method="GET",body,raw,extra={},fault,clockOffsetMs}={}){
  const headers={...auth()};
  if(method==="POST"){headers.origin=origin;headers["content-type"]="application/json";}
  Object.assign(headers,extra);
  // Cabecalhos de teste: so tem efeito no entrypoint Miniflare local F11E.
  if(fault)headers["x-f11e-local-fault"]=fault;
  if(clockOffsetMs)headers["x-f11e-local-clock-offset-ms"]=String(clockOffsetMs);
  const res=await dispatch(base+path,{method,headers,
   ...(raw!==undefined?{body:raw}:body!==undefined?{body:JSON.stringify(body)}:{})});
  const text=await res.text();
  let data;try{data=JSON.parse(text);}catch{data={error:"non_json_response",bytes:text.length};}
  return {status:res.status,data};
 }
 const b="/legacy-import-batch/";
 return {
  progress:()=>call(b+"progress"),
  preview:book=>call(b+"preview",{method:"POST",body:{book}}),
  begin:(book,fingerprint,confirm)=>call(b+"begin",{method:"POST",body:{book,confirm,fingerprint}}),
  next:(book,fingerprint,expectedCursor,fault)=>call(b+"next",{method:"POST",
   body:{book,fingerprint,expectedCursor},fault}),
  finish:(book,fingerprint)=>call(b+"finish",{method:"POST",body:{book,fingerprint}}),
  release:(fingerprint,confirm,fault)=>call(b+"release",{method:"POST",body:{fingerprint,confirm},fault}),
  attachments:()=>call("/legacy-attachments/list"),
  attachmentProgress:()=>call("/legacy-attachments/progress"),
  // R156: bytes do PDF migrado (somente leitura). Devolve status, bytes e codigo de erro.
  content:async ref=>{
   const res=await dispatch(base+"/legacy-attachments/content/"+ref,{method:"GET",headers:{...auth()}});
   const buf=new Uint8Array(await res.arrayBuffer());
   let error=null;if(res.status!==200){try{error=JSON.parse(new TextDecoder().decode(buf)).error;}catch{}}
   return {status:res.status,bytes:res.status===200?buf:null,error};
  },
  // F11D oficial: PDF bruto, SHA-256 e tamanho declarados e remedidos pelo Worker.
  upload:({ref,intent,name,bytes,sha256,fault})=>call("/legacy-attachments/upload",{method:"POST",
   raw:bytes,fault,extra:{"content-type":"application/pdf","x-f11-reference-id":ref,
    "x-doc-intent":intent,"x-doc-name":name,"x-content-sha256":sha256,
    "x-doc-size":String(bytes.byteLength)}}),
  recover:(intentId,{clockOffsetMs}={})=>call("/legacy-attachments/recover",{method:"POST",
   body:{intentId},clockOffsetMs})
 };
}
export const beginConfirmation=n=>"IMPORTAR "+n+" REGISTROS";
export const releaseConfirmation=n=>"LIBERAR "+n+" REGISTROS";

// PREVIEW + BEGIN (ou retomada de job existente do MESMO fingerprint).
export async function previewAndBegin(api,{book,fingerprint,approve,log=()=>{}}){
 const p=await api.progress();
 if(p.status!==200)throw Error("F11E_PROGRESS_FALHOU "+p.status+" "+(p.data.error||""));
 if(p.data.job){
  if(p.data.job.fingerprint!==fingerprint)throw Error("F11E_JOB_EXISTENTE_COM_OUTRO_FINGERPRINT");
  log("RETOMADA",{estado:p.data.job.estado,cursor:p.data.job.cursor});
  return {job:p.data.job,resumed:true,preview:null};
 }
 const pv=await api.preview(book);
 if(pv.status!==200)throw Error("F11E_PREVIEW_FALHOU "+pv.status+" "+(pv.data.error||""));
 if(pv.data.fingerprint!==fingerprint)throw Error("F11E_PREVIEW_FINGERPRINT_DIVERGENTE");
 if(pv.data.summary?.blocked)throw Error("F11E_PREVIEW_BLOQUEADO");
 log("PREVIEW",{records:pv.data.summary.records,fingerprint:pv.data.fingerprint});
 if(approve)await approve(pv.data.fingerprint,pv.data);
 const bg=await api.begin(book,fingerprint,beginConfirmation(pv.data.summary.records));
 if(!(bg.status===201&&bg.data.started)&&!(bg.status===200&&bg.data.resumed))
  throw Error("F11E_BEGIN_FALHOU "+bg.status+" "+(bg.data.error||""));
 log("BEGIN",{status:bg.status,cursor:bg.data.job.cursor,total:bg.data.job.totalStatements});
 return {job:bg.data.job,resumed:bg.status===200,preview:pv.data};
}

// NEXT ate o fim, sempre pelo checkpoint do servidor. Respostas 503 com
// status incerto e 409 checkpoint_changed levam a reler PROGRESS (nunca repetir cegamente).
export async function runNext(api,{book,fingerprint,job,stopAfterNext=null,faults=new Map(),log=()=>{}}){
 let nextOk=0,retries=0,guard=0;
 const max=Math.ceil(job.totalStatements/F11_BATCH)*3+20;
 const events=[];
 while(job.estado==="EM_ANDAMENTO"&&job.cursor<job.totalStatements){
  if(++guard>max)throw Error("F11E_LIMITE_DE_TENTATIVAS");
  if(stopAfterNext!==null&&nextOk>=stopAfterNext)return {job,nextOk,retries,events,stopped:true};
  const fault=faults.get(job.cursor);if(fault)faults.delete(job.cursor);
  const t0=Date.now();
  const r=await api.next(book,fingerprint,job.cursor,fault);
  if(r.status===200&&r.data.job){
   const before=job.cursor;job=r.data.job;
   log("NEXT",{n:nextOk+1,de:before,para:job.cursor,total:job.totalStatements,ms:Date.now()-t0,status:r.status});
   if(r.data.complete)break;
   if(job.cursor<=before)throw Error("F11E_CHECKPOINT_NAO_AVANCOU");
   nextOk++;continue;
  }
  if((r.status===503||r.status===409)&&RETRYABLE.test(r.data.error||"")){
   retries++;
   const q=await api.progress();
   if(q.status!==200||!q.data.job)throw Error("F11E_PROGRESS_APOS_FALHA "+q.status);
   events.push({cursor:job.cursor,status:r.status,error:r.data.error,
    cursorAfterProgress:q.data.job.cursor});
   log("NEXT_RETOMADA",events.at(-1));
   job=q.data.job;continue;
  }
  throw Error("F11E_NEXT_FALHOU "+r.status+" "+(r.data.error||""));
 }
 return {job,nextOk,retries,events,stopped:false};
}
export async function finish(api,{book,fingerprint}){
 const f=await api.finish(book,fingerprint);
 if(f.status!==200||!(f.data.reconciled||f.data.alreadyChecked))
  throw Error("F11E_FINISH_FALHOU "+f.status+" "+(f.data.error||""));
 return f.data;
}
