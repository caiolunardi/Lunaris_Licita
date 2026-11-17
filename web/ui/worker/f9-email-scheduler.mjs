// F9: relógio operacional Cloudflare Workers. Nunca chama Gemini.
// Só o evento scheduled do Worker, nunca requisição HTTP, pode entrar aqui.
// Slots únicos por empresa/dia/horário/destinatário; INCERTO nunca é reenviado.
import {mailServiceReady,sendCompanyEmail} from "./f9-email-sender.mjs";
const PROD="https://licita.lunaris.dev.br";
const EMAIL=/^[^\s@<>,;:"()\\]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;
const HHMM=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const DIGEST=async (s)=>Array.from(new Uint8Array(await crypto.subtle.digest(
 "SHA-256",new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,"0")).join("");
export function scheduledMailEnabled(env){
 return env?.APP_ORIGIN===PROD&&env?.LICITA_PROD_F9_ENABLED==="f9_tools_live"&&
 env?.LICITA_PROD_EMAIL_CRON_ENABLED==="email_cron_v1"&&
 env?.LICITA_PROD_F1F2_ENABLED==="f1_f2_live"&&
 env?.LICITA_PROD_F3F7_ENABLED==="f3_f7_live"&&env?.DB?.prepare&&
 mailServiceReady(env);
}
export function mailClock(now){
 const p=new Intl.DateTimeFormat("en-GB",{timeZone:"America/Sao_Paulo",
  year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",
  hourCycle:"h23"}).formatToParts(new Date(now));
 const t=k=>p.find(x=>x.type===k).value;
 const date=t("year")+"-"+t("month")+"-"+t("day"),hm=t("hour")+":"+t("minute");
 return {date,day:new Date(date+"T12:00:00Z").getUTCDay(),hm};
}
export function dueSlot(pref,clock){
 let days,hours;try{days=JSON.parse(pref.dias_semana_json);
  hours=JSON.parse(pref.horarios_json);}catch{return null;}
 if(!Array.isArray(days)||!days.includes(clock.day)||!Array.isArray(hours)||hours.length>3)
  return null;
 const now=Number(clock.hm.slice(0,2))*60+Number(clock.hm.slice(3));
 const matches=hours.filter(h=>typeof h==="string"&&HHMM.test(h)&&
  now-(Number(h.slice(0,2))*60+Number(h.slice(3)))>=0&&
  now-(Number(h.slice(0,2))*60+Number(h.slice(3)))<5);
 return matches.length===1?matches[0]:null;
}
function daysAhead(date,n){
 const base=Date.parse(date+"T12:00:00Z");
 return new Date(base+n*86400000).toISOString().slice(0,10);
}
async function upcoming(db,company,date,limit,lookahead){
 const rows=(await db.prepare("SELECT v.id,v.vencimento,v.valor_nominal_cent,"+
  "t.origem_dado,t.conferencia FROM v_titulos_situacao v "+
  "JOIN titulos_pagar t ON t.id=v.id AND t.empresa_id=v.empresa_id "+
  "WHERE v.empresa_id=? AND v.situacao='ABERTO' "+
  "AND v.vencimento BETWEEN ? AND ? "+
  "ORDER BY v.vencimento,v.id LIMIT 51")
  .bind(company,date,daysAhead(date,lookahead)).all())?.results||[];
 // Não mascarar erro de acesso, valor, origem ou vencimento: sem dados confiáveis, sem email.
 if(rows.length>50||rows.some(r=>r.conferencia!=="VALIDADO"||
  !["NATIVO","LEGADO"].includes(r.origem_dado)||
  !/^\d{4}-\d{2}-\d{2}$/.test(r.vencimento||"")||
  !Number.isSafeInteger(r.valor_nominal_cent)||r.valor_nominal_cent<0))return null;
 return rows.slice(0,limit);
}
function summary(rows,day){
 const money=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
 const cents=rows.reduce((sum,r)=>sum+BigInt(r.valor_nominal_cent),0n);
 if(cents>BigInt(Number.MAX_SAFE_INTEGER))return null;
 const lines=rows.map(r=>"- "+r.vencimento+": "+money.format(r.valor_nominal_cent/100));
 return {cents:Number(cents),text:
 "Lunaris Licita — contas a pagar\nReferência: "+day+
 "\n\nPróximos vencimentos:\n"+lines.join("\n")+
 "\n\nTotal: "+money.format(Number(cents)/100)+
 "\n\nConsulte o Lunaris Licita antes de efetuar pagamentos."};
}
async function sendOne(db,env,pref,dest,clock,slot,rows,mail){
 const company=pref.empresa_id;
 const recipient=dest.email_normalizado.toLowerCase();
 const recipientHash=await DIGEST("recipient-v1:"+company+":"+recipient);
 const snapshotHash=await DIGEST(JSON.stringify([company,clock.date,slot,
  rows.map(r=>[r.id,r.vencimento,r.valor_nominal_cent])]));
 const id=crypto.randomUUID();
 let create;
 try{
  create=await db.prepare("INSERT INTO notificacoes_envios("+
   "id,empresa_id,preferencia_id,data_referencia,horario,destinatario_hash,"+
   "estado,quantidade_boletos,total_centavos,hash_resumo,remetente,criado_em,"+
   "origem_dado,conferencia) "+
   "SELECT ?,p.empresa_id,p.id,?,?,?,'RESERVADO',?,?,?,?,"+
   "strftime('%Y-%m-%dT%H:%M:%fZ','now'),'NATIVO','VALIDADO' "+
   "FROM notificacoes_preferencias p JOIN notificacoes_destinatarios d "+
   "ON d.preferencia_id=p.id AND d.empresa_id=p.empresa_id "+
   "WHERE p.id=? AND p.empresa_id=? AND p.ativo=1 AND p.conferencia='VALIDADO' "+
   "AND d.id=? AND d.ativo=1 AND d.email_normalizado=?")
   .bind(id,clock.date,slot,recipientHash,rows.length,mail.cents,
    snapshotHash,env.LICITA_EMAIL_FROM,pref.id,company,dest.id,recipient).run();
 }catch{return "duplicate_or_unavailable";}
 if(create?.meta?.changes!==1)return "not_reserved";
 // Gravar INCERTO ANTES do provedor. Falhas deixam o slot bloqueado.
 let mark;try{mark=await db.prepare("UPDATE notificacoes_envios "+
  "SET estado='INCERTO',versao=versao+1 "+
  "WHERE id=? AND empresa_id=? AND estado='RESERVADO'")
  .bind(id,company).run();}catch{return "uncertain";}
 if(mark?.meta?.changes!==1)return "uncertain";
 try{
  await sendCompanyEmail(env,{to:recipient,subject:"Lunaris Licita — próximos vencimentos",
   text:mail.text});
 }catch{return "uncertain";}
 try{const finish=await db.prepare("UPDATE notificacoes_envios "+
  "SET estado='ENVIADO',enviado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now'),versao=versao+1 "+
  "WHERE id=? AND empresa_id=? AND estado='INCERTO'")
  .bind(id,company).run();
  return finish.meta?.changes===1?"sent":"uncertain";
 }catch{return "uncertain";}
}
export async function runScheduledCompanyEmails(env,{now=Date.now()}={}){
 if(!scheduledMailEnabled(env))return {enabled:false,sent:0};
 const clock=mailClock(now),db=env.DB;
 const prefs=(await db.prepare("SELECT p.id,p.empresa_id,p.dias_semana_json,"+
  "p.horarios_json,p.quantidade_proximos FROM notificacoes_preferencias p "+
  "JOIN empresas e ON e.id=p.empresa_id WHERE p.ativo=1 "+
  "AND p.origem_dado='NATIVO' AND p.conferencia='VALIDADO' AND e.ativo=1 "+
  "ORDER BY p.empresa_id LIMIT 21").all())?.results||[];
 if(prefs.length>20)return {enabled:true,sent:0,blocked:"too_many_companies"};
 let sent=0,uncertain=0;
 for(const pref of prefs){
  const slot=dueSlot(pref,clock);
  if(!slot||!Number.isSafeInteger(pref.quantidade_proximos)||
   pref.quantidade_proximos<1||pref.quantidade_proximos>50)continue;
  const recipients=(await db.prepare("SELECT id,email_normalizado "+
   "FROM notificacoes_destinatarios "+
   "WHERE empresa_id=? AND preferencia_id=? AND ativo=1 "+
   "AND origem_dado='NATIVO' AND conferencia='VALIDADO' ORDER BY id LIMIT 51")
    .bind(pref.empresa_id,pref.id).all())?.results||[];
  if(!recipients.length||recipients.length>50||
   recipients.some(d=>typeof d.email_normalizado!=="string"||
     !EMAIL.test(d.email_normalizado)))continue;
  const days=(await db.prepare("SELECT valor_texto FROM configuracoes "+
   "WHERE empresa_id=? AND chave='alertas_dias_antecedencia' LIMIT 1")
   .bind(pref.empresa_id).first())?.valor_texto;
  const lookahead=days==null?7:Number(days);
  if(!Number.isInteger(lookahead)||lookahead<1||lookahead>60)continue;
  const rows=await upcoming(db,pref.empresa_id,clock.date,pref.quantidade_proximos,lookahead);
  if(!rows?.length)continue;
  const mail=summary(rows,clock.date);if(!mail)continue;
  for(const r of recipients){
   const status=await sendOne(db,env,pref,r,clock,slot,rows,mail);
   if(status==="sent")sent++;else if(status==="uncertain")uncertain++;
  }
 }
 return {enabled:true,sent,uncertain};
}
