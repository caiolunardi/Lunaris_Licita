// R158 financeiro — títulos migrados: listagem, conferência individual auditada e
// pagamento pelo comando oficial. Miniflare/D1 local M001–M018, dados sintéticos.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {generateKeyPairSync,sign,webcrypto} from "node:crypto";
import {Miniflare} from "miniflare";
import {loadNotificationSummary} from "../ui/worker/f9-notification-engine.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const origin="https://licita.local.test",issuer="https://r158f-local.cloudflareaccess.com",aud="r158f-local";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"r158f",alg:"RS256",use:"sig"};
const py=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
const splitSQL=src=>JSON.parse(execFileSync(py,["-c",["import sqlite3,json,sys","s='';a=[]",
 "for line in sys.stdin:","  if line.lstrip().startswith('--'):continue","  s+=line",
 "  if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''","print(json.dumps(a))"].join("\n")],
 {input:src,encoding:"utf8",maxBuffer:12e6}));
const jwt=sub=>{const now=Math.floor(Date.now()/1000);
 const h=Buffer.from(JSON.stringify({alg:"RS256",kid:jwk.kid})).toString("base64url");
 const p=Buffer.from(JSON.stringify({iss:issuer,aud:[aud],sub,iat:now-1,exp:now+600})).toString("base64url");
 return h+"."+p+"."+sign("RSA-SHA256",Buffer.from(h+"."+p),privateKey).toString("base64url");};
let mf,db;
const call=(path,method="GET",body,sub="oper-a",extra={})=>mf.dispatchFetch(origin+path,{method,
 headers:{"cf-access-jwt-assertion":jwt(sub),...(method!=="GET"?{origin,"content-type":"application/json"}:{}),...extra},
 ...(body!==undefined?{body:JSON.stringify(body)}:{})});
const T=(c="e1")=>"/api/v1/companies/"+c+"/finance/titles";
const ins=(id,o)=>db.prepare("INSERT INTO titulos_pagar(id,empresa_id,tipo,beneficiario,categoria_despesa,"+
 "fornecedor_nome_original,valor_nominal_cent,vencimento,pago_legado_status,valor_pago_legado_cent,"+
 "data_pagamento_legado,origem_dado,conferencia) VALUES(?,?,?,?,?,?,?,?,?,?,?,'LEGADO','PENDENTE')")
 .bind(id,o.c||"e1",o.tipo||"DIVERSO",o.tipo==="FORNECEDOR"?null:(o.b??"Benef "+id),o.tipo==="FORNECEDOR"?null:(o.cat??"Despesas"),
  o.fn||null,o.v??10000,o.due||"2026-12-10",o.pago??"NAO",o.pv??null,o.pd??null).run();
before(async()=>{
 mf=new Miniflare({scriptPath:"web/ui/worker/test-local-entry.mjs",modules:true,
  modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],compatibilityDate:"2026-08-06",cf:false,
  d1Databases:{DB:"15800000-0000-4000-8000-0000000001f3"},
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
 await ins("lg-aberto",{b:"Aluguel Migrado",due:"2026-12-10"});
 await ins("lg-fornecedor",{tipo:"FORNECEDOR",fn:"Fornecedor Migrado",due:"2026-12-11"});
 await ins("lg-parcial",{b:"Parcial Migrado",v:50000,pv:20000,due:"2026-12-12"});
 await ins("lg-pago",{b:"Pago Migrado",pago:"SIM",pv:7000,pd:"2026-11-01",due:"2026-12-13"});
 await db.prepare("INSERT INTO titulo_baixas(id,empresa_id,titulo_id,tipo,data_pagamento,valor_pago_cent,origem_dado,conferencia) "+
  "VALUES('bx-lg','e1','lg-pago','QUITACAO','2026-11-01',7000,'LEGADO','PENDENTE')").run();
 await ins("lg-misto",{tipo:"FORNECEDOR",fn:"X",due:"2026-12-14"});
 await db.prepare("UPDATE titulos_pagar SET beneficiario=NULL WHERE id='lg-misto'").run();
 await ins("lg-sem-categoria",{b:"Sem categoria",cat:"",due:"2026-12-15"});
 await ins("lg-desconhecido",{b:"Situação desconhecida",pago:"DESCONHECIDO",due:"2026-12-16"});
 await ins("lg-e2",{c:"e2",b:"Segredo E2",due:"2026-12-10"});
});
after(async()=>{await mf?.dispose();});
const list=async(state,c="e1",sub="oper-a")=>{const r=await call(T(c)+"?month=2026-12&state="+state,"GET",undefined,sub);
 assert.equal(r.status,200,await r.clone().text());return (await r.json()).items.map(x=>x.id).sort();};
test("migrados em aberto aparecem em 'Em aberto' e no filtro de conferência; pagos no legado em 'Pagas'",async()=>{
 const active=await list("active");
 for(const id of ["lg-aberto","lg-fornecedor","lg-parcial"])assert.ok(active.includes(id),id);
 assert.ok(!active.includes("lg-pago"));assert.ok(!active.includes("lg-e2"));
 assert.ok((await list("legacy")).includes("lg-aberto"));
 assert.ok((await list("paid")).includes("lg-pago"));
 const one=(await(await call(T()+"?month=2026-12&state=legacy")).json()).items.find(x=>x.id==="lg-parcial");
 assert.equal(one.valor_pago_legado_cent,20000);
});
test("pagamento recusado antes da conferência (regra existente preservada)",async()=>{
 const r=await call(T()+"/lg-aberto/payments","POST",{intentId:"pay-before",expectedVersion:1,dataPagamento:"2026-12-01",valorPagoCent:10000});
 assert.equal(r.status,409);
});
test("conferência individual: auditada, idempotente, sem alterar valores nem metadados históricos",async()=>{
 const before=await db.prepare("SELECT valor_nominal_cent,vencimento,pago_legado_status,valor_pago_legado_cent,beneficiario FROM titulos_pagar WHERE id='lg-aberto'").first();
 const body={intentId:"conf-1",expectedVersion:1,motivo:"Conferido com o boleto físico"};
 let r=await call(T()+"/lg-aberto/confirm-legacy","POST",body);
 assert.equal(r.status,201,await r.clone().text());
 assert.equal((await r.json()).conferencia,"VALIDADO");
 r=await call(T()+"/lg-aberto/confirm-legacy","POST",body);assert.equal(r.status,200);assert.equal((await r.json()).replayed,true);
 const after=await db.prepare("SELECT valor_nominal_cent,vencimento,pago_legado_status,valor_pago_legado_cent,beneficiario,conferencia,origem_dado,versao FROM titulos_pagar WHERE id='lg-aberto'").first();
 assert.deepEqual({...after,conferencia:undefined,origem_dado:undefined,versao:undefined},{...before,conferencia:undefined,origem_dado:undefined,versao:undefined});
 assert.equal(after.conferencia,"VALIDADO");assert.equal(after.origem_dado,"LEGADO");assert.equal(after.versao,2);
 assert.equal((await db.prepare("SELECT situacao FROM v_titulos_situacao WHERE id='lg-aberto'").first()).situacao,"ABERTO");
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM eventos_auditoria WHERE acao='CONFERIR_TITULO_LEGADO' AND entidade_id_texto='lg-aberto'").first()).n),1);
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM operacoes WHERE id='conf-1' AND tipo='CONFERIR_TITULO_LEGADO' AND estado='CONCLUIDA'").first()).n),1);
 // mesmo intent com outro conteúdo = conflito
 assert.equal((await call(T()+"/lg-aberto/confirm-legacy","POST",{...body,motivo:"Outro motivo qualquer"})).status,409);
});
test("após conferência, pagamento oficial funciona e o título sai do resumo de avisos",async()=>{
 const r=await call(T()+"/lg-aberto/payments","POST",{intentId:"pay-after",expectedVersion:2,dataPagamento:"2026-12-01",valorPagoCent:10000});
 assert.equal(r.status,201,await r.clone().text());
 assert.equal((await db.prepare("SELECT situacao FROM v_titulos_situacao WHERE id='lg-aberto'").first()).situacao,"PAGO");
 const s=await loadNotificationSummary(db,"e1",{refDate:"2026-11-26",quantity:50});
 const ids=[...s.groups.vencidos,...s.groups.hoje,...s.groups.proximos].map(x=>x.id);
 assert.ok(!ids.includes("lg-aberto"));assert.ok(ids.includes("lg-parcial"));
});
test("fornecedor migrado conferido; inelegíveis recusados com motivo objetivo",async()=>{
 assert.equal((await call(T()+"/lg-fornecedor/confirm-legacy","POST",{intentId:"conf-f",expectedVersion:1,motivo:"Conferido com nota fiscal"})).status,201);
 for(const [id,detail] of [["lg-desconhecido","situacao_legada_nao_aberta"],["lg-sem-categoria","classificacao_diversa_incompleta"]]){
  const r=await call(T()+"/"+id+"/confirm-legacy","POST",{intentId:"conf-"+id,expectedVersion:1,motivo:"Tentativa de conferência"});
  assert.equal(r.status,409);assert.deepEqual(await r.json(),{error:"legacy_review_not_allowed",detail});
 }
 assert.equal((await call(T()+"/lg-fornecedor/confirm-legacy","POST",{intentId:"conf-f2",expectedVersion:2,motivo:"Segunda conferência"})).status,409);
 assert.equal((await db.prepare("SELECT conferencia FROM titulos_pagar WHERE id='lg-desconhecido'").first()).conferencia,"PENDENTE");
});
test("fluxo mensal mostra TODOS os compromissos: migrados declarados entram, desconhecido continua incompleto",async()=>{
 const r=await call("/api/v1/companies/e1/finance/monthly?month=2026-12");
 assert.equal(r.status,200,await r.clone().text());const m=await r.json();
 for(const id of ["lg-parcial","lg-sem-categoria"]){
  const line=m.linhas.find(x=>x.id===id);assert.ok(line,id);assert.equal(line.migradoAConferir,true);
  assert.equal(line.situacao,"ABERTO");
 }
 const paid=m.linhas.find(x=>x.id==="lg-pago");assert.equal(paid.situacao,"PAGO");assert.equal(paid.migradoAConferir,true);
 assert.ok(m.incompletos.includes("lg-desconhecido"));assert.ok(!m.incompletos.includes("lg-parcial"));
 assert.ok(m.migradosAConferir>=3);
 assert.equal(m.linhas.find(x=>x.id==="lg-fornecedor").migradoAConferir,undefined,"já conferido entra como título normal");
 assert.equal(m.totalConhecidoCent,m.linhas.reduce((a,x)=>a+x.valorCent,0));
 // Visão de caixa: "ainda precisa sair" inclui os migrados em aberto pelo saldo devido.
 const c=await call("/api/v1/companies/e1/cash/overview?month=2026-12");
 assert.equal(c.status,200,await c.clone().text());const cash=await c.json();
 const up=cash.payable.upcoming.find(x=>x.id==="lg-parcial");
 assert.ok(up,"migrado em aberto aparece a pagar");assert.equal(up.amountCent,30000);assert.match(up.name,/migrado/);
 assert.ok(!cash.payable.upcoming.some(x=>x.id==="lg-pago"),"pago no legado não está a pagar");
});
test("auditoria: título pago no legado pode ser conferido e o fluxo mensal o conta como pago",async()=>{
 const month=async()=>{const r=await call("/api/v1/companies/e1/finance/monthly?month=2026-12");
  assert.equal(r.status,200,await r.clone().text());return r.json();};
 let m=await month();assert.equal(m.linhas.find(x=>x.id==="lg-pago").migradoAConferir,true);
 const r=await call(T()+"/lg-pago/confirm-legacy","POST",{intentId:"conf-pago",expectedVersion:1,motivo:"Conferido com o comprovante"});
 assert.equal(r.status,201,await r.clone().text());
 m=await month();assert.ok(!m.incompletos.includes("lg-pago"));
 const line=m.linhas.find(x=>x.id==="lg-pago");assert.equal(line.situacao,"PAGO");assert.equal(line.valorCent,10000);
 assert.equal(line.migradoAConferir,undefined,"conferido deixa de ser marcado como a conferir");
 // Continua fora do resumo de avisos (pago) e a baixa legada permanece intacta.
 assert.equal((await db.prepare("SELECT conferencia FROM titulo_baixas WHERE id='bx-lg'").first()).conferencia,"PENDENTE");
 const s=await loadNotificationSummary(db,"e1",{refDate:"2026-11-26",quantity:50});
 assert.ok(![...s.groups.vencidos,...s.groups.hoje,...s.groups.proximos].some(x=>x.id==="lg-pago"));
});
test("segurança: leitor, outra empresa, versão antiga, motivo curto, origem cruzada",async()=>{
 const b=v=>({intentId:"sec-"+Math.random().toString(36).slice(2),expectedVersion:1,motivo:"Motivo suficiente",...v});
 assert.equal((await call(T()+"/lg-parcial/confirm-legacy","POST",b(),"leitor-a")).status,403);
 assert.equal((await call(T()+"/lg-parcial/confirm-legacy","POST",b(),"oper-b")).status,403);
 assert.notEqual((await call(T("e2")+"/lg-parcial/confirm-legacy","POST",b(),"oper-b")).status,201);
 assert.equal((await call(T()+"/lg-parcial/confirm-legacy","POST",b({expectedVersion:7}))).status,409);
 assert.equal((await call(T()+"/lg-parcial/confirm-legacy","POST",b({motivo:"ok"}))).status,400);
 assert.equal((await call(T()+"/lg-parcial/confirm-legacy","POST",b({tituloId:"lg-e2"}))).status,400);
 assert.equal((await call(T()+"/lg-parcial/confirm-legacy","POST",b(),"oper-a",{origin:"https://evil.test"})).status,403);
 assert.equal((await db.prepare("SELECT conferencia FROM titulos_pagar WHERE id='lg-e2'").first()).conferencia,"PENDENTE");
 assert.equal((await db.prepare("SELECT conferencia FROM titulos_pagar WHERE id='lg-parcial'").first()).conferencia,"PENDENTE");
});
