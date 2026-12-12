// R158 — homologação LOCAL de notificações: Miniflare/Workerd + D1 local M001–M018,
// dados EXCLUSIVAMENTE sintéticos, adaptador de e-mail SIMULADO (nenhum envio real),
// nenhum acesso a Cloudflare remoto, D1 produtivo, Google ou rede externa.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {reviewedMigrations} from "./helpers/reviewed-migrations.mjs";
import {execFileSync} from "node:child_process";
import {generateKeyPairSync,sign,webcrypto} from "node:crypto";
import {Miniflare} from "miniflare";
import {runScheduledCompanyEmails,mailClock} from "../ui/worker/f9-email-scheduler.mjs";
import {loadNotificationSummary} from "../ui/worker/f9-notification-engine.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
// Barreira: qualquer fetch de rede neste processo é falha de homologação.
const realFetch=globalThis.fetch;
globalThis.fetch=async(u)=>{throw new Error("R158: rede externa proibida em teste: "+String(u));};

const origin="https://licita.local.test",issuer="https://r158-local.cloudflareaccess.com",aud="r158-local-only";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"r158-local",alg:"RS256",use:"sig"};
const py=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
function splitSQL(source){
 const script=["import sqlite3,json,sys","s='';a=[]","for line in sys.stdin:",
  "  if line.lstrip().startswith('--'):continue","  s+=line",
  "  if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''",
  "if s.strip():raise RuntimeError('SQL incompleto')","print(json.dumps(a))"].join("\n");
 return JSON.parse(execFileSync(py,["-c",script],{input:source,encoding:"utf8",maxBuffer:12e6}));
}
function jwt(sub){
 const now=Math.floor(Date.now()/1000);
 const h=Buffer.from(JSON.stringify({alg:"RS256",kid:jwk.kid})).toString("base64url");
 const p=Buffer.from(JSON.stringify({iss:issuer,aud:[aud],sub,iat:now-1,exp:now+600})).toString("base64url");
 return h+"."+p+"."+sign("RSA-SHA256",Buffer.from(h+"."+p),privateKey).toString("base64url");
}
let mf,db;
const TODAY=mailClock(Date.now()).date;
const addDays=(iso,n)=>new Date(Date.parse(iso+"T12:00:00Z")+n*864e5).toISOString().slice(0,10);
// Instante UTC correspondente a HH:MM em São Paulo na data dada (sem DST desde 2019; conferido por mailClock).
const spInstant=(date,hm)=>{const t=Date.parse(date+"T"+hm+":00-03:00");
 assert.equal(mailClock(t).hm,hm);assert.equal(mailClock(t).date,date);return t;};
async function call(path,method="GET",body,sub="admin-a",extra={}){
 const headers={"cf-access-jwt-assertion":jwt(sub),...(method!=="GET"?{origin,"content-type":"application/json"}:{}),...extra};
 return mf.dispatchFetch(origin+path,{method,headers,...(body!==undefined?{body:JSON.stringify(body)}:{})});
}
const tools=(c="e1",r="")=>"/api/v1/companies/"+c+"/tools/notifications"+(r?"/"+r:"");
async function n(sql,...b){return Number((await db.prepare(sql).bind(...b).first()).n);}
before(async()=>{
 mf=new Miniflare({scriptPath:"web/ui/worker/test-local-entry.mjs",modules:true,
  modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],compatibilityDate:"2026-08-06",cf:false,
  d1Databases:{DB:"15800000-0000-4000-8000-000000000158"},
  bindings:{F1_RUNTIME_ENABLED:"test_local_only",F3_RUNTIME_ENABLED:"test_local_only",
   F9_RUNTIME_ENABLED:"test_local_only",F1_TEST_JWKS_PUBLIC:JSON.stringify({keys:[jwk]}),
   ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:aud,APP_ORIGIN:origin}});
 db=await mf.getD1Database("DB");
 const names=reviewedMigrations();
 assert.equal(names[22],"0023_extensao_documental.sql","M023 no D1 local");assert.ok(names.includes("0020_busca_sessoes.sql"),"R161 M020");assert.ok(names.includes("0019_pncp_cache.sql"),"R160 M019");
 for(const name of names){let k=0;
  for(const sql of splitSQL(readFileSync("migrations/"+name,"utf8"))){
   try{await db.prepare(sql).run();}catch(e){throw Error(name+" #"+k+" "+e);}k++;}}
 const seed=[
  "INSERT INTO empresas(id,nome) VALUES('e1','Empresa Aurora Sintética'),('e2','Empresa Horizonte Sintética'),('e3','Empresa Vazia Sintética'),('e4','Empresa Inconsistente Sintética')",
  "INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u1','"+issuer+"','admin-a','adm@invalid.test'),('u2','"+issuer+"','oper-a','op@invalid.test'),('u3','"+issuer+"','admin-b','admb@invalid.test')",
  "INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) VALUES('u1','e1','ADMIN',1),('u2','e1','OPERADOR',1),('u3','e2','ADMIN',1),('u1','e3','ADMIN',1),('u1','e4','ADMIN',1)",
  "INSERT INTO fornecedores(id,empresa_id,nome,nome_normalizado,ativo) VALUES('s1','e1','Fornecedor Alfa Sintético','fornecedor alfa sintetico',1)"];
 for(const s of seed)await db.prepare(s).run();
 const T=(id,c,o)=>db.prepare("INSERT INTO titulos_pagar(id,empresa_id,tipo,beneficiario,categoria_despesa,"+
  "fornecedor_id,fornecedor_nome_original,descricao_boleto,valor_nominal_cent,vencimento,cancelado,"+
  "pago_legado_status,valor_pago_legado_cent,data_pagamento_legado,origem_dado,conferencia,motivo_cancelamento) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
  .bind(id,c,o.tipo||"DIVERSO",o.tipo==="FORNECEDOR"?null:(o.b||"Beneficiário "+id),o.tipo==="FORNECEDOR"?null:"Despesas",
   o.f||null,o.fn||null,o.d||null,o.v??10000,o.due,o.cancel||0,o.pago??null,o.pagoV??null,o.pagoD??null,
   o.origem||"NATIVO",o.conf||"VALIDADO",o.cancel?"Cancelamento sintético de teste":null).run();
 // e1: vencidos (inclui antigo), hoje, parcial legado, futuros além do limite, pago e cancelado.
 await T("e1-venc-antigo","e1",{due:"2024-01-15",v:12345,b:"Condomínio Antigo"});
 await T("e1-venc","e1",{due:addDays(TODAY,-3),tipo:"FORNECEDOR",f:"s1",v:55000});
 await T("e1-hoje-a","e1",{due:TODAY,b:"Energia",v:20000});
 await T("e1-hoje-b","e1",{due:TODAY,b:"Energia",v:20000}); // obrigação distinta com dados iguais
 await T("e1-legado-aberto","e1",{due:TODAY,b:"Aluguel Migrado",v:30000,origem:"LEGADO",conf:"PENDENTE",pago:"NAO"});
 await T("e1-legado-parcial","e1",{due:addDays(TODAY,2),b:"Parcial Migrado",v:50000,origem:"LEGADO",conf:"PENDENTE",pago:"NAO",pagoV:20000});
 await T("e1-legado-pago","e1",{due:addDays(TODAY,-10),b:"Pago Migrado",v:7000,origem:"LEGADO",conf:"PENDENTE",pago:"SIM",pagoV:7000,pagoD:addDays(TODAY,-11)});
 for(let i=1;i<=7;i++)await T("e1-fut-"+i,"e1",{due:addDays(TODAY,30*i+400),b:"Futuro "+i,v:1000*i});
 await T("e1-pago","e1",{due:addDays(TODAY,-1),b:"Pago Nativo",v:999});
 await db.prepare("INSERT INTO titulo_baixas(id,empresa_id,titulo_id,tipo,data_pagamento,valor_pago_cent,origem_dado,conferencia) "+
  "VALUES('bx1','e1','e1-pago','QUITACAO',?,999,'NATIVO','VALIDADO')").bind(TODAY).run();
 await T("e1-cancelado","e1",{due:TODAY,b:"Cancelado",v:111,cancel:1});
 // e2: outra empresa, nunca pode aparecer no resumo de e1.
 await T("e2-segredo","e2",{due:TODAY,b:"SEGREDO HORIZONTE",v:999999});
 // e4: título inconsistente bloqueia o resumo.
 await T("e4-x","e4",{due:TODAY,b:"Inconsistente",v:100,conf:"INCONSISTENTE"});
 // e1: regra mensal ativa, competência atual ainda não gerada (prevista, sem materializar).
 await db.prepare("INSERT INTO recorrencias(id,empresa_id,beneficiario,categoria_despesa,valor_atual_cent,"+
  "dia_vencimento,primeiro_vencimento,estado,origem_dado,conferencia) VALUES('rec1','e1','Internet Mensal','Serviços',8990,?,?,"+
  "'ATIVA','NATIVO','VALIDADO')").bind(Number(addDays(TODAY,1).slice(8)),addDays(TODAY,1)).run();
});
after(async()=>{await mf?.dispose();globalThis.fetch=realFetch;});

test("motor: grupos, legado elegível, parcial, recorrência prevista, isolamento e totais",async()=>{
 const s=await loadNotificationSummary(db,"e1",{refDate:TODAY,quantity:5});
 assert.equal(s.state,"COMPLETO",JSON.stringify(s.blockers));
 assert.deepEqual(s.groups.vencidos.map(x=>x.id),["e1-venc-antigo","e1-venc"]);
 assert.deepEqual(s.groups.hoje.map(x=>x.id).sort(),["e1-hoje-a","e1-hoje-b","e1-legado-aberto"]);
 const ids=s.groups.proximos.map(x=>x.id);
 assert.equal(ids.length,5);assert.ok(ids.some(x=>x.startsWith("prevista:rec1:")));
 assert.ok(ids.includes("e1-legado-parcial"));
 assert.equal(s.groups.proximos.find(x=>x.id==="e1-legado-parcial").pendenteCent,30000);
 assert.equal(s.futureTotal>=9,true);
 assert.ok(![...s.groups.vencidos,...s.groups.hoje,...s.groups.proximos].some(x=>/SEGREDO|Pago|Cancelado/.test(x.beneficiario)));
 const expected=[...s.groups.vencidos,...s.groups.hoje,...s.groups.proximos].reduce((a,x)=>a+x.pendenteCent,0);
 assert.equal(s.totalShownCent,expected);
 // Prévia/motor nunca materializam títulos.
 assert.equal(await n("SELECT count(*) AS n FROM titulos_pagar WHERE recorrencia_id='rec1'"),0);
 const blocked=await loadNotificationSummary(db,"e4",{refDate:TODAY,quantity:5});
 assert.equal(blocked.state,"BLOQUEADO");assert.equal(blocked.blockers[0].code,"titulo_inconsistente");
 assert.equal((await loadNotificationSummary(db,"e3",{refDate:TODAY,quantity:5})).state,"VAZIO");
});
test("prévia com valores NÃO salvos: sem envio, sem persistência, sem efeitos",async()=>{
 const before=await Promise.all(["notificacoes_preferencias","notificacoes_envios","operacoes","titulos_pagar","eventos_auditoria"]
  .map(t=>n("SELECT count(*) AS n FROM "+t)));
 const r=await call(tools("e1","preview"),"POST",{days:[0,1,2,3,4,5,6],times:["08:00"],quantityProximos:2});
 assert.equal(r.status,200,await r.clone().text());
 const v=await r.json();
 assert.equal(v.sent,false);assert.equal(v.persisted,false);assert.equal(v.sendAuthorized,false);
 assert.equal(v.summary.groups.proximos.length,2,"usa a quantidade digitada");
 assert.ok(v.email.html.includes("Empresa Aurora Sintética"));
 assert.ok(!v.email.html.includes("SEGREDO"));
 const after=await Promise.all(["notificacoes_preferencias","notificacoes_envios","operacoes","titulos_pagar","eventos_auditoria"]
  .map(t=>n("SELECT count(*) AS n FROM "+t)));
 assert.deepEqual(after,before);
 for(const bad of [{days:[],times:["08:00"],quantityProximos:5},{days:[1],times:["08:00"],quantityProximos:0},
  {days:[1],times:["08:00"],quantityProximos:51},{days:[1],times:["25:00"],quantityProximos:5},
  {days:[1],times:["08:00","08:01"],quantityProximos:5},{days:[1],times:["08:00"],quantityProximos:5,extra:1}])
  assert.equal((await call(tools("e1","preview"),"POST",bad)).status,400);
 // Bloqueio aparece como diagnóstico, nunca como resumo vazio.
 const b=await(await call(tools("e4","preview"),"POST",{days:[1],times:["08:00"],quantityProximos:5})).json();
 assert.equal(b.summary.state,"BLOQUEADO");assert.equal(b.email,null);assert.equal(b.sendable,false);
});
test("segurança: operador e outra empresa não acessam; origem cruzada recusada",async()=>{
 assert.equal((await call(tools("e1","preview"),"POST",{days:[1],times:["08:00"],quantityProximos:5},"oper-a")).status,403);
 assert.equal((await call(tools("e1","preview"),"POST",{days:[1],times:["08:00"],quantityProximos:5},"admin-b")).status,403);
 assert.equal((await call(tools("e1","preview"),"POST",{days:[1],times:["08:00"],quantityProximos:5},"admin-a",{origin:"https://evil.test"})).status,403);
 assert.equal((await call(tools("e1"))).status,200);
});
test("salvar preferências não envia e registra vigência; ativar sem provedor é recusado",async()=>{
 let r=await call(tools("e1","schedule"),"PATCH",{intentId:"r158-s1",expectedVersion:0,days:[0,1,2,3,4,5,6],
  times:["08:00","13:00"],quantityProximos:5,enabled:false});
 assert.equal(r.status,200,await r.clone().text());
 const v=await r.json();assert.equal(v.sent,false);assert.ok(Date.parse(v.vigenteDesde));
 assert.equal(await n("SELECT count(*) AS n FROM notificacoes_envios"),0);
 r=await call(tools("e1","schedule"),"PATCH",{intentId:"r158-s2",expectedVersion:1,days:[1],
  times:["08:00"],quantityProximos:5,enabled:true});
 assert.equal(r.status,503);
 const st=await(await call(tools("e1"))).json();
 assert.equal(st.operational.code,"provedor_nao_configurado");
 assert.equal(st.timezone,"America/Sao_Paulo");
});

// ---- Agendador: execuções simuladas do Cron Trigger, adaptador de e-mail sintético ----
const sent=[];let mode="ok";
const EMAIL={send:async m=>{
 if(mode==="unknown")throw new Error("timeout simulado");
 if(mode==="suppressed")throw Object.assign(new Error("x"),{code:"E_RECIPIENT_SUPPRESSED"});
 if(mode==="ratelimit")throw Object.assign(new Error("x"),{code:"E_RATE_LIMIT_EXCEEDED"});
 sent.push(m);return {messageId:"sim-"+sent.length};}};
const env=(o={})=>({DB:db,EMAIL,APP_ORIGIN:origin,F9_EMAIL_TEST_MODE:"test_local_only",
 LICITA_PROD_EMAIL_ENABLED:"email_notifications_v1",LICITA_PROD_EMAIL_CRON_ENABLED:"email_cron_v1",
 LICITA_EMAIL_FROM:"avisos@lunaris.dev.br",...o});
async function configure(company,{days=[0,1,2,3,4,5,6],times=["08:00"],emails=["dest1@example.test"],since="2000-01-01T00:00:00Z",q=5}={}){
 await db.prepare("DELETE FROM notificacoes_envios WHERE empresa_id=?").bind(company).run();
 await db.prepare("DELETE FROM notificacoes_destinatarios WHERE empresa_id=?").bind(company).run();
 await db.prepare("DELETE FROM notificacoes_preferencias WHERE empresa_id=?").bind(company).run();
 await db.prepare("INSERT INTO notificacoes_preferencias(id,empresa_id,ativo,dias_semana_json,horarios_json,"+
  "quantidade_proximos,vigente_desde,origem_dado,conferencia) VALUES(?,?,1,?,?,?,?,'NATIVO','VALIDADO')")
  .bind("p-"+company,company,JSON.stringify(days),JSON.stringify(times),q,since).run();
 let i=0;for(const e of emails)await db.prepare("INSERT INTO notificacoes_destinatarios(id,empresa_id,preferencia_id,"+
  "email_normalizado,ativo,origem_dado,conferencia) VALUES(?,?,?,?,1,'NATIVO','VALIDADO')")
  .bind("d-"+company+"-"+(i++),company,"p-"+company,e).run();
}
const states=c=>db.prepare("SELECT horario,data_referencia,estado,erro FROM notificacoes_envios WHERE empresa_id=? ORDER BY horario,id").bind(c).all().then(x=>x.results);
test("agendador desligado sem flags: nenhuma leitura de preferências nem envio",async()=>{
 await configure("e1");sent.length=0;
 assert.deepEqual(await runScheduledCompanyEmails(env({LICITA_PROD_EMAIL_CRON_ENABLED:undefined}),{now:spInstant(TODAY,"08:05")}),{enabled:false,sent:0});
 assert.deepEqual(await runScheduledCompanyEmails(env({APP_ORIGIN:"https://licita.lunaris.dev.br"}),{now:spInstant(TODAY,"08:05")}),{enabled:false,sent:0});
 assert.deepEqual(await runScheduledCompanyEmails(env({EMAIL:undefined}),{now:spInstant(TODAY,"08:05")}),{enabled:false,sent:0});
 assert.equal(sent.length,0);
});
test("envio por destinatário, HTML+texto, idempotente em reexecução e concorrência",async()=>{
 await configure("e1",{emails:["dest1@example.test","dest2@example.test"]});sent.length=0;mode="ok";
 const t=spInstant(TODAY,"08:05");
 const r=await runScheduledCompanyEmails(env(),{now:t});
 assert.equal(r.sent,2,JSON.stringify(r));
 assert.deepEqual(sent.map(m=>m.to).sort(),["dest1@example.test","dest2@example.test"]);
 assert.ok(sent.every(m=>m.html&&m.text&&m.from==="avisos@lunaris.dev.br"&&!m.html.includes("SEGREDO")));
 assert.ok(sent[0].text.includes("VENCIDOS")&&sent[0].text.includes("Mostrando 5 de"));
 await runScheduledCompanyEmails(env(),{now:t});
 await Promise.all([runScheduledCompanyEmails(env(),{now:t+60000}),runScheduledCompanyEmails(env(),{now:t+60000})]);
 assert.equal(sent.length,2,"nenhuma duplicata");
 assert.deepEqual((await states("e1")).map(x=>x.estado),["ENVIADO","ENVIADO"]);
});
test("atraso do cron: até 19 min envia; 20 min ou dia seguinte não recupera horário",async()=>{
 await configure("e1");sent.length=0;mode="ok";
 await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:20")});
 assert.equal(sent.length,0);
 await runScheduledCompanyEmails(env(),{now:spInstant(addDays(TODAY,1),"00:05")});
 assert.equal(sent.length,0);
 await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:19")});
 assert.equal(sent.length,1);
});
test("vigência posterior ao horário e dia não selecionado não enviam",async()=>{
 await configure("e1",{since:new Date(spInstant(TODAY,"08:02")).toISOString()});sent.length=0;
 await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:05")});
 assert.equal(sent.length,0,"salvar às 08:02 não dispara o horário 08:00");
 const day=mailClock(spInstant(TODAY,"08:05")).day;
 await configure("e1",{days:[(day+1)%7]});
 await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:05")});
 assert.equal(sent.length,0);
});
test("resultado desconhecido fica INCERTO e nunca é reenviado",async()=>{
 await configure("e1");sent.length=0;mode="unknown";
 const r=await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:00")});
 assert.equal(r.uncertain,1);mode="ok";
 await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:05")});
 await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:10")});
 assert.equal(sent.length,0);
 assert.equal((await states("e1"))[0].estado,"INCERTO");
});
test("rejeição explícita = FALHA sem reenvio; cota = SEM_COTA com nova tentativa na janela",async()=>{
 await configure("e1");sent.length=0;mode="suppressed";
 assert.equal((await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:00")})).failed,1);
 mode="ok";await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:05")});
 assert.equal(sent.length,0);assert.equal((await states("e1"))[0].estado,"FALHA");
 await configure("e1");mode="ratelimit";
 assert.equal((await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:00")})).quota,1);
 assert.equal((await states("e1"))[0].estado,"SEM_COTA");
 mode="ok";await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:05")});
 assert.equal(sent.length,1);assert.equal((await states("e1"))[0].estado,"ENVIADO");
});
test("resumo vazio é enviado na frequência programada; bloqueado registra BLOQUEADO_DADOS",async()=>{
 await configure("e1");await db.prepare("UPDATE notificacoes_preferencias SET ativo=0 WHERE empresa_id='e1'").run();
 await configure("e3",{emails:["vazio@example.test"]});
 await configure("e4",{emails:["bloq@example.test"]});sent.length=0;mode="ok";
 const r=await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:00")});
 assert.equal(r.sent,1);assert.equal(r.blocked,1);
 assert.equal(sent[0].to,"vazio@example.test");
 assert.ok(sent[0].text.includes("Não há boletos em aberto cadastrados no sistema."));
 const b=await states("e4");assert.equal(b[0].estado,"BLOQUEADO_DADOS");
 assert.match(b[0].erro,/titulo_inconsistente/);
 // Correção dentro da janela: nova execução envia (nada havia sido aceito antes).
 await db.prepare("UPDATE titulos_pagar SET conferencia='VALIDADO' WHERE id='e4-x'").run();
 await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:05")});
 assert.equal(sent.length,2);assert.equal((await states("e4"))[0].estado,"ENVIADO");
 await configure("e3",{times:["08:00","13:00"],emails:["vazio@example.test"]});
 await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"08:00")});
 await runScheduledCompanyEmails(env(),{now:spInstant(TODAY,"13:00")});
 assert.equal(sent.filter(m=>m.to==="vazio@example.test").length,3,"repete em cada horário");
});
test("registros do diário não guardam e-mail em claro; histórico isolado por empresa",async()=>{
 const rows=(await db.prepare("SELECT * FROM notificacoes_envios").all()).results;
 assert.ok(rows.length>0);
 assert.ok(rows.every(r=>!JSON.stringify(r).includes("@example.test")));
 const h=await(await call(tools("e1"))).json();
 assert.ok(h.history.every(x=>!JSON.stringify(x).includes("SEGREDO")));
 assert.equal((await call(tools("e4"),"GET",undefined,"admin-b")).status,403);
});
test("nenhuma rota HTTP aciona o agendador",async()=>{
 const src=readFileSync("web/ui/worker/index.mjs","utf8");
 const fetchBody=src.slice(src.indexOf("async fetch("));
 assert.ok(!fetchBody.includes("runScheduledCompanyEmails"));
 assert.ok(!readFileSync("web/ui/worker/f9-tools.mjs","utf8").includes("f9-email-scheduler"));
 for(const p of ["/__scheduled","/cdn-cgi/handler/scheduled","/api/v1/companies/e1/tools/notifications/run"])
  assert.notEqual((await call(p,"POST",{})).status,200);
});
