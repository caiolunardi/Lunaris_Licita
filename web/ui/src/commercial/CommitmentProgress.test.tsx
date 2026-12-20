import {cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import CommercialPage from "./CommercialPage";
import FulfillmentPage from "../fulfillment/FulfillmentPage";
import CashPage from "../cash/CashPage";
import FinancePage from "../finance/FinancePage";
import type {IdentityState} from "../identity/session";

// UX-01 etapa 3: do envio ao recebimento, com o caso parcial do cronograma.
const identity:IdentityState={stage:"verified",source:"server",pending:false,message:null,
 profile:{id:"u",name:"Operadora",email:"operadora@invalid.test"},companies:[],
 active:{id:"e1",name:"Empresa",role:"OPERADOR",permissions:{canRead:true,canWrite:true,canApprove:false}}};
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{"content-type":"application/json"}});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

const commitment={id:"ep1",numero:"NE 2027/041",situacao:"CONFIRMADO",licitacao_id:"t1",licitacao_numero:"PE 90012/2027",
 orgao_nome:"Prefeitura de Exemplo",versao:1,origem_dado:"NATIVO",conferencia:"VALIDADO"};
const line={id:"ei1",empenho_id:"ep1",licitacao_item_id:"li1",quantidade_mil:5000,valor_unit_cent:900,versao:1,
 origem_dado:"NATIVO",numero_item:"1",descricao_exigida:"Caneta azul",unidade:"CX",quantidade_ganha_mil:8000,resultado:"GANHO"};
const product={numero_item:"1",descricao_exigida:"Caneta azul",unidade:"CX"};
const parent={id:"ep1",numero:"NE 2027/041",versao:1,origem_dado:"NATIVO",situacao:"CONFIRMADO"};
const shipmentRow={id:"sh1",empenho_id:"ep1",empenho_numero:"NE 2027/041",situacao:"DESPACHADO",versao:1,
 origem_dado:"NATIVO",conferencia:"VALIDADO",data_despacho:"2027-02-10",codigo_rastreio:"BR123"};
const invoiceRow={id:"nf1",empenho_id:"ep1",empenho_numero:"NE 2027/041",numero:"123",situacao:"EMITIDA",versao:1,
 origem_dado:"NATIVO",conferencia:"VALIDADO",valor_documento_cent:1800};
const account=(id:string,parcela:number,credit:number,retained:number,balance:number)=>({id,nota_fiscal_id:"nf1",parcela,
 valor_bruto_cent:900,retencao_prevista_cent:null,vencimento:null,cancelada:0,origem_dado:"NATIVO",conferencia:"VALIDADO",
 versao:1,saldo_cent:balance,estado_saldo:"CONFERIDO",creditado_cent:credit,retido_cent:retained,nf_numero:"123",nf_serie:"1",
 nf_situacao:"EMITIDA",nf_versao:1,nf_origem:"NATIVO",nf_conferencia:"VALIDADO",empenho_id:"ep1",
 empenho_numero:"NE 2027/041",licitacao_id:"t1"});

/** Caso parcial do cronograma: 8 ganhas, 5 empenhadas, 5 compradas, 3 enviadas (2 aceitas, 1 recusada),
 * nota de 2 em duas parcelas, a primeira recebida com retenção. */
function partialCase(fail:string|null=null){
 const urls:string[]=[],methods:string[]=[];
 const fetch=vi.fn(async(url:string,init?:RequestInit)=>{
  urls.push(url);methods.push(init?.method||"GET");
  if(fail&&url.includes(fail))return json({error:"unavailable"},503);
  if(url.endsWith("/commercial/commitments/ep1"))return json({item:commitment,items:[line]});
  if(url.endsWith("/commercial/commitments/ep1/available"))return json({parent:commitment,items:[{...line,allocated_mil:5000,remaining_mil:0}]});
  if(url.endsWith("/fulfillment/commitments/ep1/available-to-ship"))return json({parent,items:[{...product,id:"ci1",compra_id:"cp1",
   empenho_item_id:"ei1",numero_pedido:"PED 1",fornecedor_nome:"Fornecedor Sul",quantidade_mil:5000,allocated_mil:3000,remaining_mil:2000}]});
  if(url.endsWith("/fulfillment/commitments/ep1/available-to-invoice"))return json({parent,items:[{...product,id:"ei1",
   empenho_item_id:"ei1",quantidade_mil:5000,valor_unit_cent:900,allocated_mil:2000,remaining_mil:3000}]});
  if(url.includes("/commercial/purchases?"))return json({items:[
   {id:"cp1",numero:"PED 1",situacao:"CONFIRMADA",empenho_id:"ep1",fornecedor_nome:"Fornecedor Sul",versao:1,origem_dado:"NATIVO",conferencia:"VALIDADO"},
   {id:"cp2",numero:"PED 2",situacao:"CONFIRMADA",empenho_id:"ep2",fornecedor_nome:"Outro processo",versao:1,origem_dado:"NATIVO",conferencia:"VALIDADO"}],nextCursor:null});
  if(url.includes("/fulfillment/shipments?"))return json({items:[shipmentRow,{...shipmentRow,id:"sh2",empenho_id:"ep2"}],nextCursor:null});
  if(url.endsWith("/fulfillment/shipments/sh1"))return json({item:shipmentRow,items:[{...product,id:"si1",compra_item_id:"ci1",
   compra_id:"cp1",empenho_item_id:"ei1",quantidade_mil:3000,quantidade_aceita_mil:2000,quantidade_recusada_mil:1000,
   motivo_recusa:"Caixa amassada",versao:2}]});
  if(url.includes("/fulfillment/invoices?"))return json({items:[invoiceRow],nextCursor:null});
  if(url.includes("/cash/receivables?"))return json({items:[account("p1",1,800,100,0),account("p2",2,0,0,900),
   {...account("p9",1,0,0,500),empenho_id:"ep2"}],nextCursor:null});
  if(url.endsWith("/commercial/tenders/t1/available"))return json({parent:{id:"t1",numero:"PE 90012/2027",versao:1,origem_dado:"NATIVO"},
   items:[{...product,id:"li1",quantidade_ganha_mil:8000,allocated_mil:5000,remaining_mil:3000}]});
  throw Error("Unexpected "+url);
 });
 vi.stubGlobal("fetch",fetch);
 const onOpenRecord=vi.fn(),onStartFrom=vi.fn(),onOpenPayables=vi.fn();
 render(<CommercialPage kind="commitments" identity={identity} onIdentity={vi.fn()} onNavigate={vi.fn()} recordId="ep1"
  onRecord={vi.fn()} onOpenRecord={onOpenRecord} onStartFrom={onStartFrom} onOpenPayables={onOpenPayables}/>);
 return {urls,methods,onOpenRecord,onStartFrom,onOpenPayables};
}
const progressRow=async()=>{
 const table=(await screen.findByRole("heading",{name:"Andamento dos produtos"})).closest(".f6-progress")!;
 return within(table as HTMLElement).getAllByRole("row")[1];
};

describe("ficha do empenho: o que já foi feito e o que falta",()=>{
 it("mostra o andamento de cada etapa, o que falta e separa o fornecedor do dinheiro do órgão",async()=>{
  const {urls,methods,onOpenRecord,onStartFrom,onOpenPayables}=partialCase();
  expect(await screen.findByText("Item 1: enviar 2 CX.")).toBeTruthy();
  const row=await progressRow();
  await waitFor(()=>expect(within(row).getAllByRole("cell").map(c=>c.textContent))
   .toEqual(["1","Caneta azul","5 CX","5 CX","3 CX","2 CX","1 CX","2 CX"]));
  expect(screen.getByText("Item 1: resolver 1 CX recusadas pelo órgão (trocar ou reenviar).")).toBeTruthy();
  expect(screen.getByText("Item 1: faturar 3 CX (registrar nota fiscal).")).toBeTruthy();
  expect(screen.getByText("Receber a parcela 2 da NF 123: falta R$ 9,00.")).toBeTruthy();
  expect(screen.getByText("Licitação, item 1: 3 CX ganhas ainda sem empenho.")).toBeTruthy();
  expect(screen.queryByText(/comprar .* CX\./)).toBeNull();
  // Recebido do órgão: só as parcelas deste empenho, sem nada do fornecedor.
  const receive=screen.getByRole("heading",{name:"Recebido do órgão"}).closest(".f6-receive") as HTMLElement;
  expect(within(receive).getByText("R$ 8,00")).toBeTruthy();
  expect(within(receive).getByText("R$ 1,00")).toBeTruthy();
  expect(within(receive).getAllByText("R$ 9,00").length).toBeGreaterThan(0);
  expect(within(receive).queryByText(/Fornecedor/)).toBeNull();
  expect(within(receive).queryByText(/R\$ 5,00/)).toBeNull();
  const pay=screen.getByRole("heading",{name:"Pagamentos ao fornecedor"}).closest(".f6-pay") as HTMLElement;
  expect(within(pay).getByText(/O Licita ainda não liga um boleto a uma compra/)).toBeTruthy();
  fireEvent.click(within(pay).getByRole("button",{name:/Ver boletos de Fornecedor Sul/}));
  expect(onOpenPayables).toHaveBeenCalledWith("Fornecedor Sul");
  expect(within(pay).queryByText(/Outro processo/)).toBeNull();
  // Cada linha abre a ficha certa.
  fireEvent.click(screen.getByRole("button",{name:"Abrir compra PED 1"}));
  fireEvent.click(screen.getByRole("button",{name:"Abrir Envio de 10/02/2027"}));
  fireEvent.click(screen.getByRole("button",{name:"Abrir NF 123"}));
  fireEvent.click(screen.getByRole("button",{name:"Abrir parcela 2 da NF 123"}));
  expect(onOpenRecord.mock.calls).toEqual([["purchases","cp1"],["shipments","sh1"],["invoices","nf1"],["receivables","p2"]]);
  fireEvent.click(screen.getByRole("button",{name:/Registrar envio deste empenho/}));
  fireEvent.click(screen.getByRole("button",{name:/Registrar nota fiscal deste empenho/}));
  expect(onStartFrom.mock.calls).toEqual([
   [{page:"shipments",parentId:"ep1",label:"NE 2027/041 · Prefeitura de Exemplo"}],
   [{page:"invoices",parentId:"ep1",label:"NE 2027/041 · Prefeitura de Exemplo"}]]);
  // Só leituras; a parcela é buscada pelo número do empenho.
  expect(methods.every(m=>m==="GET")).toBe(true);
  expect(urls.some(u=>u.includes("/cash/receivables?state=all&q=NE%202027%2F041&limit=50"))).toBe(true);
  expect(urls.filter(u=>/\/fulfillment\/shipments\/sh/.test(u))).toEqual(["/api/v1/companies/e1/fulfillment/shipments/sh1"]);
 });
 it("fonte que falha aparece como não conferida, nunca como zero",async()=>{
  partialCase("/available-to-ship");
  expect(await screen.findByText("Não foi possível conferir os envios aqui. Confira em 4. Envios.")).toBeTruthy();
  const row=await progressRow();
  await waitFor(()=>expect(within(row).getAllByRole("cell")[4].textContent).toBe("Não foi possível conferir aqui"));
  expect(within(row).getAllByRole("cell")[4].textContent).not.toMatch(/^0/);
  expect(screen.queryByText(/enviar .* CX\./)).toBeNull();
  // As outras colunas continuam com os números conferidos.
  expect(within(row).getAllByRole("cell")[7].textContent).toBe("2 CX");
 });
});

describe("fichas de envio, nota fiscal e parcela ligadas ao empenho",()=>{
 it("envio aberto da ficha do empenho não pede o empenho de novo e abre a ficha criada",async()=>{
  const sent:Record<string,unknown>[]=[],urls:string[]=[];
  vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
   urls.push(url);
   if(init?.method==="POST"){const p=JSON.parse(String(init.body));sent.push(p);return json({intentId:p.intentId,envioId:"sh9",replayed:false},201);}
   if(url.endsWith("/fulfillment/commitments/ep1/available-to-ship"))return json({parent,items:[{...product,id:"ci1",compra_id:"cp1",
    empenho_item_id:"ei1",numero_pedido:"PED 1",fornecedor_nome:"Fornecedor Sul",quantidade_mil:5000,allocated_mil:3000,remaining_mil:2000}]});
   if(url.endsWith("/fulfillment/shipments/sh9"))return json({item:{...shipmentRow,id:"sh9"},items:[{...product,id:"si9",
    compra_item_id:"ci1",compra_id:"cp1",numero_pedido:"PED 1",fornecedor_nome:"Fornecedor Sul",empenho_item_id:"ei1",
    quantidade_mil:2000,quantidade_aceita_mil:0,quantidade_recusada_mil:0,versao:1}]});
   if(url.includes("/fulfillment/shipments?"))return json({items:[],nextCursor:null});
   throw Error("Unexpected "+url);
  }));
  const onRecord=vi.fn(),onOpenRecord=vi.fn();
  render(<FulfillmentPage kind="shipments" identity={identity} onIdentity={vi.fn()} onRecord={onRecord} onOpenRecord={onOpenRecord}
   startFrom={{page:"shipments",companyId:"e1",parentId:"ep1",label:"NE 2027/041 · Prefeitura de Exemplo"}}/>);
  expect(await screen.findByText("NE 2027/041 · Prefeitura de Exemplo")).toBeTruthy();
  expect(screen.queryByRole("combobox",{name:"Empenho de origem"})).toBeNull();
  const quantity=await screen.findByRole("textbox",{name:/^Nova quantidade item 1 · PED 1 · Fornecedor Sul/});
  expect(urls.some(u=>u.includes("/commercial/commitments?"))).toBe(false);
  fireEvent.change(quantity,{target:{value:"2"}});
  fireEvent.click(screen.getByRole("button",{name:"Registrar envio"}));
  await waitFor(()=>expect(sent).toHaveLength(1));
  // Mesmo pedido do caminho pelo menu.
  expect(Object.keys(sent[0]).sort()).toEqual(["expectedParentVersion","intentId","items","parentId"]);
  expect(sent[0]).toMatchObject({parentId:"ep1",expectedParentVersion:1,items:[{parentItemId:"ci1",quantidadeMil:2000}]});
  expect(onRecord).toHaveBeenCalledWith("sh9");
  expect(await screen.findByText(/Envio registrado. Quando o órgão conferir/)).toBeTruthy();
  expect(await screen.findByText(/Conferência de itens: 0 de 1/)).toBeTruthy();
  expect(screen.getByText("Quantas o órgão aceitou?")).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"Abrir empenho"}));
  expect(onOpenRecord).toHaveBeenCalledWith("commitments","ep1");
 });
 it("nota fiscal lista as parcelas e abre a ficha de cada uma",async()=>{
  vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
   if(url.endsWith("/fulfillment/invoices/nf1"))return json({item:invoiceRow,items:[{...product,id:"ni1",empenho_item_id:"ei1",
    quantidade_mil:2000,valor_unit_cent:900}],parcelas:[{id:"p1",parcela:1,valor_bruto_cent:900,cancelada:0,versao:1},
    {id:"p2",parcela:2,valor_bruto_cent:900,cancelada:0,versao:1}],selo:null,retificacoes:[]});
   throw Error("Unexpected "+url);
  }));
  const onOpenRecord=vi.fn();
  render(<FulfillmentPage kind="invoices" identity={identity} onIdentity={vi.fn()} recordId="nf1" onRecord={vi.fn()} onOpenRecord={onOpenRecord}/>);
  expect(await screen.findByRole("heading",{name:"NF 123"})).toBeTruthy();
  expect(screen.getByText(/Nota fiscal emitida fora do Licita/)).toBeTruthy();
  expect(screen.queryByText(/F7|D1 autorizado/)).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Abrir parcela 2"}));
  expect(onOpenRecord).toHaveBeenCalledWith("receivables","p2");
  fireEvent.click(screen.getByRole("button",{name:"Abrir empenho"}));
  expect(onOpenRecord).toHaveBeenLastCalledWith("commitments","ep1");
 });
 it("parcela abre a nota fiscal, o empenho e a licitação de origem",async()=>{
  vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
   if(url.endsWith("/cash/receivables/p2"))return json({item:account("p2",2,0,0,900),events:[]});
   if(url.includes("/financial-evidence")||url.includes("/documents"))return json({items:[],nextCursor:null});
   return json({error:"not_found"},404);
  }));
  const onOpenRecord=vi.fn(),onRecord=vi.fn();
  render(<CashPage mode="receivables" identity={identity} onIdentity={vi.fn()} onNavigate={vi.fn()}
   recordId="p2" onRecord={onRecord} onOpenRecord={onOpenRecord}/>);
  expect(await screen.findByText("Etapa 7 de 7 · Ficha da parcela")).toBeTruthy();
  expect(screen.queryByText("Consultar notas fiscais")).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Abrir nota fiscal"}));
  fireEvent.click(screen.getByRole("button",{name:"Abrir empenho"}));
  fireEvent.click(screen.getByRole("button",{name:"Abrir licitação"}));
  expect(onOpenRecord.mock.calls).toEqual([["invoices","nf1"],["commitments","ep1"],["tenders","t1"]]);
  expect(onRecord).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:/Voltar às parcelas/}));
  expect(onRecord).toHaveBeenCalledWith(null);
 });
 it("boletos do fornecedor abrem já buscando pelo nome",async()=>{
  const urls:string[]=[];
  vi.stubGlobal("fetch",vi.fn(async(url:string)=>{urls.push(url);return json({items:[],nextCursor:null});}));
  render(<FinancePage mode="titles" identity={identity} onIdentity={vi.fn()} onNavigate={vi.fn()} initialSearch="Fornecedor Sul"/>);
  expect((await screen.findByRole("searchbox",{name:"Buscar compromissos"}) as HTMLInputElement).value).toBe("Fornecedor Sul");
  await waitFor(()=>expect(urls.some(u=>u.includes("q=Fornecedor+Sul"))).toBe(true));
  expect(screen.getByText(/O dinheiro que o órgão deve à empresa fica em 7. Recebimentos na conta/)).toBeTruthy();
 });
});
