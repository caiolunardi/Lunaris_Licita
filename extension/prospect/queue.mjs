// One writer (MV3 worker). Local checkpoints contain public references and
// progress only. Sealed previews, grants and Drive links stay in session.
export const prefix="import:";
const alarm="licita-queue";
const running=new Set(["waiting","confirming","sending","recovering","ready","finishing"]);
const verified=new Set(["IMPORTADO","JA_IMPORTADO","RECUPERADO","NOVA_VERSAO"]);
// These refuse one file only. The remaining files keep their authorization.
const fileOnly=new Set(["document_source_unconfirmed","document_selection_stale"]);
// PNCP often drops a download and serves it minutes later. Repeating is safe: the server
// answers with the file already stored or reconciles the reserved Drive ID, never a copy.
const fileAgain=new Set(["document_source_unavailable","document_integrity_unconfirmed","document_source_changed",
 "document_upload_uncertain","document_reconciliation_required","not_sent"]);
// The server refused before any effect, or the answer can be asked for again.
const later=e=>e.code==="network"||e.status===429||e.status>=500||
 ["document_import_busy","document_catalog_unconfirmed"].includes(e.code);
const TRIES=3,WAITS=6,PREVIEW_MS=240000;
export const active=job=>running.has(job.stage);
export const jobsOf=store=>Object.entries(store).filter(([key])=>key.startsWith(prefix))
 .map(([,job])=>job).sort((a,b)=>a.created-b.created);
const secret=id=>"grant:"+id;

export function createQueue(browser,client,now=Date.now){
 const {local,session}=browser.storage;
 const write=job=>local.set({[prefix+job.id]:job});
 const list=async()=>jobsOf(await local.get(null));
 const alarmOn=async()=>{
  if(!await browser.alarms.get(alarm))await browser.alarms.create(alarm,{periodInMinutes:1});
 };
 let gate=Promise.resolve(),pump;
 function serial(fn){
  const task=gate.then(fn);
  gate=task.catch(()=>{});
  return task;
 }
 async function prune(jobs){
  const done=jobs.filter(j=>!active(j));
  for(const job of done.filter((j,i)=>i<done.length-50||now()-j.created>7*86400000)){
   await local.remove(prefix+job.id);
   await session.remove(secret(job.id));
   await session.remove("folder:"+job.id);
   await session.remove("label:"+job.id);
  }
 }
 async function enqueue({scope,pncpId,box,selection,sessionKey,label,titles,fingerprint,marks}){
  return serial(async()=>{
   const token=(await session.get(sessionKey))[sessionKey];
   if(!token||!/^account:\d+$/.test(sessionKey)||!/^[a-f0-9]{64}$/.test(scope)||
      !/^\d{14}-1-\d{6,8}\/\d{4}$/.test(pncpId)||!box?.iv||!Array.isArray(selection)||
      selection.length>20||new Set(selection).size!==selection.length||
      selection.some(n=>!Number.isSafeInteger(n)||n<=0))throw Error("invalid");
   const jobs=await list();
   if(jobs.some(j=>active(j)&&j.scope===scope&&j.pncpId===pncpId))return {error:"duplicate"};
   if(jobs.filter(active).length>=25)return {error:"full"};
   const job={id:crypto.randomUUID(),scope,pncpId,selection,created:now(),stage:"waiting",results:[]};
   await alarmOn();
   const text=(value,max,other)=>typeof value==="string"&&value?value.slice(0,max):other;
   const caption={title:text(label,180,pncpId),files:Object.fromEntries(selection.map(n=>[n,text(titles?.[n],120,"Arquivo "+n)]))};
   const reviewed=Object.fromEntries(selection.map(n=>[n,marks?.[n]]));
   await session.set({[secret(job.id)]:{box,sessionKey,token,fingerprint,marks:reviewed,previewed:now()},["label:"+job.id]:caption});
   await write(job);
   return {id:job.id};
  });
 }
 async function step(job){
  const key=secret(job.id),ref={pncpId:job.pncpId};
  const handle=(await session.get(key))[key];
  const end=async(stage,reason)=>{
   job.stage=stage;job.reason=reason;delete job.retryAt;
   await write(job);
   await session.remove(key);
  };
  if(!handle)return end("review","session");
  const {sessionKey,token}=handle;
  const current=(await session.get(sessionKey))[sessionKey];
  if(!current||current.ciphertext!==token.ciphertext||current.iv!==token.iv)return end("review","session");
  const api=client.account(token);
  const mark=async stage=>{job.stage=stage;await write(job);};
  // Wait and repeat the same stage. False when the limit is over.
  const wait=async(stage,ms=60000)=>{
   if((job.waits??0)>=WAITS)return false;
   job.waits=(job.waits??0)+1;job.retryAt=now()+ms;
   await mark(stage);
   return true;
  };
  // The person confirmed a tender and a list of files. A new preview may replace an expired
  // or consumed one only while both are exactly what was reviewed.
  async function renew(){
   const p=await api.preview(ref);
   if(p.missing&&job.selection.length)throw Object.assign(Error(),{code:"document_catalog_unconfirmed",status:409});
   if(!handle.fingerprint||p.fingerprint!==handle.fingerprint||
      job.selection.some(n=>!handle.marks[n]||p.documents.find(d=>d.n===n)?.mark!==handle.marks[n]))return false;
   handle.box=p.box;handle.previewed=now();handle.stale=false;
   await session.set({[key]:handle});
   return true;
  }
  async function confirm(){
   if((await api.state()).scope!==job.scope)return end("review","session");
   // Without an answer the record may exist. Confirming again finds it instead of creating another.
   const lost=job.stage==="confirming"||handle.stale;
   if((lost||now()-handle.previewed>PREVIEW_MS)&&!await renew())return end("review",lost?"unknown":"preview_changed");
   await mark("confirming");
   const record=await api.confirm(ref,handle.box,job.selection);
   if(!["CADASTRADA","JA_CADASTRADA"].includes(record.estado)|| (!!record.box!==!!job.selection.length))
    return end("review","unknown");
   handle.record=record.estado;handle.box=record.box;job.waits=0;
   await session.set({[key]:handle});
   job.record=handle.record;
   return handle.box?mark("ready"):end("done",null);
  }
  const failed=async(n,reason)=>{
   job.results.push({n,state:"FAILED",reason});
   job.waits=0;
   return mark("ready");
  };
  // Leave this file for last and go on with the others.
  const again=async(n,reason)=>{
   job.tries={...job.tries,[n]:(job.tries?.[n]??0)+1};
   if(job.tries[n]>=TRIES)return failed(n,reason);
   if(left().every(x=>job.tries[x]))job.retryAt=now()+45000;
   return mark("ready");
  };
  const left=()=>job.selection.filter(n=>!job.results.some(r=>r.n===n));
  delete job.retryAt;
  try{
   if(["waiting","confirming"].includes(job.stage)){
    if(!handle.record)return await confirm();
    job.record=handle.record;
    if(!handle.box)return end("done",null);
    return mark("ready");
   }
   const {box}=handle;
   // If the worker disappeared during an upload, only reconcile its reserved ID.
   const recovery=job.stage==="sending"||job.stage==="recovering";
   const n=recovery?job.current??left()[0]:left().sort((a,b)=>(job.tries?.[a]??0)-(job.tries?.[b]??0))[0];
   if(n===undefined||job.stage==="finishing"){
    await mark("finishing");
    try{await api.finish(ref,box);}catch{job.revocationPending=true;}
    return end(job.results.every(r=>verified.has(r.state))?"done":"partial",null);
   }
   if(recovery&&now()-job.started<140000)return;
   if(!recovery)job.started=now();
   job.current=n;
   await mark(recovery?"recovering":"sending");
   let reply;
   try{reply=await api.upload(ref,box,n,recovery);}
   catch(e){
    if(!recovery&&e.code==="document_upload_uncertain"){
     await mark("recovering");reply=await api.upload(ref,box,n,true);
    }else throw e;
   }
   if(reply.estado==="SEM_ENVIO_CONFIRMADO")return await again(n,"not_sent");
   if(!verified.has(reply.estado))throw Error("unknown");
   job.waits=0;
   job.results.push({n,state:reply.estado});
   if(reply.folder)await session.set({["folder:"+job.id]:reply.folder});
   await mark("ready");
  }catch(e){
   const sending=["sending","recovering"].includes(job.stage),denied=[401,403].includes(e.status);
   if(!denied&&sending){
    if(e.code==="network"&&job.stage==="sending")return;
    if([413,415].includes(e.status)){
     job.waits=0;
     job.results.push({n:job.current,state:"INCOMPATIBLE",reason:e.code});
     return mark("ready");
    }
    if(fileOnly.has(e.code))return failed(job.current,e.code);
    if(fileAgain.has(e.code))return again(job.current,e.code);
    if(later(e)&&await wait(e.code==="network"?"recovering":"ready"))return;
   }else if(!denied&&!handle.record&&(later(e)||e.code==="expired")){
    handle.stale=true;
    await session.set({[key]:handle});
    if(await wait("waiting",e.code==="expired"?0:e.code==="network"?20000:60000))return;
   }
   if(job.record&&handle.box)try{await api.finish(ref,handle.box);}catch{job.revocationPending=true;}
   return end("review",denied?"session":e.status===429?"limit":/^[a-z_]{3,60}$/.test(e.code??"")&&e.code!=="unavailable"?e.code:"unknown");
  }
 }
 async function drain(){
  for(;;){
   const job=await serial(async()=>{
    const jobs=await list();
    await prune(jobs);
    const pending=jobs.filter(active);
    if(!pending.length){await browser.alarms.clear(alarm);return;}
    await alarmOn();
    return pending.find(j=>!(j.retryAt>now())&&(!["sending","recovering"].includes(j.stage)||now()-j.started>=140000));
   });
   if(!job)return;
   await step(job);
  }
 }
 function wake(){
  // Chrome stops an idle worker after 30 s, even with a request open. Asking for the platform
  // is the documented way to stay up; it runs only while there is something to send.
  if(!pump){
   const awake=setInterval(()=>{void browser.runtime?.getPlatformInfo?.();},20000);
   pump=drain().finally(()=>{clearInterval(awake);pump=null;});
  }
  return pump;
 }
 function listen(){
  browser.alarms.onAlarm.addListener(a=>{if(a.name===alarm)void wake();});
  browser.runtime.onStartup.addListener(()=>void wake());
  browser.runtime.onInstalled.addListener(()=>void wake());
  browser.runtime.onMessage.addListener((message,sender,respond)=>{
   if(sender.id!==browser.runtime.id||sender.url!==browser.runtime.getURL("panel.html")||
      message?.type!=="queue"||sender.frameId>0)return;
   enqueue(message).then(reply=>{respond(reply);void wake();},()=>respond({error:"invalid"}));
   return true;
  });
 }
 return {enqueue,wake,listen};
}
