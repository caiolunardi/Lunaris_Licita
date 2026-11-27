import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import NotificationsTool from "./NotificationsTool";
import type {IdentityState} from "../identity/session";

const admin:IdentityState={
 stage:"verified",source:"server",pending:false,message:null,
 profile:{id:"u1",name:"Admin",email:"admin@example.test"},
 companies:[],active:{id:"tenant-a",name:"Empresa",role:"ADMIN",
  permissions:{canRead:true,canWrite:true,canApprove:true}}
};
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{
 status,headers:{"content-type":"application/json"}});
const state={preference:{id:"p",ativo:0,dias_semana_json:"[1,2,3,4,5]",horarios_json:'["08:00"]',
 quantidade_proximos:5,remetente:null,versao:1,origem_dado:"NATIVO",conferencia:"VALIDADO"},
 recipients:[],history:[{id:"h1",data_referencia:"2026-11-26",horario:"08:00",estado:"BLOQUEADO_DADOS",
  quantidade_boletos:null,total_centavos:null,criado_em:null,enviado_em:null,erro:"resumo_bloqueado:titulo_inconsistente"}],
 dispatchEnabled:false,providerConfigured:false,cronEnabled:false,deliveryStatus:"x",timezone:"America/Sao_Paulo",
 operational:{code:"provedor_nao_configurado",label:"Provedor de e-mail não configurado: nenhum e-mail pode ser enviado.",
  providerConfigured:false,cronEnabled:false,paused:true,activeRecipients:0}};
const item=(id:string,v:string,d:number)=>({id,beneficiario:"Benef "+id,descricao:null,categoria:"Fornecedor",
 vencimento:v,nominalCent:1000,pendenteCent:1000,parcial:false,origem:"NATIVO",prevista:false,dias:d});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

describe("R158 - notificações",()=>{
 it("mostra estado operacional distinto e explica BLOQUEADO_DADOS no histórico",async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>json(state)));
  render(<NotificationsTool identity={admin}/>);
  expect((await screen.findAllByText(/Provedor de e-mail não configurado/)).length).toBeGreaterThan(0);
  expect(screen.getByText(/Resumo bloqueado por inconsistência de dados; nada foi enviado/)).toBeTruthy();
 });
 it("prévia envia os valores NÃO salvos do formulário e nunca usa PATCH",async()=>{
  const request=vi.fn(async(url:string,init?:RequestInit)=>{
   if(url.endsWith("/preview")){
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({days:[1,2,3,4,5],times:["08:00"],quantityProximos:2});
    return json({today:"2026-11-26",sendable:true,message:"ok",sent:false,sendAuthorized:false,persisted:false,
     email:{subject:"s",text:"t",html:"<p>x</p>",bytes:10},
     summary:{state:"COMPLETO",refDate:"2026-11-26",quantity:2,count:3,futureTotal:7,futureShown:2,
      groups:{vencidos:[item("a","2026-11-20",-6)],hoje:[],proximos:[item("b","2027-01-01",36),item("c","2028-01-01",401)]},
      subtotals:{vencidos:1000,hoje:0,proximos:2000},totalShownCent:3000,blockers:[],
      notices:[{code:"titulos_legados_incluidos",message:"Inclui títulos migrados"}]}});
   }
   return json(state);
  });
  vi.stubGlobal("fetch",request);
  render(<NotificationsTool identity={admin}/>);
  await screen.findAllByText(/Provedor de e-mail não configurado/);
  fireEvent.change(screen.getByLabelText("Quantidade de próximos vencimentos no aviso"),{target:{value:"2"}});
  fireEvent.click(screen.getByRole("button",{name:/Ver prévia com estes valores/}));
  await screen.findByText(/Mostrando 2 de 7 futuro/);
  expect(screen.getByText("Total dos títulos exibidos")).toBeTruthy();
  expect(screen.getByText("Inclui títulos migrados")).toBeTruthy();
  expect(request.mock.calls.some(([,init])=>(init as RequestInit|undefined)?.method==="PATCH")).toBe(false);
 });
 it("prévia bloqueada mostra diagnóstico e não oferece e-mail",async()=>{
  vi.stubGlobal("fetch",vi.fn(async(url:string)=>url.endsWith("/preview")?json({today:"2026-11-26",sendable:false,
   message:"b",sent:false,sendAuthorized:false,persisted:false,email:null,
   summary:{state:"BLOQUEADO",refDate:"2026-11-26",quantity:5,count:0,futureTotal:0,futureShown:0,
    groups:{vencidos:[],hoje:[],proximos:[]},subtotals:{vencidos:0,hoje:0,proximos:0},totalShownCent:0,
    blockers:[{code:"titulo_inconsistente",message:"Há título marcado como INCONSISTENTE.",affected:1}],notices:[]}}):json(state)));
  render(<NotificationsTool identity={admin}/>);
  await screen.findAllByText(/Provedor de e-mail não configurado/);
  fireEvent.click(screen.getByRole("button",{name:/Ver prévia com estes valores/}));
  await waitFor(()=>expect(screen.getByText(/O resumo não pode ser enviado/)).toBeTruthy());
  expect(screen.queryByRole("button",{name:/Ver e-mail como será recebido/})).toBeNull();
 });
});
