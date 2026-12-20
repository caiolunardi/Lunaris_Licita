import {describe,expect,it} from "vitest";
import type {Summary} from "../cash/types";
import type {Row as Shipment} from "../fulfillment/types";
import type {Tender} from "../tenders/types";
import {dayText,inboxItem,moneyItems,shipmentItems,sortQueue,tenderItems} from "./queue";

const NOW=new Date("2026-12-20T13:00:00Z"); // 10:00 em São Paulo
const TODAY="2026-12-20";
function tender(id:string,patch:Partial<Tender>={}):Tender{
 return {id,orgao_id:"o1",orgao_nome:"Prefeitura de Exemplo",numero:"Pregão "+id,ano:2026,modalidade:null,objeto:null,
  portal:null,url_processo:null,limite_proposta_em:null,inicio_disputa_em:null,decisao_participacao:"PARTICIPAR",
  situacao_participacao:"EM_PREPARACAO",responsavel_texto:null,observacoes:null,encerrada_em:null,
  motivo_encerramento:null,origem_dado:"NATIVO",conferencia:"VALIDADO",versao:1,...patch};
}
const summary=(bills:Summary["payable"]["upcoming"],receivables:Summary["receivable"]["upcoming"]):Summary=>({
 month:"2026-12",today:TODAY,currentMonth:"2026-12",eligibleForSpendEstimate:true,
 payable:{outstandingToEndCent:0,dueInMonthCent:0,overdueBeforeMonthCent:0,paidInMonthCent:0,
  recurringNotMaterializedCent:0,openCount:0,missingDueCount:0,upcoming:bills},
 receivable:{expectedDueInMonthCent:0,overdueBeforeMonthCent:0,creditedInMonthCent:0,retainedInMonthCent:0,
  remainingTotalCent:0,openCount:0,missingDueCount:0,upcoming:receivables},
 warnings:{outgoing:[],incoming:[]},basis:"teste"});

describe("UX-01 etapa 4: fila O que fazer agora",()=>{
 it("escreve datas próximas em palavras",()=>{
  expect(dayText("2026-12-20",TODAY)).toBe("hoje");
  expect(dayText("2026-12-21",TODAY)).toBe("amanhã");
  expect(dayText("2026-12-19",TODAY)).toBe("ontem");
  expect(dayText("2026-12-27",TODAY)).toBe("27/12");
 });
 it("licitações: proposta, disputa e resultado, uma linha por licitação",()=>{
  const items=tenderItems([
   tender("1",{limite_proposta_em:"2026-12-20T17:00:00Z",inicio_disputa_em:"2026-12-21T12:00:00Z"}),
   tender("2",{decisao_participacao:"PENDENTE",situacao_participacao:"EM_ANALISE",limite_proposta_em:"2026-12-24T13:00:00Z"}),
   tender("3",{situacao_participacao:"AGUARDANDO_DISPUTA",inicio_disputa_em:"2026-12-20T15:30:00Z"}),
   tender("4",{situacao_participacao:"AGUARDANDO_DISPUTA",inicio_disputa_em:"2026-12-15T12:00:00Z"}),
   tender("5",{situacao_participacao:"RESULTADO_PENDENTE",inicio_disputa_em:"2026-12-19T12:00:00Z"})
  ],NOW);
  expect(items.map(x=>[x.key,x.urgency,x.title])).toEqual([
   ["proposta:1",0,"Enviar a proposta até hoje às 14:00"],
   ["proposta:2",1,"Decidir se vamos participar: a proposta vence em 24/12 às 10:00"],
   ["disputa:3",0,"Disputa hoje às 12:30"],
   ["resultado:4",1,"Registrar o resultado: a disputa foi em 15/12"],
   ["resultado:5",1,"Registrar o resultado: a disputa foi ontem"]]);
  expect(items[0].detail).toBe("Pregão 1 · Prefeitura de Exemplo");
  expect(items[0].action).toEqual({label:"Abrir licitação",aria:"Abrir licitação Pregão 1",
   target:{kind:"record",page:"tenders",id:"1"}});
 });
 it("licitações: deixa de fora o que não pede ação agora",()=>{
  expect(tenderItems([
   tender("longe",{limite_proposta_em:"2027-01-20T13:00:00Z"}),
   tender("passou",{limite_proposta_em:"2026-12-19T13:00:00Z"}),
   tender("nao",{decisao_participacao:"NAO_PARTICIPAR",limite_proposta_em:"2026-12-21T13:00:00Z"}),
   tender("encerrada",{encerrada_em:"2026-12-01T00:00:00Z",limite_proposta_em:"2026-12-21T13:00:00Z"}),
   tender("cancelada",{situacao_participacao:"CANCELADA",limite_proposta_em:"2026-12-21T13:00:00Z"}),
   tender("antiga",{situacao_participacao:"RESULTADO_PENDENTE",inicio_disputa_em:"2026-10-01T12:00:00Z"}),
   tender("sem-data",{situacao_participacao:"RESULTADO_PENDENTE"}),
   tender("oportunidade",{decisao_participacao:"PENDENTE",situacao_participacao:"EM_ANALISE",limite_proposta_em:"2026-12-21T13:00:00Z"})
  ],NOW,new Set(["oportunidade"]))).toEqual([]);
 });
 it("oportunidades viram uma linha só, com a proposta mais próxima",()=>{
  expect(inboxItem([],false,NOW)).toBeNull();
  const one=inboxItem([tender("a",{limite_proposta_em:"2026-12-21T13:00:00Z"}),tender("b")],true,NOW)!;
  expect(one.title).toBe("2+ oportunidades esperando a decisão de participar");
  expect(one.detail).toBe("A proposta mais próxima vence amanhã às 10:00.");
  expect(one.urgency).toBe(1);
  expect(one.action.target).toEqual({kind:"page",page:"opportunities"});
 });
 it("dinheiro: contas atrasadas ou para os próximos 3 dias e parcelas atrasadas, sem misturar",()=>{
  const items=moneyItems(summary([
   {id:"b1",due:"2026-12-10",name:"Fornecedor Sul (migrado)",amountCent:150000,overdue:true,kind:"title"},
   {id:"b2",due:"2026-12-20",name:"Energia",amountCent:9990,overdue:false,kind:"title"},
   {id:"r1",due:"2026-12-22",name:"Aluguel (recorrente)",amountCent:200000,overdue:false,kind:"recurrence"},
   {id:"b3",due:"2026-12-28",name:"Internet",amountCent:12000,overdue:false,kind:"title"}
  ],[
   {id:"p1",due:"2026-12-05",name:"Parcela 1 · NF 123",amountCent:50000,overdue:true},
   {id:"p2",due:"2026-12-29",name:"Parcela 2 · NF 123",amountCent:50000,overdue:false},
   {id:"i1",due:"2026-12-01",name:"Aluguel recebido · Inquilino",amountCent:80000,overdue:true,kind:"personal-income"}
  ]),TODAY);
  expect(items.map(x=>[x.key,x.tag,x.title,x.detail.replace(/\u00a0/g," ")])).toEqual([
   ["pagar:b1","Conta a pagar","Conta atrasada desde 10/12","Fornecedor Sul · R$ 1.500,00"],
   ["pagar:b2","Conta a pagar","Conta vence hoje","Energia · R$ 99,90"],
   ["pagar:r1","Conta a pagar","Conta recorrente vence 22/12","Aluguel · R$ 2.000,00"],
   ["receber:p1","A receber","Parcela atrasada desde 05/12","Parcela 1 · NF 123 · falta R$ 500,00"],
   ["receber:i1","A receber","Recebimento atrasado desde 01/12","Aluguel recebido · Inquilino · falta R$ 800,00"]]);
  expect(items.map(x=>x.action.target)).toEqual([
   {kind:"payables",search:"Fornecedor Sul"},{kind:"payables",search:"Energia"},
   {kind:"page",page:"recurrences"},{kind:"record",page:"receivables",id:"p1"},{kind:"page",page:"receivables"}]);
 });
 it("envios despachados sem entrega anotada",()=>{
  const rows=[
   {id:"s1",empenho_id:"e1",empenho_numero:"2026NE7",situacao:"DESPACHADO",versao:1,origem_dado:"NATIVO",
    conferencia:"VALIDADO",previsao_entrega:"2026-12-18",data_despacho:"2026-12-15",codigo_rastreio:"BR1"},
   {id:"s2",empenho_id:"e1",empenho_numero:"2026NE7",situacao:"DESPACHADO",versao:1,origem_dado:"NATIVO",conferencia:"VALIDADO"},
   {id:"s3",empenho_id:"e1",empenho_numero:"2026NE7",situacao:"ENTREGUE",versao:1,origem_dado:"NATIVO",conferencia:"VALIDADO"}
  ] as Shipment[];
  const items=shipmentItems(rows,TODAY);
  expect(items.map(x=>[x.key,x.urgency,x.title,x.detail])).toEqual([
   ["envio:s1",0,"Envio atrasado: era para chegar em 18/12","Empenho 2026NE7 · enviado em 15/12 · rastreio BR1"],
   ["envio:s2",2,"Anotar a entrega e a conferência do órgão","Empenho 2026NE7"]]);
  expect(items[0].action.target).toEqual({kind:"record",page:"shipments",id:"s1"});
 });
 it("ordena por urgência e depois pela data, deixando sem data no fim",()=>{
  const base={tag:"x",title:"x",detail:"x",action:{label:"x",aria:"x",target:{kind:"page" as const,page:"opportunities" as const}}};
  expect(sortQueue([
   {...base,key:"c",urgency:1,when:null},{...base,key:"b",urgency:1,when:"2026-12-22"},
   {...base,key:"a",urgency:0,when:"2026-12-25"},{...base,key:"d",urgency:2,when:"2026-12-01"}
  ]).map(x=>x.key)).toEqual(["a","b","c","d"]);
 });
});
