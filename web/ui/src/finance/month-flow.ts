// F7R/F3: unificação de leituras JÁ autorizadas por empresa, sem gerar créditos ou títulos.
// "Projetado" descreve o mês de referência; "Realizado" representa datas reais de crédito/baixa.
// São indicadores de FLUXO, nunca saldo bancário disponível.
import type {MonthlySummary} from "./types";
import type {Summary,CashLine} from "../cash/types";

const MAX=BigInt(Number.MAX_SAFE_INTEGER);
const validMoney=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const validMonth=(v:unknown):v is string=>typeof v==="string"&&
 /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const validLine=(x:MonthlySummary["linhas"][number])=>!!x&&validMoney(x.valorCent)&&
 (x.tipo==="TITULO"||x.tipo==="PREVISAO_RECORRENTE");
function sum(a:number,b:number):number|null{
 if(!validMoney(a)||!validMoney(b))return null;
 const n=BigInt(a)+BigInt(b);
 return n<=MAX?Number(n):null;
}
function difference(a:number,b:number):number|null{
 if(!validMoney(a)||!validMoney(b))return null;
 const n=BigInt(a)-BigInt(b);
 return n<=MAX&&n>=-MAX?Number(n):null;
}
function entries(lines:CashLine[],month:string):CashLine[]{
 return lines.filter(x=>!!x&&typeof x.id==="string"&&typeof x.due==="string"&&
  x.due.slice(0,7)===month&&typeof x.name==="string"&&validMoney(x.amountCent))
  .sort((a,b)=>a.due.localeCompare(b.due)||b.amountCent-a.amountCent||a.id.localeCompare(b.id))
  .slice(0,3);
}
export type MonthPerspective={
 incomingCent:number;outgoingCent:number;netCent:number;
};
export type UnifiedMonthFlow={
 month:string;projected:MonthPerspective;realized:MonthPerspective;
 incomeExpectedCent:number;incomeConfirmedCent:number;
 billsDueCent:number;billsPaidCent:number;
 incomingUpcoming:CashLine[];outgoingUpcoming:CashLine[];
 partial:boolean;notices:string[];migratedToReview:number;
};
export function unifyMonthFlow(monthly:MonthlySummary,cash:Summary):UnifiedMonthFlow|null{
 if(!monthly||!cash||!validMonth(monthly.competencia)||
  monthly.competencia!==cash.month||!validMoney(monthly.totalConhecidoCent)||
  !Array.isArray(monthly.linhas)||!monthly.linhas.every(validLine)||
  !Array.isArray(monthly.incompletos)||typeof monthly.completo!=="boolean"||
  !cash.receivable||!cash.payable||!cash.warnings||
  !Array.isArray(cash.warnings.incoming)||!Array.isArray(cash.warnings.outgoing)||
  !Array.isArray(cash.receivable.upcoming)||!Array.isArray(cash.payable.upcoming))return null;
 // Falha fechada: não exibir resumo se F3 reporta total diferente da composição.
 let totalLines=0n;
 for(const line of monthly.linhas){totalLines+=BigInt(line.valorCent);if(totalLines>MAX)return null;}
 if(Number(totalLines)!==monthly.totalConhecidoCent)return null;
 const received=cash.receivable.creditedInMonthCent,
  toReceive=cash.receivable.expectedDueInMonthCent,
  paid=cash.payable.paidInMonthCent,
  due=monthly.totalConhecidoCent;
 const plannedIncome=sum(received,toReceive);
 if(plannedIncome===null||!validMoney(paid)||!validMoney(toReceive)||
  !validMoney(cash.payable.missingDueCount)||
  !validMoney(cash.receivable.missingDueCount))return null;
 const projectedNet=difference(plannedIncome,due),realizedNet=difference(received,paid);
 if(projectedNet===null||realizedNet===null)return null;
 const notices:string[]=[];
 if(!monthly.completo||monthly.incompletos.length>0)
  notices.push("Há contas a pagar com valores pendentes de conferência.");
 const migrated=typeof monthly.migradosAConferir==="number"?monthly.migradosAConferir:0;
 if(cash.warnings.incoming.length||cash.receivable.missingDueCount)
  notices.push("Há recebimentos sem conferência ou data válida.");
 if(cash.warnings.outgoing.length||cash.payable.missingDueCount)
  notices.push("Há pagamentos ou despesas que precisam de conferência.");
 return {
  month:monthly.competencia,
  projected:{incomingCent:plannedIncome,outgoingCent:due,netCent:projectedNet},
  realized:{incomingCent:received,outgoingCent:paid,netCent:realizedNet},
  incomeExpectedCent:toReceive,incomeConfirmedCent:received,
  billsDueCent:due,billsPaidCent:paid,
  incomingUpcoming:entries(cash.receivable.upcoming,monthly.competencia),
  outgoingUpcoming:entries(cash.payable.upcoming,monthly.competencia),
  partial:notices.length>0,notices,migratedToReview:migrated
 };
}
