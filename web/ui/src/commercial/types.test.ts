import {describe,it,expect} from "vitest";
import {safeRemaining,sumValue,blankLine,moneyText,parseParentOption} from "./types";
import {demoCommercial,demoAvailable,demoParents,demoSuppliers} from "./fixtures";
describe("F5 quantidades e fonte do vínculo",()=>{
 it("aceita a listagem real de licitações da F4 sem exigir situacao de empenho",()=>{
  const tender={id:"licitacao-1",numero:"123456789/2026",versao:3,
   situacao_participacao:"RESULTADO_PENDENTE",origem_dado:"NATIVO",orgao_nome:"IME-USP"};
  expect(parseParentOption(tender,"commitments")).toEqual({id:"licitacao-1",
   numero:"123456789/2026",versao:3,label:"123456789/2026 · IME-USP"});
  expect(parseParentOption(tender,"purchases")).toBeNull();
  const commitment={id:"empenho-1",numero:"NE 001/2026",versao:1,
   situacao:"CONFIRMADO",origem_dado:"NATIVO",licitacao_numero:"123456789/2026"};
  expect(parseParentOption(commitment,"purchases")).toEqual({id:"empenho-1",
   numero:"NE 001/2026",versao:1,label:"NE 001/2026 · 123456789/2026"});
  expect(parseParentOption(commitment,"commitments")).toBeNull();
  expect(parseParentOption({...tender,versao:"3"},"commitments")).toBeNull();
  expect(parseParentOption({...tender,origem_dado:"INJETADO"},"commitments")).toBeNull();
 });
 it("subtrai valores inteiros sem arredondar e falha em estado impossível",()=>{
  expect(safeRemaining(6000,5000)).toBe(1000);
  expect(()=>safeRemaining(3000,4000)).toThrow();
  expect(sumValue([{quantidade_mil:2500,valor_unit_cent:900}])).toBe(2250);
  expect(moneyText(2250)).toContain("22,50");
 });
 it("soma em BigInt e separa compras de empenhos e empresas",()=>{
  const a=demoCommercial("f1-demo-aurora");
  const h=demoCommercial("f1-demo-horizonte");
  expect(a.commitments).toHaveLength(1);expect(a.purchases).toHaveLength(1);
  expect(h.commitments).toHaveLength(0);
  expect(demoSuppliers("f1-demo-aurora")).not.toEqual(demoSuppliers("f1-demo-horizonte"));
  expect(demoParents("f1-demo-aurora","commitments",a)).toHaveLength(1);
 });
 it("saldo de vitória desconta empenho e saldo de empenho desconta compra",()=>{
  const company="f1-demo-aurora",a=demoCommercial(company);
  const tenderId=demoParents(company,"commitments",a)[0].id;
  const id=demoParents(company,"purchases",a)[0].id;
  expect(demoAvailable(company,"commitments",tenderId,a)?.items[0].remaining_mil).toBe(1000);
  expect(demoAvailable(company,"purchases",id,a)?.items[0].remaining_mil).toBe(1000);
  const purchaseLine=demoAvailable(company,"purchases",id,a)!.items[0];
  expect(blankLine(purchaseLine,"purchases").price).toBe("");
  expect(blankLine(purchaseLine,"commitments").price).toContain(",");
  expect(blankLine(demoAvailable(company,"commitments",tenderId,a)!.items[0],"commitments").price).toContain(",");
 });
});
