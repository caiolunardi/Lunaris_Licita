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
  if(u.hostname==="oauth2.googleapis.com")return Response.json({access_token:new URLSearchParams(opts.body).get("refresh_token"),expires_in:3600,scope:stub.scope??"https://www.googleapis.com/auth/drive.file"});
  assert.equal(u.hostname,"www.googleapis.com");
  if(u.pathname==="/drive/v3/about")return Response.json({user:{permissionId:"perm-local-"+opts.headers.authorization.slice(-1)}});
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
 return {env,sql,call,folders,files,stub};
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
 const {call,sql,folders,files}=await fixture(t);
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
