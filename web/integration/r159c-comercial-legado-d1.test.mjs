// R159C / L4 — continuidade comercial do legado: conferência individual de órgão,
// fornecedor, licitação e itens migrados; depois disso edição auditada (com valores
// anteriores no diário), evolução de situação, resultado, precificação e empenho.
// Pendente e inconsistente continuam protegidos; duplicidade nunca é consolidada.
// Miniflare/D1 local M001–M018, dados exclusivamente sintéticos.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {generateKeyPairSync,sign,webcrypto} from "node:crypto";
import {Miniflare} from "miniflare";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const origin="https://licita.local.test",issuer="https://r159d-local.cloudflareaccess.com",aud="r159d-local";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"r159d",alg:"RS256",use:"sig"};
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
const call=(path,method="GET",body,sub="oper-a")=>mf.dispatchFetch(origin+path,{method,
 headers:{"cf-access-jwt-assertion":jwt(sub),...(method!=="GET"?{origin,"content-type":"application/json"}:{})},
 ...(body!==undefined?{body:JSON.stringify(body)}:{})});
const C="/api/v1/companies/e1",L=C+"/licitacoes";
const confirm=(path,version,tag)=>call(path+"/confirm-legacy","POST",
 {intentId:"conf-"+tag,expectedVersion:version,motivo:"Conferido com o processo original"});
const ver=(table,id)=>db.prepare("SELECT versao,conferencia,origem_dado FROM "+table+" WHERE id=?").bind(id).first();
const supplierBody=(intentId,expectedVersion,extra={})=>({intentId,expectedVersion,nome:"Fornecedor Legado Sintético",
 cnpj:null,contato:"Contato novo",email:null,telefone:null,observacoes:null,...extra});
const tenderEdit=(intentId,expectedVersion,extra={})=>({intentId,expectedVersion,modalidade:"Pregão eletrônico",
 objeto:"Objeto histórico sintético",portal:"Portal fictício",urlProcesso:"https://invalid.test/p",
 limitePropostaEm:null,inicioDisputaEm:null,decisaoParticipacao:"PARTICIPAR",
 situacaoParticipacao:"EM_PREPARACAO",responsavelTexto:"Operadora",observacoes:null,...extra});
const itemEdit=(intentId,expectedVersion,extra={})=>({intentId,expectedVersion,numeroItem:"1",lote:null,
 descricaoExigida:"Item histórico sintético",unidade:"UN",quantidadePrevistaMil:5000,valorPropostaUnitCent:90000,
 produtoOfertado:"Produto sintético",marcaOfertada:"Marca nova",modeloOfertado:"M1",observacoes:null,...extra});
before(async()=>{
 mf=new Miniflare({scriptPath:"web/ui/worker/test-local-entry.mjs",modules:true,
  modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],compatibilityDate:"2026-08-06",cf:false,
  d1Databases:{DB:"15900000-0000-4000-8000-0000000001d4"},
  bindings:{F1_RUNTIME_ENABLED:"test_local_only",F2_RUNTIME_ENABLED:"test_local_only",
   F3_RUNTIME_ENABLED:"test_local_only",F4_RUNTIME_ENABLED:"test_local_only",F5_RUNTIME_ENABLED:"test_local_only",
   F1_TEST_JWKS_PUBLIC:JSON.stringify({keys:[jwk]}),ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:aud,APP_ORIGIN:origin}});
 db=await mf.getD1Database("DB");
 for(const n of readdirSync("migrations").filter(x=>/^00\d\d_.*\.sql$/.test(x)).sort())
  for(const sql of splitSQL(readFileSync("migrations/"+n,"utf8")))await db.prepare(sql).run();
 for(const s of ["INSERT INTO empresas(id,nome) VALUES('e1','Aurora Sintética'),('e2','Horizonte Sintética')",
  "INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u1','"+issuer+"','oper-a','a@invalid.test'),('u3','"+issuer+"','oper-b','b@invalid.test')",
  "INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) VALUES('u1','e1','ADMIN',1),('u3','e2','ADMIN',1)",
  "INSERT INTO orgaos(id,empresa_id,nome,nome_normalizado,ativo,origem_dado,conferencia) VALUES"+
   "('lo1','e1','Prefeitura Legada Sintética','prefeitura legada sintetica',1,'LEGADO','PENDENTE'),"+
   "('o-nat','e1','Câmara Sintética','camara sintetica',1,'NATIVO','VALIDADO'),"+
   "('lo-dup','e1','Camara Sintetica','camara sintetica',1,'LEGADO','PENDENTE')",
  "INSERT INTO fornecedores(id,empresa_id,nome,nome_normalizado,contato,ativo,origem_dado,conferencia) VALUES"+
   "('lf1','e1','Fornecedor Legado Sintético','fornecedor legado sintetico','Contato antigo',1,'LEGADO','PENDENTE'),"+
   "('lf2','e1','Fornecedor Pendente','fornecedor pendente',null,1,'LEGADO','PENDENTE')",
  "INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,numero_normalizado,ano,modalidade,objeto,decisao_participacao,"+
   "situacao_participacao,origem_dado,conferencia) VALUES('ll1','e1','lo1','PE 10/2026','pe 10/2026',2026,"+
   "'Pregão eletrônico','Objeto histórico sintético','PENDENTE','EM_ANALISE','LEGADO','PENDENTE')",
  "INSERT INTO licitacao_itens(id,empresa_id,licitacao_id,numero_item,numero_item_normalizado,descricao_exigida,unidade,"+
   "quantidade_prevista_mil,resultado,quantidade_ganha_mil,valor_final_unit_cent,origem_dado,conferencia) VALUES"+
   "('li-a','e1','ll1','1','1','Item histórico sintético','UN',5000,'PENDENTE',null,null,'LEGADO','PENDENTE'),"+
   "('li-ganho','e1','ll1','2','2','Item ganho no legado','UN',2000,'GANHO',1000,5000,'LEGADO','PENDENTE'),"+
   "('li-ruim','e1','ll1','3','3','Item com resultado incompleto','UN',2000,'GANHO',null,null,'LEGADO','PENDENTE')"])
  await db.prepare(s).run();
});
after(async()=>{await mf?.dispose();});

test("órgão e fornecedor migrados: conferência individual, duplicidade recusada sem consolidar",async()=>{
 let r=await confirm(L+"/ll1",1,"ll1-cedo");
 assert.equal(r.status,409);assert.deepEqual(await r.json(),{error:"legacy_record_review_not_allowed",detail:"orgao_nao_conferido"});
 r=await confirm(C+"/orgaos/lo1",1,"lo1");assert.equal(r.status,201,await r.clone().text());
 r=await confirm(C+"/orgaos/lo1",1,"lo1");assert.equal(r.status,200,"replay");assert.equal((await r.json()).replayed,true);
 assert.deepEqual(await ver("orgaos","lo1"),{versao:2,conferencia:"VALIDADO",origem_dado:"LEGADO"});
 r=await confirm(C+"/orgaos/lo-dup",1,"lo-dup");
 assert.equal(r.status,409);assert.equal((await r.json()).detail,"duplicado_de_registro_ativo");
 assert.equal((await ver("orgaos","lo-dup")).conferencia,"PENDENTE");
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM eventos_auditoria WHERE acao='CONFERIR_ORGAO_LEGADO'").first()).n),1);
});
test("fornecedor conferido é editável; valores anteriores ficam no diário; pendente continua bloqueado",async()=>{
 assert.equal((await call(C+"/fornecedores/lf2","PATCH",supplierBody("edit-lf2",1,{nome:"Fornecedor Pendente"}))).status,409);
 assert.equal((await confirm(C+"/fornecedores/lf1",1,"lf1")).status,201);
 const r=await call(C+"/fornecedores/lf1","PATCH",supplierBody("edit-lf1",2));
 assert.equal(r.status,200,await r.clone().text());
 const row=await db.prepare("SELECT contato,origem_dado FROM fornecedores WHERE id='lf1'").first();
 assert.deepEqual(row,{contato:"Contato novo",origem_dado:"LEGADO"});
 const plan=JSON.parse((await db.prepare("SELECT plano_json FROM operacoes WHERE id='edit-lf1'").first()).plano_json);
 assert.equal(plan.anterior.contato,"Contato antigo");
});
test("licitação conferida evolui de situação sem mudar a identidade histórica",async()=>{
 assert.equal((await call(L+"/ll1","PATCH",tenderEdit("edit-ll1-pend",1))).status,409);
 assert.equal((await confirm(L+"/ll1",1,"ll1")).status,201);
 const r=await call(L+"/ll1","PATCH",tenderEdit("edit-ll1",2));
 assert.equal(r.status,200,await r.clone().text());
 const t=await db.prepare("SELECT numero,ano,orgao_id,situacao_participacao,decisao_participacao,origem_dado FROM licitacoes WHERE id='ll1'").first();
 assert.deepEqual(t,{numero:"PE 10/2026",ano:2026,orgao_id:"lo1",situacao_participacao:"EM_PREPARACAO",
  decisao_participacao:"PARTICIPAR",origem_dado:"LEGADO"});
});
test("itens: conferência um a um; item conferido é editado e recebe resultado",async()=>{
 assert.equal((await call(L+"/ll1/items/li-a","PATCH",itemEdit("edit-li-a-pend",1))).status,409);
 assert.equal((await confirm(L+"/ll1/items/li-a",1,"li-a")).status,201);
 assert.equal((await ver("licitacao_itens","li-ganho")).conferencia,"PENDENTE","conferir a licitação não confere os itens");
 let r=await call(L+"/ll1/items/li-a","PATCH",itemEdit("edit-li-a",2));
 assert.equal(r.status,200,await r.clone().text());
 r=await call(L+"/ll1/items/li-a/award","POST",{intentId:"award-li-a",expectedVersion:3,resultado:"GANHO",
  quantidadeGanhaMil:3000,valorFinalUnitCent:85000});
 assert.equal(r.status,201,await r.clone().text());
 const it=await db.prepare("SELECT resultado,quantidade_ganha_mil,origem_dado FROM licitacao_itens WHERE id='li-a'").first();
 assert.deepEqual(it,{resultado:"GANHO",quantidade_ganha_mil:3000,origem_dado:"LEGADO"});
 r=await confirm(L+"/ll1/items/li-ruim",1,"li-ruim");
 assert.equal(r.status,409);assert.equal((await r.json()).detail,"resultado_historico_incompleto");
});
test("empenho a partir de licitação migrada: item pendente recusado; item conferido entra",async()=>{
 const lic=await ver("licitacoes","ll1");
 const body=(intentId,items)=>({intentId,parentId:"ll1",expectedParentVersion:lic.versao,numero:"EMP-"+intentId,items});
 let r=await call(C+"/commercial/commitments","POST",body("e-pend",[{parentItemId:"li-ganho",quantidadeMil:500,valorUnitCent:5000}]));
 assert.equal(r.status,409,"item ganho no legado ainda não conferido");
 assert.equal((await confirm(L+"/ll1/items/li-ganho",1,"li-ganho")).status,201);
 r=await call(C+"/commercial/commitments","POST",body("e-ok",[{parentItemId:"li-ganho",quantidadeMil:500,valorUnitCent:5000},
  {parentItemId:"li-a",quantidadeMil:1000,valorUnitCent:85000}]));
 assert.equal(r.status,201,await r.clone().text());
 assert.equal(Number((await db.prepare("SELECT count(*) n FROM empenho_itens WHERE licitacao_id_escopo='ll1'").first()).n),2);
 // histórico preservado: quantidade e valor ganhos no legado intactos
 const g=await db.prepare("SELECT quantidade_ganha_mil,valor_final_unit_cent,resultado FROM licitacao_itens WHERE id='li-ganho'").first();
 assert.deepEqual(g,{quantidade_ganha_mil:1000,valor_final_unit_cent:5000,resultado:"GANHO"});
});
test("isolamento: outra empresa não confere registros da e1",async()=>{
 const r=await call(C+"/fornecedores/lf2/confirm-legacy","POST",{intentId:"x-lf2",expectedVersion:1,motivo:"Tentativa cruzada"},"oper-b");
 assert.equal(r.status,403);
 assert.equal((await ver("fornecedores","lf2")).conferencia,"PENDENTE");
});
