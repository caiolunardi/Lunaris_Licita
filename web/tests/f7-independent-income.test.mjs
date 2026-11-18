// F7R: testes locais de validação e projeções, sem D1 PROD nem Google.
import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {createIndependentIncomeHandler,projectIncome,createIncomeRule,
 createOneTimeIncome,changeIncomeState,endIncomeRule} from "../ui/worker/f7-independent-income.mjs";
import {createFinanceEvidenceHandler} from "../ui/worker/f7-finance-evidence.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const company="dev-test",actor="test-admin";
const rule={id:"rule-1",ativa:1,descricao:"Salário",
 fonte:"Empregador",categoria:"Trabalho",valor_cent:350000,dia_credito:31,
 primeira_competencia:"2026-01",ultima_competencia:null};
function fake(row=null){
 const statements=[],batches=[];
 const db={prepare(sql){return {bind(...args){statements.push({sql,args});
  return {sql,args,first:async()=>sql.includes("FROM operacoes WHERE empresa_id=")?
    null:row,all:async()=>({results:[]})};}}},
  async batch(ops){batches.push(ops);return ops.map(()=>({meta:{changes:1}}));}};
 return {db,statements,batches};
}
test("F7R: recorrência projeta fevereiro curto, mas não duplica competência materializada",()=>{
 const predicted=projectIncome([rule],[],"2026-02");
 assert.equal(predicted.length,1);
 assert.equal(predicted[0].prevista_em,"2026-02-28");
 assert.equal(predicted[0].valor_cent,350000);
 assert.equal(projectIncome([rule],[{regra_id:"rule-1"}],"2026-02").length,0);
 assert.equal(projectIncome([rule],[],"2025-12").length,0);
 assert.equal(projectIncome([{...rule,ultima_competencia:"2026-02"}],[],"2026-03").length,0);
});
test("F7R: recebe dinheiro só com data real, valor positivo e campos não privilegiados",async()=>{
 const {db,batches}=fake();
 const base={descricao:"Salário",fonte:"Empregador",categoria:"Trabalho",
  valorCent:350000,diaCredito:5,primeiraCompetencia:"2026-11",intentId:"i-1"};
 for(const bad of [
  {...base,valorCent:-1}, {...base,valorCent:0},
  {...base,empresa_id:"tenant-foreign"},
  {...base,descricao:""},
  {...base,diaCredito:32},
  {...base,primeiraCompetencia:"2026-99"}
 ]){
  await assert.rejects(()=>createIncomeRule(db,company,actor,bad),e=>e.code==="invalid_fields"||
   e.code==="income_invalid");
 }
 await assert.rejects(()=>createOneTimeIncome(db,company,actor,{
  descricao:"Aluguel",fonte:"Inquilino",categoria:"Renda",valorCent:120000,
  previstaEm:"2026-02-30",intentId:"invalid-date"
 }),e=>e.code==="income_date_invalid");
 assert.equal(batches.length,0);
});
test("F7R: CAS bloqueia confirmação concorrente e jamais inventa evento",async()=>{
 const old={id:"entry-1",empresa_id:"dev-test",estado:"RECEBIDO",
  versao:2,valor_cent:350000};
 const {db,batches}=fake(old);
 await assert.rejects(()=>changeIncomeState(db,company,actor,"entry-1","confirm",{
  dataCredito:"2026-11-16",expectedVersion:2,intentId:"credit-1"
 }),e=>e.code==="income_conflict");
 assert.equal(batches.length,0);
});
test("F7R: não encerra regra antes do primeiro mês",async()=>{
 const {db,batches}=fake({...rule,versao:1,ultima_competencia:null});
 await assert.rejects(()=>endIncomeRule(db,company,actor,rule.id,{
  ultimaCompetencia:"2025-12",expectedVersion:1,intentId:"end-before-start"
 }),e=>e.code==="income_conflict");
 assert.equal(batches.length,0);
});
test("F7R: API não permite ativação sem flag M015; não confia em email e não expõe Drive",async()=>{
 const income=createIndependentIncomeHandler(),proof=createFinanceEvidenceHandler();
 const base="https://licita.lunaris.dev.br/api/v1/companies/dev-test";
 const db=fake().db;
 const env={APP_ORIGIN:"https://licita.lunaris.dev.br",DB:db,
  LICITA_PROD_F3F7_ENABLED:"f3_f7_live",LICITA_DRIVE_CONNECT_ENABLED:"f8_drive_connect_v1"};
 const a=await income(new Request(base+"/income?month=2026-11"),env);
 assert.equal(a.status,503);
 const b=await proof(new Request(base+"/finance-evidence/receita-lancamento/entry-1"),env);
 assert.equal(b.status,503);
 const unknown=await income(new Request(base+"/unrelated"),env);
 assert.equal(unknown,null);
 const post=new Request(base+"/income/rules",{method:"POST",
  headers:{"content-type":"application/json","origin":"https://evil.example"},
  body:JSON.stringify({})});
 const closed=await income(post,{...env,LICITA_PROD_INCOME_ENABLED:"finance_income_v1"});
 assert.equal(closed.status,403);
});
