import {Agent,request} from "node:https";
import {check} from "../h0/plan.mjs";
import {HML_API} from "../../../web/hml/shared.mjs";
import {networkFailure,probe} from "./plan.mjs";

// Keep the probe on a single TLS connection. Never follow redirects, accept
// caller-supplied destinations, forward credentials or log IP / CF-Ray values.
export async function connectedProbe(report,open=request,wait){
 const agent=new Agent({keepAlive:true,maxSockets:1});
 const start=performance.now();
 let first,colo,count=0;
 const send=(url,options)=>new Promise((resolve,reject)=>{
  check(url===HML_API+"/api/v1/extension/auth/exchange"&&options.method==="POST"&&options.body==="{}","PROVA_INVALIDA");
  const fail=e=>reject(Error(networkFailure(e)));
  const req=open(url,{agent,method:"POST",headers:{"content-type":"application/json","content-length":2},
   rejectUnauthorized:true,signal:AbortSignal.timeout(12000)},res=>{
   res.on("error",fail);
   const site=res.headers["cf-ray"]?.match(/-([A-Z]{3})$/)?.[1];
   if(!site||colo&&site!==colo){
    reject(Error(site?"LOCALIDADE_MUDOU":"LOCALIDADE_AUSENTE"));
    res.destroy();return;
   }
   colo=site;
   let data="";
   res.setEncoding("utf8");
   res.on("data",chunk=>{
    data+=chunk;
    if(data.length>1024){reject(Error("RESPOSTA_GRANDE"));res.destroy();}
   });
   res.on("end",()=>{
    count++;
    resolve({status:res.statusCode,json:async()=>JSON.parse(data)});
   });
  });
  req.on("error",fail);
  req.on("socket",s=>{
   if(first&&first!==s){
    reject(Error("CONEXAO_MUDOU"));req.destroy();return;
   }
   first=s;
   req.end("{}");
  });
 });
 try{return await probe(send,wait);}
 finally{
  agent.destroy();
  report({respostas:count,localidade:colo||"ausente",duracaoMs:Math.round(performance.now()-start)});
 }
}
