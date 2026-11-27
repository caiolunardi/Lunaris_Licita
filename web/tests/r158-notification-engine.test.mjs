// R158 — motor do resumo de boletos: regras recuperadas do Apps Script 0.7.0.
import test from "node:test";
import assert from "node:assert/strict";
import {classifyTitle,projectRecurrences,buildSummary,valueForCompetence,
 quantityUpcoming} from "../ui/worker/f9-notification-engine.mjs";

const REF="2026-11-26";
let seq=0;
const title=(o={})=>({id:"t"+String(++seq).padStart(4,"0"),tipo:"DIVERSO",beneficiario:"Benef",
 categoria_despesa:"Aluguel",descricao_boleto:null,valor_nominal_cent:10000,vencimento:REF,
 cancelado:0,pago_legado_status:null,valor_pago_legado_cent:null,origem_dado:"NATIVO",
 conferencia:"VALIDADO",quitacoes_ativas:0,quitacoes_ativas_nativas:0,...o});
const items=rows=>rows.map(classifyTitle).filter(c=>c.kind==="item").map(c=>c.item);
const summary=(rows,quantity=5,extra={})=>buildSummary({refDate:REF,quantity,items:items(rows),...extra});

test("grupos: TODOS os vencidos e TODOS os de hoje, sem limite; só futuros limitados",()=>{
 const rows=[];
 for(let i=0;i<30;i++)rows.push(title({vencimento:"2025-0"+(1+i%9)+"-1"+(i%9)}));
 for(let i=0;i<12;i++)rows.push(title({vencimento:REF}));
 for(let i=0;i<9;i++)rows.push(title({vencimento:"2027-0"+(1+i)+"-05"}));
 const s=summary(rows,5);
 assert.equal(s.groups.vencidos.length,30);
 assert.equal(s.groups.hoje.length,12);
 assert.equal(s.groups.proximos.length,5);
 assert.equal(s.futureTotal,9);assert.equal(s.futureShown,5);
 assert.equal(s.subtotals.proximos,5*10000);
 assert.equal(s.totalShownCent,(30+12+5)*10000,"total soma somente exibidos");
 assert.equal(s.state,"COMPLETO");
});
test("próximos N independem da distância temporal (anos à frente)",()=>{
 const s=summary([title({vencimento:"2031-12-31"}),title({vencimento:"2029-01-01"})],5);
 assert.deepEqual(s.groups.proximos.map(x=>x.vencimento),["2029-01-01","2031-12-31"]);
 assert.equal(s.groups.proximos[0].dias>365,true);
});
test("ordenação determinística: vencimento, beneficiário pt-BR, id; sem deduplicar iguais",()=>{
 const a=title({id:"b2",beneficiario:"Ágil",vencimento:"2026-12-01"});
 const b=title({id:"b1",beneficiario:"Ágil",vencimento:"2026-12-01"});
 const c=title({id:"a9",beneficiario:"Zeta",vencimento:"2026-12-01"});
 const d=title({id:"a0",beneficiario:"Beta",vencimento:"2026-11-20"});
 const s1=summary([a,b,c,d]),s2=summary([c,d,b,a]);
 assert.deepEqual(s1.groups.vencidos.map(x=>x.id),["a0"]);
 assert.deepEqual(s1.groups.proximos.map(x=>x.id),["b1","b2","a9"]);
 assert.deepEqual(s2.groups.proximos.map(x=>x.id),["b1","b2","a9"]);
 assert.equal(s1.groups.proximos.filter(x=>x.beneficiario==="Ágil").length,2);
});
test("quitados e cancelados saem; anexo/comprovante não quita",()=>{
 const s=summary([title({cancelado:1}),title({quitacoes_ativas:1,quitacoes_ativas_nativas:1}),
  title({id:"anexo",descricao_boleto:"com comprovante anexado"})]);
 assert.deepEqual(s.groups.hoje.map(x=>x.id),["anexo"]);
});
test("legado: NAO aberto entra (sinalizado); SIM sai; desconhecido bloqueia",()=>{
 const open=title({id:"lg1",origem_dado:"LEGADO",conferencia:"PENDENTE",pago_legado_status:"NAO"});
 const paid=title({id:"lg2",origem_dado:"LEGADO",conferencia:"PENDENTE",pago_legado_status:"SIM",
  quitacoes_ativas:1});
 const paidNoBaixa=title({id:"lg3",origem_dado:"LEGADO",conferencia:"PENDENTE",pago_legado_status:"SIM"});
 const s=summary([open,paid,paidNoBaixa]);
 assert.deepEqual(s.groups.hoje.map(x=>x.id),["lg1"]);
 assert.equal(s.groups.hoje[0].origem,"LEGADO");
 assert.ok(s.notices.some(n=>n.code==="titulos_legados_incluidos"));
 for(const st of ["DESCONHECIDO",null])
  assert.deepEqual(classifyTitle(title({origem_dado:"LEGADO",conferencia:"PENDENTE",pago_legado_status:st})),
   {kind:"block",code:"situacao_legada_desconhecida",id:"t"+String(seq).padStart(4,"0")});
 assert.equal(classifyTitle(title({origem_dado:"LEGADO",pago_legado_status:"NAO",quitacoes_ativas:1})).code,
  "quitacao_legada_divergente");
});
test("pagamento parcial legado: saldo pendente; pago >= nominal bloqueia",()=>{
 const c=classifyTitle(title({origem_dado:"LEGADO",conferencia:"PENDENTE",pago_legado_status:"NAO",
  valor_nominal_cent:50000,valor_pago_legado_cent:20000}));
 assert.equal(c.item.pendenteCent,30000);assert.equal(c.item.parcial,true);
 assert.equal(classifyTitle(title({origem_dado:"LEGADO",pago_legado_status:"NAO",
  valor_nominal_cent:50000,valor_pago_legado_cent:50000})).code,"pagamento_legado_ambiguo");
 const s=summary([title({origem_dado:"LEGADO",conferencia:"PENDENTE",pago_legado_status:"NAO",
  valor_nominal_cent:50000,valor_pago_legado_cent:20000})]);
 assert.equal(s.totalShownCent,30000);
 assert.ok(s.notices.some(n=>n.code==="pagamento_parcial_legado"));
});
test("inconsistências bloqueiam e nunca viram resumo vazio",()=>{
 for(const [row,code] of [[title({conferencia:"INCONSISTENTE"}),"titulo_inconsistente"],
  [title({conferencia:"PENDENTE"}),"titulo_nativo_nao_conferido"],
  [title({valor_nominal_cent:null}),"valor_ou_vencimento_invalido"],
  [title({vencimento:"2026-02-30"}),"valor_ou_vencimento_invalido"]]){
  const c=classifyTitle(row);assert.equal(c.code,code);
  const s=buildSummary({refDate:REF,quantity:5,items:[],blockers:[c]});
  assert.equal(s.state,"BLOQUEADO");assert.equal(s.blockers[0].code,code);
  assert.ok(s.blockers[0].message.length>10);
 }
 assert.equal(buildSummary({refDate:REF,quantity:5,items:[]}).state,"VAZIO");
});
test("quantidade: padrão 5, 1..50, inválidos rejeitados",()=>{
 assert.equal(quantityUpcoming(undefined),5);assert.equal(quantityUpcoming(1),1);
 assert.equal(quantityUpcoming(50),50);
 for(const v of [0,51,1.5,"5",true,-1])assert.equal(quantityUpcoming(v),null);
});
test("total fora do limite seguro bloqueia (sem arredondamento silencioso)",()=>{
 const big=Number.MAX_SAFE_INTEGER;
 const s=summary([title({valor_nominal_cent:big}),title({valor_nominal_cent:big})]);
 assert.equal(s.state,"BLOQUEADO");assert.equal(s.blockers[0].code,"total_fora_do_limite");
});
const rule=(o={})=>({id:"r1",beneficiario:"Internet",categoria_despesa:"Serviços",
 descricao_boleto:null,valor_atual_cent:9900,dia_vencimento:31,primeiro_vencimento:"2026-10-31",
 ultima_competencia:null,estado:"ATIVA",origem_dado:"NATIVO",conferencia:"VALIDADO",...o});
const proj=(rules,{revisions=[],mat=new Map(),q=5,ref=REF}={})=>
 projectRecurrences({rules,revisions,materialized:mat,refDate:ref,quantity:q});
test("recorrências: competências não geradas entram previstas, dia 31 em mês curto",()=>{
 const p=proj([rule()],{mat:new Map([["r1",{months:new Set(["2026-10"]),lastDue:"2026-10-31"}]]),
  q:3,ref:"2026-11-26"});
 // 2026-11-30 (dia 31 -> 30), 2026-12-31, 2027-01-31 ; 2026-10 já materializada
 assert.deepEqual(p.items.map(x=>x.vencimento),["2026-11-30","2026-12-31","2027-01-31"]);
 assert.ok(p.items.every(x=>x.prevista&&x.origem==="RECORRENCIA"));
 const feb=proj([rule({primeiro_vencimento:"2028-01-31"})],{q:2,ref:"2028-01-01"});
 assert.deepEqual(feb.items.map(x=>x.vencimento),["2028-01-31","2028-02-29"]);
});
test("recorrências: encerramento inclusivo, revisão de valor e sem duplicar materializada",()=>{
 const revisions=[{recorrencia_id:"r1",tipo:"ENCERRAR",fim_depois:"2026-12",origem_dado:"NATIVO",conferencia:"VALIDADO"},
  {recorrencia_id:"r1",tipo:"VALOR",valor_antes_cent:9900,valor_depois_cent:12000,vigente_a_partir:"2026-12",
   origem_dado:"NATIVO",conferencia:"VALIDADO"}];
 const p=proj([rule({valor_atual_cent:12000,primeiro_vencimento:"2026-11-10",dia_vencimento:10})],
  {revisions,q:10});
 assert.deepEqual(p.items.map(x=>[x.competencia,x.nominalCent]),[["2026-11",9900],["2026-12",12000]]);
 assert.equal(valueForCompetence({valor_atual_cent:12000},revisions,"2027-01"),12000);
 const m=new Map([["r1",{months:new Set(["2026-11"]),lastDue:"2026-11-10"}]]);
 const p2=proj([rule({valor_atual_cent:12000,primeiro_vencimento:"2026-11-10",dia_vencimento:10})],
  {revisions,mat:m,q:10});
 assert.deepEqual(p2.items.map(x=>x.competencia),["2026-12"]);
});
test("recorrências: encerrada/legado não projetam; legado gera aviso; muitas vencidas bloqueiam",()=>{
 assert.equal(proj([rule({estado:"ENCERRADA"})]).items.length,0);
 const lg=proj([rule({estado:"LEGADO_PENDENTE",origem_dado:"LEGADO",conferencia:"PENDENTE"})]);
 assert.equal(lg.items.length,0);assert.ok(lg.notices.includes("recorrencia_legada_sem_projecao"));
 const old=proj([rule({primeiro_vencimento:"2020-01-31"})]);
 assert.equal(old.blockers[0].code,"recorrencia_com_muitas_competencias_pendentes");
 assert.equal(proj([rule({valor_atual_cent:null})]).blockers[0].code,"recorrencia_invalida");
});
test("regra legada em curso torna a lista futura possivelmente incompleta (aviso explícito)",()=>{
 const p=proj([rule({estado:"LEGADO_PENDENTE",origem_dado:"LEGADO",conferencia:"PENDENTE"})],
  {mat:new Map([["r1",{months:new Set(["2026-12"]),lastDue:"2026-12-31"}]])});
 const s=buildSummary({refDate:REF,quantity:2,items:items([title({vencimento:"2027-06-01"}),
  title({vencimento:"2027-07-01"})]),notices:p.notices,legacyCutoffs:p.legacyCutoffs});
 assert.ok(s.notices.some(n=>n.code==="futuros_possivelmente_incompletos"));
 assert.equal(s.state,"COMPLETO");
});
