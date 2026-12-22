// One writer (MV3 worker). Local checkpoints contain public references and
// progress only. Sealed previews, grants and Drive links stay in session.
export const prefix="import:";
const alarm="licita-queue";
const running=new Set(["waiting","confirming","sending","recovering","ready","finishing"]);
const verified=new Set(["IMPORTADO","JA_IMPORTADO","RECUPERADO","NOVA_VERSAO"]);
// These refuse one PDF only. The remaining files keep their authorization.
const fileOnly=new Set(["document_source_unavailable","document_integrity_unconfirmed","document_source_unconfirmed",
 "document_selection_stale","document_source_changed","document_upload_uncertain","document_reconciliation_required"]);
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
 async function enqueue({scope,pncpId,box,selection,sessionKey,label}){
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
   const caption=typeof label==="string"?label.slice(0,180):pncpId;
   await session.set({[secret(job.id)]:{box,sessionKey,token},["label:"+job.id]:caption});
   await write(job);
   return {id:job.id};
  });
 }
 async function step(job){
  const key=secret(job.id),ref={pncpId:job.pncpId};
  const handle=(await session.get(key))[key];
  const end=async(stage,reason)=>{
   job.stage=stage;job.reason=reason;
   await write(job);
   await session.remove(key);
  };
  if(!handle)return end("review","session");
  const {sessionKey,token,box}=handle;
  const current=(await session.get(sessionKey))[sessionKey];
  if(!current||current.ciphertext!==token.ciphertext||current.iv!==token.iv)return end("review","session");
  const api=client.account(token);
  const mark=async stage=>{job.stage=stage;await write(job);};
  try{
   if(job.stage==="confirming"&&!handle.record)return end("review","unknown");
   if(job.stage==="waiting"||job.stage==="confirming"){
    if(!handle.record){
     if((await api.state()).scope!==job.scope)return end("review","session");
     await mark("confirming");
     const record=await api.confirm(ref,box,job.selection);
     if(!["CADASTRADA","JA_CADASTRADA"].includes(record.estado)|| (!!record.box!==!!job.selection.length))
      return end("review","unknown");
     handle.record=record.estado;handle.box=record.box;
     await session.set({[key]:handle});
    }
    job.record=handle.record;
    if(!handle.box)return end("done",null);
    return mark("ready");
   }
   const n=job.selection[job.results.length];
   if(n===undefined||job.stage==="finishing"){
    await mark("finishing");
    try{await api.finish(ref,box);}catch{job.revocationPending=true;}
    return end(job.results.every(r=>verified.has(r.state))?"done":"partial",null);
   }
   // If the worker disappeared during an upload, only reconcile its reserved ID.
   const recovery=job.stage==="sending"||job.stage==="recovering";
   if(recovery&&now()-job.started<140000)return;
   if(!recovery)job.started=now();
   await mark(recovery?"recovering":"sending");
   let reply;
   try{reply=await api.upload(ref,box,n,recovery);}
   catch(e){
    if(!recovery&&e.code==="document_upload_uncertain"){
     await mark("recovering");reply=await api.upload(ref,box,n,true);
    }else if([413,415].includes(e.status))reply={estado:"INCOMPATIBLE"};
    else if(e.code==="document_import_busy"&&(job.waits??0)<6){
     // An interrupted request can hold the user's slot for up to five minutes.
     job.waits=(job.waits??0)+1;job.retryAt=now()+60000;
     return mark(recovery?"recovering":"ready");
    }else throw e;
   }
   if(reply.estado==="SEM_ENVIO_CONFIRMADO")reply={estado:"FAILED",reason:"not_sent"};
   if(!verified.has(reply.estado)&&!["INCOMPATIBLE","FAILED"].includes(reply.estado))throw Error("unknown");
   job.waits=0;
   job.results.push({n,state:reply.estado,...(reply.reason?{reason:reply.reason}:{})});
   if(reply.folder)await session.set({["folder:"+job.id]:reply.folder});
   await mark("ready");
  }catch(e){
   if(e.code==="network"&&job.stage==="sending")return;
   if(fileOnly.has(e.code)&&["sending","recovering"].includes(job.stage)){
    job.waits=0;
    job.results.push({n:job.selection[job.results.length],state:"FAILED",reason:e.code});
    return mark("ready");
   }
   if(job.record&&box)try{await api.finish(ref,box);}catch{job.revocationPending=true;}
   return end("review",[401,403].includes(e.status)?"session":e.status===429?"limit":
    ["expired","preview_changed","drive_root_unavailable","site_document_limit","network","document_catalog_unconfirmed","document_import_busy","drive_connection_conflict"].includes(e.code)?e.code:"unknown");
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
  if(!pump)pump=drain().finally(()=>{pump=null;});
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
