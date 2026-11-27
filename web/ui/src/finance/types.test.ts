import {describe,expect,it} from "vitest";
import {dueForMonth,formatMoney,parseMoneyBRL,todayLocal,titleOperable,titleRevisable,titleEconomicsEditable,financeMessage} from "./types";
import {fictionalFinance,fictionalMonthly} from "./fixtures";
describe("F3 valores como centavos, sem Float de entrada",()=>{
 it("converte BRL corretamente sem arredondamentos intermediários",()=>{
  expect(parseMoneyBRL("1.234,50")).toBe(123450);
  expect(parseMoneyBRL("0,01")).toBe(1);
  expect(parseMoneyBRL("123")).toBe(12300);
  expect(parseMoneyBRL("R$ 100,20")).toBeNull();
  expect(parseMoneyBRL("0")).toBeNull();
  expect(parseMoneyBRL("3,141")).toBeNull();
  expect(formatMoney(123450)).toContain("1.234,50");
 });
 it("ajusta vencimento em fevereiro e anos bissextos",()=>{
  expect(dueForMonth("2028-02",31)).toBe("2028-02-29");
  expect(dueForMonth("2027-02",31)).toBe("2027-02-28");
  expect(dueForMonth("2027-04",31)).toBe("2027-04-30");
 });
 it("soma compromisso materializado sem somar novamente a regra",()=>{
  const f=fictionalFinance("f1-demo-aurora","2026-11");
  const m=fictionalMonthly(f.titles,f.recurrences,"2026-11");
  expect(m.linhas.filter(x=>x.recorrenciaId===f.recurrences[0].id)).toHaveLength(1);
  expect(m.completo).toBe(false);
  expect(m.incompletos).toHaveLength(1);
 });
 it("separa os dados fictícios por empresa",()=>{
  const a=fictionalFinance("f1-demo-aurora"),h=fictionalFinance("f1-demo-horizonte");
  expect(a.titles.some(x=>h.titles.some(y=>x.id===y.id))).toBe(false);
 });
});
describe("R159C continuidade do legado",()=>{
 const base={id:"t",tipo:"DIVERSO" as const,beneficiario:"B",categoria_despesa:"C",fornecedor_id:null,fornecedor_nome:null,
  descricao_boleto:null,valor_nominal_cent:1000,vencimento:"2026-12-10",recorrencia_id:null,competencia:null,
  observacoes:null,cancelado:0 as const,pago_legado_status:"NAO",valor_pago_legado_cent:null,
  origem_dado:"LEGADO" as const,conferencia:"VALIDADO",versao:2,situacao:"ABERTO" as const};
 it("hoje é calculado em São Paulo",()=>{
  expect(todayLocal(new Date("2026-11-28T01:30:00Z"))).toBe("2026-11-27");
  expect(todayLocal(new Date("2026-11-28T03:30:00Z"))).toBe("2026-11-28");
 });
 it("migrado conferido opera; pendente/inconsistente não; parcial do legado não revisa",()=>{
  expect(titleOperable(base)).toBe(true);expect(titleRevisable(base,"2026-11")).toBe(true);
  expect(titleOperable({...base,conferencia:"PENDENTE"})).toBe(false);
  expect(titleOperable({...base,conferencia:"INCONSISTENTE"})).toBe(false);
  expect(titleEconomicsEditable({...base,valor_pago_legado_cent:200})).toBe(false);
  expect(titleRevisable({...base,recorrencia_id:"r",competencia:"2026-10"},"2026-11")).toBe(false);
  expect(titleRevisable({...base,recorrencia_id:"r",competencia:"2026-12"},"2026-11")).toBe(true);
 });
 it("mensagens funcionais sem jargão técnico",()=>{
  expect(financeMessage(409,"payment_not_allowed")).toMatch(/Não foi possível registrar o pagamento/);
  expect(financeMessage(409,"version_conflict")).toBe("O registro foi atualizado. Confira os dados e tente novamente.");
  expect(financeMessage(409,"legacy_recurrence_review_not_allowed","titulos_depois_do_mes_final_legado")).toMatch(/último mês/);
  for(const c of ["payment_not_allowed","undo_not_allowed","x",""])expect(financeMessage(409,c)).not.toMatch(/CAS|journal|D1/);
 });
});
