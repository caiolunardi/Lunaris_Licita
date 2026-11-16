import {describe,it,expect} from "vitest";
import {blankItemPricing,parseItemPricing,simulateItemPricing} from "./pricing";

describe("F4 precificação por item",()=>{
 it("preenche quantidades e preços sem separador de milhar incompatível com o parser",()=>{
  const fields=blankItemPricing(1000000,120000);
  expect(fields.quantity).toBe("1000");
  expect(fields.sale).toBe("1200,00");
  expect(parseItemPricing(fields)).toBeNull();
 });
 it("interpreta custo, despesas, tributos e taxas sem ponto flutuante",()=>{
  const fields=blankItemPricing(5000,120000);
  fields.cost="800,00";fields.extra="100,00";fields.tax="6,00";
  fields.otherFees="2,00";fields.margin="20,00";
  expect(parseItemPricing(fields)).toEqual({
   quantityMil:5000,costUnitCent:80000,extraCostCent:10000,
   purchaseTaxCent:0,taxBps:600,otherFeeBps:200,targetMarginBps:2000,saleUnitCent:120000
  });
 });
 it("aceita moeda brasileira com separador de milhar",()=>{
  const fields=blankItemPricing(1000,null);
  fields.cost="1.200,00";fields.extra="250,00";fields.tax="6,00";
  fields.purchaseTax="150,00";fields.otherFees="2,00";fields.margin="20,00";fields.sale="3.200,00";
  expect(parseItemPricing(fields)).toEqual({
   quantityMil:1000,costUnitCent:120000,extraCostCent:25000,purchaseTaxCent:15000,
   taxBps:600,otherFeeBps:200,targetMarginBps:2000,saleUnitCent:320000
  });
 });
 it("separa tributos e outras taxas e calcula preço mínimo com margem",()=>{
  const result=simulateItemPricing({quantityMil:5000,costUnitCent:80000,
   extraCostCent:10000,purchaseTaxCent:20000,taxBps:600,otherFeeBps:200,targetMarginBps:2000,
   saleUnitCent:120000});
  expect(result.formulaVersion).toBe(2);
  expect(result.baseCostCent).toBe(400000);
  expect(result.totalCostCent).toBe(430000);
  expect(result.minimumUnitCent).toBe(119445);
  expect(result.taxCostCent).toBe(36000);
  expect(result.otherFeesCent).toBe(12000);
  expect(result.profitCent).toBe(122000);
  expect(result.actualMarginBps).toBe(2033);
  expect(result.belowTargetMargin).toBe(false);
  expect(result.isEstimate).toBe(true);
  expect(result.realSaleConfirmed).toBe(false);
 });
 it("sinaliza preço abaixo da margem e rejeita taxas incompatíveis",()=>{
  const fields=blankItemPricing(1000,null);
  fields.cost="100,00";fields.tax="8,00";fields.otherFees="2,00";
  fields.margin="20,00";fields.sale="100,00";
  const parsed=parseItemPricing(fields);
  expect(parsed).not.toBeNull();
  expect(simulateItemPricing(parsed!).belowTargetMargin).toBe(true);
  fields.margin="90,00";
  expect(parseItemPricing(fields)).toBeNull();
  fields.cost="-1,00";
  expect(parseItemPricing(fields)).toBeNull();
 });
});
