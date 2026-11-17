import {describe,it,expect} from "vitest";
import {lineTotal,rowAmount,validAvailable,validDetail,milText,moneyText,shipmentSource,shipmentConference,validParentPage} from "./types";
describe("F6 contrato numérico e fronteiras",()=>{
 it("arredondamento HALF_UP por linha em centavos inteiros",()=>{
  expect(rowAmount(1000,12345)).toBe(12345);
  expect(rowAmount(333,101)).toBe(34);
  expect(lineTotal([{quantidadeMil:333,valorUnitCent:101},{quantidadeMil:333,valorUnitCent:101}])).toBe(68);
  expect(rowAmount(0,100)).toBeNull();
 });
 it("sem inferir quantidades ou valores desconhecidos",()=>{
  expect(milText(null)).toBe("—");expect(moneyText(undefined)).toBe("—");
  expect(lineTotal([{quantidadeMil:-1,valorUnitCent:10}])).toBeNull();
 });
 it("identifica compra e fornecedor de linhas de remessa, sem confundir o mesmo item",()=>{
  const first={compra_id:"cp1",numero_pedido:"PED F6 A",fornecedor_nome:"Fornecedor Válido"};
  const second={compra_id:"cp2",numero_pedido:"PED F6 B",fornecedor_nome:"Outro Fornecedor"};
  expect(shipmentSource(first)).toBe("PED F6 A · Fornecedor Válido");
  expect(shipmentSource(second)).toBe("PED F6 B · Outro Fornecedor");
  expect(shipmentSource(first)).not.toBe(shipmentSource(second));
  expect(shipmentSource({compra_id:"abcdef123456",numero_pedido:null,fornecedor_nome:null})).toBe("Compra abcdef12");
 });
 it("aceita paginação de empenhos até 50 por lote e rejeita contratos quebrados",()=>{
  const row={id:"ep1",numero:"NE A",situacao:"CONFIRMADO",origem_dado:"NATIVO",versao:1};
  expect(validParentPage({items:[row],nextCursor:"ep1"})).toBe(true);
  expect(validParentPage({items:[row],nextCursor:null})).toBe(true);
  expect(validParentPage({items:Array.from({length:51},(_,i)=>({...row,id:"ep"+i})),nextCursor:null})).toBe(false);
  expect(validParentPage({items:[{...row,versao:0}],nextCursor:null})).toBe(false);
  expect(validParentPage({items:[row],nextCursor:42})).toBe(false);
  expect(validParentPage({items:[{...row,origem_dado:"UNKNOWN"}],nextCursor:null})).toBe(false);
 });
 it("F6 só conclui entrega com aceites e recusas que totalizem cada item",()=>{
  expect(shipmentConference([])).toEqual({complete:false,decided:0,total:0});
  expect(shipmentConference([
   {quantidade_mil:1500,quantidade_aceita_mil:500,quantidade_recusada_mil:1000},
   {quantidade_mil:1000,quantidade_aceita_mil:1000,quantidade_recusada_mil:0}
  ])).toEqual({complete:true,decided:2,total:2});
  expect(shipmentConference([
   {quantidade_mil:1500,quantidade_aceita_mil:500,quantidade_recusada_mil:0}
  ]).complete).toBe(false);
  expect(shipmentConference([
   {quantidade_mil:1500,quantidade_aceita_mil:500,quantidade_recusada_mil:1001}
  ]).complete).toBe(false);
  expect(shipmentConference([
   {quantidade_mil:1500,quantidade_aceita_mil:undefined,quantidade_recusada_mil:1000}
  ]).complete).toBe(false);
 });
 it("rejeita payload de origem com saldo negativo ou detalhe truncado",()=>{
  expect(validAvailable({parent:{id:"x",versao:1},
   items:[{id:"i",remaining_mil:-1}]})).toBe(false);
  expect(validDetail({item:{id:"x"},items:Array.from({length:101},()=>({id:"a",quantidade_mil:1}))})).toBe(false);
 });
});
