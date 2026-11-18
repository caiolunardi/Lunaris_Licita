import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import IncomePanel from "./IncomePanel";
import FinancialEvidence from "./FinancialEvidence";
import type {IdentityState} from "../identity/session";

const admin:IdentityState={stage:"verified",source:"server",pending:false,message:null,
 profile:{id:"u1",name:"Gestor",email:"dev@example.test"},companies:[],
 active:{id:"dev",name:"Lunaris DEV",role:"ADMIN",
  permissions:{canRead:true,canWrite:true,canApprove:true}}};
const res=(body:unknown,status=200)=>new Response(JSON.stringify(body),{
 status,headers:{"content-type":"application/json"}});
const month=new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",
 year:"numeric",month:"2-digit"}).formatToParts(new Date());
const currentMonth=month.find(x=>x.type==="year")!.value+"-"+
 month.find(x=>x.type==="month")!.value;
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("F7R receitas mensais",()=>{
 it("não envia dados na demonstração nem simula receita bancária",()=>{
  const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);
  render(<IncomePanel identity={{...admin,stage:"preview",source:"fixture"}}/>);
  expect(screen.getByText(/Entre com uma conta real/)).toBeTruthy();
  expect(fetcher).not.toHaveBeenCalled();
 });
 it("regra de salário cria competência por comando separado sem confirmar recebimento",async()=>{
  let materialized=false;
  const fetcher=vi.fn(async(url:string,init?:RequestInit)=>{
   if(url.includes("/income/rules/rule-1/materialize")&&init?.method==="POST"){
    const body=JSON.parse(String(init.body));
    expect(body.month).toBe(currentMonth);
    expect(typeof body.intentId).toBe("string");
    materialized=true;return res({id:"entry-1",replayed:false},201);
   }
   return res({month:currentMonth,rules:[{id:"rule-1",descricao:"Salário",
    fonte:"Empregador",categoria:"Trabalho",valor_cent:350000,
    dia_credito:31,primeira_competencia:"2026-01",ultima_competencia:null,
    ativa:1,versao:1}],
    entries:materialized?[{id:"entry-1",regra_id:"rule-1",competencia:currentMonth,
      descricao:"Salário",fonte:"Empregador",categoria:"Trabalho",valor_cent:350000,
      prevista_em:currentMonth+"-28",estado:"PENDENTE",versao:1}]:[],
    projected:materialized?[]:[{id:"previsao:rule-1:"+currentMonth,regra_id:"rule-1",
      competencia:currentMonth,descricao:"Salário",fonte:"Empregador",
      categoria:"Trabalho",valor_cent:350000,prevista_em:currentMonth+"-28",
      estado:"PREVISTO",versao:0}]});
  });
  vi.stubGlobal("fetch",fetcher);
  render(<IncomePanel identity={admin}/>);
  await screen.findByText("Previsão");
  fireEvent.click(screen.getByRole("button",{name:"Gerar "+currentMonth}));
  await waitFor(()=>expect(screen.getByText(/Competência criada/)).toBeTruthy());
  expect(screen.queryByText("Recebido")).toBeNull();
  expect(fetcher.mock.calls.filter(([url])=>url.includes("/income/rules/rule-1/materialize"))).toHaveLength(1);
 });
 it("nova renda recorrente envia valores em centavos sem empresa arbitrária no body",async()=>{
  let created=false;
  const fetcher=vi.fn(async(url:string,init?:RequestInit)=>{
   if(url.endsWith("/income/rules")&&init?.method==="POST"){
    const body=JSON.parse(String(init.body));
    expect(body).toMatchObject({descricao:"Aluguel",fonte:"Inquilino",
     categoria:"Moradia",valorCent:180050,diaCredito:10,
     primeiraCompetencia:currentMonth});
    expect(body).not.toHaveProperty("empresa_id");
    created=true;return res({id:"rule-2",replayed:false},201);
   }
   return res({month:currentMonth,rules:created?[{id:"rule-2",descricao:"Aluguel",
    fonte:"Inquilino",categoria:"Moradia",valor_cent:180050,dia_credito:10,
    primeira_competencia:currentMonth,ultima_competencia:null,ativa:1,versao:1}]:[],
    entries:[],projected:[]});
  });
  vi.stubGlobal("fetch",fetcher);
  render(<IncomePanel identity={admin}/>);
  await screen.findByText(/Nenhum salário ou aluguel/);
  fireEvent.click(screen.getByRole("button",{name:"Nova receita"}));
  fireEvent.change(screen.getByLabelText("Descrição"),{target:{value:"Aluguel"}});
  fireEvent.change(screen.getByLabelText("De quem ou de onde?"),{target:{value:"Inquilino"}});
  fireEvent.change(screen.getByLabelText("Categoria"),{target:{value:"Moradia"}});
  fireEvent.change(screen.getByLabelText("Valor (R$)"),{target:{value:"1.800,50"}});
  fireEvent.change(screen.getByLabelText("Dia previsto a cada mês"),{target:{value:"10"}});
  fireEvent.click(screen.getByRole("button",{name:"Salvar receita"}));
  await waitFor(()=>expect(created).toBe(true));
 });
});
describe("F7X comprovantes",()=>{
 it("solicita configuração de Drive antes de escolher arquivo",async()=>{
  const fetcher=vi.fn(async(url:string,_init?:RequestInit)=>{
   if(url.endsWith("/storage"))return res({connected:false,folderConfigured:false});
   return res({items:[]});
  });
  vi.stubGlobal("fetch",fetcher);
  render(<FinancialEvidence identity={admin} type="receita-lancamento" id="entry-1"/>);
  fireEvent.click(screen.getByRole("button",{name:/Comprovantes do registro/}));
  await screen.findByText(/Nenhum arquivo associado/);
  fireEvent.click(screen.getByRole("button",{name:/Anexar comprovante/}));
  expect(await screen.findByRole("link",{name:/Configurar Google Drive/})).toBeTruthy();
  expect(fetcher.mock.calls.some(([url,init])=>url.includes("/finance-evidence/")&&
   init?.method==="POST")).toBe(false);
 });
 it("não expõe comprovantes à conta sem sessão verificada",()=>{
  const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);
  render(<FinancialEvidence identity={{...admin,stage:"denied",active:null}}
   type="receita-lancamento" id="entry-1"/>);
  expect(screen.queryByRole("button",{name:/Comprovantes do registro/})).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
 });
});
