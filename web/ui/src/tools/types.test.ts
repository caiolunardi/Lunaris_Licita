import {describe,it,expect} from "vitest";
import {moneyFromPtBR,quantityFromPtBR,rateFromPtBR,priceInputs,isPriceProblem,allocateCents,
 simulatePricing,formatMoney,formatPercent,validatedNotifications,quoteToFields,type Quote,type PriceFields} from "./types";
const fieldsOf=(o:Partial<PriceFields>&{difal?:string;simples?:string}={}):PriceFields=>{
 const {difal,simples,...rest}=o;
 return {qty:"1",cost:"80,00",extra:"0,00",margin:"20",sale:"",
  purchaseLines:[{name:"DIFAL",rate:difal??"0"}],saleLines:[{name:"Simples Nacional",rate:simples??"0"}],...rest};
};
const ok=(f:PriceFields)=>{const r=priceInputs(f);if(isPriceProblem(r))throw new Error(r.message);return r;};
describe("F9 entradas leigas e cálculo de preços sem centavos perdidos",()=>{
 it("entende vírgula em dinheiro, quantidade e porcentagem, mas não número ambíguo",()=>{
  expect(moneyFromPtBR("R$ 1,50")).toBe(150);
  expect(quantityFromPtBR("1,500")).toBe(1500);
  expect(rateFromPtBR("20,00")).toBe(2000);
  expect(moneyFromPtBR("1.000,00")).toBeNull();
  expect(moneyFromPtBR("1,234")).toBeNull();
  expect(quantityFromPtBR("-2")).toBeNull();
 });
 it("explica margem sobre faturamento distinta do markup",()=>{
  const p=simulatePricing(ok(fieldsOf({sale:"100,00"})).input);
  expect(p.profitCent).toBe(2000);
  expect(p.actualMarginBps).toBe(2000);
  expect(p.markupOverCostBps).toBe(2500);
  expect(formatMoney(p.profitCent)).toContain("20,00");
  expect(formatPercent(p.actualMarginBps)).toContain("20%");
 });
 it("cobre fee 10% e margem 20% sem arredondar preço mínimo para baixo",()=>{
  const p=simulatePricing({quantityMil:1000,costUnitCent:8000,
    extraCostCent:1000,purchaseTaxPpm:0,taxBps:0,otherFeeBps:1000,targetMarginBps:2000,saleUnitCent:null});
  expect(p.minimumUnitCent).toBe(12858);
  expect(p.belowTargetMargin).toBe(false);
 });
 it("não anuncia margem irreal após arredondar taxas em lotes pequenos",()=>{
  const r=simulatePricing({quantityMil:1,costUnitCent:0,extraCostCent:1,
   purchaseTaxPpm:0,taxBps:0,otherFeeBps:1,targetMarginBps:2000,saleUnitCent:null});
  expect(r.minimumUnitCent).toBeGreaterThanOrEqual(3000);
  expect(r.belowTargetMargin).toBe(false);
 });
 it("rejeita taxas inviáveis e aponta o campo com problema",()=>{
  const bad=priceInputs(fieldsOf({simples:"90"}));
  expect(isPriceProblem(bad)&&bad.field).toBe("sale");
  const over=priceInputs(fieldsOf({difal:"100,0001"}));
  expect(isPriceProblem(over)&&over.field).toBe("purchase-0");
  const noName=priceInputs(fieldsOf({purchaseLines:[{name:" ",rate:"4"}]}));
  expect(isPriceProblem(noName)&&noName.field).toBe("purchase-0");
  expect(ok(fieldsOf({difal:"6,5"})).input.purchaseTaxPpm).toBe(65000);
  expect(ok(fieldsOf({purchaseLines:[{name:"",rate:""}]})).lines.compra).toEqual([]);
 });
 it("R161B golden do sistema antigo: DIFAL 5% na compra, Simples 5% na venda, margem 10%",()=>{
  const {input,lines}=ok(fieldsOf({qty:"1",cost:"100,00",difal:"5",simples:"5",margin:"10"}));
  expect(lines).toEqual({compra:[{nome:"DIFAL",ppm:50000}],venda:[{nome:"Simples Nacional",bps:500}]});
  const p=simulatePricing(input);
  expect(p.formulaVersion).toBe(3);
  expect(p.totalCostCent).toBe(10500);
  expect(p.breakEvenUnitCent).toBe(11053);
  // Algebricamente 105 / 0,85 = 123,53, mas a 123,53 o Simples arredondado para cima (6,18)
  // deixa a margem em 9,998%. O motor é conservador: o mínimo garante os 10% inteiros.
  expect(p.minimumUnitCent).toBe(12356);
  expect(p.profitCent*10000).toBeGreaterThanOrEqual(p.revenueCent*1000);
  expect(p.belowTargetMargin).toBe(false);
 });
 it("R161B: várias linhas somam; DIFAL não incide sobre o frete; memória reparte sem perder centavo",()=>{
  const {input,lines}=ok(fieldsOf({qty:"10",cost:"100,00",extra:"50,00",margin:"20",
   purchaseLines:[{name:"DIFAL",rate:"12"},{name:"FCP",rate:"6"}],
   saleLines:[{name:"Simples Nacional",rate:"6"},{name:"Comissão",rate:"2"}]}));
  expect(input.purchaseTaxPpm).toBe(180000);expect(input.otherFeeBps).toBe(800);
  const p=simulatePricing(input);
  expect(p.purchaseTaxCent).toBe(18000);
  expect(p.totalCostCent).toBe(123000);
  expect(allocateCents(p.purchaseTaxCent,lines.compra.map(l=>l.ppm))).toEqual([12000,6000]);
  const sale=allocateCents(p.saleFeesCent,lines.venda.map(l=>l.bps));
  expect(sale[0]+sale[1]).toBe(p.saleFeesCent);
  expect(allocateCents(10,[1,1,1])).toEqual([4,3,3]);
  expect(p.revenueCent-p.saleFeesCent-p.totalCostCent).toBe(p.profitCent);
 });
 it("permite provedor preparado com cron pausado e bloqueia disparos sem ambos",()=>{
  const base={preference:null,recipients:[],history:[]};
  expect(validatedNotifications({...base,
   providerConfigured:true,dispatchEnabled:false,cronEnabled:false})).toBe(true);
  expect(validatedNotifications({...base,
   providerConfigured:false,dispatchEnabled:false,cronEnabled:false})).toBe(true);
  expect(validatedNotifications({...base,
   providerConfigured:true,dispatchEnabled:true,cronEnabled:false})).toBe(false);
  expect(validatedNotifications({...base,
   providerConfigured:false,dispatchEnabled:true,cronEnabled:true})).toBe(false);
  expect(validatedNotifications({...base,
   providerConfigured:true,dispatchEnabled:true,cronEnabled:true})).toBe(true);
 });
});

describe("R161C — recuperação de campos",()=>{
 const q=(entrada:unknown,v:number)=>({entrada_json:JSON.stringify(entrada),versao_calculo:v} as Quote);
 it("recupera todos os campos e as linhas da R161B sem alterar centavos",()=>{
  const f=fieldsOf({qty:"1,125",cost:"100,01",extra:"5,50",sale:"160,01",margin:"10,25",
   purchaseLines:[{name:"DIFAL",rate:"5,1234"},{name:"FCP",rate:"2"}],saleLines:[{name:"Simples Nacional",rate:"6,25"}]});
  const original=ok(f),loaded=quoteToFields(q({...original.input,linhas:original.lines},3));
  expect(loaded.warning).toBeNull();expect(ok(loaded.fields)).toEqual(original);
 });
 it("v1 mantém taxa agregada com aviso e preço automático",()=>{
  const loaded=quoteToFields(q({quantityMil:1000,costUnitCent:8000,extraCostCent:1000,saleFeeBps:1000,targetMarginBps:2000,saleUnitCent:null},1));
  expect(loaded.warning).toBeTruthy();expect(loaded.fields.sale).toBe("");
  expect(ok(loaded.fields).input.otherFeeBps).toBe(1000);
 });
 it("v2 com imposto fixo exige informar percentual, não inventa conversão",()=>{
  const loaded=quoteToFields(q({quantityMil:1000,costUnitCent:8000,extraCostCent:0,purchaseTaxCent:500,taxBps:100,otherFeeBps:0,targetMarginBps:2000,saleUnitCent:null},2));
  expect(loaded.warning).toContain("5,00");expect(isPriceProblem(priceInputs(loaded.fields))).toBe(true);
 });
 it("rejeita linhas que não conciliam",()=>{
  const original=ok(fieldsOf({difal:"5"}));
  expect(()=>quoteToFields(q({...original.input,linhas:{compra:[],venda:original.lines.venda}},3))).toThrow();
 });
});
