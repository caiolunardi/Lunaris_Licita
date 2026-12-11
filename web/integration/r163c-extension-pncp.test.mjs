import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {generateKeyPairSync,sign} from "node:crypto";
import {Miniflare} from "miniflare";
import {createExtensionHandler} from "../ui/worker/r163b-extension.mjs";
import {challenge,randomSecret,sha256} from "../src/extension/crypto.mjs";
import {authenticateExtension} from "../src/extension/auth.mjs";
const origin="https://licita.local.test",issuer="https://r163-local.cloudflareaccess.com",aud="local";
const redirect="https://"+"a".repeat(32)+".chromiumapp.org/";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"r163",alg:"RS256",use:"sig"};
const jwtCache=new Map();
const jwt=sub=>{if(jwtCache.has(sub))return jwtCache.get(sub);const t=Math.floor(Date.now()/1000),h=Buffer.from(JSON.stringify({alg:"RS256",kid:jwk.kid})).toString("base64url"),p=Buffer.from(JSON.stringify({iss:issuer,aud:[aud],sub,iat:t-1,exp:t+600})).toString("base64url");const token=h+"."+p+"."+sign("RSA-SHA256",Buffer.from(h+"."+p),privateKey).toString("base64url");jwtCache.set(sub,token);return token;};
let calls=0,mode="ok";
const ctl="11222333000144-1-000001/2026";
const handler=createExtensionHandler({fetchKeys:async()=>Response.json({keys:[jwk]}),pncpFetch:async url=>{
 calls++;const u=new URL(url);assert.equal(u.hostname,"pncp.gov.br");
 if(mode==="missing")return Response.json({}, {status:404});
 if(u.pathname.endsWith("/itens/quantidade"))return Response.json(1);
 if(u.pathname.endsWith("/itens"))return Response.json(mode==="large"?Array.from({length:50},(_,i)=>({numeroItem:i+1,descricao:"x".repeat(9000)})):[{numeroItem:1,descricao:"Papel",quantidade:10}]);
 if(u.pathname.endsWith("/arquivos"))return Response.json([{sequencialDocumento:1,titulo:"Edital",url:"https://pncp.gov.br/pncp-api/v1/orgaos/11222333000144/compras/2026/1/arquivos/1"}]);
 return Response.json({numeroControlePNCP:mode==="wrong"?"11222333000144-1-000002/2026":ctl,anoCompra:2026,sequencialCompra:1,objetoCompra:"Papel",orgaoEntidade:{cnpj:"11222333000144",razaoSocial:"Teste"},unidadeOrgao:{ufSigla:"SP"}});
}});
let mf,db,env;
const split=s=>JSON.parse(execFileSync(process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3"),["-c","import sqlite3,json,sys\ns='';a=[]\nfor l in sys.stdin:\n if l.lstrip().startswith('--'):continue\n s+=l\n if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''\nprint(json.dumps(a))"],{input:s,encoding:"utf8",maxBuffer:12e6}));
before(async()=>{
 mf=new Miniflare({modules:true,script:"export default {fetch(){return new Response('ok')}}",compatibilityDate:"2026-08-06",d1Databases:{DB:"16300000-0000-4000-8000-0000000000c1"}});
 db=await mf.getD1Database("DB");
 for(const p of [...readdirSync("migrations").filter(x=>/^00\d\d_.*\.sql$/.test(x)).sort().map(x=>"migrations/"+x),"tests/fixtures/r163b-extension-schema.sql"])for(const s of split(readFileSync(p,"utf8")))await db.prepare(s).run();
 for(const s of ["INSERT INTO empresas(id,nome) VALUES('e1','Teste A'),('e2','Teste B')","INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u1','"+issuer+"','a','a@invalid.test'),('u2','"+issuer+"','b','b@invalid.test')","INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('u1','e1','OPERADOR'),('u2','e2','CONSULTA')"])await db.prepare(s).run();
 env={DB:db,F1_RUNTIME_ENABLED:"test_local_only",EXTENSION_RUNTIME_ENABLED:"test_local_only",EXTENSION_REDIRECT_URIS:redirect,EXTENSION_CONSENT_SECRET:randomSecret(),ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:aud,APP_ORIGIN:origin};
});
after(async()=>mf?.dispose());
const call=(path,{method="GET",sub,token,form,json,from=origin,configuration=env,host=origin}={})=>handler(new Request(host+path,{method,headers:{...(sub?{"cf-access-jwt-assertion":jwt(sub)}:{}),...(token?{authorization:"Bearer "+token}:{}),...(method==="POST"?{origin:from}:{}),...(form?{"content-type":"application/x-www-form-urlencoded"}:json?{"content-type":"application/json"}:{})},...(form?{body:new URLSearchParams(form)}:json?{body:JSON.stringify(json)}:{})}),configuration);
const count=async(table)=>(await db.prepare("SELECT count(*) AS n FROM "+table).first()).n;
const input=async(companyId="e1")=>{const verifier=randomSecret();return {verifier,form:{companyId,redirectUri:redirect,state:randomSecret(),challenge:await challenge(verifier),method:"S256",consent:"yes"}};};
async function prepare(sub,form){const q={...form};delete q.consent;const r=await call("/extensao/autorizar?"+new URLSearchParams(q),{sub});assert.equal(r.status,200,await r.clone().text());const ticket=(await r.text()).match(/name="ticket" value="([^"]+)"/)?.[1];assert.ok(ticket);return {...form,ticket};}
async function issue(sub="a",company="e1"){const x=await input(company);x.form=await prepare(sub,x.form);const r=await call("/extensao/autorizar",{method:"POST",sub,form:x.form});assert.equal(r.status,303,await r.clone().text());const u=new URL(r.headers.get("location"));assert.equal(u.searchParams.get("state"),x.form.state);return {code:u.searchParams.get("code"),code_verifier:x.verifier,redirect_uri:redirect};}
const exchange=json=>call("/api/v1/extension/auth/exchange",{method:"POST",json});

let a,b;
const api=(route,token,json,opts={})=>call("/api/v1/extension/pncp/"+route,{method:"POST",token,json,...opts});
test("emitir credenciais de empresas distintas",async()=>{a=(await(await exchange(await issue())).json()).access_token;b=(await(await exchange(await issue("b","e2"))).json()).access_token;assert.ok(a&&b);});
test("status sem PNCP HTTP, deduplicação, limite e esquema estrito",async()=>{
 const r=await api("status",a,{pncpIds:[ctl,"11222333000144-1-1/2026",ctl]});assert.equal(r.status,200,await r.clone().text());assert.deepEqual(await r.json(),{items:[{pncpId:ctl,estado:"NAO_CONFIRMADA"}],importacaoDisponivel:false});assert.equal(calls,0);
 assert.equal((await api("status",a,{pncpIds:Array(51).fill(ctl)})).status,400);
 assert.equal((await api("status",a,{pncpIds:[ctl],companyId:"e2"})).status,400);
 assert.equal((await api("status",a,{pncpIds:["https://evil.invalid"]})).status,400);
 assert.deepEqual((await(await api("status",a,{pncpIds:[]})).json()).items,[]);
});
test("prévia oficial, documentos, sem escrita comercial ou cache",async()=>{
 const r=await api("preview",a,{pncpId:ctl});assert.equal(r.status,200,await r.clone().text());const v=await r.json();
 assert.equal(v.contratacao.identidade.numeroControlePncp,ctl);assert.equal(v.contratacao.itens.length,1);assert.equal(v.contratacao.documentos.length,1);assert.equal(v.importacaoDisponivel,false);
 assert.equal(await count("licitacoes"),0);assert.equal(await count("licitacao_referencias_externas"),0);assert.equal(await count("pncp_cache"),0);
});
test("identidade divergente e fonte inexistente",async()=>{mode="wrong";assert.equal((await api("preview",a,{pncpId:ctl})).status,503);mode="missing";assert.equal((await api("preview",a,{pncpId:ctl})).status,404);mode="ok";});
test("importação fechada inclusive ADMIN/OPERADOR, CONSULTA sem escopo; produção fechada",async()=>{
 assert.equal((await api("import",a,{pncpId:ctl})).status,503);assert.equal((await api("import",b,{pncpId:ctl})).status,403);
 assert.equal((await api("preview",null,{pncpId:ctl},{sub:"a"})).status,401);
 assert.equal((await api("preview",a,{pncpId:ctl},{host:"https://licita.lunaris.dev.br"})).status,503);
 assert.equal(await count("licitacoes"),0);
});

test("R163D: lote máximo em três blocos, todos sem confirmação",async()=>{
 const ids=Array.from({length:50},(_,i)=>"11222333000144-1-"+String(i+1).padStart(6,"0")+"/2026");
 const r=await api("status",a,{pncpIds:ids});
 assert.equal(r.status,200,await r.clone().text());
 const v=await r.json();assert.equal(v.items.length,50);assert.ok(v.items.every(x=>x.estado==="NAO_CONFIRMADA"&&!Object.hasOwn(x,"licitacaoId")));
});
test("R163D: revogação impede status e prévia sem acessar PNCP",async()=>{
 const t=(await(await exchange(await issue())).json()).access_token;
 assert.equal((await call("/api/v1/extension/auth/revoke",{method:"POST",token:t})).status,200);
 const n=calls;
 assert.equal((await api("status",t,{pncpIds:[ctl]})).status,401);
 assert.equal((await api("preview",t,{pncpId:ctl})).status,401);
 assert.equal(calls,n);
});
test("R163D: navegação rejeita identidade que não é contratação",async()=>{
 const r=await call("/extensao/receber?companyId=e1&pncpId=11222333000144-2-000001%2F2026",{sub:"a"});
 assert.equal(r.status,400);
});

test("FINAL: orçamento agregado PNCP rejeita resposta excessiva",async()=>{
 mode="large";const n=calls;
 try{const r=await api("preview",a,{pncpId:ctl});assert.equal(r.status,503,await r.clone().text());assert.equal((await r.json()).error,"pncp_response_budget_exceeded");assert.ok(calls-n<=7);}
 finally{mode="ok";}
});
test("FINAL: vínculo real, ACL negativa e isolamento de empresa",async()=>{
 await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('admin',?,'admin','admin@invalid.test')").bind(issuer).run();
 await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('admin','e1','ADMIN')").run();
 await db.prepare("INSERT INTO orgaos(id,empresa_id,nome,origem_dado,conferencia) VALUES('org1','e1','Órgão sintético','LEGADO','PENDENTE')").run();
 await db.prepare("INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,origem_dado,conferencia) VALUES('lic1','e1','org1','001','LEGADO','PENDENTE')").run();
 await db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) VALUES('link1','e1','VINCULAR_REFERENCIA_EXTERNA',?,'admin','CONCLUIDA','NATIVO','VALIDADO')").bind("a".repeat(64)).run();
 await db.prepare("INSERT INTO licitacao_referencias_externas(id,empresa_id,provedor,referencia_externa,modo_captura) VALUES('ref1','e1','PNCP',?,'API')").bind(ctl).run();
 await db.prepare("INSERT INTO licitacao_capturas_externas(id,empresa_id,referencia_id,revisao,chave_idempotencia,payload_bruto_json,hash_bruto_sha256) VALUES('cap1','e1','ref1',1,'final-cap','{}',?)").bind(await sha256("{}")).run();
 await db.prepare("UPDATE licitacao_referencias_externas SET licitacao_id='lic1',vinculada_por_operacao_id='link1' WHERE id='ref1'").run();
 const read=async token=>{const r=await api("status",token,{pncpIds:[ctl]});assert.equal(r.status,200,await r.clone().text());return (await r.json()).items[0];};
 assert.deepEqual(await read(a),{pncpId:ctl,estado:"VINCULADA",licitacaoId:"lic1"});
 const hidden={pncpId:ctl,estado:"NAO_CONFIRMADA"};
 assert.deepEqual(await read(b),hidden);
 // A hidden alias to another tender must not suppress a visible association.
 await db.prepare("INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,origem_dado,conferencia) VALUES('lic2','e1','org1','002','LEGADO','PENDENTE')").run();
 await db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) VALUES('link2','e1','VINCULAR_REFERENCIA_EXTERNA',?,'admin','CONCLUIDA','NATIVO','VALIDADO')").bind("c".repeat(64)).run();
 await db.prepare("INSERT INTO licitacao_referencias_externas(id,empresa_id,provedor,referencia_externa,modo_captura) VALUES('ref2','e1','PNCP','pncp:11222333000144:2026:1','API')").run();
 await db.prepare("INSERT INTO licitacao_capturas_externas(id,empresa_id,referencia_id,revisao,chave_idempotencia,payload_bruto_json,hash_bruto_sha256) VALUES('cap2','e1','ref2',1,'final-cap2','{}',?)").bind(await sha256("{}")).run();
 await db.prepare("UPDATE licitacao_referencias_externas SET licitacao_id='lic2',vinculada_por_operacao_id='link2' WHERE id='ref2'").run();
 assert.deepEqual(await read(a),hidden);
 await db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) VALUES('acl2','e1','R7_BLOQUEAR_ACL',?,'admin','CONCLUIDA','NATIVO','VALIDADO')").bind("d".repeat(64)).run();
 await db.prepare("INSERT INTO r7_acl_bloqueios(id,empresa_id,usuario_id,tipo_entidade,entidade_id,acao,motivo,ator_id,operacao_id) VALUES('block2','e1','u1','LICITACAO','lic2','READ','Teste negativo ACL','admin','acl2')").run();
 assert.deepEqual(await read(a),{pncpId:ctl,estado:"VINCULADA",licitacaoId:"lic1"});
 await db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) VALUES('acl1','e1','R7_BLOQUEAR_ACL',?,'admin','CONCLUIDA','NATIVO','VALIDADO')").bind("b".repeat(64)).run();
 await db.prepare("INSERT INTO r7_acl_bloqueios(id,empresa_id,usuario_id,tipo_entidade,entidade_id,acao,motivo,ator_id,operacao_id) VALUES('block1','e1','u1','LICITACAO','lic1','READ','Teste negativo ACL','admin','acl1')").run();
 assert.deepEqual(await read(a),hidden);
});
