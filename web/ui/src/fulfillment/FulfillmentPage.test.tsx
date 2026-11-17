import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import FulfillmentPage from "./FulfillmentPage";
import type {IdentityState} from "../identity/session";

const identity:IdentityState={
 stage:"verified",source:"server",pending:false,message:null,profile:null,companies:[],
 active:{id:"empresa-teste",name:"Empresa de teste",role:"OPERADOR",
  permissions:{canRead:true,canWrite:true,canApprove:false}}
};
const parent=(id:string,numero:string)=>({
 id,numero,situacao:"CONFIRMADO",origem_dado:"NATIVO",versao:1
});
const item=(id:string,compra:string,pedido:string,fornecedor:string)=>({
 id,compra_id:compra,numero_pedido:pedido,fornecedor_nome:fornecedor,
 numero_item:"1",descricao_exigida:"Computador sintético",unidade:"UN",
 quantidade_mil:1000,remaining_mil:1000,allocated_mil:0,valor_unit_cent:9000
});
const available=(empenho:string,numero:string,items:ReturnType<typeof item>[])=>({
 parent:{id:empenho,numero,origem_dado:"NATIVO",situacao:"CONFIRMADO",versao:1},items
});
const json=(value:unknown)=>new Response(JSON.stringify(value),{
 status:200,headers:{"content-type":"application/json"}
});

afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("F6 fonte de remessa, vários fornecedores e paginação",()=>{
 it("carrega outros empenhos e diferencia duas compras do mesmo item, sem escrita",async()=>{
  const request=vi.fn(async(url:string,_init?:RequestInit)=>{
   if(url.includes("/fulfillment/shipments?"))return json({items:[],nextCursor:null});
   if(url.includes("/commercial/commitments?limit=50&after=ep1"))
    return json({items:[parent("ep2","NE B")],nextCursor:null});
   if(url.includes("/commercial/commitments?limit=50"))
    return json({items:[parent("ep1","NE A")],nextCursor:"ep1"});
   if(url.includes("/fulfillment/commitments/ep2/available-to-ship"))
    return json(available("ep2","NE B",[
     item("ci-um","cp-um","PED B1","Fornecedor Um"),
     item("ci-dois","cp-dois","PED B2","Fornecedor Dois")
    ]));
   return new Response(null,{status:404});
  });
  vi.stubGlobal("fetch",request);
  render(<FulfillmentPage kind="shipments" identity={identity} onIdentity={vi.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Registrar remessa"}));
  fireEvent.click(await screen.findByRole("button",{name:"Carregar mais empenhos"}));
  await waitFor(()=>expect(screen.getByRole("option",{name:"NE B"})).toBeTruthy());
  expect(screen.queryByRole("button",{name:"Carregar mais empenhos"})).toBeNull();
  fireEvent.change(screen.getByRole("combobox",{name:"Empenho de origem"}),{target:{value:"ep2"}});
  expect(await screen.findByText("PED B1 · Fornecedor Um")).toBeTruthy();
  expect(screen.getByText("PED B2 · Fornecedor Dois")).toBeTruthy();
  expect(screen.getByRole("textbox",{name:/Nova quantidade item 1 · PED B1 · Fornecedor Um · linha ci-um/})).toBeTruthy();
  expect(screen.getByRole("textbox",{name:/Nova quantidade item 1 · PED B2 · Fornecedor Dois · linha ci-dois/})).toBeTruthy();
  expect(request.mock.calls.every(([,init])=>!init||!init.method||init.method==="GET")).toBe(true);
 });
 it("ignora resposta antiga ao trocar rapidamente o empenho de origem",async()=>{
  let resolvePrevious!:(value:Response)=>void;
  const request=vi.fn(async(url:string,_init?:RequestInit)=>{
   if(url.includes("/fulfillment/shipments?"))return json({items:[],nextCursor:null});
   if(url.includes("/commercial/commitments?"))
    return json({items:[parent("ep1","NE A"),parent("ep2","NE B")],nextCursor:null});
   if(url.includes("/fulfillment/commitments/ep1/available-to-ship"))
    return new Promise<Response>(resolve=>{resolvePrevious=resolve;});
   if(url.includes("/fulfillment/commitments/ep2/available-to-ship"))
    return json(available("ep2","NE B",[item("ci2","cp2","PED B","Fornecedor Atual")]));
   return new Response(null,{status:404});
  });
  vi.stubGlobal("fetch",request);
  render(<FulfillmentPage kind="shipments" identity={identity} onIdentity={vi.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Registrar remessa"}));
  await waitFor(()=>expect(screen.getByRole("option",{name:"NE B"})).toBeTruthy());
  const selector=screen.getByRole("combobox",{name:"Empenho de origem"});
  fireEvent.change(selector,{target:{value:"ep1"}});
  await waitFor(()=>expect(request.mock.calls.some(([u])=>u.includes("/ep1/available-to-ship"))).toBe(true));
  fireEvent.change(selector,{target:{value:"ep2"}});
  expect(await screen.findByText("PED B · Fornecedor Atual")).toBeTruthy();
  await act(async()=>{
   resolvePrevious(json(available("ep1","NE A",[item("ci1","cp1","PED A","Fornecedor Antigo")])));
  });
  expect(screen.getByText("PED B · Fornecedor Atual")).toBeTruthy();
  expect(screen.queryByText("PED A · Fornecedor Antigo")).toBeNull();
 });
});

describe("F6 → F7 sem criar créditos bancários",()=>{
 it("exibe caminho para parcelas de notas internas, apenas navegação",async()=>{
  const navigate=vi.fn();
  const request=vi.fn(async(url:string,_init?:RequestInit)=>{
   if(url.includes("/fulfillment/invoices?"))return json({items:[],nextCursor:null});
   return new Response(null,{status:404});
  });
  vi.stubGlobal("fetch",request);
  render(<FulfillmentPage kind="invoices" identity={identity} onIdentity={vi.fn()} onNavigate={navigate}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Acompanhar parcelas na F7"}));
  expect(navigate).toHaveBeenCalledTimes(1);
  expect(navigate).toHaveBeenCalledWith("receivables");
  expect(request.mock.calls.every(([,init])=>!init||!init.method||init.method==="GET")).toBe(true);
 });
});
describe("F6 edição de conferência cumulativa",()=>{
 it("preserva recusa existente e motivo ao mudar apenas a quantidade aceita",async()=>{
  const row={id:"sh1",empenho_id:"ep1",empenho_numero:"NE A",
   situacao:"DESPACHADO",versao:1,origem_dado:"NATIVO",conferencia:"VALIDADO"};
  const item={id:"si1",compra_item_id:"ci1",compra_id:"cp1",
   numero_pedido:"PED A",fornecedor_nome:"Fornecedor Um",numero_item:"1",
   descricao_exigida:"Computador",unidade:"UN",quantidade_mil:2000,
   quantidade_aceita_mil:500,quantidade_recusada_mil:1000,
   motivo_recusa:"Produto avariado",versao:1};
  const posted:{intentId:string;quantidadeAceitaMil:number;quantidadeRecusadaMil:number;motivoRecusa:string}[]=[];
  const request=vi.fn(async(url:string,init?:RequestInit)=>{
   if(url.includes("/shipments/sh1/acceptances")&&init?.method==="POST"){
    const payload=JSON.parse(String(init.body)) as typeof posted[number];
    posted.push(payload);
    return json({intentId:payload.intentId,replayed:false});
   }
   if(url.includes("/shipments/sh1"))return json({item:row,items:[item]});
   if(url.includes("/fulfillment/shipments?"))return json({items:[row],nextCursor:null});
   return new Response(null,{status:404});
  });
  vi.stubGlobal("fetch",request);
  render(<FulfillmentPage kind="shipments" identity={identity} onIdentity={vi.fn()}/>);
  fireEvent.click(await screen.findByRole("button",{name:"Abrir ficha"}));
  expect(await screen.findByText(/Conferência de itens: 0 de 1/)).toBeTruthy();
  const accepted=screen.getByRole("textbox",{name:/^Aceita item 1/}) as HTMLInputElement;
  const refused=screen.getByRole("textbox",{name:/^Recusada item 1/}) as HTMLInputElement;
  const reason=screen.getByRole("textbox",{name:/^Motivo de recusa item 1/}) as HTMLInputElement;
  expect(refused.value).toBe("1");
  expect(reason.value).toBe("Produto avariado");
  fireEvent.change(accepted,{target:{value:""}});
  fireEvent.click(screen.getByRole("button",{name:/^Salvar aceite de item 1/}));
  expect(screen.getByRole("alert").textContent).toMatch(/Quantidade aceita/);
  expect(posted).toHaveLength(0);
  fireEvent.change(accepted,{target:{value:"0,7"}});
  expect(refused.value).toBe("1");
  expect(reason.value).toBe("Produto avariado");
  fireEvent.click(screen.getByRole("button",{name:/^Salvar aceite de item 1/}));
  await waitFor(()=>expect(posted).toHaveLength(1));
  expect(posted[0].quantidadeAceitaMil).toBe(700);
  expect(posted[0].quantidadeRecusadaMil).toBe(1000);
  expect(posted[0].motivoRecusa).toBe("Produto avariado");
 });
});
