import {describe,expect,it} from "vitest";
import {unifyMonthFlow} from "./month-flow";
import type {MonthlySummary} from "./types";
import type {Summary} from "../cash/types";

const month="2026-11";
const monthly:MonthlySummary={competencia:month,totalConhecidoCent:350000,
 completo:true,incompletos:[],regraDuplicadaNoTotal:false,
 linhas:[
  {id:"title-1",tipo:"TITULO",valorCent:250000,situacao:"ABERTO",recorrenciaId:null},
  {id:"rule-1",tipo:"PREVISAO_RECORRENTE",valorCent:100000,situacao:"PREVISTO",recorrenciaId:"rule-1"}
 ]};
const cash:Summary={
 month,today:"2026-11-18",currentMonth:month,eligibleForSpendEstimate:true,
 payable:{outstandingToEndCent:350000,dueInMonthCent:350000,overdueBeforeMonthCent:0,
  paidInMonthCent:0,recurringNotMaterializedCent:100000,openCount:2,missingDueCount:0,
  upcoming:[{id:"title-1",due:"2026-11-20",name:"Financiamento",amountCent:250000,overdue:false},
   {id:"rule-1",due:"2026-11-28",name:"Condomínio",amountCent:100000,overdue:false}]},
 receivable:{expectedDueInMonthCent:700000,overdueBeforeMonthCent:0,
  creditedInMonthCent:0,retainedInMonthCent:0,remainingTotalCent:700000,openCount:1,
  missingDueCount:0,upcoming:[{id:"previsao:salario:2026-11",due:"2026-11-05",
   name:"Salário (recorrente)",amountCent:700000,overdue:true,kind:"personal-income-forecast"}]},
 warnings:{outgoing:[],incoming:[]},basis:"Previsões não são saldo"
};

describe("F7R - fluxo unificado do mês",()=>{
 it("inclui salário ainda não materializado como entrada PREVISTA, nunca como crédito",()=>{
  const out=unifyMonthFlow(monthly,cash)!;
  expect(out.projected).toEqual({incomingCent:700000,outgoingCent:350000,netCent:350000});
  expect(out.realized).toEqual({incomingCent:0,outgoingCent:0,netCent:0});
  expect(out.incomingUpcoming[0].name).toContain("Salário");
  expect(out.outgoingUpcoming).toHaveLength(2);
  expect(out.partial).toBe(false);
 });
 it("ao confirmar salário, retira previsão duplicada e atualiza apenas o realizado",()=>{
  const now=unifyMonthFlow(monthly,{...cash,receivable:{...cash.receivable,
   expectedDueInMonthCent:0,creditedInMonthCent:700000,upcoming:[]}})!;
  expect(now.projected.incomingCent).toBe(700000);
  expect(now.realized.incomingCent).toBe(700000);
  expect(now.realized.netCent).toBe(700000);
  expect(now.incomingUpcoming).toHaveLength(0);
 });
 it("pagamentos confirmados aparecem no realizado, e contas do mês não são somadas duas vezes",()=>{
  const out=unifyMonthFlow(monthly,{...cash,payable:{...cash.payable,paidInMonthCent:120000}})!;
  expect(out.projected.outgoingCent).toBe(350000);
  expect(out.realized.outgoingCent).toBe(120000);
  expect(out.realized.netCent).toBe(-120000);
 });
 it("déficit recebe valor negativo sem perder a sinalização, mesmo em centavos",()=>{
  const out=unifyMonthFlow(monthly,{...cash,receivable:{...cash.receivable,
   expectedDueInMonthCent:200000}})!;
  expect(out.projected.netCent).toBe(-150000);
 });
 it("não cruza competências nem aceita total F3 diferente da soma das linhas",()=>{
  expect(unifyMonthFlow(monthly,{...cash,month:"2026-12"})).toBeNull();
  expect(unifyMonthFlow({...monthly,totalConhecidoCent:350001},cash)).toBeNull();
 });
 it("valores ausentes ou gigantes são recusados sem virar zero",()=>{
  expect(unifyMonthFlow(monthly,{...cash,receivable:{...cash.receivable,
   creditedInMonthCent:Number.MAX_SAFE_INTEGER}})).toBeNull();
  expect(unifyMonthFlow(monthly,{...cash,receivable:{...cash.receivable,
   expectedDueInMonthCent:NaN}})).toBeNull();
 });
 it("marca visivelmente incompletos de origem F3 ou F7",()=>{
  const out=unifyMonthFlow({...monthly,completo:false,incompletos:["title-2"]},
   {...cash,warnings:{incoming:["Há parcela antiga sem conferência"],outgoing:[]}})!;
  expect(out.partial).toBe(true);
  expect(out.notices).toHaveLength(2);
 });
 it("o resumo curto exclui itens de outros meses sem esconder projeção do salário",()=>{
  const withExtra={...cash,receivable:{...cash.receivable,upcoming:[
   ...cash.receivable.upcoming,{id:"other-month",due:"2026-12-04",
    name:"Aluguel de dezembro",amountCent:300000,overdue:false}]}
  };
  const out=unifyMonthFlow(monthly,withExtra)!;
  expect(out.incomingUpcoming.map(x=>x.id)).toEqual(["previsao:salario:2026-11"]);
 });
});
