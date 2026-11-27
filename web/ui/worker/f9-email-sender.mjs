// F9/R158 Email Service: envio transacional pelo binding Cloudflare `send_email`
// (Email Sending). Sem Gemini, sem fetch de terceiros. O binding EMAIL e o
// remetente verificado são provisionados fora do Git (autorização R159).
// Contrato oficial consultado em 26/11/2026:
//  send(message):Promise<{messageId:string}>; erros com `.code` (E_*).
import {DomainError} from "../../src/r7/domain.mjs";
const EMAIL=/^[^\s@<>,;:"()\\]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;
export const MAX_BODY_CHARS=180000;
// Sem scripts, mídia remota (pixels), formulários, manipuladores de evento ou javascript: em links.
const UNSAFE_HTML=/<\s*(?:script|iframe|object|embed|img|form|link|base|meta\s+http-equiv)(?![a-z])|\son[a-z]+\s*=|(?:href|src)\s*=\s*["']?\s*javascript:/i;
// Rejeições na fronteira da API: mensagem NÃO aceita (não há risco de duplicar).
const REJECTED=new Set(["E_VALIDATION_ERROR","E_FIELD_MISSING","E_TOO_MANY_RECIPIENTS",
 "E_TOO_MANY_ATTACHMENTS","E_SENDER_NOT_VERIFIED","E_SENDER_DOMAIN_NOT_AVAILABLE",
 "E_SENDER_DOMAIN_NOT_CONFIGURED","E_EMAIL_SENDING_NOT_READY","E_RECIPIENT_NOT_ALLOWED",
 "E_RECIPIENT_PLAN_RESTRICTED","E_RECIPIENT_SUPPRESSED","E_ACCOUNT_SUSPENDED",
 "E_CONTENT_TOO_LARGE"]);
const QUOTA=new Set(["E_RATE_LIMIT_EXCEEDED","E_DAILY_LIMIT_EXCEEDED"]);
export function mailServiceReady(env){
 const from=env?.LICITA_EMAIL_FROM;
 return env?.LICITA_PROD_EMAIL_ENABLED==="email_notifications_v1"&&
  typeof from==="string"&&EMAIL.test(from)&&from===from.toLowerCase()&&
  !from.endsWith("@gmail.com")&&!from.endsWith("@googlemail.com")&&
  typeof env?.EMAIL?.send==="function";
}
/** Classifica uma exceção do provedor; desconhecido = INCERTO (nunca reenviar). */
export function classifyProviderError(e){
 const code=typeof e?.code==="string"?e.code:"";
 if(REJECTED.has(code)||code.startsWith("E_HEADER_"))return {outcome:"FALHA",code};
 if(QUOTA.has(code))return {outcome:"SEM_COTA",code};
 return {outcome:"INCERTO",code:code||"sem_codigo"};
}
export async function sendCompanyEmail(env,{to,subject,text,html}){
 if(!mailServiceReady(env))throw new DomainError("email_adapter_unavailable",503);
 if(typeof to!=="string"||!EMAIL.test(to)||typeof subject!=="string"||
  subject.length<1||subject.length>180||/[\r\n]/.test(subject)||typeof text!=="string"||
  text.length<10||text.length>MAX_BODY_CHARS||
  (html!==undefined&&(typeof html!=="string"||html.length>MAX_BODY_CHARS||
   UNSAFE_HTML.test(html)))){
  // Recusado ANTES do provedor: nada foi enviado (FALHA, não INCERTO).
  const err=new DomainError("email_message_invalid",400);err.outcome="FALHA";
  err.providerCode="mensagem_invalida_local";throw err;
 }
 let result;
 try{result=await env.EMAIL.send({to,from:env.LICITA_EMAIL_FROM,subject,text,
  ...(html!==undefined?{html}:{})});}
 catch(e){
  const c=classifyProviderError(e);
  const err=new DomainError(c.outcome==="FALHA"?"email_rejected":c.outcome==="SEM_COTA"?
   "email_quota":"email_delivery_uncertain",c.outcome==="FALHA"?422:c.outcome==="SEM_COTA"?429:409);
  err.outcome=c.outcome;err.providerCode=c.code;throw err;
 }
 if(!result||typeof result.messageId!=="string"||!result.messageId){
  const err=new DomainError("email_delivery_uncertain",409);err.outcome="INCERTO";
  err.providerCode="sem_message_id";throw err;
 }
 return {messageId:result.messageId};
}
