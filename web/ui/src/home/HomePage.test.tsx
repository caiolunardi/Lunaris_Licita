import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import HomePage from "./HomePage";
import type {IdentityState} from "../identity/session";

const NOW=new Date("2026-12-20T13:00:00Z");
const active={id:"e1",name:"Empresa",role:"OPERADOR" as const,permissions:{canRead:true,canWrite:true,canApprove:false}};
const identity:IdentityState={stage:"verified",source:"server",pending:false,message:null,
 profile:{id:"u",name:"Operadora",email:"operadora@invalid.test"},companies:[],active};
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{"content-type":"application/json"}});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
const tender=(id:string,patch:Record<string,unknown>)=>({id,orgao_id:"o1",orgao_nome:"Prefeitura de Exemplo",
 numero:"Pregão "+id,ano:2026,modalidade:null,objeto:null,portal:null,url_processo:null,limite_proposta_em:null,
 inicio_disputa_em:null,decisao_participacao:"PARTICIPAR",situacao_participacao:"EM_PREPARACAO",responsavel_texto:null,
 observacoes:null,encerrada_em:null,motivo_encerramento:null,origem_dado:"NATIVO",conferencia:"VALIDADO",versao:1,...patch});
const summary={month:"2026-12",today:"2026-12-20",currentMonth:"2026-12",eligibleForSpendEstimate:true,
 payable:{outstandingToEndCent:0,dueInMonthCent:0,overdueBeforeMonthCent:0,paidInMonthCent:0,recurringNotMaterializedCent:0,
  openCount:1,missingDueCount:0,upcoming:[{id:"b1",due:"2026-12-10",name:"Fornecedor Sul",amountCent:150000,overdue:true,kind:"title"}]},
 receivable:{expectedDueInMonthCent:0,overdueBeforeMonthCent:0,creditedInMonthCent:0,retainedInMonthCent:0,remainingTotalCent:0,
  openCount:1,missingDueCount:0,upcoming:[{id:"p1",due:"2026-12-05",name:"Parcela 1 · NF 123",amountCent:50000,overdue:true}]},
 warnings:{outgoing:[],incoming:[]},basis:"teste"};

function server(fail?:string){
 const urls:string[]=[];
 vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
  if(init?.method&&init.method!=="GET")throw Error("Início não grava nada: "+url);
  urls.push(url);
  if(fail&&url.includes(fail))return json({error:"x"},503);
  if(url.includes("/licitacoes?")&&url.includes("state=inbox"))
   return json({items:[tender("op",{decisao_participacao:"PENDENTE",situacao_participacao:"EM_ANALISE"})],nextCursor:null});
  if(url.includes("/licitacoes?")&&!url.includes("after="))
   return json({items:[tender("1",{limite_proposta_em:"2026-12-20T17:00:00Z"})],nextCursor:"1"});
  if(url.includes("/licitacoes?"))
   return json({items:[tender("2",{situacao_participacao:"AGUARDANDO_DISPUTA",inicio_disputa_em:"2026-12-18T12:00:00Z"})],nextCursor:null});
  if(url.includes("/cash/overview?"))return json(summary);
  if(url.includes("/fulfillment/shipments?"))return json({items:[{id:"s1",empenho_id:"e9",empenho_numero:"2026NE7",
   situacao:"DESPACHADO",versao:1,origem_dado:"NATIVO",conferencia:"VALIDADO"}],nextCursor:null});
  throw Error("Unexpected "+url);
 }));
 return urls;
}
const props=()=>({onIdentity:vi.fn(),onGoTo:vi.fn(),onOpenRecord:vi.fn(),onOpenPayables:vi.fn(),now:NOW});

it("UX-01 etapa 4: Início lista o que fazer agora e cada linha abre a ficha certa, só com leituras",async()=>{
 const urls=server(),p=props();
 render(<HomePage identity={identity} {...p}/>);
 expect(await screen.findByRole("heading",{name:"6 coisas para fazer"})).toBeTruthy();
 const rows=within(document.querySelector(".home-list") as HTMLElement).getAllByRole("listitem").map(li=>li.querySelector("strong")!.textContent);
 expect(rows).toEqual([
  "Parcela atrasada desde 05/12","Conta atrasada desde 10/12","Enviar a proposta até hoje às 14:00",
  "Registrar o resultado: a disputa foi em 18/12","Anotar a entrega e a conferência do órgão",
  "1 oportunidade esperando a decisão de participar"]);
 expect(screen.getByText("3 atrasados ou para hoje")).toBeTruthy();
 // A oportunidade do PNCP fica na linha de Oportunidades, não como licitação solta.
 expect(screen.queryByText(/Pregão op/)).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"Ver oportunidades"}));
 expect(p.onGoTo).toHaveBeenLastCalledWith("opportunities");

 fireEvent.click(screen.getByRole("button",{name:"Abrir parcela atrasada Parcela 1 · NF 123"}));
 expect(p.onOpenRecord).toHaveBeenLastCalledWith("receivables","p1");
 fireEvent.click(screen.getByRole("button",{name:"Ver conta de Fornecedor Sul em 6. Boletos e contas"}));
 expect(p.onOpenPayables).toHaveBeenLastCalledWith("Fornecedor Sul");
 fireEvent.click(screen.getByRole("button",{name:"Abrir licitação Pregão 2"}));
 expect(p.onOpenRecord).toHaveBeenLastCalledWith("tenders","2");
 fireEvent.click(screen.getByRole("button",{name:"Abrir envio do empenho 2026NE7"}));
 expect(p.onOpenRecord).toHaveBeenLastCalledWith("shipments","s1");
 fireEvent.click(screen.getByRole("button",{name:/^2\. Empenhos/}));
 expect(p.onGoTo).toHaveBeenLastCalledWith("commitments");
 fireEvent.click(screen.getByRole("button",{name:"Oportunidades"}));
 expect(p.onGoTo).toHaveBeenLastCalledWith("opportunities");

 expect(urls.some(u=>u.includes("/licitacoes?")&&u.includes("after=1"))).toBe(true);
 expect(urls.every(u=>u.startsWith("/api/v1/companies/e1/"))).toBe(true);
 expect(screen.queryByRole("alert")).toBeNull();
});

it("UX-01 etapa 4: fonte que falha é avisada, sem fingir que não há nada",async()=>{
 server("/fulfillment/shipments");
 render(<HomePage identity={identity} {...props()}/>);
 expect(await screen.findByRole("alert")).toBeTruthy();
 expect(screen.getByRole("alert").textContent).toMatch(/Não foi possível conferir os envios agora\. A lista acima pode estar incompleta\./);
 expect(screen.getByText("Enviar a proposta até hoje às 14:00")).toBeTruthy();
 expect(screen.queryByText("Anotar a entrega e a conferência do órgão")).toBeNull();
 expect(screen.queryByText("Tudo em dia por aqui")).toBeNull();
});

it("UX-01 etapa 4: na demonstração usa só os exemplos fictícios, sem rede",async()=>{
 const fetchSpy=vi.fn();vi.stubGlobal("fetch",fetchSpy);
 const p=props();
 render(<HomePage identity={{...identity,stage:"preview",source:"fixture",profile:null,
  active:{...active,id:"f1-demo-aurora",name:"Empresa Aurora (fictícia)"}}} {...p}/>);
 expect(screen.getByText(/Os itens abaixo vêm dos exemplos fictícios desta empresa/)).toBeTruthy();
 expect(screen.getByText("Anotar a entrega e a conferência do órgão")).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:/^Abrir envio do empenho/}));
 expect(p.onOpenRecord).toHaveBeenLastCalledWith("shipments","f6-demo-shipment-1");
 expect(fetchSpy).not.toHaveBeenCalled();
});

it("UX-01 etapa 4: sem empresa pede para escolher uma",()=>{
 const p=props();
 render(<HomePage identity={{...identity,active:null}} {...p}/>);
 fireEvent.click(screen.getByRole("button",{name:"Escolher empresa"}));
 expect(p.onIdentity).toHaveBeenCalledOnce();
});
