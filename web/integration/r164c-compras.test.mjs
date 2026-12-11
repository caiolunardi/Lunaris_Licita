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
let calls=0,mode="ok",comprasCalls=0,comprasMode="ok";
const buy="11320505003142026";
const compraRow=()=>({idCompra:buy,numeroControlePNCP:ctl,orgaoEntidadeCnpj:"11222333000144",anoCompraPncp:2026,sequencialCompraPncp:1,unidadeOrgaoCodigoUnidade:"113205",codigoModalidade:5,numeroCompra:"00314",contratacaoExcluida:false});
const comprasFetch=async(raw,o)=>{comprasCalls++;const u=new URL(raw);assert.equal(u.origin,"https://dadosabertos.compras.gov.br");assert.equal(u.pathname,"/modulo-contratacoes/1.1_consultarContratacoes_PNCP_14133_Id");assert.equal(u.searchParams.get("tipo"),"idCompra");assert.equal(u.searchParams.get("codigo"),buy);assert.equal(o.redirect,"manual");assert.equal(o.credentials,"omit");
 if(comprasMode==="outage")return new Response("",{status:503});
 if(comprasMode==="redirect")return new Response("",{status:302,headers:{location:"https://evil.invalid"}});
 if(comprasMode==="large")return Response.json({blob:"x".repeat(262145)});
 const row=compraRow();if(comprasMode==="wrong")row.idCompra="11320505003152026";if(comprasMode==="deleted")row.contratacaoExcluida=true;
 return Response.json({resultado:comprasMode==="ambiguous"?[row,row]:[row],totalRegistros:comprasMode==="ambiguous"?2:1,totalPaginas:1,paginasRestantes:0});
};
const ctl="11222333000144-1-000001/2026";
const handler=createExtensionHandler({comprasFetch,fetchKeys:async()=>Response.json({keys:[jwk]}),pncpFetch:async url=>{
 calls++;const u=new URL(url);assert.equal(u.hostname,"pncp.gov.br");
 if(mode==="missing")return Response.json({}, {status:404});
 if(u.pathname.endsWith("/itens/quantidade"))return Response.json(1);
 if(u.pathname.endsWith("/itens"))return Response.json(mode==="large"?Array.from({length:50},(_,i)=>({numeroItem:i+1,descricao:"x".repeat(9000)})):[{numeroItem:1,descricao:"Papel",quantidade:10}]);
 if(u.pathname.endsWith("/arquivos"))return Response.json([{sequencialDocumento:1,titulo:"Edital",url:"https://pncp.gov.br/pncp-api/v1/orgaos/11222333000144/compras/2026/1/arquivos/1"}]);
 return Response.json({numeroControlePNCP:mode==="wrong"?"11222333000144-1-000002/2026":ctl,anoCompra:2026,sequencialCompra:1,objetoCompra:"Papel",orgaoEntidade:{cnpj:"11222333000144",razaoSocial:"Teste"},numeroCompra:"314",unidadeOrgao:{ufSigla:"SP",codigoUnidade:mode==="wrongUnit"?"000001":"113205"}});
}});
let mf,db,env;
const split=s=>JSON.parse(execFileSync(process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3"),["-c","import sqlite3,json,sys\ns='';a=[]\nfor l in sys.stdin:\n if l.lstrip().startswith('--'):continue\n s+=l\n if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''\nprint(json.dumps(a))"],{input:s,encoding:"utf8",maxBuffer:12e6}));
before(async()=>{
 mf=new Miniflare({modules:true,script:"export default {fetch(){return new Response('ok')}}",compatibilityDate:"2026-08-06",d1Databases:{DB:"16300000-0000-4000-8000-0000000000c1"}});
 db=await mf.getD1Database("DB");
 for(const p of [...readdirSync("migrations").filter(x=>/^00\d\d_.*\.sql$/.test(x)).sort().map(x=>"migrations/"+x),"tests/fixtures/r163b-extension-schema.sql"])for(const s of split(readFileSync(p,"utf8")))await db.prepare(s).run();
 for(const s of ["INSERT INTO empresas(id,nome) VALUES('e1','Teste A'),('e2','Teste B')","INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u1','"+issuer+"','a','a@invalid.test'),('u2','"+issuer+"','b','b@invalid.test')","INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('u1','e1','OPERADOR'),('u2','e2','CONSULTA')"])await db.prepare(s).run();
 env={DB:db,F1_RUNTIME_ENABLED:"test_local_only",EXTENSION_RUNTIME_ENABLED:"test_local_only",EXTENSION_REDIRECT_URIS:redirect,EXTENSION_CONSENT_SECRET:randomSecret(),ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:aud,APP_ORIGIN:origin,EXTENSION_COMPRAS_ENABLED:"test_local_only"};
});
after(async()=>mf?.dispose());
const call=(path,{method="GET",sub,token,form,json,from=origin,configuration=env,host=origin}={})=>handler(new Request(host+path,{method,headers:{...(sub?{"cf-access-jwt-assertion":jwt(sub)}:{}),...(token?{authorization:"Bearer "+token}:{}),...(method==="POST"?{origin:from}:{}),...(form?{"content-type":"application/x-www-form-urlencoded"}:json?{"content-type":"application/json"}:{})},...(form?{body:new URLSearchParams(form)}:json?{body:JSON.stringify(json)}:{})}),configuration);
const count=async(table)=>(await db.prepare("SELECT count(*) AS n FROM "+table).first()).n;
const input=async(companyId="e1")=>{const verifier=randomSecret();return {verifier,form:{companyId,redirectUri:redirect,state:randomSecret(),challenge:await challenge(verifier),method:"S256",consent:"yes"}};};
async function prepare(sub,form){const q={...form};delete q.consent;const r=await call("/extensao/autorizar?"+new URLSearchParams(q),{sub});assert.equal(r.status,200,await r.clone().text());const ticket=(await r.text()).match(/name="ticket" value="([^"]+)"/)?.[1];assert.ok(ticket);return {...form,ticket};}
async function issue(sub="a",company="e1"){const x=await input(company);x.form=await prepare(sub,x.form);const r=await call("/extensao/autorizar",{method:"POST",sub,form:x.form});assert.equal(r.status,303,await r.clone().text());const u=new URL(r.headers.get("location"));assert.equal(u.searchParams.get("state"),x.form.state);return {code:u.searchParams.get("code"),code_verifier:x.verifier,redirect_uri:redirect};}
const exchange=json=>call("/api/v1/extension/auth/exchange",{method:"POST",json});

let a,b;
const resolve=(token=a,json={compraId:buy},opts={})=>call("/api/v1/extension/compras/resolve",{method:"POST",token,json,...opts});
test("R164C: autenticação, feature flag, produção bloqueada e entrada estrita",async()=>{
 a=(await(await exchange(await issue())).json()).access_token;b=(await(await exchange(await issue("b","e2"))).json()).access_token;assert.ok(a&&b);
 assert.equal((await resolve(null)).status,401);
 assert.equal((await resolve(a,{compraId:buy},{configuration:{...env,EXTENSION_COMPRAS_ENABLED:undefined}})).status,503);
 assert.equal((await resolve(a,{compraId:buy},{host:"https://licita.lunaris.dev.br"})).status,503);
 for(const v of [{compraId:"https://evil.invalid"},{compraId:buy,pncpId:ctl},{compraId:buy,companyId:"e2"}])assert.equal((await resolve(a,v)).status,400);
 assert.equal(comprasCalls,0);assert.equal(calls,0);
});
test("R164C: resolução exata e sem escrita comercial",async()=>{
 const r=await resolve();assert.equal(r.status,200,await r.clone().text());assert.deepEqual(await r.json(),{compraId:buy,pncpId:ctl,estado:"NAO_CONFIRMADA",importacaoDisponivel:false});
 assert.equal(comprasCalls,1);assert.equal(calls,1);assert.equal(await count("licitacoes"),0);assert.equal(await count("licitacao_referencias_externas"),0);assert.equal(await count("pncp_cache"),0);
});
test("R164C: divergência, exclusão, ambiguidade e indisponibilidade não confirmam identidade",async()=>{
 const expected={compraId:buy,estado:"IDENTIDADE_NAO_CONFIRMADA",importacaoDisponivel:false};
 for(const m of ["wrong","deleted","ambiguous"]){comprasMode=m;const n=calls;const r=await resolve();assert.equal(r.status,200,await r.clone().text());assert.deepEqual(await r.json(),expected);assert.equal(calls,n);}
 for(const m of ["outage","redirect","large"]){comprasMode=m;assert.equal((await resolve()).status,503);}
 comprasMode="ok";for(const m of ["wrong","wrongUnit"]){mode=m;const r=await resolve();assert.equal(r.status,200,await r.clone().text());assert.deepEqual(await r.json(),expected);}mode="ok";
});
test("R164C: mesma referência PNCP, vínculo visível apenas na empresa autorizada",async()=>{
 await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('admin',?,'admin','admin@invalid.test')").bind(issuer).run();
 await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('admin','e1','ADMIN')").run();
 await db.prepare("INSERT INTO orgaos(id,empresa_id,nome,origem_dado,conferencia) VALUES('org1','e1','Órgão sintético','LEGADO','PENDENTE')").run();
 await db.prepare("INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,origem_dado,conferencia) VALUES('lic1','e1','org1','001','LEGADO','PENDENTE')").run();
 await db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) VALUES('link1','e1','VINCULAR_REFERENCIA_EXTERNA',?,'admin','CONCLUIDA','NATIVO','VALIDADO')").bind("a".repeat(64)).run();
 await db.prepare("INSERT INTO licitacao_referencias_externas(id,empresa_id,provedor,referencia_externa,modo_captura) VALUES('ref1','e1','PNCP',?,'API')").bind(ctl).run();
 await db.prepare("INSERT INTO licitacao_capturas_externas(id,empresa_id,referencia_id,revisao,chave_idempotencia,payload_bruto_json,hash_bruto_sha256) VALUES('cap1','e1','ref1',1,'cap','{}',?)").bind(await sha256("{}")).run();
 await db.prepare("UPDATE licitacao_referencias_externas SET licitacao_id='lic1',vinculada_por_operacao_id='link1' WHERE id='ref1'").run();
 const r=await resolve();assert.equal(r.status,200,await r.clone().text());assert.deepEqual(await r.json(),{compraId:buy,pncpId:ctl,estado:"VINCULADA",importacaoDisponivel:false});
 const other=await resolve(b);assert.equal(other.status,200,await other.clone().text());assert.equal((await other.json()).estado,"NAO_CONFIRMADA");
 await db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) VALUES('acl1','e1','R7_BLOQUEAR_ACL',?,'admin','CONCLUIDA','NATIVO','VALIDADO')").bind("b".repeat(64)).run();
 await db.prepare("INSERT INTO r7_acl_bloqueios(id,empresa_id,usuario_id,tipo_entidade,entidade_id,acao,motivo,ator_id,operacao_id) VALUES('block1','e1','u1','LICITACAO','lic1','READ','Teste negativo ACL','admin','acl1')").run();
 assert.equal((await(await resolve()).json()).estado,"NAO_CONFIRMADA");assert.equal(await count("licitacoes"),1);
});
test("R164C: credencial revogada impede consulta externa",async()=>{
 assert.equal((await call("/api/v1/extension/auth/revoke",{method:"POST",token:a})).status,200);const n=comprasCalls;
 assert.equal((await resolve()).status,401);assert.equal(comprasCalls,n);
});
