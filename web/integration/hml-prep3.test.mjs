import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {Miniflare} from "miniflare";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {pathToFileURL} from "node:url";
import {execFileSync} from "node:child_process";
import {applyMigrations,createIdentity,ISSUER,AUDIENCE,splitSQL} from "../../tools/f11e/lib/local-d1.mjs";
import {randomSecret} from "../src/extension/crypto.mjs";
import {HML_API,HML_AUTH,callbacks,EXTENSION_ID as id} from "../hml/shared.mjs";
import {handleApi} from "../hml/api.mjs";
import {handleAuth} from "../hml/auth.mjs";

const dir=mkdtempSync(join(tmpdir(),"licita-hml-"));
const identity=createIdentity(),jwt=identity.token({subject:"admin",email:"test@invalid.test"});
const stage="H1_H2_READ_ONLY",origin="chrome-extension://"+id;
const bindings={HML_STAGE:stage,ACCESS_TEAM_DOMAIN:ISSUER,ACCESS_AUD:AUDIENCE,EXTENSION_CONSENT_SECRET:randomSecret()};
const ctl="11222333000144-1-000001/2026",buy="11320505003142026";
const endpoint=HML_API+"/api/v1/extension/";
const webHeaders={"cf-access-jwt-assertion":jwt};
const runtime=process.env.HML_WORKERD==="1";
let mf,db,createController,protocol,unexpected=0;
const outbound=async req=>{
 const u=new URL(req.url);
 if(req.method!=="GET"||req.headers.has("authorization")||req.headers.has("cookie")||req.headers.has("cf-access-jwt-assertion")){
  unexpected++;throw Error("Unexpected credentials or method");
 }
 if(u.href===ISSUER+"/cdn-cgi/access/certs")return Response.json(JSON.parse(identity.jwks));
 if(u.origin==="https://dadosabertos.compras.gov.br"&&u.searchParams.get("codigo")===buy)
  return Response.json({resultado:[{idCompra:buy,numeroControlePNCP:ctl,orgaoEntidadeCnpj:"11222333000144",
   anoCompraPncp:2026,sequencialCompraPncp:1,unidadeOrgaoCodigoUnidade:"113205",codigoModalidade:5,
   numeroCompra:"00314",contratacaoExcluida:false}],totalRegistros:1,totalPaginas:1,paginasRestantes:0});
 if(u.origin==="https://pncp.gov.br"){
  if(u.pathname.endsWith("/itens/quantidade"))return Response.json(1);
  if(u.pathname.endsWith("/itens"))return Response.json([{numeroItem:1,descricao:"Papel",quantidade:10}]);
  if(u.pathname.endsWith("/arquivos"))return Response.json([{sequencialDocumento:1,titulo:"Anexo sintético",
    url:"https://pncp.gov.br/pncp-api/v1/orgaos/11222333000144/compras/2026/1/arquivos/1"}]);
  if(u.pathname.endsWith("/compras/2026/1"))return Response.json({numeroControlePNCP:ctl,anoCompra:2026,
   sequencialCompra:1,objetoCompra:"Papel",orgaoEntidade:{cnpj:"11222333000144",razaoSocial:"Teste"},
   numeroCompra:"314",unidadeOrgao:{ufSigla:"SP",codigoUnidade:"113205"}});
 }
 unexpected++;
 throw Error("Unexpected outbound request");
};
before(async()=>{
 const python=process.env.LICITA_PYTHON||"python3";
 execFileSync(python,["tools/extension/package-hml.py","--out",dir]);
 const inventory=JSON.parse(readFileSync(join(dir,"inventory.json")));
 assert.equal(inventory.scope,stage);
 execFileSync(python,["-m","zipfile","-e",join(dir,inventory.archive),dir]);
 const load=name=>import(pathToFileURL(join(dir,name)).href);
 ({createController}=await load("session.mjs"));
 protocol=await load("protocol.mjs");
 const config={modules:true,compatibilityDate:"2026-08-06",cf:false,outboundService:outbound,
  d1Databases:{HML_DB:"16400000-0000-4000-8000-0000000000d1"}};
 mf=new Miniflare({...config,...(runtime?{scriptPath:"web/integration/helpers/hml-test-entry.mjs",
  modulesRoot:resolve("."),modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],bindings}:
  {script:"export default {fetch(){return new Response('ok')}}"} )});
 db=await mf.getD1Database("HML_DB");
 await applyMigrations(db);
 for(const sql of [
  "INSERT INTO empresas(id,nome) VALUES('e1','Teste A'),('e2','Teste B')",
  "INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u1','"+ISSUER+"','admin','test@invalid.test')",
  "INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('u1','e1','ADMIN')"
 ])await db.prepare(sql).run();
});
after(async()=>{await mf?.dispose();rmSync(dir,{recursive:true,force:true});assert.equal(unexpected,0);});
function dispatch(url,init={}){
 if(runtime)return mf.dispatchFetch(url,{...init,redirect:"manual"});
 const req=new Request(url,init),mock=(u,o)=>outbound(new Request(u,o));
 if(new URL(url).origin===HML_AUTH)return handleAuth(req,{...bindings,HML_DB:db},mock);
 return handleApi(req,{HML_STAGE:stage,HML_DB:db,EXCHANGE_LIMIT:{limit:()=>({success:true})}},mock);
}
const web=(path,form)=>dispatch(HML_AUTH+path,form?{method:"POST",
 headers:{...webHeaders,origin:HML_AUTH,"content-type":"application/x-www-form-urlencoded"},
 body:new URLSearchParams(form).toString()}:{headers:webHeaders});
const api=(path,token,data)=>dispatch(endpoint+path,{method:path==="me"?"GET":"POST",
 headers:{origin,"cf-connecting-ip":"192.0.2.1",...(token?{authorization:"Bearer "+token}:{}),
 ...(data?{"content-type":"application/json"}:{})},...(data?{body:JSON.stringify(data)}:{})});
async function consent(url){
 assert.equal(new URL(url).origin,HML_AUTH);
 const r=await dispatch(url,{headers:webHeaders});
 assert.equal(r.status,200);
 assert.ok(r.headers.get("content-security-policy").includes(callbacks[0]));
 const page=await r.text();
 assert.match(page,/Somente consulta/);
 assert.doesNotMatch(page,/importação mediante/);
 const form=Object.fromEntries(new URL(url).searchParams);
 form.ticket=page.match(/name="ticket" value="([^"]+)"/)?.[1];
 assert.ok(form.ticket);
 const result=await web("/extensao/autorizar",{...form,consent:"yes"});
 assert.equal(result.status,303);
 return result.headers.get("location");
}
const issue=async()=>{
 const flow=await protocol.authorization("e1",callbacks[0]);
 return protocol.callback(await consent(flow.url),flow);
};
test("HML · D1 sem marcador, marcador diferente e M023 ausente bloqueiam acesso",async()=>{
 const path="/extensao/conectados?companyId=e1";
 assert.equal((await web(path)).status,503);
 const commands=splitSQL(readFileSync("web/hml/bootstrap.sql","utf8"));
 await db.batch(commands.map(q=>db.prepare(q)));
 await db.prepare("UPDATE hml_extension_guard SET client_id='wrong'").run();
 assert.equal((await web(path)).status,503);
 await db.prepare("UPDATE hml_extension_guard SET client_id=?").bind(id).run();
 const name="0023_extensao_documental.sql";
 await db.prepare("UPDATE d1_migrations SET name='other' WHERE name=?").bind(name).run();
 assert.equal((await web(path)).status,503);
 await db.prepare("UPDATE d1_migrations SET name=? WHERE name='other'").bind(name).run();
 assert.equal((await web(path)).status,200);
});
test("HML · JWT obrigatório, empresa isolada, callback fixo e navegação sem Radar",async()=>{
 const path="/extensao/conectados?companyId=e1";
 assert.equal((await dispatch(HML_AUTH+path)).status,401);
 assert.equal((await dispatch(HML_AUTH+path,{headers:{"cf-access-jwt-assertion":"fake"}})).status,401);
 assert.equal((await web("/extensao/conectados?companyId=e2")).status,403);
 const wrong="https://"+"a".repeat(32)+".chromiumapp.org/";
 await assert.rejects(protocol.authorization("e1",wrong));
 const u=new URL((await protocol.authorization("e1",callbacks[0])).url);
 u.searchParams.set("redirectUri",wrong);
 assert.equal((await dispatch(u.href,{headers:webHeaders})).status,400);
 const receive=await web("/extensao/receber?"+new URLSearchParams({companyId:"e1",pncpId:ctl}));
 assert.equal(receive.status,200);
 assert.doesNotMatch(await receive.text(),/href=|licita\.lunaris\.dev\.br/);
});
test("HML · PKCE, uso único, ADMIN limitado à consulta e revogação na web",async()=>{
 const input=await issue(),exchange=x=>api("auth/exchange",null,x);
 assert.equal((await exchange({...input,code_verifier:randomSecret()})).status,401);
 const response=await exchange(input);
 assert.equal(response.status,200);
 const grant=await response.json();
 assert.deepEqual(grant.scopes,["extension:identify","pncp:status","pncp:preview"]);
 assert.throws(()=>protocol.tokenResponse({...grant,scopes:[...grant.scopes,"pncp:import"]},Date.now()));
 assert.equal((await exchange(input)).status,401);
 const token=grant.access_token;
 assert.equal((await api("me",token)).status,200);
 const connected=await (await web("/extensao/conectados?companyId=e1")).text();
 const credentialId=connected.match(/name="credentialId" value="([^"]+)"/)?.[1];
 assert.ok(credentialId);
 assert.equal((await web("/extensao/revogar",{companyId:"e1",credentialId})).status,303);
 assert.equal((await api("me",token)).status,401);
});
test("HML · ZIP real → consentimento → API → PNCP e Compras simulados → desconexão",async()=>{
 const stored={},calls=[];
 const chrome={runtime:{id},identity:{getRedirectURL:()=>callbacks[0],launchWebAuthFlow:({url})=>consent(url)},
  storage:{session:{setAccessLevel:async()=>{},get:async()=>stored,set:async v=>Object.assign(stored,v),remove:async k=>delete stored[k]}}};
 const dispatchClient=createController({chrome,fetchFn:(url,opt)=>{
  assert.equal(new URL(url).origin,HML_API);
  assert.equal(opt.credentials,"omit");
  assert.equal(opt.redirect,"error");
  calls.push(url);
  return dispatch(url,{method:opt.method,headers:{...opt.headers,origin,"cf-connecting-ip":"192.0.2.1"},body:opt.body});
 }});
 const popup={id,url:origin+"/popup.html"};
 const result=await dispatchClient({type:"connect",companyId:"e1"},popup);
 assert.equal(result.connected,true,JSON.stringify(result));
 assert.equal(result.actor.role,"ADMIN");
 const token=stored["licita.session"].token;
 assert.equal((await api("pncp/status",token,{pncpIds:[ctl]})).status,200);
 const resolved=await api("compras/resolve",token,{compraId:buy});
 assert.equal(resolved.status,200);
 assert.equal((await resolved.json()).pncpId,ctl);
 const sender={id,frameId:0,url:origin+"/documents.html?"+new URLSearchParams({pncpId:ctl})};
 const {catalog}=await dispatchClient({type:"documents-list",pncpId:ctl},sender);
 assert.equal(catalog?.documentImportAvailable,false);
 assert.equal(catalog.documents.length,1);
 const n=calls.length;
 for(const type of ["documents-import","documents-reconcile","documents-pending","documents-status","documents-abandon"]){
  const r=await dispatchClient({type,pncpId:ctl,sequencial:1},sender);
  assert.equal(r.error,"forbidden");
  assert.equal((await api("pncp/"+type,token,{})).status,404);
 }
 assert.equal(calls.length,n);
 assert.equal((await dispatchClient({type:"disconnect"},popup)).revoked,true);
 assert.equal((await api("me",token)).status,401);
 assert.deepEqual(stored,{});
 for(const table of ["licitacoes","documentos","pncp_document_slots"])
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM "+table).first()).n,0);
});
