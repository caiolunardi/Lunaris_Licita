import {createF4Handler} from "../../../web/ui/worker/f4-tenders.mjs";
import {createF8Handler} from "../../../web/ui/worker/f8-files.mjs";
import {createPilot} from "../../../web/ui/worker/pilot.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {generateKeyPairSync,sign} from "node:crypto";
import {plan} from "../h0/plan.mjs";
import {sample} from "../h1/plan.mjs";
import {parsePncpId} from "../../../web/src/extension/pncp.mjs";
import {sha256,randomSecret} from "../../../web/src/extension/crypto.mjs";
import {seal} from "../../../web/ui/worker/f8-drive-service.mjs";
// Use a single key across tests, just as the issuer cache does.
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const key={...publicKey.export({format:"jwk"}),kid:"fixture",alg:"RS256",use:"sig"};
async function fixture(t){
 const {migrations}=plan();
 const sql=new DatabaseSync(":memory:");
 t.after(()=>sql.close());
 sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)");
 for(const m of migrations){
  sql.exec(m.sql);
  sql.prepare("INSERT INTO d1_migrations(name) VALUES (?)").run(m.name);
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
   email:extra.sub===guest?"two@invalid.test":extra.sub===sample.subject?"one@invalid.test":"unknown@invalid.test",aud:[sample.aud],iat:now-10,exp:now+1200,...extra});
  return input+"."+sign("RSA-SHA256",Buffer.from(input),privateKey).toString("base64url");
 }
 const origin="https://licita.lunaris.dev.br",guest="22222222-2222-4222-8222-222222222222";
 const client="ogomjlkpncpcecpkpgmkobgaikkflgjp";
 const env={DB:db,APP_ORIGIN:origin,LICITA_PROD_F1F2_ENABLED:"f1_f2_live",LICITA_PROD_F3F7_ENABLED:"f3_f7_live",
  LICITA_PROD_F8_DRIVE_ENABLED:"f8_drive_live",LICITA_DRIVE_CONNECT_ENABLED:"f8_drive_connect_v1",
  GOOGLE_DRIVE_CLIENT_ID:"synthetic",GOOGLE_DRIVE_CLIENT_SECRET:"synthetic",DRIVE_TOKEN_ENCRYPTION_KEY:randomSecret(),
  ACCESS_TEAM_DOMAIN:sample.issuer,ACCESS_AUD:sample.aud,LICITA_PILOT_ENABLED:"pncp_v1",LICITA_PILOT_CLIENTS:client};
 const pins=[];
 for(const [x,email,sub] of [["a","one@invalid.test",sample.subject],["b","two@invalid.test",guest]]){
  const user="u"+x;
  sql.prepare("INSERT INTO empresas(id,nome) VALUES(?,?)").run(x,"Empresa "+x);
  sql.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES(?,?,?,?)").run(user,sample.issuer,sub,email);
  sql.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES(?,?,'OPERADOR')").run(user,x);
  const s=await seal(env,"refresh"+x,"drive-refresh:"+x);
  sql.prepare("INSERT INTO f8_drive_conexoes(empresa_id,refresh_ciphertext,refresh_iv,drive_user_permission_id,pasta_id,pasta_nome,configurado_por) VALUES(?,?,?,?,?,?,?)").run(x,s.ciphertext,s.iv,"perm-local-"+x,"root-local-"+x,"Pasta "+x,user);
  pins.push(await sha256(JSON.stringify([email,user,x,"perm-local-"+x,"root-local-"+x])));
 }
 env.LICITA_PILOT_PINS=pins.join(",");
 const stub={revision:1,calls:[],downloaded:[]};
 const {downloaded}=stub;
 const folders=new Map(),files=new Map(),sessions=new Map();
  let generated=0;const reservedIds=new Set(),createAttempts=[];
 const driveFetch=async(raw,opts={})=>{
  const u=new URL(raw),method=opts.method||"GET";
  if(u.hostname==="oauth2.googleapis.com"){
   if(stub.tokenError)return Response.json({error:stub.tokenError},{status:400});
   if(stub.tokenStatus)return new Response(null,{status:stub.tokenStatus});
   return Response.json({access_token:new URLSearchParams(opts.body).get("refresh_token"),expires_in:3600,
    ...(stub.scopeMissing?{}:{scope:stub.scope??"https://www.googleapis.com/auth/drive.file"})});
  }
  assert.equal(u.hostname,"www.googleapis.com");
  if(u.pathname==="/drive/v3/about"){
   if(stub.aboutStatus)return new Response(null,{status:stub.aboutStatus});
   return Response.json({user:{permissionId:stub.accountOverride??"perm-local-"+opts.headers.authorization.slice(-1)}});
  }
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
   if(id.startsWith("root-local-")){
    assert.equal(id,"root-local-"+opts.headers.authorization.slice(-1));
    if(stub.rootStatus)return new Response(null,{status:stub.rootStatus});
    return Response.json({id,mimeType:"application/vnd.google-apps.folder",trashed:!!stub.trashed,capabilities:{canAddChildren:!stub.readonly}});
   }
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
  if(stub.reply){const r=await stub.reply(u);if(r)return r;}
  if(u.pathname.includes("04071106000137")){
   if(u.pathname.endsWith("/itens"))return Response.json([{numeroItem:1,descricao:"Cadeiras",quantidade:15,valorUnitarioEstimado:99.25}]);
   if(u.pathname.endsWith("/itens/quantidade"))return Response.json(1);
   if(!/\/arquivos\/\d+$/.test(u.pathname))return simulate(uf)(u);
  }
  if(/\/arquivos\/\d+$/.test(u.pathname)){
   const n=Number(u.pathname.split("/").at(-1));downloaded.push(n);
   const pdf=("%PDF-1.7\nAnexo "+n+" rev "+stub.revision).padEnd((stub.size||80)-6," ")+"\n%%EOF";
   return new Response(pdf,{headers:{"content-type":stub.mime||"application/pdf"}});
  }
 };
 const keys=async()=>Response.json({keys:[key]});
 const handler=createPilot({send,keys});
 const url=origin+"/api/v1/piloto/edital?client="+client+"&pncpId="+encodeURIComponent(uf);
 const tokens={a:token({sub:sample.subject}),b:token({sub:guest}),c:token({sub:"33333333-3333-4333-8333-333333333333"})};
 async function call(x,data,from=origin,clientId=client){
  const headers={"cf-access-jwt-assertion":tokens[x],"content-type":"application/json","x-licita-action":"confirm",origin:from};
  const r=await handler(new Request(url.replace(client,clientId),{headers,method:data?"POST":"GET",body:JSON.stringify(data)}),env);
  if(!r.ok)return {error:r.status,info:await r.text()};
  if(data)return r.json();
  const text=await r.text();
  new Function(text.split(/<script nonce="[^"]+">/)[1].split("</script>")[0]);
  assert.match(text,/UFAC simulada/);
  assert.match(text,/Suspensa/);
  assert.match(text,/Arquivos do PNCP \(8\)/);
  assert.ok(text.includes("Pasta "+x));
  assert.ok(!text.includes("refresh"+x));
  return JSON.parse(/const box=(\{.*?\}),known/.exec(text)[1]);
 }
 const f4=createF4Handler({fetchKeys:keys}),f8=createF8Handler({fetchKeys:keys});
 const site=(x,path)=> (path.includes("/files")?f8:f4)(
  new Request(origin+"/api/v1/companies/"+path,{headers:{"cf-access-jwt-assertion":tokens[x]}}),env);
 const open=(suffix="",data)=>handler(new Request(suffix?url.replace(/pncpId=.*/,suffix):url,
  {headers:{"cf-access-jwt-assertion":tokens.a,origin,"content-type":"application/json","x-licita-action":"confirm"},method:data?"POST":"GET",body:data?JSON.stringify(data):undefined}),env);
 return {env,sql,call,folders,files,stub,site,open,handler,tokens,origin,f4,f8,driveFetch,keys,stubSend:send};
}
const uf="04071106000137-1-000073/2026";
function simulate(id,n=8){
 const p=parsePncpId(id);
 return u=>u.pathname.endsWith("/arquivos")?Response.json(Array.from({length:n},(_,i)=>({
  sequencialDocumento:i+1,titulo:i===0?"88/2026.pdf":"Arquivo "+(i+1),
  url:u.href+"/"+(i+1),statusAtivo:true
 }))):Response.json({numeroControlePNCP:id,anoCompra:p.ano,sequencialCompra:p.sequencial,
  orgaoEntidade:{cnpj:p.cnpj,razaoSocial:"UFAC simulada"},unidadeOrgao:{codigoUnidade:"154044"},objetoCompra:"Cadeiras",situacaoCompraNome:"Suspensa",numeroCompra:"72"});
}
test("Piloto · mesma UFAC em duas empresas, raízes próprias, 8 PDFs, repetição e revogação",async t=>{
 const {call,sql,folders,files,site}=await fixture(t);
 for(const x of ["a","b","a"]){
  const box=await call(x);
  assert.ok(box.iv,JSON.stringify(box));
  const selection=[1,2,3,4,5,6,7,8];
  const record=await call(x,{action:"confirm",box,selection});
  assert.ok(record.estado,JSON.stringify(record));
  for(const n of selection){
   const r=await call(x,{action:"upload",box:record.box,n});
   assert.ok(["IMPORTADO","JA_IMPORTADO"].includes(r.estado),JSON.stringify(r));
   assert.deepEqual(folders.get(r.folder).parents,["root-local-"+x]);
   assert.equal(folders.get(r.folder).name,"Licitação 72-2026 · UFAC simulada");
  }
  const lid=sql.prepare("SELECT id FROM licitacoes WHERE empresa_id=?").get(x).id;
  const detail=await (await site(x,x+"/licitacoes/"+lid)).json();
  assert.equal(detail.item.numero,"72");
  assert.equal(detail.items[0].quantidade_prevista_mil,15000);
  assert.equal(detail.documents.length,8);
  assert.ok(detail.documents.every(d=>d.papel==="ANEXO_PNCP"&&d.estado_integridade==="VERIFICADO"));
  const docs=await (await site(x,x+"/files?type=ANEXO_PNCP")).json();
  assert.deepEqual(docs.items.map(d=>d.id).sort(),detail.documents.map(d=>d.documento_id).sort());
  const other=x==="a"?"b":"a";
  assert.equal((await site(other,x+"/licitacoes/"+lid)).ok,false);
  assert.equal((await site(other,x+"/files/"+docs.items[0].id)).ok,false);
  assert.equal((await call(x,{action:"finish",box:record.box})).revoked,true);
  assert.equal((await call(x,{action:"upload",box:record.box,n:1})).error,401);
 }
 assert.equal(folders.size,2);
 assert.equal(files.size,16);
 for(const f of files.values())assert.equal(folders.get(f.parents[0]).appProperties.licita_company,f.appProperties.licita_company);
 for(const [table,n] of [["licitacoes",2],["licitacao_itens",2],["documento_vinculos",16],["documentos",16]]){
  assert.equal(sql.prepare("SELECT count(*) n FROM "+table).get().n,n);
 }
 assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
});
test("Piloto · bloqueia terceiro, troca de usuário, CSRF, seleção alheia, troca de pasta e desligamento",async t=>{
 const {call,sql,env,files}=await fixture(t);
 assert.equal((await call("c")).error,403);
 assert.equal((await call("a",undefined,undefined,"pjbdiomghcbjofgkhgkelakeibnmnbjp")).error,403);
 const input={action:"confirm",box:await call("a"),selection:[1]};
 assert.equal((await call("b",input)).error,409);
 assert.equal((await call("a",input,"https://pncp.gov.br")).error,403);
 assert.equal((await call("a",{...input,selection:[9]})).error,400);
 const r=await call("a",input);
 assert.ok(r.box,JSON.stringify(r));
 assert.equal((await call("a",input)).error,401);
 assert.equal((await call("a",{action:"upload",box:r.box,n:2})).error,403);
 sql.exec("UPDATE f8_drive_conexoes SET pasta_id='outra-pasta', versao=versao+1 WHERE empresa_id='a'");
 assert.equal((await call("a",{action:"upload",box:r.box,n:1})).error,403);
 assert.equal(files.size,0);
 delete env.LICITA_PILOT_ENABLED;
 assert.equal((await call("b")).error,404);
});
test("Piloto · falha após gravar no Drive, reconcilia o ID reservado sem outro upload",async t=>{
 const {call,files,stub}=await fixture(t);
 const {box}=await call("a",{action:"confirm",box:await call("a"),selection:[1]});
 stub.failUpload=true;
 const r=await call("a",{action:"upload",box,n:1});
 assert.equal(r.error,409);
 assert.equal(files.size,1);
 stub.failUpload=false;
 assert.equal((await call("a",{action:"recover",box,n:1})).estado,"RECUPERADO");
 assert.equal(files.size,1);
});
test("Piloto · arquivos indisponíveis não viram lista vazia e o erro da fonte não vira item",async t=>{
 const {open,call,stub,sql}=await fixture(t);
 stub.reply=u=>u.pathname.endsWith("/arquivos")?Response.json({erro:"offline"}):null;
 const unavailable=await (await open()).text();
 assert.match(unavailable,/Não foi possível confirmar a lista/);
 assert.doesNotMatch(unavailable,/Arquivos do PNCP \(0\)/);
 stub.reply=u=>u.pathname.endsWith("/arquivos")?new Response(null,{status:204}):null;
 assert.match(await (await open()).text(),/Arquivos do PNCP \(0\)/);
 stub.reply=u=>u.pathname.endsWith("/itens")?Response.json([{descricao:"Sem número oficial"}]):null;
 const r=await call("a",{action:"confirm",box:await call("a"),selection:[]});
 assert.equal(JSON.parse(r.info).error,"incomplete_items");
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM licitacoes").get().n,0);
});
test("Piloto · alteração de dados ou catálogo exige nova prévia antes da escrita",async t=>{
 const {call,stub,sql,files}=await fixture(t);
 const box=await call("a");
 stub.reply=u=>u.pathname.endsWith("/itens")?Response.json([{numeroItem:1,descricao:"Dados novos"}]):null;
 const r=await call("a",{action:"confirm",box,selection:[1]});
 assert.equal(JSON.parse(r.info).error,"preview_changed");
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM licitacoes").get().n,0);
 stub.reply=null;
 const grant=await call("a",{action:"confirm",box:await call("a"),selection:[1]});
 stub.reply=async u=>{
  if(!u.pathname.endsWith("/arquivos"))return;
  const list=await simulate(uf)(u).json();
  list[0].titulo="RETIFICADO.pdf";
  return Response.json(list);
 };
 const upload=await call("a",{action:"upload",box:grant.box,n:1});
 assert.equal(JSON.parse(upload.info).error,"document_selection_stale");
 assert.deepEqual(stub.downloaded,[]);
 assert.equal(files.size,0);
});
test("0.9.0 · anexo alterado depois da conferência bloqueia só ele, os demais seguem",async t=>{
 const {call,stub,files}=await fixture(t);
 const grant=await call("a",{action:"confirm",box:await call("a"),selection:[1,2]});
 stub.reply=async u=>{
  if(!u.pathname.endsWith("/arquivos"))return;
  const list=await simulate(uf)(u).json();
  list[0].titulo="RETIFICADO.pdf";list[7].titulo="Outro, não selecionado.pdf";
  return Response.json(list);
 };
 assert.equal(JSON.parse((await call("a",{action:"upload",box:grant.box,n:1})).info).error,"document_selection_stale");
 assert.equal((await call("a",{action:"upload",box:grant.box,n:2})).estado,"IMPORTADO");
 assert.deepEqual(stub.downloaded,[2]);assert.equal(files.size,1);
});
test("Piloto · pasta sem escrita bloqueia criação com anexos, ficha sem PDF não usa Drive",async t=>{
 const {call,stub,sql}=await fixture(t);
 stub.readonly=true;
 const r=await call("a",{action:"confirm",box:await call("a"),selection:[1]});
 assert.equal(JSON.parse(r.info).error,"drive_root_unavailable");
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM licitacoes").get().n,0);
 stub.calls.length=0;
 const result=await call("a",{action:"confirm",box:await call("a"),selection:[]});
 assert.equal(result.estado,"CADASTRADA");
 assert.equal(result.box,null);
 assert.equal(stub.calls.some(([h])=>h.endsWith("googleapis.com")),false);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM extensao_credenciais WHERE revogado IS NULL").get().n,0);
});
test("Piloto · Compras confirma a correspondência com o PNCP e recusa ambiguidade",async t=>{
 const {open,stub}=await fixture(t);
 const id="15404405000722026";
 const row={idCompra:id,contratacaoExcluida:false,unidadeOrgaoCodigoUnidade:"154044",codigoModalidade:5,numeroCompra:"00072",
  numeroControlePNCP:uf,orgaoEntidadeCnpj:"04071106000137",anoCompraPncp:2026,sequencialCompraPncp:73};
 stub.reply=u=>u.hostname==="dadosabertos.compras.gov.br"?Response.json({resultado:[row],totalRegistros:1,totalPaginas:1,paginasRestantes:0}):null;
 const r=await open("compraId="+id);
 assert.equal(r.status,303);
 const target=new URL(r.headers.get("location"));
 assert.equal(target.searchParams.get("pncpId"),uf);
 assert.equal(target.origin,"https://licita.lunaris.dev.br");
 row.sequencialCompraPncp=72;
 assert.equal((await open("compraId="+id)).status,409);
});
test("Piloto · outro órgão, itens paginados e seleção parcial sem levar arquivos extras",async t=>{
 const {stub,open,sql,site,env}=await fixture(t);
 const ref="12345678000195-1-000099/2026",suffix="pncpId="+encodeURIComponent(ref);
 stub.reply=async u=>{
  assert.ok(u.pathname.includes("/12345678000195/compras/2026/99"));
  if(u.pathname.endsWith("/itens/quantidade"))return Response.json(51);
  if(u.pathname.endsWith("/itens")){
   const page=Number(u.searchParams.get("pagina"));
   return Response.json(Array.from({length:page===1?50:1},(_,i)=>({numeroItem:i+1+50*(page-1),descricao:"Material",quantidade:2})));
  }
  if(/\/arquivos\/\d+$/.test(u.pathname))return;
  if(u.pathname.endsWith("/arquivos"))return simulate(ref,3)(u);
  const detail=await simulate(ref)(u).json();
  detail.orgaoEntidade.razaoSocial="Outro órgão";
  detail.numeroCompra="321";
  return Response.json(detail);
 };
 const html=await (await open(suffix)).text();
 assert.match(html,/Outro órgão/);
 assert.match(html,/51 itens/);
 const box=JSON.parse(/const box=(\{.*?\}),known/.exec(html)[1]);
 const result=await open(suffix,{action:"confirm",box,selection:[3]});
 assert.equal(result.status,200);
 const record=await result.json();
 assert.equal(record.estado,"CADASTRADA");
 const send=await open(suffix,{action:"upload",box:record.box,n:3});
 assert.equal((await send.json()).estado,"IMPORTADO");
 assert.deepEqual(stub.downloaded,[3]);
 const lid=sql.prepare("SELECT id FROM licitacoes WHERE numero='321'").get().id;
 const detail=await (await site("a","a/licitacoes/"+lid)).json();
 assert.equal(detail.items.length,51);
 sql.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('ub','a','ADMIN')").run();
 const block=sql.prepare("INSERT INTO r7_acl_bloqueios(id,empresa_id,usuario_id,tipo_entidade,entidade_id,acao,motivo,ator_id,operacao_id) VALUES(?,'a','ua',?,?,'READ','Teste de visibilidade','ub',?)");
 const ops=sql.prepare("SELECT id FROM operacoes WHERE empresa_id='a'").all();
 sql.exec("SAVEPOINT item_acl");
 block.run(crypto.randomUUID(),"LICITACAO_ITEM",detail.items.at(-1).id,ops[0].id);
 assert.equal((await site("a","a/licitacoes/"+lid)).status,404);
 sql.exec("ROLLBACK TO item_acl; RELEASE item_acl");
 block.run(crypto.randomUUID(),"DOCUMENTO",detail.documents[0].documento_id,ops[1].id);
 assert.equal((await site("a","a/licitacoes/"+lid)).status,404);
 assert.equal(detail.documents.length,1);
 assert.equal((await open(suffix,{action:"finish",box:record.box})).status,200);
 env.LICITA_PILOT_CLIENTS+=",pjbdiomghcbjofgkhgkelakeibnmnbjp";
 assert.equal((await open(suffix)).status,403);
});

import {createClient} from "../../../extension/prospect/client.mjs";
import {storeClient} from "../../../web/ui/worker/pilot-client.mjs";

function browserFor(f,user){
 const {env,handler,origin,tokens}=f;
 const from="chrome-extension://"+storeClient;
 const jwt={"cf-access-jwt-assertion":tokens[user]};
 const capture={};
 const browser={runtime:{id:storeClient},identity:{
  getRedirectURL:()=>"https://"+storeClient+".chromiumapp.org/",
  async launchWebAuthFlow({url,interactive}){
   assert.equal(interactive,true);
   const form=await handler(new Request(url,{headers:jwt}),env);
   assert.equal(form.status,200);
   assert.ok(form.headers.get("content-security-policy").includes(browser.identity.getRedirectURL()));
   assert.equal(form.headers.get("referrer-policy"),"strict-origin");
   const markup=await form.text();
   assert.ok(markup.includes("Empresa "+user)&&markup.includes("Pasta "+user));
   const fields=Array.from(markup.matchAll(/name="(state|ticket|challenge)" value="([^"]+)"/g),m=>m.slice(1));
   const submit=new URL("?client="+storeClient,url);
   for(const foreign of ["null","https://pncp.gov.br"]){
    const refused=await handler(new Request(submit,{method:"POST",headers:{...jwt,origin:foreign},body:new URLSearchParams(fields)}),env);
    assert.equal(refused.status,403);
   }
   const grant=await handler(new Request(submit,{method:"POST",headers:{...jwt,origin},body:new URLSearchParams(fields)}),env);
   assert.equal(grant.status,303);
   return grant.headers.get("location");
  }
 }};
 const send=(url,options,source=from)=>{
  assert.equal(new URL(url).origin,origin);
  assert.equal(options.credentials,"include");assert.equal(options.redirect,"error");
  capture.last={url,options};
  return handler(new Request(url,{...options,headers:{...jwt,...options.headers,origin:source}}),env);
 };
 return {browser,capture,send,api:createClient(browser,send)};
}
test("R165A · painel, duas empresas, 8 anexos na prévia, seleção, F4/F8 e revogação",async t=>{
 const f=await fixture(t);
 f.env.LICITA_PILOT_PANEL="prospect_v1";
 for(const user of ["a","b"]){
  const {api,send,capture}=browserFor(f,user);
  const info=await api.connect(),account=api.account(info.session);
  assert.equal(info.company,"Empresa "+user);
  assert.equal(info.folder,"Pasta "+user);
  assert.equal(JSON.stringify(info).includes("access_token"),false);
  const {url,options}=capture.last;
  // The replayed login answers inside the envelope. Without it (0.8.x), the status is the HTTP one.
  const replay=await send(url,options);
  assert.equal(replay.headers.get("x-licita-stream"),"1");
  assert.equal(JSON.parse(await replay.text()).status,401);
  const {"x-licita-stream":_,...plain}=options.headers;
  assert.equal((await send(url,{...options,headers:plain})).status,401);
  assert.equal((await account.state()).email,info.email);
  const p=await account.preview({pncpId:uf});
  assert.equal(p.documents.length,8);assert.equal(p.current,false);
  assert.equal(f.sql.prepare("SELECT count(*) n FROM licitacoes WHERE empresa_id=?").get(user).n,0);
  const events=[];
  f.stub.failUpload=user==="a";
  const result=await account.save(p,[1,8],e=>events.push(e));
  assert.deepEqual(result,{verified:2,total:2});
  assert.ok(events.some(e=>e.state===(user==="a"?"RECUPERADO":"IMPORTADO")));
  for(const e of events.filter(e=>e.folder))assert.deepEqual(f.folders.get(e.folder).parents,["root-local-"+user]);
  const row=f.sql.prepare("SELECT * FROM licitacoes WHERE empresa_id=?").get(user);
  assert.equal(row.decisao_participacao,"PENDENTE");
  assert.equal(row.situacao_participacao,"EM_ANALISE");
  const detail=await (await f.site(user,user+"/licitacoes/"+row.id)).json();
  assert.equal(detail.documents.length,2);
  assert.equal(detail.items.length,p.items);
  const again=await account.preview({pncpId:uf});
  assert.equal(again.current,true);
  f.stub.failUpload=false;
  await account.save(again,[1],event=>events.push(event));
  assert.equal(events.at(-1).state,"JA_IMPORTADO");
  assert.equal((await account.disconnect()).revoked,true);
  await assert.rejects(account.state(),{status:401});
 }
 assert.equal(f.files.size,4);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM extensao_credenciais WHERE revogado IS NULL").get().n,0);
});
test("R165A · bloqueios por chave de ativação, origem, pessoa, sessão, consentimento e troca de pasta",async t=>{
 const f=await fixture(t),a=browserFor(f,"a"),b=browserFor(f,"b");
 const url=f.origin+"/api/v1/piloto/painel?client="+storeClient;
 assert.equal((await f.handler(new Request(url),f.env)).status,404);
 f.env.LICITA_PILOT_PANEL="prospect_v1";
 const {session}=await a.api.connect();
 const {options}=a.capture.last;
 assert.equal((await a.send(url,options,"https://pncp.gov.br")).status,403);
 await assert.rejects(b.api.account(session).state(),{status:401});
 const first=a.api.account(session),second=a.api.account((await a.api.connect()).session);
 const p=await first.preview({pncpId:uf});
 await assert.rejects(second.save(p,[],()=>{}),{status:409});
 assert.equal((await f.call("a",{action:"confirm",box:p.box,selection:[]})).error,409);
 await assert.rejects(first.preview({pncpId:uf,companyId:"b"}),{status:400});
 await assert.rejects(first.save(p,[9],()=>{}),{code:"selection"});
 f.sql.exec("UPDATE f8_drive_conexoes SET versao=versao+1 WHERE empresa_id='a'");
 await assert.rejects(first.save(p,[],()=>{}),{status:401});
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM licitacoes").get().n,0);
});
test("R165A · Compras abre o PNCP correspondente no painel, cadastro sem PDF",async t=>{
 const f=await fixture(t);
 f.env.LICITA_PILOT_PANEL="prospect_v1";
 const {api}=browserFor(f,"a"),account=api.account((await api.connect()).session);
 const compraId="15404405000722026";
 const row={idCompra:compraId,contratacaoExcluida:false,unidadeOrgaoCodigoUnidade:"154044",codigoModalidade:5,numeroCompra:"00072",
  numeroControlePNCP:uf,orgaoEntidadeCnpj:"04071106000137",anoCompraPncp:2026,sequencialCompraPncp:73};
 f.stub.reply=u=>u.hostname==="dadosabertos.compras.gov.br"?Response.json({resultado:[row],totalRegistros:1,totalPaginas:1,paginasRestantes:0}):null;
 const p=await account.preview({compraId});
 assert.equal(p.pncpId,uf);
 assert.deepEqual(await account.save(p,[],()=>{}),{verified:0,total:0});
 assert.equal(f.files.size,0);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM licitacoes").get().n,1);
});
test("R165A · callback alheio ou cancelamento não troca credencial",async t=>{
 const f=await fixture(t),{browser,api,capture}=browserFor(f,"a");
 browser.identity.launchWebAuthFlow=async()=>{throw new Error();};
 await assert.rejects(api.connect(),{code:"cancelled"});
 browser.identity.launchWebAuthFlow=async({url})=>"https://example.invalid/?code="+"a".repeat(43)+"&state="+new URL(url).searchParams.get("state");
 await assert.rejects(api.connect(),{code:"callback"});
 assert.equal(capture.last,undefined);
});
test("R165A · encerramento e revogação de login interrompem os envios restantes",async t=>{
 const f=await fixture(t);
 f.env.LICITA_PILOT_PANEL="prospect_v1";
 const {api}=browserFor(f,"a"),account=api.account((await api.connect()).session);
 const preview=await account.preview({pncpId:uf});
 let revoked;
 const report=e=>{if(e.state==="CADASTRADA")revoked=account.disconnect();};
 await assert.rejects(account.save(preview,[1,2],report),{status:401});
 assert.equal((await revoked).revoked,true);
 assert.equal(f.files.size,0);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM licitacoes").get().n,1);
});
test("R165A · arquivo incompatível mantém resultado parcial e falha de rede não repete upload",async()=>{
 const calls=[],events=[];
 const mock=async(url,opt)=>{
  const {action,n}=JSON.parse(opt.body);
  calls.push(action);
  if(action==="confirm")return Response.json({estado:"CADASTRADA",box:{}});
  if(n===1)return Response.json({error:"unavailable"},{status:415});
  if(n===3)throw new Error();
  return Response.json({estado:"IMPORTADO"});
 };
 const a=createClient({runtime:{id:storeClient}},mock).account({});
 const p={pncpId:uf,box:{},documents:[1,2,3].map(n=>({n,enabled:true}))};
 assert.deepEqual(await a.save(p,[1,2],v=>events.push(v)),{verified:1,total:2});
 assert.ok(events.some(e=>e.state==="INCOMPATIBLE"));
 await assert.rejects(a.save(p,[3],()=>{}),{code:"network"});
 assert.deepEqual(calls,["confirm","upload","upload","finish","confirm","upload","finish"]);
});

import {createQueue,jobsOf} from "../../../extension/prospect/queue.mjs";

function memory(){
 const data={};
 return {
  async get(key){return structuredClone(key?{[key]:data[key]}:data);},
  async set(values){Object.assign(data,structuredClone(values));},
  async remove(key){delete data[key];}
 };
}
function device(){
 let alarm;
 return {storage:{local:memory(),session:memory()},alarms:{
  async get(){return alarm;},async create(name){alarm=name;},async clear(){alarm=null;}
 }};
}
test("R165BC · da fila à central, precificação, arquivo reversível e segregação por empresa",async t=>{
 const f=await fixture(t);
 f.env.LICITA_PILOT_PANEL="prospect_v1";
 const {api}=browserFor(f,"a"),{session,scope}=await api.connect();
 const browser=device(),sessionKey="account:3";
 await browser.storage.session.set({[sessionKey]:session});
 const q=createQueue(browser,api);
 const {box}=await api.account(session).preview({pncpId:uf});
 const input={pncpId:uf,sessionKey,scope,box,selection:[1,7,8]};
 assert.ok((await q.enqueue(input)).id);
 assert.equal((await q.enqueue(input)).error,"duplicate");
 await Promise.all([q.wake(),q.wake()]);
 const saved=await browser.storage.local.get(null),[job]=jobsOf(saved);
 assert.equal(job.stage,"done",JSON.stringify(job));
 assert.equal(job.results.length,3);
 assert.doesNotMatch(JSON.stringify(saved),/ciphertext|@|token|folder|box|verifier/i);
 const list=async (state="inbox")=>(await f.site("a","a/licitacoes?state="+state)).json();
 const [{id,versao}]=(await list()).items;
 const path="a/licitacoes/"+id;
 const post=(suffix,body,x="a")=>f.f4(new Request(f.origin+"/api/v1/companies/"+path+suffix,{
  method:"POST",headers:{"cf-access-jwt-assertion":f.tokens[x],origin:f.origin,"content-type":"application/json"},
  body:JSON.stringify(body)}),f.env);
 const detail=await (await f.site("a",path)).json();
 assert.equal(detail.documents.length,3);
 const download="a/files/"+detail.documents[0].documento_id+"/content";
 const originalFetch=globalThis.fetch;
 try{
  globalThis.fetch=f.driveFetch;
  const pdf=await f.site("a",download);
  assert.equal(pdf.status,200);
  assert.match(pdf.headers.get("content-disposition"),/attachment.*pdf/);
  assert.match(await pdf.text(),/^%PDF/);
  assert.equal((await f.site("b",download)).ok,false);
  f.stub.mode="tampered";
  assert.equal((await f.site("a",download)).ok,false);
  f.stub.mode=null;
 }finally{globalThis.fetch=originalFetch;}
 const price="/items/"+detail.items[0].id+"/pricing";
 const r=await post(price,{intentId:crypto.randomUUID(),descricao:"Cadeiras",fornecedorTexto:"Fornecedor",
  referenciaTexto:"Teste",quantityMil:15000,costUnitCent:5000,extraCostCent:0,purchaseTaxCent:0,
  taxBps:0,otherFeeBps:0,targetMarginBps:1000,saleUnitCent:null});
 assert.ok(r.ok,await r.clone().text());
 assert.ok((await r.json()).cotacaoId);
 const body={intentId:crypto.randomUUID(),expectedVersion:versao,action:"archive"};
 assert.equal((await post("/triage",body,"b")).ok,false);
 const result=await post("/triage",body);
 assert.ok(result.ok,await result.clone().text());
 assert.equal((await (await post("/triage",body)).json()).replayed,true);
 assert.equal((await list()).items.length,0);
 assert.equal((await list("archived")).items[0].id,id);
 assert.equal((await post("/triage",{...body,intentId:crypto.randomUUID(),action:"restore"})).status,409);
 assert.equal((await post("/triage",{intentId:crypto.randomUUID(),expectedVersion:versao+1,action:"restore"})).ok,true);
 assert.equal((await list()).items[0].id,id);
 assert.equal((await (await f.site("a",path+price)).json()).items.length,1);
 assert.equal((await (await f.site("a",path)).json()).documents.length,3);
 assert.equal(f.files.size,3);
});
test("R165B · troca de sessão, reinício do navegador e lote parcial permanecem isolados",async()=>{
 const b=device(),scope="a".repeat(64),token={iv:"one",ciphertext:"one"};
 const sessionKey="account:9",msg={scope,sessionKey,box:{iv:"test"},selection:[1,2],pncpId:uf};
 const calls=[];
 const api={account:()=>({
  async state(){return {scope};},
  async confirm(){calls.push("confirm");return {estado:"CADASTRADA",box:{iv:"files"}};},
  async upload(ref,box,n){calls.push(n);if(n===1)throw {status:415};return {estado:"IMPORTADO"};},
  async finish(){calls.push("finish");}
 })};
 const q=createQueue(b,api);
 await b.storage.session.set({[sessionKey]:token});
 await q.enqueue(msg);
 await b.storage.session.set({[sessionKey]:{iv:"other",ciphertext:"other"}});
 await q.wake();
 await q.enqueue(msg);
 b.storage.session=memory();
 await createQueue(b,api).wake();
 assert.deepEqual(calls,[]);
 await b.storage.session.set({[sessionKey]:token});
 const next=createQueue(b,api);
 await next.enqueue(msg);
 await next.wake();
 assert.deepEqual(calls,["confirm",1,2,"finish"]);
 assert.deepEqual(jobsOf(await b.storage.local.get(null)).map(j=>j.stage),["review","review","partial"]);
});
test("R165B · suspensão durante envio retoma sem repetir o cadastro ou o PDF",async()=>{
 let now=1000;
 const b=device(),calls=[],scope="f".repeat(64);
 const api={account:()=>({
  async state(){return {scope};},
  async confirm(){calls.push("confirm");return {estado:"CADASTRADA",box:{iv:"files"}};},
  async upload(ref,box,n,recover){
   calls.push([n,recover]);
   if(n===2&&!recover)throw {code:"network"};
   return {estado:recover?"RECUPERADO":"IMPORTADO"};
  },async finish(){calls.push("finish");}
 })};
 const sessionKey="account:9";
 await b.storage.session.set({[sessionKey]:{iv:"s",ciphertext:"token"}});
 const q=createQueue(b,api,()=>now);
 await q.enqueue({scope,sessionKey,box:{iv:"test"},selection:[1,2,3],pncpId:uf});
 await q.wake();
 assert.deepEqual(calls,["confirm",[1,false],[2,false]]);
 now+=150000;
 await createQueue(b,api,()=>now).wake();
 assert.deepEqual(calls,["confirm",[1,false],[2,false],[2,true],[3,false],"finish"]);
 assert.equal(jobsOf(await b.storage.local.get(null))[0].stage,"done");
});

async function lossy(t,drop,selection,{early=false,wakes=3}={}){
 const f=await fixture(t);
 f.env.LICITA_PILOT_PANEL="prospect_v1";
 const {browser,send}=browserFor(f,"a"),calls=[];
 let now=1000,lost=false;
 const api=createClient(browser,async(url,opt)=>{
  const {action,n}=JSON.parse(opt.body),reply=await send(url,opt);
  if(n)calls.push(action+n);
  if(!lost&&action==="upload"&&n===drop){lost=true;if(!early)await reply.text();throw Error("response lost");}
  return reply;
 });
 const {session,scope}=await api.connect(),b=device(),sessionKey="account:3";
 await b.storage.session.set({[sessionKey]:session});
 return {f,calls,api:api.account(session),async go(){
  const {box}=await api.account(session).preview({pncpId:uf});
  await createQueue(b,api,()=>now).enqueue({pncpId:uf,sessionKey,scope,box,selection});
  for(let i=0;i<wakes;i++){await createQueue(b,api,()=>now).wake();now+=150000;if(early)await new Promise(r=>setTimeout(r,150));}
  return jobsOf(await b.storage.local.get(null)).at(-1);
 }};
}
test("0.8.1 · resposta perdida depois do envio concluído é recuperada e os demais PDFs seguem",async t=>{
 const s=await lossy(t,1,[1,2,3]),job=await s.go();
 assert.equal(job.stage,"done",JSON.stringify(job));
 assert.deepEqual(job.results.map(r=>r.state),["RECUPERADO","IMPORTADO","IMPORTADO"]);
 assert.deepEqual(s.calls,["upload1","recover1","upload2","upload3"]);
 assert.equal(s.f.files.size,3);
 assert.equal(s.f.sql.prepare("SELECT COUNT(*) n FROM documento_versoes").get().n,3);
});
test("0.9.0 · conexão cai com o servidor ainda trabalhando: aguarda e confere, sem duplicar",async t=>{
 const s=await lossy(t,1,[1,2],{early:true,wakes:6}),job=await s.go();
 assert.equal(job.stage,"done",JSON.stringify(job));
 assert.deepEqual(job.results.map(r=>r.n).sort(),[1,2]);
 assert.equal(s.f.files.size,2);
 assert.equal(s.f.sql.prepare("SELECT COUNT(*) n FROM documento_versoes").get().n,2);
});
test("0.8.1 · PDF indisponível no PNCP não interrompe os demais",async t=>{
 const s=await lossy(t,null,[1,2,3]);
 s.f.stub.reply=u=>/\/arquivos\/1$/.test(u.pathname)?new Response(null,{status:404}):null;
 const job=await s.go();
 assert.equal(job.stage,"partial");
 assert.deepEqual(job.results.map(r=>r.reason??r.state),["IMPORTADO","IMPORTADO","document_source_unavailable"]);
 assert.deepEqual(s.calls,["upload1","upload2","upload3","upload1","upload1"]);
 assert.equal(s.f.files.size,2);
});
test("0.8.1 · conferência não confirma envio de outra autorização",async t=>{
 const s=await lossy(t,null,[1]);
 assert.equal((await s.go()).stage,"done");
 const ref={pncpId:uf},p=await s.api.preview(ref),{box}=await s.api.confirm(ref,p.box,[1]);
 await assert.rejects(s.api.upload(ref,box,1,true),{code:"document_reconciliation_required"});
 assert.equal(s.f.files.size,1);
});

if(process.env.LICITA_PANEL_DIR)test("R165 · navegador, portal, painel, worker, D1, Drive, Central e cotação",async t=>{
 const f=await fixture(t);
 f.env.LICITA_PILOT_PANEL="prospect_v1";
 f.stub.mime="application/octet-stream";
 const {exercise}=await import("../../../web/ui/tests/prospect-browser.mjs");
 await exercise(t,f,browserFor(f,"a"),device());
});
test("R165 · dois editais em sequência, 500 itens, paginação e limite sem truncamento",async t=>{
 const f=await fixture(t);
 f.env.LICITA_PILOT_PANEL="prospect_v1";
 const {api}=browserFor(f,"a"),{session,scope}=await api.connect();
 const browser=device(),sessionKey="account:5",q=createQueue(browser,api);
 await browser.storage.session.set({[sessionKey]:session});
 const alt="12345678000195-1-000099/2026";
 let size=500;
 f.stub.reply=async u=>{
  if(!u.pathname.includes("/12345678000195/"))return;
  if(u.pathname.endsWith("/itens/quantidade"))return Response.json(size);
  if(u.pathname.endsWith("/itens")){
   const start=50*(Number(u.searchParams.get("pagina"))-1);
   return Response.json(Array.from({length:Math.min(50,size-start)},(_,i)=>({numeroItem:start+1+i,descricao:"Produto "+(start+i+1),quantidade:1})));
  }
  if(u.pathname.endsWith("/arquivos"))return simulate(alt,2)(u);
  const altData=await simulate(alt)(u).json();
  altData.orgaoEntidade.razaoSocial="Universidade de teste";altData.unidadeOrgao.codigoUnidade="123456";altData.numeroCompra="125";
  return Response.json(altData);
 };
 for(const pncpId of [uf,alt]){
  const preview=await api.account(session).preview({pncpId});
  assert.equal(preview.items,pncpId===uf?1:500);
  assert.ok((await q.enqueue({scope,sessionKey,box:preview.box,pncpId,selection:[]})).id);
 }
 await q.wake();
 assert.deepEqual(jobsOf(await browser.storage.local.get(null)).map(j=>j.stage),["done","done"]);
 const list="a/licitacoes?state=inbox&limit=1";
 const first=await (await f.site("a",list)).json();
 const second=await (await f.site("a",list+"&after="+first.nextCursor)).json();
 assert.notEqual(first.items[0].id,second.items[0].id);
 assert.equal(second.nextCursor,null);
 const lid=f.sql.prepare("SELECT licitacao_id AS id FROM licitacao_referencias_externas WHERE referencia_externa=?").get(alt).id;
 let count=0;
 const prepare=f.env.DB.prepare;
 f.env.DB.prepare=(...args)=>{count++;return prepare(...args);};
 const detail=await (await f.site("a","a/licitacoes/"+lid)).json();
 assert.equal(detail.items.length,500);
 assert.ok(count<30,"Consultas de leitura da ficha: "+count);
 size=501;
 const another=await browserFor(f,"b").api.connect();
 const refused=await api.account(another.session).preview({pncpId:alt}).catch(e=>e);
 assert.equal(refused.status,401);
 const other=browserFor(f,"b").api.account(another.session);
 const oversize=await other.preview({pncpId:alt});
 assert.equal(oversize.issue,"site_item_limit");
 await assert.rejects(other.confirm({pncpId:alt},oversize.box,[]),{status:409});
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM licitacoes WHERE empresa_id='b'").get().n,0);
});

 // Native navigation, real form and real handler. Access identity and transport
 // are synthetic; no network, external redirects or production credentials.
 if(process.env.LICITA_NATIVE_CONSENT==="1")test("R165D · Chromium native form: old policy denied, fixed policy issues and exchanges code",async t=>{
  const {chromium}=await import("../../../web/ui/node_modules/playwright/index.mjs");
  const browser=await chromium.launch({headless:true});
  try{
   for(const legacy of [true,false]){
    const f=await fixture(t);
    f.env.LICITA_PILOT_PANEL="prospect_v1";
    const login=browserFor(f,"a");
    const page=await browser.newPage();
    try{
     let result;
     await page.route("**/*",async route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.origin!==f.origin||u.pathname!=="/api/v1/piloto/conectar")return route.abort();
      const headers={...await req.allHeaders(),"cf-access-jwt-assertion":f.tokens.a};
      const response=await f.handler(new Request(req.url(),{
       method:req.method(),headers,body:req.method()==="POST"?req.postData():undefined
      }),f.env);
      if(req.method()==="GET"){
       const h=Object.fromEntries(response.headers);
       if(legacy)h["referrer-policy"]="no-referrer";
       return route.fulfill({status:response.status,headers:h,body:await response.text()});
      }
      result={origin:headers.origin,status:response.status,location:response.headers.get("location")};
      // Stop at the callback boundary; launchWebAuthFlow itself is not simulated by a native extension.
      return route.fulfill({status:200,contentType:"text/html",body:"<p>POST recorded</p>"});
     });
     login.browser.identity.launchWebAuthFlow=async({url})=>{
      await page.goto(url);
      await page.getByRole("button",{name:"Autorizar extensão"}).click();
      await page.getByText("POST recorded").waitFor();
      if(legacy)throw Error("legacy denied");
      assert.equal(result.origin,f.origin);
      assert.equal(result.status,303);
      assert.ok(result.location.startsWith(login.browser.identity.getRedirectURL()+"?"));
      return result.location;
     };
     if(legacy){
      await assert.rejects(login.api.connect(),{code:"cancelled"});
      assert.ok(result,"native POST must reach the handler");
      assert.equal(result.origin,"null");
      assert.equal(result.status,403);
      assert.equal(result.location,null);
      assert.equal(f.sql.prepare("SELECT count(*) n FROM extensao_autorizacoes").get().n,0);
     }else{
      const info=await login.api.connect();
      assert.equal(info.company,"Empresa a");
      assert.equal((await login.api.account(info.session).state()).company,"Empresa a");
      assert.equal((await login.api.account(info.session).disconnect()).revoked,true);
     }
    }finally{await page.close();}
   }
  }finally{await browser.close();}
 });

test("R165E · escopos incrementais, duas empresas, PDFs e repetição sem duplicatas",async t=>{
 const f=await fixture(t);
 f.env.LICITA_PILOT_PANEL="prospect_v1";
 const file="https://www.googleapis.com/auth/drive.file";
 for(const [user,scope] of [["a","openid "+file+" https://www.googleapis.com/auth/userinfo.email"],
  ["b","https://www.googleapis.com/auth/userinfo.profile "+file+" openid"]]){
  f.stub.scope=scope;
  const {api}=browserFor(f,user);
  const account=api.account((await api.connect()).session);
  const p=await account.preview({pncpId:uf});
  assert.deepEqual(await account.save(p,[1,2],()=>{}),{verified:2,total:2});
  const folder=[...f.folders.values()].find(v=>v.parents[0]==="root-local-"+user);
  assert.ok(folder);
  const repeat=await account.preview({pncpId:uf});
  assert.equal(repeat.current,true);
  const events=[];
  assert.deepEqual(await account.save(repeat,[1],v=>events.push(v)),{verified:1,total:1});
  assert.ok(events.some(v=>v.state==="JA_IMPORTADO"));
  assert.equal((await account.disconnect()).revoked,true);
 }
 assert.equal(f.files.size,4);
 assert.equal(f.folders.size,2);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM licitacoes").get().n,2);
});
test("R165E · diagnóstico restrito antes de qualquer ficha, pasta ou PDF",async t=>{
 const file="https://www.googleapis.com/auth/drive.file";
 const cases=[
  [{scopeMissing:true},"scope_unconfirmed"],[{scope:"openid"},"scope_file_missing"],
  [{scope:file+" https://www.googleapis.com/auth/drive"},"scope_unexpected"],
  [{scope:file+" https://www.googleapis.com/auth/drive.readonly"},"scope_unexpected"],
  [{scope:file+" https://www.googleapis.com/auth/gmail.readonly"},"scope_unexpected"],
  [{tokenError:"invalid_grant"},"oauth_reconnect_required"],[{tokenStatus:503},"token_unavailable"],
  [{aboutStatus:403},"account_denied"],[{accountOverride:"different-account"},"account_mismatch"],
  [{rootStatus:404},"folder_inaccessible"],[{rootStatus:503},"folder_unavailable"],
  [{trashed:true},"folder_metadata_invalid"],[{readonly:true},"folder_not_writable"]
 ];
 for(const [variation,reason] of cases)await t.test(reason,async sub=>{
  const f=await fixture(sub);
  Object.assign(f.stub,variation);
  const r=await f.call("a",{action:"confirm",box:await f.call("a"),selection:[1]});
  assert.equal(r.error,409,reason);
  assert.deepEqual(JSON.parse(r.info),{error:"drive_root_unavailable",reason});
  assert.equal(f.sql.prepare("SELECT count(*) n FROM licitacoes").get().n,0);
  assert.equal(f.files.size,0);assert.equal(f.folders.size,0);
  assert.equal(f.sql.prepare("SELECT count(*) n FROM extensao_credenciais WHERE revogado IS NULL").get().n,0);
 });
});

test("C1A · piloto importa binário octet-stream e mantém erro definitivo por arquivo",async t=>{
 const f=await fixture(t);
 f.stub.mime="application/octet-stream";
 const grant=await f.call("a",{action:"confirm",box:await f.call("a"),selection:[1,2]});
 assert.equal((await f.call("a",{action:"upload",box:grant.box,n:1})).estado,"IMPORTADO");
 const before=f.files.size;
 f.stub.reply=u=>u.pathname.endsWith("/arquivos/2")?new Response("MZ executável",{headers:{"content-type":"application/octet-stream"}}):null;
 const denied=await f.call("a",{action:"upload",box:grant.box,n:2});
 assert.equal(denied.error,415);assert.equal(JSON.parse(denied.info).error,"document_format_not_supported");
 assert.equal(f.files.size,before);
});

test("C1A-R1 · PDF, formato recusado, PDF: fila preserva os dois documentos",async t=>{
 const f=await fixture(t);f.env.LICITA_PILOT_PANEL="prospect_v1";f.stub.mime="application/octet-stream";
 f.stub.reply=u=>u.pathname.endsWith("/arquivos/2")?new Response("MZ executável",{headers:{"content-type":"application/octet-stream"}}):null;
 const {api}=browserFor(f,"a"),{session,scope}=await api.connect(),browser=device(),sessionKey="account:5",q=createQueue(browser,api);
 await browser.storage.session.set({[sessionKey]:session});
 const p=await api.account(session).preview({pncpId:uf});
 await q.enqueue({scope,pncpId:uf,box:p.box,selection:[1,2,3],sessionKey,label:"Teste"});
 await q.wake();
 const [job]=jobsOf(await browser.storage.local.get(null));
 assert.equal(job.stage,"partial");assert.deepEqual(job.results,[{n:1,state:"IMPORTADO"},{n:2,state:"INCOMPATIBLE",reason:"document_format_not_supported"},{n:3,state:"IMPORTADO"}]);
 assert.equal(f.files.size,2);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM pncp_document_jobs").get().n,2);
});

const missing=()=>new Response(null,{status:404});
const isDetail=u=>/^\/api\/consulta\/v1\/orgaos\/\d+\/compras\/\d+\/\d+$/.test(u.pathname);
const found={numero_controle_pncp:uf,orgao_cnpj:"04071106000137",orgao_nome:"UFAC simulada",ano:"2026",numero_sequencial:"73",numero:"72",
 unidade_codigo:"154044",unidade_nome:"Compras",uf:"AC",description:"Cadeiras",situacao_nome:"Suspensa",modalidade_licitacao_nome:"Pregão - Eletrônico"};
const listed=async extra=>({...await simulate(uf)({pathname:"/x"}).json(),modalidadeNome:"Pregão - Eletrônico",...extra});
const imported=(f,x="a")=>f.sql.prepare("SELECT l.*,c.payload_bruto_json raw,c.fonte_url source FROM licitacoes l JOIN licitacao_referencias_externas r ON r.licitacao_id=l.id JOIN licitacao_capturas_externas c ON c.referencia_id=r.id WHERE l.empresa_id=?").all(x);
async function panelOf(t,user="a"){
 const f=await fixture(t);f.env.LICITA_PILOT_PANEL="prospect_v1";
 const b=browserFor(f,user),info=await b.api.connect();
 return {f,...b,info,account:b.api.account(info.session)};
}
test("0.9.0 · edital recém-publicado: detalhe em 404 é lido na busca do portal",async t=>{
 const {f,account}=await panelOf(t);
 f.stub.reply=u=>isDetail(u)?missing():u.pathname==="/api/search/"?Response.json({items:[{...found,numero_controle_pncp:"04071106000137-1-000074/2026",numero_sequencial:"74"},found],total:2}):null;
 const p=await account.preview({pncpId:uf});
 assert.equal(p.agency,"UFAC simulada");assert.equal(p.object,"Cadeiras");assert.equal(p.documents.length,8);
 assert.deepEqual(await account.save(p,[1],()=>{}),{verified:1,total:1});
 const [row]=imported(f);
 assert.equal(row.numero,"72");assert.equal(JSON.parse(row.raw).numero_controle_pncp,uf);
 assert.equal(new URL(row.source).pathname,"/api/search/");
});
test("0.9.0 · busca ainda vazia: publicação recente do órgão, na última página, com identidade exata",async t=>{
 const {f,account}=await panelOf(t),asked=[];
 f.stub.reply=async u=>{
  if(isDetail(u))return missing();
  if(u.pathname==="/api/search/")return Response.json({items:[],total:0});
  if(u.pathname!=="/api/consulta/v1/contratacoes/publicacao")return;
  const m=u.searchParams.get("codigoModalidadeContratacao"),page=u.searchParams.get("pagina");
  asked.push(m+":"+page);assert.equal(u.searchParams.get("cnpj"),"04071106000137");
  if(m!=="8")return new Response(null,{status:204});
  const other=await listed({numeroControlePNCP:"04071106000137-1-000001/2026",sequencialCompra:1});
  return Response.json({data:page==="3"?[other,await listed()]:[other],totalPaginas:3});
 };
 const p=await account.preview({pncpId:uf});
 assert.deepEqual(asked,["6:1","8:1","8:3"]);
 assert.deepEqual(await account.save(p,[],()=>{}),{verified:0,total:0});
 const [row]=imported(f),raw=JSON.parse(row.raw);
 assert.equal(raw.numeroControlePNCP,uf);assert.equal(raw.data,undefined);
 assert.equal(new URL(row.source).searchParams.get("pagina"),"3");
});
test("0.9.0 · só responde inexistente quando todas as fontes responderam",async t=>{
 const {f,account}=await panelOf(t);
 f.stub.reply=u=>isDetail(u)?missing():u.pathname==="/api/search/"?Response.json({items:[],total:0}):u.pathname.endsWith("/publicacao")?new Response(null,{status:204}):null;
 await assert.rejects(account.preview({pncpId:uf}),{code:"pncp_not_found",status:404});
 f.stub.reply=u=>isDetail(u)?missing():u.pathname==="/api/search/"?new Response("<html>",{headers:{"content-type":"text/html"}}):u.pathname.endsWith("/publicacao")?new Response(null,{status:204}):null;
 await assert.rejects(account.preview({pncpId:uf}),{code:"pncp_unavailable",status:503});
});
test("0.9.0 · Compras: edital novo é achado pela UASG e pela publicação do órgão",async t=>{
 const {f,account}=await panelOf(t),id="15404405000722026";
 const agency={codigoUasg:"154044",cnpjCpfOrgao:"04071106000137",cnpjCpfUasg:"4071106000999"};
 let link="https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-web/public/compras/acompanhamento-compra?compra="+id,rows=[agency];
 f.stub.reply=async u=>{
  if(u.hostname==="dadosabertos.compras.gov.br")return Response.json(u.pathname.includes("modulo-uasg")?{resultado:rows}:{resultado:[],totalRegistros:0,totalPaginas:0,paginasRestantes:0});
  if(!u.pathname.endsWith("/publicacao"))return;
  assert.equal(u.searchParams.get("codigoModalidadeContratacao"),"6");
  return Response.json({data:[await listed({linkSistemaOrigem:link.replace(id,"15404405000712026"),numeroCompra:"71",sequencialCompra:72}),await listed({linkSistemaOrigem:link})],totalPaginas:1});
 };
 assert.equal((await account.preview({compraId:id})).pncpId,uf);
 link=link.replace("cnetmobile.estaleiro.serpro.gov.br","exemplo.invalid");
 await assert.rejects(account.preview({compraId:id}),{code:"unconfirmed"});
 rows=[agency,{...agency}];
 await assert.rejects(account.preview({compraId:id}),{code:"unconfirmed"});
});
test("0.9.0 · ZIP, DOCX e imagem entram com nome legível e voltam íntegros pelo Licita",async t=>{
 const {f,account}=await panelOf(t);
 const body={1:"PK\x03\x04 edital",2:"PK\x03\x04 planilha",3:"\x89PNG\r\n\x1a\nimagem"},titles={1:"Edital: 72/2026 e anexos",2:"Planilha de custos.xlsx",3:"croqui.PDF",4:"programa.exe"};
 f.stub.reply=async u=>{
  const n=/\/arquivos\/(\d)$/.exec(u.pathname)?.[1];
  if(body[n])return new Response(Buffer.from(body[n],"latin1"),{headers:{"content-type":"application/octet-stream"}});
  if(!u.pathname.endsWith("/arquivos"))return;
  const list=await simulate(uf)(u).json();for(const d of list)d.titulo=titles[d.sequencialDocumento]??d.titulo;return Response.json(list);
 };
 const p=await account.preview({pncpId:uf});
 assert.deepEqual(p.documents.slice(0,4).map(d=>[d.enabled,d.reason]),[[true,undefined],[true,undefined],[true,undefined],[false,"format"]]);
 assert.deepEqual(await account.save(p,[1,2,3],()=>{}),{verified:3,total:3});
 assert.deepEqual([...f.files.values()].map(x=>x.name).sort(),["01 - Edital- 72-2026 e anexos.zip","02 - Planilha de custos.xlsx","03 - croqui.png"]);
 const lid=imported(f)[0].id,detail=await (await f.site("a","a/licitacoes/"+lid)).json();
 const saved=globalThis.fetch;
 try{
  globalThis.fetch=f.driveFetch;
  for(const d of detail.documents){
   const r=await f.site("a","a/files/"+d.documento_id+"/content");
   assert.equal(r.status,200);assert.match(r.headers.get("content-disposition"),/^attachment/);
   assert.equal(r.headers.get("x-content-type-options"),"nosniff");
   assert.ok(Object.values(body).includes(Buffer.from(await r.arrayBuffer()).toString("latin1")));
   assert.equal((await f.site("b","a/files/"+d.documento_id+"/content")).ok,false);
  }
 }finally{globalThis.fetch=saved;}
});
function handmade(f,{id="manual-1",numero="72",modalidade="Pregão Eletrônico",uasg=null,cnpj="04.071.106/0001-37"}={}){
 const now=new Date().toISOString(),op="op-"+id;
 f.sql.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,criado_em,origem_dado,conferencia) VALUES(?,'a','CRIAR_LICITACAO',?,'ua','CONCLUIDA',?,'NATIVO','VALIDADO')").run(op,op,now);
 if(!f.sql.prepare("SELECT 1 FROM orgaos WHERE id='org-manual'").get())
  f.sql.prepare("INSERT INTO orgaos(id,empresa_id,nome,nome_normalizado,cnpj,uasg,criado_em,operacao_id,conferencia) VALUES('org-manual','a','UFAC digitada','ufac digitada',?,?,?,?,'VALIDADO')").run(cnpj,uasg,now,op);
 f.sql.prepare("INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,numero_normalizado,ano,modalidade,objeto,decisao_participacao,situacao_participacao,criado_em,operacao_id,conferencia) VALUES(?,'a','org-manual',?,?,2026,?,'Objeto digitado','PARTICIPAR','EM_ANALISE',?,?,'VALIDADO')").run(id,numero,id+numero,modalidade,now,op);
}
test("0.9.0 · licitação digitada antes é ligada ao PNCP, sem segunda ficha nem dado trocado",async t=>{
 const {f,account}=await panelOf(t);
 handmade(f,{numero:"0072/2026"});
 const p=await account.preview({pncpId:uf});
 assert.match(p.link,/0072\/2026.*UFAC digitada/);
 assert.deepEqual(await account.save(p,[1],()=>{}),{verified:1,total:1});
 const rows=f.sql.prepare("SELECT id,objeto,decisao_participacao FROM licitacoes WHERE empresa_id='a'").all();
 assert.deepEqual(rows.map(r=>({...r})),[{id:"manual-1",objeto:"Objeto digitado",decisao_participacao:"PARTICIPAR"}]);
 assert.equal((await account.preview({pncpId:uf})).current,true);
 assert.equal((await (await f.site("a","a/licitacoes/manual-1")).json()).documents.length,1);
});
test("0.9.0 · duas fichas possíveis, outra modalidade ou outra empresa não são ligadas",async t=>{
 const {f,account}=await panelOf(t),reply=async u=>isDetail(u)?Response.json(await listed()):null;
 f.stub.reply=reply;
 handmade(f,{modalidade:"Dispensa"});
 assert.equal((await account.preview({pncpId:uf})).link,null);
 handmade(f,{id:"manual-2",numero:"072",modalidade:"Pregão"});
 assert.ok((await account.preview({pncpId:uf})).link);
 handmade(f,{id:"manual-3",numero:"00072",modalidade:null});
 assert.equal((await account.preview({pncpId:uf})).link,null);
 const other=browserFor(f,"b"),info=await other.api.connect();
 assert.equal((await other.api.account(info.session).preview({pncpId:uf})).link,null);
});
test("0.9.0 · mesmo número em modalidades diferentes e unidade fora do padrão não travam o cadastro",async t=>{
 const {f,account}=await panelOf(t),second="04071106000137-1-000099/2026";
 const detail={[73]:["Pregão - Eletrônico",uf],[99]:["Dispensa",second]};
 f.stub.reply=async u=>{
  if(!isDetail(u))return;
  const [name,id]=detail[u.pathname.split("/").at(-1)];
  return Response.json(await listed({modalidadeNome:name,numeroControlePNCP:id,sequencialCompra:Number(u.pathname.split("/").at(-1)),unidadeOrgao:{codigoUnidade:"01.02/Saúde"}}));
 };
 for(const id of [uf,second])await account.save(await account.preview({pncpId:id}),[],()=>{});
 assert.deepEqual(f.sql.prepare("SELECT numero,modalidade FROM licitacoes WHERE empresa_id='a' ORDER BY modalidade").all().map(r=>({...r})),
  [{numero:"72",modalidade:"Dispensa"},{numero:"72",modalidade:"Pregão - Eletrônico"}]);
 assert.equal(f.sql.prepare("SELECT count(*) n FROM orgaos WHERE empresa_id='a'").get().n,1);
});
test("0.9.0 · envio longo mantém a conexão ativa e termina mesmo se o navegador fechar",async t=>{
 const {f,info,capture}=await panelOf(t);
 const kept=[];let open,hold=new Promise(r=>open=r);
 f.stub.before=async u=>{if(u.pathname.endsWith("/arquivos/1"))await hold;};
 const handler=createPilot({send:(url,opt)=>f.stubSend(url,opt),keys:f.keys,beat:20});
 const account=createClient({runtime:{id:storeClient}},(url,o)=>handler(new Request(url,{...o,headers:{...o.headers,"cf-access-jwt-assertion":f.tokens.a,origin:"chrome-extension://"+storeClient}}),f.env,{waitUntil:p=>kept.push(p)})).account(info.session);
 const p=await account.preview({pncpId:uf}),{box}=await account.confirm({pncpId:uf},p.box,[1]);
 const {url,options}=capture.last,upload={...options,body:JSON.stringify({action:"upload",session:info.session,box,n:1})};
 const target=new URL(url);target.search=new URLSearchParams({client:storeClient,pncpId:uf});
 const reply=await handler(new Request(target,{...upload,headers:{...options.headers,"cf-access-jwt-assertion":f.tokens.a,origin:"chrome-extension://"+storeClient}}),f.env,{waitUntil:p=>kept.push(p)});
 assert.equal(reply.status,200);assert.match(reply.headers.get("cache-control"),/no-transform/);
 const reader=reply.body.getReader();
 for(let i=0;i<4;i++)assert.equal(new TextDecoder().decode((await reader.read()).value),"\n");
 await reader.cancel();open();await Promise.all(kept);
 assert.equal(f.files.size,1);
 assert.equal((await account.upload({pncpId:uf},box,1)).estado,"JA_IMPORTADO");
});
