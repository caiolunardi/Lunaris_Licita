// F9 Email Service: envio transacional sem Gemini, sem fetch de terceiros.
// O binding EMAIL e o remetente verificado são provisionados fora do Git.
import {DomainError} from "../../src/r7/domain.mjs";
const EMAIL=/^[^\s@<>,;:"()\\]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;
export function mailServiceReady(env){
 const from=env?.LICITA_EMAIL_FROM;
 return env?.LICITA_PROD_EMAIL_ENABLED==="email_notifications_v1"&&
  typeof from==="string"&&EMAIL.test(from)&&from===from.toLowerCase()&&
  !from.endsWith("@gmail.com")&&typeof env?.EMAIL?.send==="function";
}
export async function sendCompanyEmail(env,{to,subject,text}){
 if(!mailServiceReady(env))throw new DomainError("email_adapter_unavailable",503);
 if(typeof to!=="string"||!EMAIL.test(to)||typeof subject!=="string"||
  subject.length<1||subject.length>180||typeof text!=="string"||
  text.length<10||text.length>25000)throw new DomainError("email_message_invalid",400);
 let result;
 try{result=await env.EMAIL.send({
  to,from:env.LICITA_EMAIL_FROM,subject,text
 });}catch{throw new DomainError("email_delivery_uncertain",409);}
 if(!result||typeof result.messageId!=="string"||!result.messageId)
  throw new DomainError("email_delivery_uncertain",409);
 return {messageId:result.messageId};
}
