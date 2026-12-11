import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {generateKeyPairSync,sign} from "node:crypto";
import {Miniflare} from "miniflare";
import {createExtensionHandler} from "../ui/worker/r163b-extension.mjs";
import {challenge,randomSecret,sha256} from "../src/extension/crypto.mjs";
import {authenticateExtension} from "../src/extension/auth.mjs";
import {revokeCurrentSession} from "../src/r7/iam.mjs";
import {limitExtension} from "../src/extension/consent.mjs";
const origin="https://licita.local.test",issuer="https://r163-local.cloudflareaccess.com",aud="local";
const redirect="https://"+"a".repeat(32)+".chromiumapp.org/";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"r163",alg:"RS256",use:"sig"};
const jwtCache=new Map();
const jwt=(sub,ttl=600)=>{if(jwtCache.has(sub))return jwtCache.get(sub);const t=Math.floor(Date.now()/1000),h=Buffer.from(JSON.stringify({alg:"RS256",kid:jwk.kid})).toString("base64url"),p=Buffer.from(JSON.stringify({iss:issuer,aud:[aud],sub,iat:t-1,exp:t+ttl})).toString("base64url");const token=h+"."+p+"."+sign("RSA-SHA256",Buffer.from(h+"."+p),privateKey).toString("base64url");jwtCache.set(sub,token);return token;};
const handler=createExtensionHandler({fetchKeys:async()=>Response.json({keys:[jwk]})});
let mf,db,env;
const split=s=>JSON.parse(execFileSync(process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3"),["-c","import sqlite3,json,sys\ns='';a=[]\nfor l in sys.stdin:\n if l.lstrip().startswith('--'):continue\n s+=l\n if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''\nprint(json.dumps(a))"],{input:s,encoding:"utf8",maxBuffer:12e6}));
before(async()=>{
 mf=new Miniflare({modules:true,script:"export default {fetch(){return new Response('ok')}}",compatibilityDate:"2026-08-06",d1Databases:{DB:"16300000-0000-4000-8000-0000000000d1"}});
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
test("PKCE RFC 7636 vector",async()=>assert.equal(await challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),"E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"));
test("production and missing flag fail closed",async()=>{assert.equal((await call("/api/v1/extension/me",{host:"https://licita.lunaris.dev.br"})).status,503);assert.equal((await call("/api/v1/extension/me",{configuration:{...env,EXTENSION_RUNTIME_ENABLED:undefined}})).status,503);});
test("GET consent and navigation do not create records; auth required",async()=>{const {form}=await input();delete form.consent;const p="/extensao/autorizar?"+new URLSearchParams(form);assert.equal((await call(p)).status,401);assert.equal((await call(p,{sub:"a"})).status,200);assert.equal((await call("/extensao/receber?companyId=e1&pncpId=11222333000144-1-000001%2F2026",{sub:"a"})).status,200);assert.equal(await count("extensao_autorizacoes"),0);assert.equal(await count("licitacoes"),0);});
test("CSRF, consent, cross tenant and redirect blocked",async()=>{const {form}=await input();for(const [f,from,status] of [[form,"https://evil.invalid",403],[{...form,consent:"no"},origin,400],[{...form,companyId:"e2"},origin,403],[{...form,redirectUri:"https://evil.invalid/"},origin,400],[{...form,method:"plain"},origin,400]])assert.equal((await call("/extensao/autorizar",{method:"POST",sub:"a",form:f,from})).status,status);});
test("wrong verifier rejected; concurrent exchange only one winner; hashes only",async()=>{const x=await issue();assert.equal((await exchange({...x,code_verifier:randomSecret()})).status,401);const rr=await Promise.all(Array.from({length:6},()=>exchange(x)));assert.equal(rr.filter(r=>r.status===200).length,1);assert.equal(rr.filter(r=>r.status===401).length,5);const v=await rr.find(r=>r.ok).json();assert.equal(await count("extensao_credenciais"),1);const row=await db.prepare("SELECT token_hash FROM extensao_credenciais").first();assert.equal(row.token_hash,await sha256(v.access_token));assert.equal((await call("/api/v1/extension/me",{token:v.access_token})).status,200);assert.equal((await call("/api/v1/extension/me",{sub:"a"})).status,401);assert.equal((await call("/api/v1/extension/auth/revoke",{method:"POST",token:v.access_token})).status,200);assert.equal((await call("/api/v1/extension/me",{token:v.access_token})).status,401);});
test("CONSULTA has no import; membership change invalidates",async()=>{const r=await exchange(await issue("b","e2"));assert.equal(r.status,200);const v=await r.json();assert.ok(!v.scopes.includes("pncp:import"));await assert.rejects(()=>authenticateExtension(db,v.access_token,"pncp:import"),{status:403});await db.prepare("UPDATE usuarios_empresas SET ativo=0,versao=versao+1 WHERE usuario_id='u2' AND empresa_id='e2'").run();assert.equal((await call("/api/v1/extension/me",{token:v.access_token})).status,401);});
test("connected apps isolated and web revocation scoped",async()=>{const r=await exchange(await issue());const v=await r.json();const a=await authenticateExtension(db,v.access_token);const page=await call("/extensao/conectados?companyId=e1",{sub:"a"});assert.equal(page.status,200);assert.ok((await page.text()).includes(a.credentialId));assert.equal((await call("/extensao/revogar",{method:"POST",sub:"a",form:{companyId:"e1",credentialId:a.credentialId}})).status,303);assert.equal((await call("/api/v1/extension/me",{token:v.access_token})).status,401);});

test("R163D: consentimento ausente, adulterado e repetido",async()=>{
 const x=await input();
 assert.equal((await call("/extensao/autorizar",{method:"POST",sub:"a",form:x.form})).status,403);
 const form=await prepare("a",x.form);
 assert.equal((await call("/extensao/autorizar",{method:"POST",sub:"a",form:{...form,state:randomSecret()}})).status,403);
 assert.equal((await call("/extensao/autorizar",{method:"POST",sub:"a",form})).status,303);
 assert.equal((await call("/extensao/autorizar",{method:"POST",sub:"a",form})).status,401);
});
test("R163D: allowlist removida e eventos de emissão e revogação",async()=>{
 const v=await(await exchange(await issue())).json(),a=await authenticateExtension(db,v.access_token);
 assert.equal((await call("/api/v1/extension/me",{token:v.access_token,configuration:{...env,EXTENSION_REDIRECT_URIS:""}})).status,401);
 await call("/api/v1/extension/auth/revoke",{method:"POST",token:v.access_token});
 const rows=await db.prepare("SELECT acao FROM extensao_eventos WHERE credential_id=? ORDER BY id").bind(a.credentialId).all();
 assert.deepEqual(rows.results.map(r=>r.acao),["EMITIDA","REVOGADA"]);
});

test("R163D: limite persistente concorrente",async()=>{
 const key=randomSecret();
 const outcomes=await Promise.allSettled(Array.from({length:8},()=>limitExtension(db,"audit-test",key,3)));
 assert.equal(outcomes.filter(x=>x.status==="fulfilled").length,3);
 assert.ok(outcomes.filter(x=>x.status==="rejected").every(x=>x.reason.status===429));
});
test("R163D: consentimento perde validade após mudança de papel/versão",async()=>{
 const form=await prepare("a",(await input()).form);
 await db.prepare("UPDATE usuarios_empresas SET papel='CONSULTA',versao=versao+1 WHERE usuario_id='u1' AND empresa_id='e1'").run();
 assert.equal((await call("/extensao/autorizar",{method:"POST",sub:"a",form})).status,403);
});

test("FINAL: consentimento expirado rejeitado sem emitir código",async()=>{
 const form=await prepare("a",(await input()).form);
 const original=Date.now;
 try{Date.now=()=>original()+301000;assert.equal((await call("/extensao/autorizar",{method:"POST",sub:"a",form})).status,403);}
 finally{Date.now=original;}
});
test("FINAL: código expirado não consumido",async()=>{
 const x=await issue(),hash=await sha256(x.code),original=Date.now;
 try{Date.now=()=>original()+91000;assert.equal((await exchange(x)).status,401);}
 finally{
  Date.now=original;
  // Restore only the synthetic exchange counter affected by the simulated clock.
  // Production limiter deliberately rejects a backward clock; do not change it.
  const key=await sha256(JSON.stringify(["exchange","local-global"]));
  await db.prepare("DELETE FROM extensao_limites WHERE chave=?").bind(key).run();
 }
 assert.equal((await db.prepare("SELECT consumo_id FROM extensao_autorizacoes WHERE code_hash=?").bind(hash).first()).consumo_id,null);
});
test("FINAL: rollback de consumo quando emissão falha",async()=>{
 const x=await issue(),hash=await sha256(x.code),n=await count("extensao_credenciais"),events=await count("extensao_eventos");
 await db.prepare("CREATE TRIGGER test_fail_issue BEFORE INSERT ON extensao_credenciais BEGIN SELECT RAISE(ABORT,'synthetic_failure'); END").run();
 try{assert.equal((await exchange(x)).status,503);}finally{await db.prepare("DROP TRIGGER test_fail_issue").run();}
 assert.equal((await db.prepare("SELECT consumo_id FROM extensao_autorizacoes WHERE code_hash=?").bind(hash).first()).consumo_id,null);
 assert.equal(await count("extensao_credenciais"),n);assert.equal(await count("extensao_eventos"),events);
 assert.equal((await exchange(x)).status,200);
});
test("F03: Access expiry caps code and bearer, SQL guard disallows longer lifetime",async()=>{
 await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('short',?,'short','short@invalid.test')").bind(issuer).run();
 await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('short','e1','OPERADOR')").run();
 jwt("short",30);
 const pending=await issue("short","e1"),x=await issue("short","e1");
 const r=await exchange(x);assert.equal(r.status,200,await r.clone().text());
 const v=await r.json();assert.ok(v.expires_in>0&&v.expires_in<=30);
 const row=await db.prepare("SELECT a.session_expira,a.expira AS code_exp,c.expira,c.emitido FROM extensao_autorizacoes a JOIN extensao_credenciais c ON c.autorizacao_id=a.id WHERE a.code_hash=?").bind(await sha256(x.code)).first();
 const claim=JSON.parse(Buffer.from(jwt("short").split(".")[1],"base64url").toString()).exp;
 assert.equal(row.session_expira,claim);assert.equal(row.code_exp,claim);assert.equal(row.expira,claim);
 const pendingHash=await sha256(pending.code),pendingRow=await db.prepare("SELECT id FROM extensao_autorizacoes WHERE code_hash=?").bind(pendingHash).first(),stamp=Math.floor(Date.now()/1000),fakeId=crypto.randomUUID();
 await assert.rejects(()=>db.batch([
  db.prepare("UPDATE extensao_autorizacoes SET consumo_id=?,consumido=? WHERE id=?").bind(fakeId,stamp,pendingRow.id),
  db.prepare("INSERT INTO extensao_credenciais(id,token_hash,autorizacao_id,emitido,expira) VALUES(?,?,?,?,?)").bind(fakeId,"f".repeat(64),pendingRow.id,stamp,claim+1)
 ]));
 assert.equal((await db.prepare("SELECT consumo_id FROM extensao_autorizacoes WHERE id=?").bind(pendingRow.id).first()).consumo_id,null);
 const original=Date.now;
 try{Date.now=()=>Math.max(original(),(claim+1)*1000);assert.equal((await call("/api/v1/extension/me",{token:v.access_token})).status,401);assert.equal((await exchange(pending)).status,401);}
 finally{Date.now=original;}
});
test("F07: malformed and random codes cannot exhaust valid exchange or create unlimited counters",async()=>{
 const valid=await issue(),before=await count("extensao_limites");
 for(let i=0;i<125;i++){const r=await exchange({...valid,code:randomSecret()});assert.equal(r.status,401);}
 assert.equal(await count("extensao_limites"),before);
 for(let i=0;i<125;i++){const r=await exchange({invalid:i});assert.equal(r.status,401);}
 assert.equal(await count("extensao_limites"),before);
 const other=await issue();
 for(let i=0;i<12;i++)assert.equal((await exchange({...other,code_verifier:randomSecret()})).status,401);
 assert.equal((await exchange(other)).status,429);
 assert.equal((await exchange(valid)).status,200);
});
test("FINAL: credencial expirada, revogação de sessão e estado conectado",async()=>{
 const x=await issue(),pending=await issue(),issued=await exchange(x);
 assert.equal(issued.status,200,await issued.clone().text());
 const v=await issued.json(),original=Date.now;
 try{Date.now=()=>original()+28801000;assert.equal((await call("/api/v1/extension/me",{token:v.access_token})).status,401);}
 finally{Date.now=original;}
 assert.equal((await call("/api/v1/extension/me",{token:v.access_token})).status,200);
 const token=jwt("a"),claims=JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString());
 await revokeCurrentSession(db,{issuer,subject:"a",tokenSha256:await sha256(token),expiresAt:claims.exp},"e1",{intentId:"final-revoke-session"});
 assert.equal((await call("/api/v1/extension/me",{token:v.access_token})).status,401);
 assert.equal((await exchange(pending)).status,401);
 assert.equal((await call("/extensao/conectados?companyId=e1",{sub:"a"})).status,401);
});
