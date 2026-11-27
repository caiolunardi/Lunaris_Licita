// F9/R158: relógio operacional Cloudflare Workers. Nunca chama Gemini nem Gabi.
// Só o evento `scheduled` do Worker (Cron Trigger, UTC) entra aqui; nenhuma rota HTTP.
// Uma mensagem por empresa + data de referência + horário + destinatário (UNIQUE no D1).
// Reserva ANTES do provedor; INCERTO nunca é reenviado automaticamente.
// R158: motor equivalente ao Apps Script (vencidos/hoje/próximos N), resumo vazio
// informativo, bloqueio auditável (BLOQUEADO_DADOS) e janela de atraso de 20 minutos.
import {mailServiceReady,sendCompanyEmail} from "./f9-email-sender.mjs";
import {loadNotificationSummary} from "./f9-notification-engine.mjs";
import {renderSummaryEmail} from "./f9-email-template.mjs";
const PROD="https://licita.lunaris.dev.br";
const LOCAL_ORIGIN="https://licita.local.test";
const EMAIL=/^[^\s@<>,;:"()\\]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;
const HHMM=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
// Cron "*/5": até 4 execuções cobrem cada horário; atraso maior que a janela
// perde o horário (não há disparo retroativo de horários antigos).
export const SLOT_WINDOW_MINUTES=20;
const DIGEST=async (s)=>Array.from(new Uint8Array(await crypto.subtle.digest(
 "SHA-256",new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,"0")).join("");
export function scheduledMailEnabled(env){
 const prod=env?.APP_ORIGIN===PROD&&env?.LICITA_PROD_F9_ENABLED==="f9_tools_live"&&
  env?.LICITA_PROD_EMAIL_CRON_ENABLED==="email_cron_v1"&&
  env?.LICITA_PROD_F1F2_ENABLED==="f1_f2_live"&&
  env?.LICITA_PROD_F3F7_ENABLED==="f3_f7_live"&&env?.F9_EMAIL_TEST_MODE===undefined;
 // Homologação: somente origem sintética local e adaptador simulado injetado.
 const local=env?.APP_ORIGIN===LOCAL_ORIGIN&&env?.F9_EMAIL_TEST_MODE==="test_local_only"&&
  env?.LICITA_PROD_EMAIL_CRON_ENABLED==="email_cron_v1";
 return !!((prod||local)&&env?.DB?.prepare&&mailServiceReady(env));
}
export function mailClock(now){
 const p=new Intl.DateTimeFormat("en-GB",{timeZone:"America/Sao_Paulo",
  year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",
  hourCycle:"h23"}).formatToParts(new Date(now));
 const t=k=>p.find(x=>x.type===k).value;
 const date=t("year")+"-"+t("month")+"-"+t("day"),hm=t("hour")+":"+t("minute");
 return {date,day:new Date(date+"T12:00:00Z").getUTCDay(),hm,
  minutes:Number(hm.slice(0,2))*60+Number(hm.slice(3))};
}
const toMin=h=>Number(h.slice(0,2))*60+Number(h.slice(3));
/**
 * Horário devido: o MAIS RECENTE horário configurado com 0 <= atraso < 20 min,
 * no dia da semana configurado e não anterior à vigência da configuração
 * (salvar não dispara envio e não recupera horário anterior à alteração).
 */
export function dueSlot(pref,clock,now){
 let days,hours;try{days=JSON.parse(pref.dias_semana_json);
  hours=JSON.parse(pref.horarios_json);}catch{return null;}
 if(!Array.isArray(days)||!days.includes(clock.day)||!Array.isArray(hours)||
  hours.length<1||hours.length>3||hours.some(h=>typeof h!=="string"||!HHMM.test(h)))return null;
 const due=hours.filter(h=>{const d=clock.minutes-toMin(h);return d>=0&&d<SLOT_WINDOW_MINUTES;})
  .sort((a,b)=>toMin(b)-toMin(a));
 if(!due.length)return null;
 const slot=due[0];
 if(now!==undefined&&pref.vigente_desde){
  const since=Date.parse(pref.vigente_desde);
  const slotInstant=Math.floor(now/60000)*60000-(clock.minutes-toMin(slot))*60000;
  if(!Number.isFinite(since)||slotInstant<since)return null;
 }
 return slot;
}
async function reserve(db,{id,company,pref,dest,recipient,recipientHash,clock,slot,state,
 summary,hash,from,error}){
 const count=summary?.count??null,total=summary?.totalShownCent??null;
 const insert=await db.prepare("INSERT INTO notificacoes_envios("+
  "id,empresa_id,preferencia_id,data_referencia,horario,destinatario_hash,"+
  "estado,quantidade_boletos,total_centavos,hash_resumo,remetente,erro,criado_em,"+
  "origem_dado,conferencia) "+
  "SELECT ?,p.empresa_id,p.id,?,?,?,?,?,?,?,?,?,"+
  "strftime('%Y-%m-%dT%H:%M:%fZ','now'),'NATIVO','VALIDADO' "+
  "FROM notificacoes_preferencias p JOIN notificacoes_destinatarios d "+
  "ON d.preferencia_id=p.id AND d.empresa_id=p.empresa_id "+
  "WHERE p.id=? AND p.empresa_id=? AND p.ativo=1 AND p.conferencia='VALIDADO' "+
  "AND d.id=? AND d.ativo=1 AND d.email_normalizado=? "+
  "ON CONFLICT(preferencia_id,data_referencia,horario,destinatario_hash) DO NOTHING")
  .bind(id,clock.date,slot,recipientHash,state,count,total,hash,from,error,
   pref.id,company,dest.id,recipient).run();
 if(insert?.meta?.changes===1)return id;
 // Retomada segura SOMENTE de estados em que nada foi aceito pelo provedor.
 const again=await db.prepare("UPDATE notificacoes_envios SET estado=?,quantidade_boletos=?,"+
  "total_centavos=?,hash_resumo=?,remetente=?,erro=?,versao=versao+1,"+
  "atualizado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') "+
  "WHERE preferencia_id=? AND empresa_id=? AND data_referencia=? AND horario=? "+
  "AND destinatario_hash=? AND estado IN ('BLOQUEADO_DADOS','SEM_COTA') "+
  "AND EXISTS(SELECT 1 FROM notificacoes_preferencias p JOIN notificacoes_destinatarios d "+
  "ON d.preferencia_id=p.id AND d.empresa_id=p.empresa_id WHERE p.id=? AND p.empresa_id=? "+
  "AND p.ativo=1 AND d.id=? AND d.ativo=1 AND d.email_normalizado=?) RETURNING id")
  .bind(state,count,total,hash,from,error,pref.id,company,clock.date,slot,recipientHash,
   pref.id,company,dest.id,recipient).first();
 return again?.id||null;
}
async function transition(db,id,company,from,to,error=null){
 const r=await db.prepare("UPDATE notificacoes_envios SET estado=?,erro=?,versao=versao+1,"+
  "atualizado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now')"+
  (to==="ENVIADO"?",enviado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now')":"")+
  " WHERE id=? AND empresa_id=? AND estado=?").bind(to,error,id,company,from).run();
 return r?.meta?.changes===1;
}
async function deliver(db,env,ctx,{state,error,mail,hash}){
 const {company,dest}=ctx;
 const recipient=dest.email_normalizado.toLowerCase();
 const recipientHash=await DIGEST("recipient-v1:"+company+":"+recipient);
 let id;
 try{id=await reserve(db,{...ctx,id:crypto.randomUUID(),recipient,recipientHash,
  state:state==="BLOQUEADO_DADOS"?"BLOQUEADO_DADOS":"RESERVADO",hash,
  from:env.LICITA_EMAIL_FROM,error:error?String(error).slice(0,1000):null});}
 catch{return "not_reserved";}
 if(!id)return "duplicate_or_unavailable";
 if(state==="BLOQUEADO_DADOS")return "blocked";
 // Gravar INCERTO ANTES do provedor. Qualquer falha posterior deixa o slot bloqueado.
 try{if(!await transition(db,id,company,"RESERVADO","INCERTO"))return "uncertain";}
 catch{return "uncertain";}
 try{await sendCompanyEmail(env,{to:recipient,...mail});}
 catch(e){
  // Rejeição explícita na fronteira da API: não aceita, nada a duplicar.
  if(e?.outcome==="FALHA"||e?.outcome==="SEM_COTA"){
   try{await transition(db,id,company,"INCERTO",e.outcome,"provedor:"+e.providerCode);}catch{}
   return e.outcome==="FALHA"?"failed":"quota";
  }
  try{await db.prepare("UPDATE notificacoes_envios SET erro=? WHERE id=? AND empresa_id=? "+
   "AND estado='INCERTO'").bind("provedor:"+(e?.providerCode||"desconhecido"),id,company).run();}catch{}
  return "uncertain";
 }
 // Aceito pelo provedor (messageId). Não significa recebimento na caixa de entrada.
 try{return await transition(db,id,company,"INCERTO","ENVIADO")?"sent":"uncertain";}
 catch{return "uncertain";}
}
export async function runScheduledCompanyEmails(env,{now=Date.now()}={}){
 if(!scheduledMailEnabled(env))return {enabled:false,sent:0};
 const clock=mailClock(now),db=env.DB;
 const appUrl=(env.APP_ORIGIN===PROD?PROD:LOCAL_ORIGIN)+"/";
 const prefs=(await db.prepare("SELECT p.id,p.empresa_id,p.dias_semana_json,"+
  "p.horarios_json,p.quantidade_proximos,p.vigente_desde,e.nome AS empresa_nome "+
  "FROM notificacoes_preferencias p "+
  "JOIN empresas e ON e.id=p.empresa_id WHERE p.ativo=1 "+
  "AND p.origem_dado='NATIVO' AND p.conferencia='VALIDADO' AND e.ativo=1 "+
  "ORDER BY p.empresa_id LIMIT 21").all())?.results||[];
 const stats={enabled:true,sent:0,uncertain:0,failed:0,quota:0,blocked:0,skipped:0};
 if(prefs.length>20)return {...stats,blockedReason:"too_many_companies"};
 for(const pref of prefs){
  try{
   const slot=dueSlot(pref,clock,now);
   if(!slot||!Number.isSafeInteger(pref.quantidade_proximos)||
    pref.quantidade_proximos<1||pref.quantidade_proximos>50){stats.skipped++;continue;}
   const recipients=(await db.prepare("SELECT id,email_normalizado "+
    "FROM notificacoes_destinatarios "+
    "WHERE empresa_id=? AND preferencia_id=? AND ativo=1 "+
    "AND origem_dado='NATIVO' AND conferencia='VALIDADO' ORDER BY id LIMIT 21")
    .bind(pref.empresa_id,pref.id).all())?.results||[];
   if(!recipients.length||recipients.length>20||
    recipients.some(d=>typeof d.email_normalizado!=="string"||
     !EMAIL.test(d.email_normalizado))){stats.skipped++;continue;}
   const summary=await loadNotificationSummary(db,pref.empresa_id,
    {refDate:clock.date,quantity:pref.quantidade_proximos});
   let state="RESERVADO",error=null,mail=null,hash=null;
   if(summary.state==="BLOQUEADO"){state="BLOQUEADO_DADOS";
    error="resumo_bloqueado:"+summary.blockers.map(b=>b.code).join(",");}
   else{
    const r=renderSummaryEmail(summary,{companyName:pref.empresa_nome,slot,appUrl});
    if(r.tooLarge){state="BLOQUEADO_DADOS";error="resumo_bloqueado:resumo_excede_tamanho";}
    else{mail={subject:r.subject,text:r.text,html:r.html};hash=await DIGEST(r.text);}
   }
   for(const dest of recipients){
    const s=await deliver(db,env,{company:pref.empresa_id,pref,dest,clock,slot,summary},
     {state,error,mail,hash});
    if(s==="sent")stats.sent++;else if(s==="uncertain")stats.uncertain++;
    else if(s==="failed")stats.failed++;else if(s==="quota")stats.quota++;
    else if(s==="blocked")stats.blocked++;else stats.skipped++;
   }
  }catch{stats.skipped++;}
 }
 return stats;
}
