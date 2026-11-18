import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import FinancePage from "./FinancePage";
import type {IdentityState} from "../identity/session";
import type {MonthlySummary} from "./types";
import type {Summary} from "../cash/types";
import {monthLocal} from "./types";

const month=monthLocal();
const admin:IdentityState={stage:"verified",source:"server",pending:false,message:null,
 profile:{id:"user-dev",name:"Gestor",email:"dev@example.test"},
 companies:[],active:{id:"dev",name:"Lunaris DEV",role:"ADMIN",
 permissions:{canRead:true,canWrite:true,canApprove:true}}};
const summary:MonthlySummary={competencia:month,totalConhecidoCent:0,completo:true,
 incompletos:[],linhas:[],regraDuplicadaNoTotal:false};
const cash:Summary={month,today:month+"-18",currentMonth:month,eligibleForSpendEstimate:true,
 payable:{outstandingToEndCent:0,dueInMonthCent:0,overdueBeforeMonthCent:0,
  paidInMonthCent:0,recurringNotMaterializedCent:0,openCount:0,missingDueCount:0,upcoming:[]},
 receivable:{expectedDueInMonthCent:700000,overdueBeforeMonthCent:0,creditedInMonthCent:0,
  retainedInMonthCent:0,remainingTotalCent:700000,openCount:1,missingDueCount:0,
  upcoming:[{id:"salario-previsto",due:month+"-05",name:"Salário (recorrente)",
   amountCent:700000,overdue:false,kind:"personal-income-forecast"}]},
 warnings:{incoming:[],outgoing:[]},basis:"Teste sem saldo bancário"};
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),
 {status,headers:{"content-type":"application/json"}});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("Fluxo mensal unificado em tenant DEV",()=>{
 it("consulta F3 + F7 com a mesma empresa e exibe salário previsto como entrada, sem afirmar crédito",async()=>{
  const calls:string[]=[];
  const request=vi.fn(async(url:string,_init?:RequestInit)=>{
   calls.push(url);
   if(url.includes("/dev/finance/monthly?month="+month))return response(summary);
   if(url.includes("/dev/cash/overview?month="+month))return response(cash);
   return response({error:"unexpected"},404);
  });
  vi.stubGlobal("fetch",request);
  render(<FinancePage mode="overview" identity={admin}
   onIdentity={vi.fn()} onNavigate={vi.fn()}/>);
  expect(await screen.findByText("Quanto entra, quanto sai e quanto sobra")).toBeTruthy();
  await waitFor(()=>expect(screen.getAllByText("R$ 7.000,00").length).toBeGreaterThan(0));
  expect(screen.getByText("Salário (recorrente)")).toBeTruthy();
  expect(screen.getByText(/A projeção inclui salário e aluguel/)).toBeTruthy();
  expect(calls.some(x=>x.includes("/dev/finance/monthly?month="+month))).toBe(true);
  expect(calls.some(x=>x.includes("/dev/cash/overview?month="+month))).toBe(true);
  expect(request.mock.calls.every(([_,init])=>!init?.method||init.method==="GET")).toBe(true);
  fireEvent.click(screen.getByRole("button",{name:"Realizado"}));
  expect(screen.getByRole("button",{name:"Realizado"}).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText("Valores confirmados")).toBeTruthy();
  expect(screen.getByText("Créditos efetivamente confirmados")).toBeTruthy();
 });
 it("quando F7 falha, recusa saldo inventado e não usa fallback de 0",async()=>{
  const request=vi.fn(async(url:string,_init?:RequestInit)=>
   url.includes("/cash/overview")?response({error:"f7_unavailable"},503):response(summary));
  vi.stubGlobal("fetch",request);
  render(<FinancePage mode="overview" identity={admin}
   onIdentity={vi.fn()} onNavigate={vi.fn()}/>);
  expect(await screen.findByText(/Não foi possível conciliar entradas e saídas/)).toBeTruthy();
  expect(screen.queryByText("Quanto entra, quanto sai e quanto sobra")).toBeNull();
  expect(screen.getByText("Balanço indisponível")).toBeTruthy();
 });
 it("oculta imediatamente números do tenant anterior antes de completar a nova consulta",async()=>{
  let releaseOther=()=>{};
  const gate=new Promise<void>(resolve=>{releaseOther=()=>resolve();});
  const request=vi.fn(async(url:string,_init?:RequestInit)=>{
   if(url.includes("/companies/operadora/"))await gate;
   return url.includes("/cash/overview")?response(cash):response(summary);
  });
  vi.stubGlobal("fetch",request);
  const navigator=vi.fn();
  const {rerender}=render(<FinancePage mode="overview" identity={admin}
   onIdentity={vi.fn()} onNavigate={navigator}/>);
  expect(await screen.findByText("Quanto entra, quanto sai e quanto sobra")).toBeTruthy();
  const other:IdentityState={...admin,active:{...admin.active!,id:"operadora",name:"Outra empresa"}};
  rerender(<FinancePage mode="overview" identity={other}
   onIdentity={vi.fn()} onNavigate={navigator}/>);
  expect(screen.queryByText("Quanto entra, quanto sai e quanto sobra")).toBeNull();
  releaseOther();
  expect(await screen.findByText("Quanto entra, quanto sai e quanto sobra")).toBeTruthy();
  expect(request.mock.calls.some(([url])=>url.includes("/companies/operadora/"))).toBe(true);
 });
 it("o resultado não é enviado para outra empresa nem depende de gravação",async()=>{
  const request=vi.fn(async(url:string,_init?:RequestInit)=>
   url.includes("/cash/overview")?response(cash):response(summary));
  vi.stubGlobal("fetch",request);
  const other:IdentityState={...admin,active:{...admin.active!,id:"operadora",name:"Empresa da operadora"}};
  render(<FinancePage mode="overview" identity={other}
   onIdentity={vi.fn()} onNavigate={vi.fn()}/>);
  expect(await screen.findByText("Quanto entra, quanto sai e quanto sobra")).toBeTruthy();
  expect(request.mock.calls.every(([url])=>url.includes("/companies/operadora/"))).toBe(true);
  expect(request.mock.calls.every(([_,init])=>!init?.method||init.method==="GET")).toBe(true);
 });
});
