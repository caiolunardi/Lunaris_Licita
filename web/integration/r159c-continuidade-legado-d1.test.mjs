// R159C — continuidade operacional do legado (financeiro): pagar, desfazer pagamento novo,
// revisar, cancelar e anotar título migrado CONFERIDO; conferência individual de regra
// mensal migrada e operações futuras da regra. Miniflare/D1 local M001–M018, dados sintéticos
// (nenhum título real da empresa). Competências relativas ao mês corrente de São Paulo.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {generateKeyPairSync,sign,webcrypto} from "node:crypto";
import {Miniflare} from "miniflare";
import {loadNotificationSummary} from "../ui/worker/f9-notification-engine.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const origin="https://licita.local.test",issuer="https://r159c-local.cloudflareaccess.com",aud="r159c-local";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"r159c",alg:"RS256",use:"sig"};
const py=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
const splitSQL=src=>JSON.parse(execFileSync(py,["-c",["import sqlite3,json,sys","s='';a=[]",
 "for line in sys.stdin:","  if line.lstrip().startswith('--'):continue","  s+=line",
 "  if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''","print(json.dumps(a))"].join("\n")],
 {input:src,encoding:"utf8",maxBuffer:12e6}));
const jwt=sub=>{const now=Math.floor(Date.now()/1000);
 const h=Buffer.from(JSON.stringify({alg:"RS256",kid:jwk.kid})).toString("base64url");
 const p=Buffer.from(JSON.stringify({iss:issuer,aud:[aud],sub,iat:now-1,exp:now+600})).toString("base64url");
 return h+"."+p+"."+sign("RSA-SHA256",Buffer.from(h+"."+p),privateKey).toString("base64url");};
const monthSP=()=>{const p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit"})
 .formatToParts(new Date());return p.find(x=>x.type==="year").value+"-"+p.find(x=>x.type==="month").value;};
const addMonths=(m,n)=>{const [y,mo]=m.split("-").map(Number);const t=y*12+(mo-1)+n;
 return Math.floor(t/12)+"-"+String(t%12+1).padStart(2,"0");};
const NOW=monthSP(),PAST=addMonths(NOW,-1),NEXT=addMonths(NOW,1);
let mf,db;
const call=(path,method="GET",body,sub="oper-a")=>mf.dispatchFetch(origin+path,{method,
 headers:{"cf-access-jwt-assertion":jwt(sub),...(method!=="GET"?{origin,"content-type":"application/json"}:{})},
 ...(body!==undefined?{body:JSON.stringify(body)}:{})});
const T="/api/v1/companies/e1/finance/titles",R="/api/v1/companies/e1/finance/recurrences";
const ins=(id,o={})=>db.prepare("INSERT INTO titulos_pagar(id,empresa_id,tipo,beneficiario,categoria_despesa,"+
 "fornecedor_nome_original,valor_nominal_cent,vencimento,pago_legado_status,valor_pago_legado_cent,"+
 "data_pagamento_legado,recorrencia_id,competencia,origem_dado,conferencia) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'LEGADO',?)")
 .bind(id,o.c||"e1",o.tipo||"DIVERSO",o.tipo==="FORNECEDOR"?null:(o.b??"Benef "+id),o.tipo==="FORNECEDOR"?null:"Despesas",
  o.tipo==="FORNECEDOR"?(o.fn||"Fornecedor Sintético"):null,o.v??155000,o.due||NOW+"-19",o.pago??"NAO",o.pv??null,o.pd??null,
  o.rec||null,o.comp||null,o.conf||"PENDENTE").run();
const row=id=>db.prepare("SELECT t.*,s.situacao FROM titulos_pagar t JOIN v_titulos_situacao s ON s.id=t.id WHERE t.id=?").bind(id).first();
const detail=async id=>{const r=await call(T+"/"+id);assert.equal(r.status,200,await r.clone().text());return r.json();};
const confirm=async(id,version=1,path=T)=>{
 const r=await call(path+"/"+id+"/confirm-legacy","POST",{intentId:"conf-"+id+"-"+version,expectedVersion:version,motivo:"Conferido com o documento original"});
 return r;};
const summaryIds=async()=>{const s=await loadNotificationSummary(db,"e1",{refDate:NOW+"-01",quantity:50});
 return {s,ids:[...s.groups.vencidos,...s.groups.hoje,...s.groups.proximos].map(x=>x.id)};};
before(async()=>{
 mf=new Miniflare({scriptPath:"web/ui/worker/test-local-entry.mjs",modules:true,
  modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],compatibilityDate:"2026-08-06",cf:false,
  d1Databases:{DB:"15900000-0000-4000-8000-0000000001c3"},
  bindings:{F1_RUNTIME_ENABLED:"test_local_only",F3_RUNTIME_ENABLED:"test_local_only",
   F7_RUNTIME_ENABLED:"test_local_only",
   F1_TEST_JWKS_PUBLIC:JSON.stringify({keys:[jwk]}),ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:aud,APP_ORIGIN:origin}});
 db=await mf.getD1Database("DB");
 for(const n of readdirSync("migrations").filter(x=>/^00\d\d_.*\.sql$/.test(x)).sort())
  for(const sql of splitSQL(readFileSync("migrations/"+n,"utf8")))await db.prepare(sql).run();
 for(const s of ["INSERT INTO empresas(id,nome) VALUES('e1','Aurora Sintética'),('e2','Horizonte Sintética')",
  "INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u1','"+issuer+"','oper-a','a@invalid.test'),('u2','"+issuer+"','leitor-a','l@invalid.test'),('u3','"+issuer+"','oper-b','b@invalid.test')",
  "INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) VALUES('u1','e1','ADMIN',1),('u2','e1','CONSULTA',1),('u3','e2','ADMIN',1)"])
  await db.prepare(s).run();
 // Caso análogo ao relatado (fornecedor, R$ 1.550,00, conferido, sem baixa) — sintético.
 await ins("lg-forn",{tipo:"FORNECEDOR",fn:"Refrigeração Sintética",v:155000,due:NOW+"-19"});
 await ins("lg-rev",{b:"Revisável Migrado",v:20000,due:NEXT+"-05"});
 await ins("lg-cancel",{b:"Cancelável Migrado",v:30000,due:NEXT+"-06"});
 await ins("lg-parcial",{b:"Parcial Migrado",v:50000,pv:20000,due:NEXT+"-07"});
 await ins("lg-sim",{b:"Pago no legado",pago:"SIM",pv:9000,pd:PAST+"-02",v:9000,due:PAST+"-02"});
 await db.prepare("INSERT INTO titulo_baixas(id,empresa_id,titulo_id,tipo,data_pagamento,valor_pago_cent,origem_dado,conferencia) "+
  "VALUES('bx-legado','e1','lg-sim','QUITACAO',?,9000,'LEGADO','PENDENTE')").bind(PAST+"-02").run();
 await ins("lg-pendente",{b:"Ainda não conferido",v:11000,due:NEXT+"-08"});
 await ins("lg-incons",{b:"Inconsistente",v:12000,due:NEXT+"-09",conf:"INCONSISTENTE"});
 await ins("lg-e2",{c:"e2",b:"Outra empresa",v:13000,due:NEXT+"-10"});
 // Regras mensais migradas como no legado real: ultima_competencia = mês final (ou nulo) e
 // 12 meses já pré-gerados como títulos LEGADO pendentes.
 const rule=(id,end,first)=>db.prepare("INSERT INTO recorrencias(id,empresa_id,beneficiario,categoria_despesa,"+
  "valor_atual_cent,dia_vencimento,primeiro_vencimento,ultima_competencia,estado,origem_dado,conferencia) "+
  "VALUES(?,?,?,?,?,?,?,?,'LEGADO_PENDENTE','LEGADO','PENDENTE')").bind(id,"e1","Aluguel "+id,"Aluguel",
  100000,15,first+"-15",end).run();
 await rule("rg-aberta",null,PAST);
 for(let i=0;i<12;i++){const c=addMonths(PAST,i);
  await ins("rg-aberta-"+c,{b:"Aluguel rg-aberta",v:100000,due:c+"-15",rec:"rg-aberta",comp:c});}
 await rule("rg-fim",addMonths(PAST,3),PAST);
 for(let i=0;i<4;i++){const c=addMonths(PAST,i);
  await ins("rg-fim-"+c,{b:"Aluguel rg-fim",v:100000,due:c+"-15",rec:"rg-fim",comp:c});}
 await rule("rg-ruim",addMonths(PAST,1),PAST);
 for(let i=0;i<4;i++){const c=addMonths(PAST,i);
  await ins("rg-ruim-"+c,{b:"Aluguel rg-ruim",v:100000,due:c+"-15",rec:"rg-ruim",comp:c});}
});
after(async()=>{await mf?.dispose();});

test("pagamento de título migrado conferido: registra, atualiza ficha/fluxo/avisos; leitor e outra empresa negados",async()=>{
 assert.equal((await confirm("lg-forn")).status,201);
 let d=await detail("lg-forn");assert.equal(d.item.situacao,"ABERTO");assert.equal(d.item.conferencia,"VALIDADO");
 assert.ok((await summaryIds()).ids.includes("lg-forn"),"em aberto entra nos avisos");
 const body={intentId:"pay-forn",expectedVersion:2,dataPagamento:NOW+"-19",valorPagoCent:155000};
 assert.equal((await call(T+"/lg-forn/payments","POST",body,"leitor-a")).status,403);
 assert.notEqual((await call("/api/v1/companies/e1/finance/titles/lg-forn/payments","POST",body,"oper-b")).status,201);
 let r=await call(T+"/lg-forn/payments","POST",body);assert.equal(r.status,201,await r.clone().text());
 const out=await r.json();assert.equal(out.newVersion,3);assert.ok(out.paymentId);
 r=await call(T+"/lg-forn/payments","POST",body);assert.equal(r.status,200);assert.equal((await r.json()).replayed,true);
 d=await detail("lg-forn");assert.equal(d.item.situacao,"PAGO");assert.equal(d.item.origem_dado,"LEGADO");
 assert.equal(d.payments.length,1);assert.equal(d.payments[0].origem_dado,"NATIVO");
 assert.ok(!(await summaryIds()).ids.includes("lg-forn"),"quitado sai dos avisos");
 const m=await(await call("/api/v1/companies/e1/finance/monthly?month="+NOW)).json();
 assert.equal(m.linhas.find(x=>x.id==="lg-forn").situacao,"PAGO");
 // segunda quitação ativa recusada
 assert.equal((await call(T+"/lg-forn/payments","POST",{...body,intentId:"pay-forn-2",expectedVersion:3})).status,409);
});
test("desfazer pagamento NOVO de título migrado restaura o saldo; baixa histórica migrada não é desfeita",async()=>{
 const d=await detail("lg-forn"),pay=d.payments[0];
 let r=await call(T+"/lg-forn/payments/"+pay.id+"/undo","POST",{intentId:"undo-forn",expectedVersion:d.item.versao,motivo:"Pagamento lançado no dia errado"});
 assert.equal(r.status,201,await r.clone().text());
 const after=await detail("lg-forn");assert.equal(after.item.situacao,"ABERTO");
 assert.equal(after.payments.length,2,"evento original preservado + desfazimento");
 assert.ok((await summaryIds()).ids.includes("lg-forn"),"volta aos avisos pelo valor devido");
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM operacoes WHERE id='undo-forn' AND tipo='DESFAZER_QUITACAO'").first()).n),1);
 // pode ser pago de novo
 r=await call(T+"/lg-forn/payments","POST",{intentId:"pay-forn-3",expectedVersion:after.item.versao,dataPagamento:NOW+"-20",valorPagoCent:155000});
 assert.equal(r.status,201,await r.clone().text());
 // baixa LEGADO (histórica) não pode ser desfeita, nem após conferência do título pago
 assert.equal((await confirm("lg-sim")).status,201);
 const sim=await row("lg-sim");
 r=await call(T+"/lg-sim/payments/bx-legado/undo","POST",{intentId:"undo-legado",expectedVersion:sim.versao,motivo:"Tentativa de desfazer histórico"});
 assert.equal(r.status,409);assert.equal((await r.json()).error,"undo_not_allowed");
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM titulo_baixas WHERE titulo_id='lg-sim'").first()).n),1);
});
test("título pago no legado nunca recebe nova quitação, mesmo conferido",async()=>{
 const sim=await row("lg-sim");
 const r=await call(T+"/lg-sim/payments","POST",{intentId:"pay-sim",expectedVersion:sim.versao,dataPagamento:NOW+"-01",valorPagoCent:9000});
 assert.equal(r.status,409);
});
test("revisão de valor e vencimento de migrado conferido: diário guarda os valores anteriores",async()=>{
 assert.equal((await call(T+"/lg-rev/revise","POST",{intentId:"rev-pend",expectedVersion:1,novoValorCent:21000,motivo:"Reajuste do fornecedor"})).status,409,"pendente bloqueado");
 assert.equal((await confirm("lg-rev")).status,201);
 const r=await call(T+"/lg-rev/revise","POST",{intentId:"rev-1",expectedVersion:2,novoValorCent:21000,novoVencimento:NEXT+"-12",motivo:"Reajuste do fornecedor"});
 assert.equal(r.status,201,await r.clone().text());
 const t=await row("lg-rev");assert.equal(t.valor_nominal_cent,21000);assert.equal(t.vencimento,NEXT+"-12");
 assert.equal(t.origem_dado,"LEGADO");assert.equal(t.legado_migrado_em,null);
 const plan=JSON.parse((await db.prepare("SELECT plano_json FROM operacoes WHERE id='rev-1'").first()).plano_json);
 assert.equal(plan.valorAnteriorCent,20000);assert.equal(plan.vencimentoAnterior,NEXT+"-05");
 // migrado com pagamento parcial no legado não tem a base econômica reescrita
 assert.equal((await confirm("lg-parcial")).status,201);
 assert.equal((await call(T+"/lg-parcial/revise","POST",{intentId:"rev-parc",expectedVersion:2,novoValorCent:60000,motivo:"Tentativa de revisão"})).status,409);
});
test("observações e cancelamento auditados de migrado conferido; pendente e inconsistente bloqueados",async()=>{
 assert.equal((await call(T+"/lg-pendente/notes","POST",{intentId:"note-p",expectedVersion:1,observacoes:"x"})).status,409);
 assert.equal((await call(T+"/lg-incons/cancel","POST",{intentId:"canc-i",expectedVersion:1,motivo:"Tentativa inválida"})).status,409);
 assert.equal((await confirm("lg-incons")).status,409);
 assert.equal((await confirm("lg-cancel")).status,201);
 let r=await call(T+"/lg-cancel/notes","POST",{intentId:"note-c",expectedVersion:2,observacoes:"Fornecedor pediu reemissão"});
 assert.equal(r.status,201,await r.clone().text());
 r=await call(T+"/lg-cancel/cancel","POST",{intentId:"canc-c",expectedVersion:3,motivo:"Boleto reemitido com outro número"});
 assert.equal(r.status,201,await r.clone().text());
 const t=await row("lg-cancel");assert.equal(t.situacao,"CANCELADO");assert.equal(t.observacoes,"Fornecedor pediu reemissão");
 assert.ok(!(await summaryIds()).ids.includes("lg-cancel"));
 // título com quitação ativa não é cancelado (regra preservada)
 const f=await row("lg-forn");
 assert.equal((await call(T+"/lg-forn/cancel","POST",{intentId:"canc-f",expectedVersion:f.versao,motivo:"Tentativa com pagamento"})).status,409);
});
test("regra mensal migrada: bloqueada antes da conferência; conferência traduz o mês final legado",async()=>{
 const last=addMonths(PAST,11),after=addMonths(PAST,12);
 let {s:pre}=await summaryIds();
 assert.ok(pre.notices.some(n=>n.code==="futuros_possivelmente_incompletos"),"regra pendente sinaliza lista possivelmente incompleta");
 assert.equal(pre.integral,false);
 assert.equal((await call(R+"/rg-aberta/materialize","POST",{intentId:"mat-pre",expectedVersion:1,competencia:after})).status,409);
 assert.equal((await call(R+"/rg-aberta/revise-value","POST",{intentId:"rv-pre",expectedVersion:1,vigenteAPartir:after,valorNovoCent:110000,motivo:"Reajuste anual"})).status,409);
 let r=await confirm("rg-aberta",1,R);assert.equal(r.status,201,await r.clone().text());
 const out=await r.json();assert.equal(out.estado,"ATIVA");assert.equal(out.ultimaCompetencia,last);assert.equal(out.mesFinal,null);
 r=await confirm("rg-aberta",2,R);assert.equal(r.status,409);
 const rule=await db.prepare("SELECT * FROM recorrencias WHERE id='rg-aberta'").first();
 assert.equal(rule.origem_dado,"LEGADO");assert.equal(rule.conferencia,"VALIDADO");assert.equal(rule.ultima_competencia,last);
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM titulos_pagar WHERE recorrencia_id='rg-aberta'").first()).n),12,"nenhum título criado");
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM eventos_auditoria WHERE acao='CONFERIR_RECORRENCIA_LEGADA'").first()).n),1);
 // mês final legado vira ENCERRAR
 r=await confirm("rg-fim",1,R);assert.equal(r.status,201,await r.clone().text());
 const end=await db.prepare("SELECT tipo,fim_depois,origem_dado FROM recorrencia_revisoes WHERE recorrencia_id='rg-fim'").all();
 assert.deepEqual(end.results,[{tipo:"ENCERRAR",fim_depois:addMonths(PAST,3),origem_dado:"NATIVO"}]);
 // títulos depois do mês final declarado: conferência recusada com motivo, sem escrita
 r=await confirm("rg-ruim",1,R);assert.equal(r.status,409);
 assert.deepEqual(await r.json(),{error:"legacy_recurrence_review_not_allowed",detail:"titulos_depois_do_mes_final_legado"});
 assert.equal((await db.prepare("SELECT estado FROM recorrencias WHERE id='rg-ruim'").first()).estado,"LEGADO_PENDENTE");
});
test("regra conferida: reajuste futuro, geração do mês seguinte sem duplicar, encerramento e projeção coerente",async()=>{
 const after=addMonths(PAST,12),after2=addMonths(PAST,13),after3=addMonths(PAST,14);
 let v=(await db.prepare("SELECT versao FROM recorrencias WHERE id='rg-aberta'").first()).versao;
 let r=await call(R+"/rg-aberta/revise-value","POST",{intentId:"rv-1",expectedVersion:v,vigenteAPartir:after,valorNovoCent:110000,motivo:"Reajuste anual do contrato"});
 assert.equal(r.status,201,await r.clone().text());v++;
 // projeção (avisos) usa o novo valor para o mês ainda não gerado
 let {s}=await summaryIds();
 const proj=[...s.groups.proximos,...s.groups.vencidos,...s.groups.hoje].find(x=>x.id==="prevista:rg-aberta:"+after);
 assert.ok(proj,"mês seguinte previsto");assert.equal(proj.nominalCent,110000);
 r=await call(R+"/rg-aberta/materialize","POST",{intentId:"mat-1",expectedVersion:v,competencia:after});
 assert.equal(r.status,201,await r.clone().text());v++;
 const made=await db.prepare("SELECT valor_nominal_cent,origem_dado FROM titulos_pagar WHERE recorrencia_id='rg-aberta' AND competencia=?").bind(after).first();
 assert.deepEqual(made,{valor_nominal_cent:110000,origem_dado:"NATIVO"});
 assert.equal((await call(R+"/rg-aberta/materialize","POST",{intentId:"mat-dup",expectedVersion:v,competencia:after})).status,409,"sem duplicar");
 ({s}=await summaryIds());
 assert.ok(![...s.groups.proximos].some(x=>x.id==="prevista:rg-aberta:"+after),"mês gerado deixa de ser previsto");
 r=await call(R+"/rg-aberta/end-after","POST",{intentId:"end-1",expectedVersion:v,fimDepois:after2,motivo:"Contrato encerrado pelo locador"});
 assert.equal(r.status,201,await r.clone().text());v++;
 assert.equal((await call(R+"/rg-aberta/materialize","POST",{intentId:"mat-3",expectedVersion:v,competencia:after3})).status,409);
 ({s}=await summaryIds());
 assert.ok(!s.groups.proximos.some(x=>x.id==="prevista:rg-aberta:"+after3),"projeção respeita o encerramento");
 // (o resumo desta base segue BLOQUEADO por um título INCONSISTENTE sintético; integral só vale sem bloqueio)
 assert.equal(s.integral,s.state!=="BLOQUEADO");
 assert.ok(!s.notices.some(n=>n.code==="futuros_possivelmente_incompletos"));
 // meses legados pagos/abertos continuam intactos
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM titulos_pagar WHERE recorrencia_id='rg-aberta' AND origem_dado='LEGADO'").first()).n),12);
});
test("mês já gerado de regra: revisão individual na competência corrente/futura; passada recusada",async()=>{
 const future="rg-aberta-"+NEXT,past="rg-aberta-"+PAST;
 assert.equal((await confirm(future)).status,201);assert.equal((await confirm(past)).status,201);
 let r=await call(T+"/"+future+"/revise","POST",{intentId:"rev-fut",expectedVersion:2,novoValorCent:105000,motivo:"Reajuste antecipado do aluguel"});
 assert.equal(r.status,201,await r.clone().text());
 r=await call(T+"/"+past+"/revise","POST",{intentId:"rev-past",expectedVersion:2,novoValorCent:105000,motivo:"Tentativa em mês passado"});
 assert.equal(r.status,409);
 const t=await row(future);assert.equal(t.competencia,NEXT);assert.equal(t.recorrencia_id,"rg-aberta");
});
test("isolamento: outra empresa não confere nem opera regra/título da e1",async()=>{
 const r=await call(R+"/rg-ruim/confirm-legacy","POST",{intentId:"x-e2",expectedVersion:1,motivo:"Tentativa cruzada"},"oper-b");
 assert.notEqual(r.status,201);
 assert.notEqual((await call("/api/v1/companies/e2/finance/recurrences/rg-ruim/confirm-legacy","POST",{intentId:"x-e2b",expectedVersion:1,motivo:"Tentativa cruzada"},"oper-b")).status,201);
 assert.equal((await db.prepare("SELECT conferencia FROM recorrencias WHERE id='rg-ruim'").first()).conferencia,"PENDENTE");
});
