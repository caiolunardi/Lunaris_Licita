// Trusted extension page and its service worker only. Content scripts have no API bridge.
const site="https://licita.lunaris.dev.br/api/v1/piloto/";
const base64url=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
const random=()=>base64url(crypto.getRandomValues(new Uint8Array(32)));
const failure=(code,status=0)=>Object.assign(new Error(code),{code,status});
const success=new Set(["IMPORTADO","JA_IMPORTADO","RECUPERADO","NOVA_VERSAO"]);

export function createClient(browser,send=fetch){
 const client=browser.runtime.id;
 const redirect="https://"+client+".chromiumapp.org/";
 const url=(route,fields)=>site+route+"?"+new URLSearchParams({client,...fields});
 async function request(payload,ref){
  let response,result,status;
  try{
   response=await send(url("painel",ref),{
    method:"POST",credentials:"include",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",
    signal:AbortSignal.timeout(135000),
    headers:{"content-type":"application/json","x-licita-action":"panel","x-licita-stream":"1"},body:JSON.stringify(payload)
   });
   result=await response.json();
   status=response.status;
   // Long operations answer at once and carry the real status in the body.
   if(response.headers.get("x-licita-stream")==="1"){
    if(!Number.isInteger(result.status)||!result.body)throw Error();
    ({status,body:result}=result);
   }
  }catch{throw failure("network");}
  if(status<200||status>299)throw failure(result.error,status);
  return result;
 }
 async function connect(){
  if(browser.identity.getRedirectURL()!==redirect)throw failure("client");
  const verifier=random(),state=random();
  const challenge=base64url(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier))));
  let callback;
  try{
   callback=new URL(await browser.identity.launchWebAuthFlow({url:url("conectar",{challenge,state}),interactive:true}));
  }catch{throw failure("cancelled");}
  const params=callback.searchParams,code=params.get("code");
  if(callback.href.split("?")[0]!==redirect||callback.hash||params.size!==2||
     params.get("state")!==state||!code||!/^[-_a-zA-Z0-9]{43}$/.test(code))throw failure("callback");
  return request({action:"exchange",code,verifier});
 }
 function account(session){
  const post=(action,data={},ref)=>request({action,...data,session},ref);
  async function save(preview,selection,report){
   const ref={pncpId:preview.pncpId},chosen=[...selection];
   if(preview.issue||chosen.length>20||new Set(chosen).size!==chosen.length||
      (preview.current&&!chosen.length)||chosen.some(n=>!preview.documents.some(d=>d.n===n&&d.enabled)))throw failure("selection");
   const record=await post("confirm",{box:preview.box,selection:chosen},ref);
   const box=record.box;
   let verified=0;
   try{
    if(!["CADASTRADA","JA_CADASTRADA"].includes(record.estado))throw failure("unconfirmed_record");
    report({state:record.estado});
    for(const n of chosen){
     let reply;
     report({n,state:"SENDING"});
     try{
      reply=await post("upload",{box,n},ref);
     }catch(e){
      if([413,415].includes(e.status)){report({n,state:"INCOMPATIBLE"});continue;}
      if(e.code!=="document_upload_uncertain")throw e;
      reply=await post("recover",{box,n},ref);
     }
     if(!success.has(reply.estado))throw failure("pending");
     verified++;
     report({n,state:reply.estado,folder:reply.folder});
    }
   }finally{
    if(box)await post("finish",{box},ref).catch(()=>report({state:"FINISH_PENDING"}));
   }
   return {verified,total:chosen.length};
  }
  return {
   confirm:(ref,box,selection)=>post("confirm",{box,selection},ref),
   upload:(ref,box,n,recover)=>post(recover?"recover":"upload",{box,n},ref),
   finish:(ref,box)=>post("finish",{box},ref),
   state:()=>post("state"),disconnect:()=>post("disconnect"),
   preview:ref=>post("preview",{},ref),save
  };
 }
 return {connect,account};
}
