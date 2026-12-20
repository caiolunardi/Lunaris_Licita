// UX-01 etapa 4: "O que fazer agora", como a visão geral do Apps Script.
// Monta a fila somente com leituras que já existem (listas e resumo do caixa);
// nada é gravado e nenhum número é inventado quando uma fonte falha.
import type {CashLine,Summary} from "../cash/types";
import type {Row as Shipment} from "../fulfillment/types";
import type {RecordPage} from "../navigation";
import type {Tender} from "../tenders/types";

export type Target=
 |{kind:"record";page:RecordPage;id:string}
 |{kind:"page";page:"opportunities"|"receivables"|"recurrences"}
 |{kind:"payables";search:string};
export type QueueItem={
 key:string;
 /** 0 = atrasado ou vence hoje; 1 = próximos dias; 2 = para acompanhar. */
 urgency:0|1|2;
 /** Data usada para ordenar (ISO); sem data vai para o fim do grupo. */
 when:string|null;
 tag:string;title:string;detail:string;
 action:{label:string;aria:string;target:Target};
};

const ZONE="America/Sao_Paulo";
const HOUR=3600_000,DAY=24*HOUR;
/** Data local (AAAA-MM-DD) em São Paulo. */
export function zoneDate(date:Date):string{
 const parts=new Intl.DateTimeFormat("en-US",{timeZone:ZONE,year:"numeric",month:"2-digit",day:"2-digit"})
  .formatToParts(date);
 const get=(k:string)=>parts.find(x=>x.type===k)!.value;
 return get("year")+"-"+get("month")+"-"+get("day");
}
function addDays(iso:string,days:number):string{
 const d=new Date(iso+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+days);
 return d.toISOString().slice(0,10);
}
function dm(iso:string):string{return iso.slice(8,10)+"/"+iso.slice(5,7);}
/** "hoje", "amanhã", "ontem" ou "dd/mm" para uma data AAAA-MM-DD. */
export function dayText(iso:string,today:string):string{
 if(iso===today)return "hoje";
 if(iso===addDays(today,1))return "amanhã";
 if(iso===addDays(today,-1))return "ontem";
 return dm(iso);
}
function moment(value:string,now:Date):string{
 const d=new Date(value);
 const time=new Intl.DateTimeFormat("pt-BR",{timeZone:ZONE,hour:"2-digit",minute:"2-digit"}).format(d);
 const day=dayText(zoneDate(d),zoneDate(now));
 return (/^\d/.test(day)?"em "+day:day)+" às "+time;
}
function parse(value:string|null):Date|null{
 if(!value)return null;
 const d=new Date(value);
 return Number.isFinite(d.getTime())?d:null;
}
const money=(cents:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(cents/100);
const label=(t:Tender)=>t.numero+" · "+t.orgao_nome;
const openTender=(t:Tender)=>({label:"Abrir licitação",aria:"Abrir licitação "+t.numero,
 target:{kind:"record",page:"tenders",id:t.id} as Target});

/** Uma linha por licitação: proposta perto do prazo, disputa próxima ou resultado a registrar. */
export function tenderItems(tenders:Tender[],now:Date,skip:ReadonlySet<string>=new Set()):QueueItem[]{
 const out:QueueItem[]=[];
 const t0=now.getTime(),today=zoneDate(now);
 for(const t of tenders){
  if(skip.has(t.id)||t.encerrada_em||t.situacao_participacao==="CANCELADA"||
   t.decisao_participacao==="NAO_PARTICIPAR")continue;
  const proposal=parse(t.limite_proposta_em),dispute=parse(t.inicio_disputa_em);
  const preparing=t.situacao_participacao==="EM_ANALISE"||t.situacao_participacao==="EM_PREPARACAO";
  if(proposal&&preparing&&proposal.getTime()>=t0&&proposal.getTime()<=t0+7*DAY){
   const undecided=t.decisao_participacao==="PENDENTE";
   out.push({key:"proposta:"+t.id,urgency:proposal.getTime()-t0<=DAY?0:1,when:proposal.toISOString(),
    tag:"Proposta",title:(undecided?"Decidir se vamos participar: a proposta vence ":"Enviar a proposta até ")+
     moment(t.limite_proposta_em!,now),detail:label(t),action:openTender(t)});
   continue;
  }
  const waiting=t.situacao_participacao==="AGUARDANDO_DISPUTA"||t.situacao_participacao==="EM_PREPARACAO"||
   t.situacao_participacao==="EM_ANALISE"&&t.decisao_participacao==="PARTICIPAR";
  if(dispute&&waiting&&dispute.getTime()>=t0-6*HOUR&&dispute.getTime()<=t0+3*DAY){
   out.push({key:"disputa:"+t.id,urgency:zoneDate(dispute)===today||dispute.getTime()<t0?0:1,
    when:dispute.toISOString(),tag:"Disputa",title:"Disputa "+moment(t.inicio_disputa_em!,now),
    detail:label(t),action:openTender(t)});
   continue;
  }
  const result=t.situacao_participacao==="AGUARDANDO_DISPUTA"||t.situacao_participacao==="RESULTADO_PENDENTE";
  if(dispute&&result&&dispute.getTime()<t0-6*HOUR&&dispute.getTime()>=t0-30*DAY){
   out.push({key:"resultado:"+t.id,urgency:1,when:dispute.toISOString(),tag:"Resultado",
    title:"Registrar o resultado: a disputa foi "+dayText(zoneDate(dispute),today).replace(/^(\d)/,"em $1"),
    detail:label(t),action:openTender(t)});
  }
 }
 return out;
}

/** Oportunidades do PNCP que esperam a decisão de participar (uma linha só). */
export function inboxItem(inbox:Tender[],more:boolean,now:Date):QueueItem|null{
 if(!inbox.length)return null;
 const t0=now.getTime();
 const next=inbox.map(t=>parse(t.limite_proposta_em)).filter((d):d is Date=>!!d&&d.getTime()>=t0)
  .sort((a,b)=>a.getTime()-b.getTime())[0]||null;
 const n=inbox.length+(more?"+":"");
 return {key:"oportunidades",urgency:next&&next.getTime()-t0<=2*DAY?1:2,when:next?.toISOString()??null,
  tag:"Oportunidades",title:inbox.length===1&&!more?"1 oportunidade esperando a decisão de participar":
   n+" oportunidades esperando a decisão de participar",
  detail:next?"A proposta mais próxima vence "+moment(next.toISOString(),now)+".":
   "Vieram do PNCP pelo Radar ou pela extensão.",
  action:{label:"Ver oportunidades",aria:"Ver oportunidades",target:{kind:"page",page:"opportunities"}}};
}

const plainName=(line:CashLine)=>line.name.replace(/ \((migrado|recorrente)\)$/,"");
/** Contas a pagar atrasadas ou vencendo em até 3 dias e parcelas a receber atrasadas. */
export function moneyItems(summary:Summary,today:string):QueueItem[]{
 const out:QueueItem[]=[],soon=addDays(today,3);
 for(const line of summary.payable.upcoming){
  if(!line.overdue&&line.due>soon)continue;
  const when=line.overdue?"atrasada desde "+dayText(line.due,today):"vence "+dayText(line.due,today);
  const recurring=line.kind==="recurrence";
  out.push({key:"pagar:"+line.id,urgency:line.overdue||line.due===today?0:1,when:line.due,
   tag:"Conta a pagar",title:(recurring?"Conta recorrente ":"Conta ")+when,
   detail:plainName(line)+" · "+money(line.amountCent),
   action:recurring?{label:"Abrir contas recorrentes",aria:"Abrir contas recorrentes de "+plainName(line),
     target:{kind:"page",page:"recurrences"}}:
    {label:"Ver em 6. Boletos e contas",aria:"Ver conta de "+plainName(line)+" em 6. Boletos e contas",
     target:{kind:"payables",search:plainName(line)}}});
 }
 for(const line of summary.receivable.upcoming){
  if(!line.overdue)continue;
  const invoice=!line.kind;
  out.push({key:"receber:"+line.id,urgency:0,when:line.due,tag:"A receber",
   title:(invoice?"Parcela atrasada desde ":"Recebimento atrasado desde ")+dayText(line.due,today),
   detail:line.name+" · falta "+money(line.amountCent),
   action:invoice?{label:"Abrir parcela",aria:"Abrir parcela atrasada "+line.name,
     target:{kind:"record",page:"receivables",id:line.id}}:
    {label:"Ver 7. Recebimentos na conta",aria:"Ver "+line.name+" em 7. Recebimentos na conta",
     target:{kind:"page",page:"receivables"}}});
 }
 return out;
}

/** Envios despachados que ainda não tiveram a entrega anotada. */
export function shipmentItems(rows:Shipment[],today:string):QueueItem[]{
 return rows.filter(r=>r.situacao==="DESPACHADO").map(r=>{
  const expected=r.previsao_entrega&&/^\d{4}-\d{2}-\d{2}/.test(r.previsao_entrega)?r.previsao_entrega.slice(0,10):null;
  const late=!!expected&&expected<today;
  const sent=r.data_despacho&&/^\d{4}-\d{2}-\d{2}/.test(r.data_despacho)?"enviado "+dayText(r.data_despacho.slice(0,10),today).replace(/^(\d)/,"em $1"):null;
  return {key:"envio:"+r.id,urgency:late?0:expected&&expected<=addDays(today,1)?1:2,when:expected,tag:"Envio",
   title:late?"Envio atrasado: era para chegar "+dayText(expected!,today).replace(/^(\d)/,"em $1"):
    "Anotar a entrega e a conferência do órgão",
   detail:["Empenho "+(r.empenho_numero||"sem número"),sent,r.codigo_rastreio?"rastreio "+r.codigo_rastreio:null]
    .filter(Boolean).join(" · "),
   action:{label:"Abrir envio",aria:"Abrir envio do empenho "+(r.empenho_numero||r.id),
    target:{kind:"record",page:"shipments",id:r.id}}} satisfies QueueItem;
 });
}

export function sortQueue(items:QueueItem[]):QueueItem[]{
 return [...items].sort((a,b)=>a.urgency-b.urgency||
  (a.when===null?1:0)-(b.when===null?1:0)||(a.when??"").localeCompare(b.when??"")||a.key.localeCompare(b.key));
}
