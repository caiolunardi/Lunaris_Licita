import test,{after} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {generateKeyPairSync,sign} from "node:crypto";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {execFileSync} from "node:child_process";
import {plan} from "../h0/plan.mjs";
import {attempts} from "../h2/plan.mjs";
import {membership,sample} from "../h1/plan.mjs";

import {handleAuth} from "../../../web/hml/auth.mjs";
import {readFileSync,readdirSync} from "node:fs";
import h2,{handleH2} from "../../../web/hml/next/h2.mjs";
import docs,{documentTrial,clientId,redirects} from "../../../web/hml/next/documents.mjs";
import {cases,publicTransport} from "../../../web/hml/next/portals.mjs";
import {parseCompraId} from "../../../web/src/extension/compras.mjs";
import {parsePncpId} from "../../../web/src/extension/pncp.mjs";
import {sha256,randomSecret} from "../../../web/src/extension/crypto.mjs";
import {seal} from "../../../web/ui/worker/f8-drive-service.mjs";

globalThis.fetch=()=>{throw Error("Network disabled")};
const ctl=cases[0].pncpId;
const temp=mkdtempSync(resolve(tmpdir(),"licita-next-"));
after(()=>rmSync(temp,{force:true,recursive:true}));
const clients={};
for(const phase of ["H2","H3","H4"]){
 const python=process.env.LICITA_PYTHON||"python3",out=resolve(temp,phase);
 execFileSync(python,["tools/extension/hml-next/build.py",phase,"--out",out]);
 const zip=readdirSync(out).find(x=>x.endsWith(".zip"));
 execFileSync(python,["-m","zipfile","-e",resolve(out,zip),out]);
 clients[phase]=await import(pathToFileURL(resolve(out,"protocol.mjs")).href);
}
const policy=phase=>({phase,h1:true,h2:true,h3:phase==="H4",writeApproved:true,
 company:"hml-doc",account:"perm-local-a",root:"root-local-a",version:1,client:"synthetic",
 issuer:sample.issuer,audience:sample.aud,until:Date.now()+3600000});
import {HML_API,HML_AUTH,callbacks,EXTENSION_ID as id} from "../../../web/hml/shared.mjs";

// Use a single key across tests, just as the issuer cache does.
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const key={...publicKey.export({format:"jwk"}),kid:"fixture",alg:"RS256",use:"sig"};
async function fixture(t,phase){
 const read=phase==='H2';
 const {migrations,setup}=plan();
 const sql=new DatabaseSync(":memory:");
 t.after(()=>sql.close());
 sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)");
 for(const m of migrations){
  sql.exec(m.sql);
  sql.prepare("INSERT INTO d1_migrations(name) VALUES (?)").run(m.name);
 }
 if(read){
  sql.exec(setup);
  sql.exec(membership(sample).insert);
 }else{
  sql.exec(readFileSync("web/hml/next/document-guard.sql","utf8"));
  sql.prepare("UPDATE hml_extension_guard SET stage=?").run(phase);
  sql.exec("INSERT INTO empresas(id,nome) VALUES('hml-doc','Homologação documental')");
  for(const [user,sub,role] of [["u1",sample.subject,"OPERADOR"],["u2","admin","ADMIN"]]){
   sql.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES(?,?,?,?)")
    .run(user,sample.issuer,sub,user+"@invalid.test");
   sql.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES(?,'hml-doc',?)").run(user,role);
  }
 }
 const db={
  prepare(q){
   const statement=sql.prepare(q);
   let args=[];
   return {
    bind(...values){args=values;return this;},
    all(){return this.run();},
    first(){return statement.get(...args)??null;},
    run(){
     const results=statement.all(...args);
     return {success:true,results,meta:{changes:sql.prepare("SELECT changes() n").get().n}};
    }
   };
  },
  batch(qs){
   sql.exec("BEGIN");
   try{const result=qs.map(q=>q.run());sql.exec("COMMIT");return result;}
   catch(e){sql.exec("ROLLBACK");throw e;}
  }
 };
 const encode=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
 const now=Math.floor(Date.now()/1000);
 function token(extra){
  const input=encode({alg:key.alg,kid:key.kid})+"."+encode({iss:sample.issuer,sub:sample.subject,
   aud:[sample.aud],iat:now-10,exp:now+1200,...extra});
  return input+"."+sign("RSA-SHA256",Buffer.from(input),privateKey).toString("base64url");
 }

 const shared={HML_DB:db,HML_STAGE:read?"H1_H2_READ_ONLY":phase};
 const authEnv={...shared,ACCESS_TEAM_DOMAIN:sample.issuer,ACCESS_AUD:sample.aud,EXTENSION_CONSENT_SECRET:randomSecret()};
 const env={...shared,EXCHANGE_LIMIT:{limit:()=>({success:true})}};
 if(!read){
  Object.assign(env,{GOOGLE_DRIVE_CLIENT_ID:"synthetic",GOOGLE_DRIVE_CLIENT_SECRET:"synthetic",DRIVE_TOKEN_ENCRYPTION_KEY:randomSecret()});
  await db.prepare("INSERT INTO orgaos(id,empresa_id,nome,origem_dado,conferencia) VALUES('org1','hml-doc','Órgão sintético','LEGADO','PENDENTE')").run();
  await db.prepare("INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,origem_dado,conferencia) VALUES('lic1','hml-doc','org1','001','LEGADO','PENDENTE')").run();
  await db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) VALUES('link1','hml-doc','VINCULAR_REFERENCIA_EXTERNA',?,'u1','CONCLUIDA','NATIVO','VALIDADO')").bind("a".repeat(64)).run();
  await db.prepare("INSERT INTO licitacao_referencias_externas(id,empresa_id,provedor,referencia_externa,modo_captura) VALUES('ref1','hml-doc','PNCP',?,'API')").bind(ctl).run();
  await db.prepare("INSERT INTO licitacao_capturas_externas(id,empresa_id,referencia_id,revisao,chave_idempotencia,payload_bruto_json,hash_bruto_sha256) VALUES('cap1','hml-doc','ref1',1,'cap','{}',?)").bind(await sha256("{}")).run();
  await db.prepare("UPDATE licitacao_referencias_externas SET licitacao_id='lic1',vinculada_por_operacao_id='link1' WHERE id='ref1'").run();
  const s=await seal(env,"synthetic-refresh","drive-refresh:hml-doc");
  await db.prepare("INSERT INTO f8_drive_conexoes(empresa_id,refresh_ciphertext,refresh_iv,drive_user_permission_id,pasta_id,pasta_nome,configurado_por) VALUES(?,?,?,?,?,?,?)").bind("hml-doc",s.ciphertext,s.iv,"perm-local-a","root-local-a","Synthetic","u1").run();
 }
 const stub={revision:1,calls:[],downloaded:[]};
 const {downloaded}=stub;
 const folders=new Map(),files=new Map(),sessions=new Map();
  let generated=0;const reservedIds=new Set(),createAttempts=[];
 const driveFetch=async(raw,opts={})=>{
  const u=new URL(raw),method=opts.method||"GET";
  if(u.hostname==="oauth2.googleapis.com")return Response.json({access_token:"synthetic",expires_in:3600,scope:stub.scope??"https://www.googleapis.com/auth/drive.file"});
  assert.equal(u.hostname,"www.googleapis.com");
  if(u.pathname==="/drive/v3/about")return Response.json({user:{permissionId:"perm-local-a"}});
  if(u.pathname==="/drive/v3/files/generateIds"&&method==="GET"){
   assert.equal(u.searchParams.get("count"),"1");const id="generated-drive-"+(++generated);reservedIds.add(id);return Response.json({ids:[id],space:"drive"});
  }
  if(u.pathname==="/drive/v3/files"&&method==="POST"){
   const data=JSON.parse(opts.body),id=data.id;assert.ok(reservedIds.has(id));createAttempts.push({kind:"folder",id});
   if(stub.failBeforeFolder)throw Error("before folder creation");
   if(folders.has(id)||files.has(id))return new Response("",{status:409});
   folders.set(id,{...data,id,trashed:false,capabilities:{canAddChildren:true}});
   if(stub.failFolder)throw Error("simulated lost response");
   return Response.json(folders.get(id));
  }
  if(u.pathname==="/upload/drive/v3/files"&&method==="POST"){
   const data=JSON.parse(opts.body);assert.ok(reservedIds.has(data.id));createAttempts.push({kind:"file",id:data.id});
   if(stub.failBeforeUpload)throw Error("before upload session");
   if(files.has(data.id)||folders.has(data.id))return new Response("",{status:409});
   const id="upload-"+(sessions.size+1);sessions.set(id,data);
   return new Response(null,{headers:{location:"https://www.googleapis.com/upload/drive/v3/files?upload_id="+id}});
  }
  if(u.pathname==="/upload/drive/v3/files"&&method==="PUT"){
   const meta=sessions.get(u.searchParams.get("upload_id"));assert.ok(meta);
   const bytes=new Uint8Array(await new Response(opts.body).arrayBuffer()),id=meta.id;
   if(files.has(id)||folders.has(id))return new Response("",{status:409});
   files.set(id,{...meta,id,bytes});
   if(stub.failUpload)throw Error("simulated lost response");
   return Response.json({...meta,id,size:String(bytes.length)});
  }
  if(u.pathname.startsWith("/drive/v3/files/")){
   const id=u.pathname.split("/").at(-1);
   if(folders.has(id))return stub.mode==="folder-hidden"?new Response("",{status:404}):Response.json(folders.get(id));
   if(files.has(id)){const f=files.get(id);if(u.searchParams.has("fields")){if(stub.mode==="missing")return new Response("",{status:404});if(stub.mode==="incomplete")return new Response("",{status:503});return Response.json({...f,id:stub.mode==="ambiguous"?"wrong-file-id":id,bytes:undefined,trashed:false,size:String(f.bytes.length)});}return new Response(stub.mode==="tampered"?new Uint8Array(f.bytes.length):f.bytes);}
  }
  return new Response("",{status:404});
 };
 const send=async(raw,opts)=>{
  const u=new URL(raw);
  if(stub.before)await stub.before(u,opts);
  stub.calls.push([u.host,u.pathname,opts.method||"GET"]);
  assert.equal(opts.credentials,"omit");
  assert.equal(opts.redirect,"manual");
  if(u.host.endsWith(".googleapis.com"))return driveFetch(raw,opts);
  assert.deepEqual(Object.keys(opts.headers),["accept"]);
  if(stub.reply)return stub.reply(u);
  const item=cases.find(c=>c.compraId===u.searchParams.get("codigo")||u.pathname.includes(c.pncpId.slice(0,14)));
  const {pncpId,compraId}=item,p=parsePncpId(pncpId),c=parseCompraId(compraId);
  const numeroCompra=String(c.numero);
  if(u.host==="dadosabertos.compras.gov.br")return Response.json({resultado:[{idCompra:compraId,
   numeroControlePNCP:pncpId,orgaoEntidadeCnpj:p.cnpj,anoCompraPncp:p.ano,sequencialCompraPncp:p.sequencial,
   unidadeOrgaoCodigoUnidade:c.uasg,codigoModalidade:c.modalidade,numeroCompra,contratacaoExcluida:false}],
   totalRegistros:1,totalPaginas:1,paginasRestantes:0});
  assert.equal(u.host,"pncp.gov.br");
  if(u.pathname.endsWith("/itens/quantidade"))return Response.json(1);
  if(u.pathname.endsWith("/itens"))return Response.json([{numeroItem:1,descricao:"Papel",quantidade:10}]);
  if(u.pathname.endsWith("/arquivos"))return Response.json([1,2].map(n=>({sequencialDocumento:n,
   titulo:"Anexo "+n,url:"https://pncp.gov.br/pncp-api/v1/orgaos/"+p.cnpj+"/compras/"+p.ano+"/"+p.sequencial+"/arquivos/"+n})));
  if(/\/arquivos\/\d+$/.test(u.pathname)){
   const n=Number(u.pathname.split("/").at(-1));downloaded.push(n);
   const pdf=("%PDF-1.7\nAnexo "+n+" rev "+stub.revision).padEnd((stub.size||80)-6," ")+"\n%%EOF";
   return new Response(pdf,{headers:{"content-type":stub.mime||"application/pdf"}});
  }
  return Response.json({numeroControlePNCP:pncpId,anoCompra:p.ano,sequencialCompra:p.sequencial,objetoCompra:"Papel",
   orgaoEntidade:{cnpj:p.cnpj,razaoSocial:"Teste"},unidadeOrgao:{ufSigla:"SP",codigoUnidade:stub.wrong?"000001":c.uasg},numeroCompra});
 };
 const keys=async()=>Response.json({keys:[key]});
 const trial=read?{auth:r=>handleAuth(r,authEnv,keys),api:r=>handleH2(r,env,send)}:documentTrial(policy(phase),{send,keys});
 const auth=(url,sub,form)=>trial.auth(new Request(url,{method:form?"POST":"GET",
  headers:{"cf-access-jwt-assertion":token({sub}),...(form?{origin:HML_AUTH,"content-type":"application/x-www-form-urlencoded"}:{})},
  body:form?new URLSearchParams(form):undefined}),authEnv);
 const call=(route,access,data,origin=read?id:clientId)=>trial.api(new Request(HML_API+"/api/v1/extension/"+route,{
  headers:{origin:"chrome-extension://"+origin,"cf-connecting-ip":"192.0.2.7","content-type":"application/json",
   ...(access?{authorization:"Bearer "+access}:{})},method:data?"POST":"GET",body:JSON.stringify(data)}),env);
 async function consent(url,sub=sample.subject){
  const r=await auth(url,sub);
  assert.equal(r.status,200,await r.clone().text());
  const page=await r.text();
  assert.match(page,read?/Somente consulta/:/Drive exclusivo de teste/);
  const ticket=page.match(/name="ticket" value="([^"]+)"/)[1];
  const post=await auth(HML_AUTH+"/extensao/autorizar",sub,{...Object.fromEntries(new URL(url).searchParams),ticket,consent:"yes"});
  assert.equal(post.status,303,await post.clone().text());
  return post.headers.get("location");
 }
 const company=read?"h0-a":"hml-doc";
 async function login(sub=sample.subject){
  const protocol=clients[phase];
  const flow=await protocol.authorization(company,read?callbacks[0]:redirects[0]);
  const data=protocol.callback(await consent(flow.url,sub),flow);
  const session=protocol.tokenResponse(await ok(call("auth/exchange",null,data)),Date.now());
  protocol.identity(await ok(call("me",session.token)),company);
  return session.token;
 }
 const access=await login();
 const doc=(action,extra={},who=access)=>call("pncp/documents-"+action,who,{pncpId:ctl,sequencial:1,...extra});
 const controller=async()=>{
  const state={},tabs=[],extensionId=read?id:clientId;
  const address=path=>"chrome-extension://"+extensionId+"/"+path;
  const chrome={
   runtime:{id:extensionId,getURL:address},
   identity:{getRedirectURL:()=>read?callbacks[0]:redirects[0],launchWebAuthFlow:({url})=>consent(url)},
   tabs:{create:async({url})=>tabs.push(url)},
   storage:{session:{setAccessLevel:async()=>{},set:o=>Object.assign(state,o),get:()=>state,remove:k=>delete state[k]}}
  };
  const fetchFn=(url,init)=>trial.api(new Request(url,{...init,headers:{...init.headers,
    origin:address("").slice(0,-1),"cf-connecting-ip":"192.0.2.4"}}),env);
  const {createController}=await import(pathToFileURL(resolve(temp,phase,"session.mjs")).href);
  const dispatch=createController({chrome,fetchFn});
  const popup={id:extensionId,url:address("popup.html")};
  assert.equal((await dispatch({type:"connect",companyId:company},popup)).connected,true);
  const message=(m,url)=>dispatch(m,{url,id:extensionId,frameId:0,tab:{id:1}});
  return {message,tabs,popup,disconnect:()=>dispatch({type:"disconnect"},popup)};
 };
 return {env,sql,call,doc,stub,files,folders,createAttempts,login,access,controller};
}
async function ok(promise){
 const r=await promise;
 assert.equal(r.status,200,await r.clone().text());
 return r.json();
}
const attempt=()=>({attemptId:crypto.randomUUID()});
test("H2 · consultar pelo PNCP não registra Compras até a verificação na aba privada",async t=>{
 const {controller,sql,files}=await fixture(t,"H2");
 const seen=()=>attempts(q=>sql.prepare(q).all());
 const {message,tabs,disconnect}=await controller();
 const {pncpId}=cases[0];
 const portal="https://pncp.gov.br/app/editais/00396895000125/2026/49";
 assert.deepEqual(await message({type:"pncp-review",pncpId},portal),{ok:true});
 assert.equal((await message({type:"pncp-status",pncpIds:[pncpId]},tabs[0])).ok,true);
 assert.equal((await message({type:"pncp-documents",pncpId},tabs[0])).opened,true);
 assert.equal((await message({type:"documents-list",pncpId},tabs[1])).ok,true);
 const partial={compras:false,status:true,anexos:true};
 assert.deepEqual(seen(),partial);
 for(const [i,c] of cases.entries()){
  const source="https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-web/public/compras/acompanhamento-compra?compra="+c.compraId;
  assert.equal((await message({type:"compras-review",compraId:c.compraId},source)).ok,true);
  if(i===0)assert.deepEqual(seen(),partial);
  const result=await message({type:"compras-status",compraId:c.compraId},tabs.at(-1));
  assert.equal(result.compra?.pncpId,c.pncpId);
  assert.deepEqual(seen(),{...partial,compras:true});
 }
 assert.equal((await disconnect()).revoked,true);
 assert.equal(files.size,0);
 assert.deepEqual(seen(),{...partial,compras:true});
});

test("H2 · duas correspondências independentes, divergência, veto à escrita e a um terceiro caso no Compras",async t=>{
 const {call,access,doc,stub}=await fixture(t,"H2");
 for(const {compraId,pncpId} of cases){
  const result=await ok(call("compras/resolve",access,{compraId}));
  assert.equal(result.pncpId,pncpId);
  assert.equal(result.importacaoDisponivel,false);
  assert.equal((await ok(call("pncp/preview",access,{pncpId}))).documentImportAvailable,false);
 }
 stub.wrong=true;
 assert.equal((await ok(call("compras/resolve",access,{compraId:cases[0].compraId}))).estado,"IDENTIDADE_NAO_CONFIRMADA");
 assert.equal((await ok(call("pncp/status",access,{pncpIds:cases.map(c=>c.pncpId)}))).items.length,2);
 const before=stub.calls.length;
 assert.equal((await call("compras/resolve",access,{compraId:"15404405900722026"})).status,403);
 assert.equal((await doc("import",attempt())).status,404);
 assert.equal(before,stub.calls.length);
 assert.equal(stub.downloaded.length,0);
});
test("H3 · somente o PDF selecionado, deduplicação, nova revisão e status local",async t=>{
 const {call,access,doc,stub,files}=await fixture(t,"H3");
 assert.equal((await ok(call("pncp/preview",access,{pncpId:ctl}))).documentImportAvailable,true);
 assert.equal((await doc("import")).status,400);
 for(const action of ["pending","abandon","reconcile"])assert.equal((await doc(action)).status,404);
 const a=attempt();
 assert.equal((await ok(doc("import",a))).estado,"IMPORTADO");
 assert.deepEqual(stub.downloaded,[1]);
 const count=stub.calls.length;
 assert.equal((await ok(doc("status",a))).attemptId,a.attemptId);
 assert.equal(stub.calls.length,count);
 assert.equal((await ok(doc("import",attempt()))).estado,"JA_IMPORTADO");
 assert.equal(files.size,1);
 stub.revision++;
 assert.equal((await ok(doc("import",attempt()))).estado,"NOVA_VERSAO");
 assert.equal(files.size,2);
});
test("H2–H4 · desligadas por padrão, pré-requisitos, expiração e destino",async()=>{
 for(const worker of [docs,h2])assert.equal((await worker.fetch()).status,503);
 for(const change of [{h1:false},{h2:false},{h3:false},{writeApproved:false},{company:"h0-a"},{until:1},{phase:"H5"}])
  assert.throws(()=>documentTrial({...policy("H4"),...change},{send:fetch,keys:fetch}),/hml_disabled/);
 await assert.rejects(()=>clients.H3.authorization("h0-a",redirects[0]));
 await assert.rejects(()=>clients.H4.authorization("hml-doc",callbacks[0]));
 await assert.rejects(()=>publicTransport(fetch)("https://example.invalid/",{method:"GET",redirect:"manual"}),/source_not_approved/);
});
test("H3 · recusa outra extensão, D1, etapa, versão da conexão e escopo excessivo",async t=>{
 const {env,sql,call,access,doc,stub,files}=await fixture(t,"H3");
 assert.equal((await call("me",access,undefined,id)).status,403);
 env.DB=env.HML_DB;
 assert.equal((await doc("import",attempt())).status,503);
 delete env.DB;
 sql.exec("SAVEPOINT stopped; UPDATE hml_extension_guard SET stage='DISABLED'");
 assert.equal((await doc("import",attempt())).status,503);
 sql.exec("ROLLBACK TO stopped; RELEASE stopped; SAVEPOINT changed; UPDATE f8_drive_conexoes SET versao=2");
 assert.equal((await doc("import",attempt())).status,409);
 assert.equal(stub.calls.length,0);
 sql.exec("ROLLBACK TO changed; RELEASE changed");
 stub.scope="https://www.googleapis.com/auth/drive";
 assert.ok((await doc("import",attempt())).status>=400);
 assert.equal(files.size,0);
 assert.equal(stub.calls.some(([host])=>host==="www.googleapis.com"),false);
});
test("H3 · 8 MiB, releitura dos bytes, SHA-256, vínculo e versão na central",async t=>{
 const {doc,stub,sql,files,folders}=await fixture(t,"H3");
 stub.size=8*1024*1024;
 assert.equal((await ok(doc("import",attempt()))).estado,"IMPORTADO");
 const [file]=files.values();
 const hash=Buffer.from(await crypto.subtle.digest("SHA-256",file.bytes)).toString("hex");
 assert.equal(file.bytes.length,stub.size);
 assert.deepEqual(folders.get(file.parents[0]).parents,["root-local-a"]);
 const verified=sql.prepare(`SELECT j.sha256 FROM pncp_document_jobs j JOIN documentos d ON d.id=j.documento_id
  JOIN documento_versoes v ON v.id=d.versao_corrente_id AND v.id=j.versao_id AND v.estado_integridade='VERIFICADO'
  JOIN documento_localizacoes l ON l.versao_id=v.id AND l.hash_verificado=v.sha256 AND l.status='VERIFICADO'
  JOIN documento_vinculos k ON k.documento_id=d.id AND k.ativo=1 AND k.licitacao_id='lic1' AND k.papel='ANEXO_PNCP'
  WHERE j.estado='VERIFICADA' AND j.drive_file_id=? AND j.sha256=v.sha256 AND l.tamanho_verificado=?`).get(file.id,stub.size);
 assert.equal(verified.sha256,hash);
 assert.equal(stub.calls.some(([,path,method])=>method==="GET"&&path.endsWith("/"+file.id)),true);
});
test("H3 · tipo e tamanho inválidos não chegam ao Drive",async t=>{
 const {doc,stub}=await fixture(t,"H3");
 stub.mime="text/html";
 assert.ok((await doc("import",attempt())).status>=400);
 stub.mime="application/pdf";stub.size=8*1024*1024+1;
 assert.ok((await doc("import",attempt())).status>=400);
 assert.equal(stub.calls.some(([host])=>host.endsWith(".googleapis.com")),false);
});
test("H4 · falha antes do envio preserva a pasta reservada",async t=>{
 const {doc,stub,files,folders}=await fixture(t,"H4");
 stub.failFolder=true;
 assert.equal((await ok(doc("import",attempt()))).estado,"SEM_ENVIO_CONFIRMADO");
 assert.equal(files.size,0);
 stub.failFolder=false;
 assert.equal((await ok(doc("import",attempt()))).estado,"IMPORTADO");
 assert.equal(folders.size,1);
});
for(const failure of ["failBeforeUpload","failUpload"])test("H4 · recuperação com o ID original após "+failure,async t=>{
 const {doc,stub,files,createAttempts}=await fixture(t,"H4");
 const a=attempt();
 stub[failure]=true;
 assert.equal((await doc("import",a)).status,409);
 stub[failure]=false;
 const count=stub.calls.length;
 assert.equal((await ok(doc("status",a))).estado,"INCERTA");
 assert.equal((await doc("import",attempt())).status,409);
 assert.equal(stub.calls.length,count);
 if(failure==="failUpload"){
  stub.mode="tampered";
  assert.ok((await doc("reconcile",attempt())).status>=400);
  stub.mode="ok";
 }
 assert.equal((await ok(doc("reconcile",attempt()))).estado,"RECUPERADO");
 assert.equal((await ok(doc("status",a))).estado,"VERIFICADA");
 const ids=createAttempts.filter(x=>x.kind==="file").map(x=>x.id);
 assert.equal(ids.length,failure==="failUpload"?1:2);
 assert.deepEqual([...files.keys()],[ids[0]]);
 assert.equal(new Set(ids).size,1);
 assert.equal(stub.calls.filter(([, ,m])=>m==="PUT").length,1);
});
test("H4 · conteúdo mudou, abandono só pelo administrador com confirmação e ID exato",async t=>{
 const {doc,stub,login,sql}=await fixture(t,"H4");
 const admin=await login("admin"),a=attempt();
 stub.failBeforeUpload=true;
 assert.equal((await doc("import",a)).status,409);
 stub.failBeforeUpload=false;stub.revision++;
 assert.equal((await (await doc("reconcile",attempt())).json()).error,"document_source_changed");
 const {jobId}=await ok(doc("pending",{},admin));
 const ack={jobId,acknowledge:"PRESERVAR_EFEITO_INCERTO"};
 assert.equal((await doc("abandon",ack)).status,403);
 assert.equal((await doc("abandon",{...ack,jobId:crypto.randomUUID()},admin)).status,409);
 assert.equal((await doc("abandon",{jobId},admin)).status,400);
 assert.equal((await ok(doc("abandon",ack,admin))).estado,"ABANDONADA_ADMIN");
 assert.equal((await ok(doc("status",a))).estado,"ABANDONADA_ADMIN");
 assert.ok(sql.prepare("SELECT drive_file_id FROM pncp_document_jobs WHERE id=?").get(jobId).drive_file_id);
 assert.ok(!stub.calls.some(([, ,method])=>method==="DELETE"));
});
test("H4 · revogação e troca de pasta impedem recuperação",async t=>{
 const {doc,stub,sql,call,access}=await fixture(t,"H4");
 stub.failUpload=true;
 assert.equal((await doc("import",attempt())).status,409);
 const before=stub.calls.length;
 sql.exec("SAVEPOINT changed; UPDATE f8_drive_conexoes SET versao=versao+1,pasta_id='other-root'");
 assert.equal((await doc("reconcile",attempt())).status,409);
 sql.exec("ROLLBACK TO changed; RELEASE changed");
 await ok(call("auth/revoke",access,{}));
 assert.equal((await doc("reconcile",attempt())).status,401);
 assert.equal(stub.calls.length,before);
});
for(const phase of ["H2","H3","H4"])test(phase+" · controlador do ZIP, aba privada, seleção e logout",async t=>{
 const {controller,stub,files}=await fixture(t,phase);
 const {message,tabs,disconnect}=await controller();
 const compraId=cases[0].compraId;
 const source="https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-web/public/landing?destino=acompanhamento-compra&compra="+compraId;
 assert.deepEqual(await message({type:"compras-review",compraId},source),{ok:true});
 assert.equal(stub.calls.length,0);
 assert.equal(new URL(tabs[0]).search,"?compraId="+compraId);
 assert.equal((await message({type:"compras-status",compraId},source)).error,"forbidden");
 assert.equal((await message({type:"compras-documents",compraId},tabs[0])).opened,true);
 const document=(type,extra={})=>message({type:"documents-"+type,pncpId:ctl,...extra},tabs[1]);
 const {catalog}=await document("list");
 assert.equal(catalog.documentImportAvailable,phase!=="H2");
 assert.deepEqual(catalog.documents.map(d=>d.selecionavel),[true,true]);
 const r=await document("import",{sequencial:2,...attempt()});
 if(phase==="H2")assert.equal(r.error,"forbidden");
 else assert.equal(r.result.estado,"IMPORTADO");
 assert.equal(files.size,phase==="H2"?0:1);
 assert.deepEqual(stub.downloaded,phase==="H2"?[]:[2]);
 if(phase!=="H4")assert.equal((await document("reconcile",{sequencial:2,...attempt()})).error,"forbidden");
 assert.equal((await disconnect()).revoked,true);
 assert.equal((await document("list")).error,"unauthorized");
});
test("H4 · uma única reserva por usuário durante o envio",async t=>{
 const {doc,stub,sql,files}=await fixture(t,"H4");
 const reached=Promise.withResolvers(),resume=Promise.withResolvers();
 stub.before=async(_u,opts)=>{
  if(opts.method==="PUT"){reached.resolve();await resume.promise;}
 };
 const first=doc("import",attempt());
 try{
  await Promise.race([reached.promise,first.then(()=>assert.fail("PUT ausente"))]);
  const blocked=await doc("import",{sequencial:2,...attempt()});
  assert.equal(blocked.status,409);
  assert.equal((await blocked.json()).error,"document_import_busy");
 }finally{resume.resolve();}
 assert.equal((await ok(first)).estado,"IMPORTADO");
 assert.equal(files.size,1);
 assert.equal(sql.prepare("SELECT count(*) n FROM pncp_document_slots").get().n,0);
});
test("H4 · bloqueio de escrita na licitação impede nova operação e recuperação",async t=>{
 const {doc,stub,sql}=await fixture(t,"H4");
 stub.failBeforeUpload=true;
 assert.equal((await doc("import",attempt())).status,409);
 const before=stub.calls.length;
 sql.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) VALUES('acl1','hml-doc','R7_BLOQUEAR_ACL',?,'u2','CONCLUIDA','NATIVO','VALIDADO')").run("b".repeat(64));
 sql.exec("INSERT INTO r7_acl_bloqueios(id,empresa_id,usuario_id,tipo_entidade,entidade_id,acao,motivo,ator_id,operacao_id) VALUES('block1','hml-doc','u1','LICITACAO','lic1','WRITE','Teste negativo ACL','u2','acl1')");
 // R7 hides blocked entities from callers.
 for(const action of ["reconcile","import"])assert.equal((await doc(action,attempt())).status,404);
 assert.equal(before,stub.calls.length);
});
test("H3 · a passagem para H4 exige encerrar as sessões anteriores",async t=>{
 const {sql,call,access}=await fixture(t,"H3");
 const change=()=>sql.exec("UPDATE hml_extension_guard SET stage='H4'");
 assert.throws(change,/hml_document_active_session/);
 await ok(call("auth/revoke",access,{}));
 change();
 assert.equal((await call("me",access)).status,503);
});
test("H4 · desligamento após reservar a sessão interrompe o envio antes dos bytes",async t=>{
 const {doc,stub,sql,files}=await fixture(t,"H4");
 stub.before=async(u,opts)=>{
  if(u.pathname==="/upload/drive/v3/files"&&opts.method==="POST")sql.exec("UPDATE hml_extension_guard SET stage='DISABLED'");
 };
 assert.equal((await doc("import",attempt())).status,409);
 assert.equal(files.size,0);
 assert.equal(stub.calls.some(([, ,m])=>m==="PUT"),false);
 assert.equal(sql.prepare("SELECT estado FROM pncp_document_jobs").get().estado,"INCERTA");
});
test("H2–H4 · manifesto histórico H1 intacto, deltas C1A e 0.9.0 explícitos e duas identidades públicas",async()=>{
 const manifest=readFileSync("tools/extension/h1/windows/runtime.json");
 const hashes=JSON.parse(manifest.toString("utf8"));
 const delta=JSON.parse(readFileSync("tools/extension/hml-next/aud03-c1a-runtime-delta.json","utf8"));
 const audit=JSON.parse(readFileSync("tools/extension/hml-next/extensao-090-runtime-delta.json","utf8"));
 const hash=async bytes=>Buffer.from(await crypto.subtle.digest("SHA-256",bytes)).toString("hex");
 assert.equal(await hash(manifest),"7d26759bfd1c7e4b880551fb3bb142e16ff03560208b10f43f095fff0433e374","manifesto histórico H1");
 assert.equal(delta.baseline,"9b652e0cab1065e7242132ce7c55830732176099");
 assert.deepEqual(Object.keys(delta.changed).sort(),["web/src/extension/document-capacity.mjs","web/src/extension/document-preflight.mjs","web/src/pncp/client.mjs"]);
 assert.deepEqual(Object.keys(delta.added),["web/src/pncp/retry.mjs"]);
 assert.equal(audit.baseline,"ba7d4c630de45b466768ffeeb8f19e3913de2972");
 assert.deepEqual(Object.keys(audit.changed),["web/src/extension/compras.mjs","web/src/extension/document-preflight.mjs","web/src/extension/pncp.mjs",
  "web/src/pncp/endpoints.mjs","web/src/pncp/index.mjs","web/src/pncp/search.mjs","web/src/pncp/service.mjs"]);
 for(const [path,historical] of Object.entries(hashes)){
  let expected=historical;
  for(const change of [delta.changed[path],audit.changed[path]].filter(Boolean)){
   assert.equal(change.before,expected,path);assert.notEqual(change.after,expected,path);
   expected=change.after;
  }
  assert.equal(await hash(readFileSync(path)),expected,path);
 }
 for(const [path,expected] of Object.entries(delta.added)){
  assert.ok(!(path in hashes));assert.equal(await hash(readFileSync(path)),expected,path);
 }
 const approved=JSON.parse(readFileSync("tests/fixtures/r164d2-public-cases.json","utf8"));
 assert.deepEqual(cases,approved.map(({id,compraId,pncpId})=>({id,compraId,pncpId})));
});

const uf="04071106000137-1-000073/2026";
function simulate(id,n=8){
 const p=parsePncpId(id);
 return u=>u.pathname.endsWith("/arquivos")?Response.json(Array.from({length:n},(_,i)=>({
  sequencialDocumento:i+1,titulo:i===0?"88/2026.pdf":"Arquivo "+(i+1),
  url:u.href+"/"+(i+1),statusAtivo:true
 }))):Response.json({numeroControlePNCP:id,anoCompra:p.ano,sequencialCompra:p.sequencial,
  orgaoEntidade:{cnpj:p.cnpj},situacaoCompraNome:"Suspensa",numeroCompra:"72"});
}
test("H2 · UFAC, edital 72 com sequencial 73, oito anexos na contratação escolhida",async t=>{
 const {controller,stub,files}=await fixture(t,"H2");
 stub.reply=simulate(uf);
 const {message,tabs,disconnect}=await controller();
 const url="https://pncp.gov.br/app/editais/04071106000137/2026/73";
 const pncpId=clients.H2.pncpFromUrl(url);
 assert.equal(pncpId,uf);
 const ui=await import(pathToFileURL(resolve(temp,"H2","document-actions.mjs")).href);
 assert.equal(ui.showScope({},"pncp",pncpId),true);
 assert.deepEqual(ui.publicCases.map(c=>[c.pncp,c.compras]),cases.map(c=>[c.pncpId,c.compraId]));
 assert.deepEqual(await message({type:"pncp-review",pncpId},url),{ok:true});
 assert.equal(stub.calls.length,0);
 assert.equal((await message({type:"pncp-status",pncpIds:[pncpId]},tabs[0])).items[0].pncpId,uf);
 assert.equal((await message({type:"pncp-documents",pncpId},tabs[0])).opened,true);
 for(const tab of tabs)assert.equal(new URL(tab).searchParams.get("pncpId"),uf);
 const {catalog}=await message({type:"documents-list",pncpId},tabs[1]);
 assert.equal(catalog.documents.length,8);
 assert.equal(catalog.documents[0].titulo,"88/2026.pdf");
 assert.deepEqual(clients.H2.selectedDocuments(catalog,["row-0","row-7"]),[1,8]);
 assert.equal(catalog.documentImportAvailable,false);
 assert.equal(catalog.cobertura,"completa");
 assert.deepEqual(stub.calls,[
  ["pncp.gov.br","/api/consulta/v1/orgaos/04071106000137/compras/2026/73","GET"],
  ["pncp.gov.br","/api/pncp/v1/orgaos/04071106000137/compras/2026/73/arquivos","GET"]
 ]);
 assert.equal(files.size,0);
 assert.equal((await disconnect()).revoked,true);
});
test("H2 · outros editais sem lista fixa, validação de identidade, cobertura e falhas de fonte",async t=>{
 const {call,access,stub}=await fixture(t,"H2");
 const id="11222333000144-1-000815/2024";
 const read=(pncpId=id,extra={})=>call("pncp/preview",access,{pncpId,...extra});
 assert.equal((await read("não é um controle")).status,400);
 assert.equal((await read(id,{url:"https://invalid.example"})).status,400);
 assert.equal(stub.calls.length,0);
 stub.reply=simulate(id,0);
 assert.deepEqual((await ok(read())).contratacao.documentos,[]);
 assert.equal((await read(uf)).status,503);
 assert.equal(stub.calls.length,3);
 for(const [response,status] of [[Response.json({}),503],[Response.redirect("https://invalid.example"),503],
  [new Response(null,{status:429}),429],[new Response(null,{status:204}),200]]){
  stub.reply=u=>u.pathname.endsWith("/arquivos")?response:simulate(id)(u);
  assert.equal((await read()).status,status);
 }
 stub.reply=u=>u.pathname.endsWith("/arquivos")?Response.json({data:[],totalRegistros:4}):simulate(id)(u);
 assert.equal((await ok(read())).cobertura.arquivos,"parcial");
 stub.reply=()=>new Response(null,{status:404});
 assert.equal((await read()).status,404);
});
for(const phase of ["H3","H4"])test(phase+" · PNCP livre em H2 não amplia o ensaio documental",async t=>{
 const {call,access,stub}=await fixture(t,phase);
 for(const [route,data] of [["status",{pncpIds:[uf]}],["preview",{pncpId:uf}],
  ["documents-import",{pncpId:uf,sequencial:1,...attempt()}]]){
  assert.equal((await call("pncp/"+route,access,data)).status,403);
 }
 assert.equal(stub.calls.length,0);
});
test("H2 · erros diferenciados nas abas privadas sem mostrar corpo ou dados remotos",async()=>{
 const load=name=>import(pathToFileURL(resolve(temp,"H2",name+".mjs")).href);
 const {createController}=await load("session"),{explain}=await load("document-actions");
 const sender={id,frameId:0,tab:{id:2},url:"chrome-extension://"+id+"/documents.html?pncpId="+encodeURIComponent(ctl)};
 const chrome={runtime:{id},storage:{session:{setAccessLevel:async()=>{},remove:async()=>{},get:async()=>({
  "licita.session":{token:randomSecret(),companyId:"h0-a",expires:Date.now()+60000}})}}};
 const texts=new Set();
 for(const [status,error] of [[401,"unauthorized"],[403,"forbidden"],[404,"not_found"],[429,"rate_limited"],[503,"source_unavailable"]]){
  const d=createController({chrome,fetchFn:async()=>Response.json({error:"PRIVATE"},{status})});
  const value=await d({type:"documents-list",pncpId:ctl},sender);
  assert.deepEqual(value,{ok:false,error});texts.add(explain(value.error));
 }
 assert.equal(texts.size,5);assert.doesNotMatch(explain("PRIVATE"),/PRIVATE/);
});
