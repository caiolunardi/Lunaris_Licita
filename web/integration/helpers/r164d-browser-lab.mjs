import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {generateKeyPairSync,sign} from "node:crypto";
import {makeParityMiniflare} from "./r164c1-parity-miniflare.mjs";
import {challenge,randomSecret,sha256} from "../../src/extension/crypto.mjs";
import {candidateMigration} from "./r164b2-candidate-schema.mjs";
import {seal} from "../../ui/worker/f8-drive-service.mjs";
import {authenticateExtension} from "../../src/extension/auth.mjs";
const origin="https://licita.local.test",issuer="https://r163-local.cloudflareaccess.com",aud="local";
let redirect="https://"+"a".repeat(32)+".chromiumapp.org/";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"r163",alg:"RS256",use:"sig"};
const jwtCache=new Map();
const jwt=sub=>{if(jwtCache.has(sub))return jwtCache.get(sub);const t=Math.floor(Date.now()/1000),h=Buffer.from(JSON.stringify({alg:"RS256",kid:jwk.kid})).toString("base64url"),p=Buffer.from(JSON.stringify({iss:issuer,aud:[aud],sub,iat:t-1,exp:t+600})).toString("base64url");const token=h+"."+p+"."+sign("RSA-SHA256",Buffer.from(h+"."+p),privateKey).toString("base64url");jwtCache.set(sub,token);return token;};
let calls=0,mode="ok",revision=1,uploads=0,folderCreates=0,failUpload=false,failFolder=false;
const folders=new Map(),files=new Map(),sessions=new Map(),downloaded=[];
 let generated=0,failBeforeFolder=false,failBeforeUpload=false;const reservedIds=new Set(),createAttempts=[];
const driveFetch=async(raw,opts={})=>{
 const u=new URL(raw),method=opts.method||"GET";
 if(u.hostname==="oauth2.googleapis.com")return Response.json({access_token:"synthetic",expires_in:3600});
 assert.equal(u.hostname,"www.googleapis.com");
 if(u.pathname==="/drive/v3/about")return Response.json({user:{permissionId:"perm-local-a"}});
 if(u.pathname==="/drive/v3/files/generateIds"&&method==="GET"){
  assert.equal(u.searchParams.get("count"),"1");const id="generated-drive-"+(++generated);reservedIds.add(id);return Response.json({ids:[id],space:"drive"});
 }
 if(u.pathname==="/drive/v3/files"&&method==="POST"){
  const data=JSON.parse(opts.body),id=data.id;assert.ok(reservedIds.has(id));createAttempts.push({kind:"folder",id});
  if(failBeforeFolder)throw Error("before folder creation");
  if(folders.has(id)||files.has(id))return new Response("",{status:409});
  folderCreates++;
  folders.set(id,{...data,id,trashed:false,capabilities:{canAddChildren:true}});
  if(failFolder)throw Error("simulated lost response");
  return Response.json(folders.get(id));
 }
 if(u.pathname==="/upload/drive/v3/files"&&method==="POST"){
  const data=JSON.parse(opts.body);assert.ok(reservedIds.has(data.id));createAttempts.push({kind:"file",id:data.id});
  if(failBeforeUpload)throw Error("before upload session");
  if(files.has(data.id)||folders.has(data.id))return new Response("",{status:409});
  const id="upload-"+(sessions.size+1);sessions.set(id,data);
  return new Response(null,{headers:{location:"https://www.googleapis.com/upload/drive/v3/files?upload_id="+id}});
 }
 if(u.pathname==="/upload/drive/v3/files"&&method==="PUT"){
  const meta=sessions.get(u.searchParams.get("upload_id"));assert.ok(meta);
  const bytes=new Uint8Array(await new Response(opts.body).arrayBuffer()),id=meta.id;
  if(files.has(id)||folders.has(id))return new Response("",{status:409});
  uploads++;
  files.set(id,{...meta,id,bytes});
  if(failUpload)throw Error("simulated lost response");
  return Response.json({...meta,id,size:String(bytes.length)});
 }
 if(u.pathname.startsWith("/drive/v3/files/")){
  const id=u.pathname.split("/").at(-1);
  if(folders.has(id))return Response.json(folders.get(id));
  if(files.has(id)){const f=files.get(id);if(u.searchParams.has("fields"))return Response.json({...f,bytes:undefined,trashed:false,size:String(f.bytes.length)});return new Response(f.bytes);}
 }
 return new Response("",{status:404});
};
const ctl="11222333000144-1-000001/2026";
const buy="11320505003142026";
const comprasFetch=async url=>{const u=new URL(url);assert.equal(u.origin,"https://dadosabertos.compras.gov.br");assert.equal(u.searchParams.get("codigo"),buy);return Response.json({resultado:[{idCompra:buy,numeroControlePNCP:ctl,orgaoEntidadeCnpj:"11222333000144",anoCompraPncp:2026,sequencialCompraPncp:1,unidadeOrgaoCodigoUnidade:"113205",codigoModalidade:5,numeroCompra:"00314",contratacaoExcluida:false}],totalRegistros:1,totalPaginas:1,paginasRestantes:0});};
const pncpFetch=async url=>{
 calls++;const u=new URL(url);assert.equal(u.hostname,"pncp.gov.br");
 if(mode==="missing")return Response.json({}, {status:404});
 if(u.pathname.endsWith("/itens/quantidade"))return Response.json(1);
 if(u.pathname.endsWith("/itens"))return Response.json(mode==="large"?Array.from({length:50},(_,i)=>({numeroItem:i+1,descricao:"x".repeat(9000)})):[{numeroItem:1,descricao:"Papel",quantidade:10}]);
 if(u.pathname.endsWith("/arquivos"))return Response.json([1,2,3,4,5].map(n=>({sequencialDocumento:n,titulo:"Anexo "+n,url:"https://pncp.gov.br/pncp-api/v1/orgaos/11222333000144/compras/2026/1/arquivos/"+n})));
 if(/\/arquivos\/\d+$/.test(u.pathname)){const n=Number(u.pathname.split("/").at(-1));downloaded.push(n);return new Response("%PDF-1.7\nAnexo "+n+" revisao "+(n===1?revision:1)+"\n%%EOF",{headers:{"content-type":"application/pdf"}});}
 return Response.json({numeroControlePNCP:mode==="wrong"?"11222333000144-1-000002/2026":ctl,anoCompra:2026,sequencialCompra:1,objetoCompra:"Papel",orgaoEntidade:{cnpj:"11222333000144",razaoSocial:"Teste"},numeroCompra:"314",unidadeOrgao:{ufSigla:"SP",codigoUnidade:"113205"}});
};
let unexpected=0;
async function outbound(req){
 const u=new URL(req.url);
 if(u.hostname===new URL(issuer).hostname&&u.pathname==="/cdn-cgi/access/certs")return Response.json({keys:[jwk]});
 if(u.hostname==="dadosabertos.compras.gov.br")return comprasFetch(u.href);
 if(u.hostname==="pncp.gov.br")return pncpFetch(u.href);
 if(["www.googleapis.com","oauth2.googleapis.com"].includes(u.hostname)){
  try{return await driveFetch(u.href,{method:req.method,body:req.method==="PUT"?req.body:req.method==="POST"?await req.text():undefined});}
  catch{return new Response("Synthetic response lost",{status:503});}
 }
 unexpected++;
 return new Response("Laboratory outbound denied",{status:502});
}

let mf,db,env;
const split=s=>JSON.parse(execFileSync(process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3"),["-c","import sqlite3,json,sys\ns='';a=[]\nfor l in sys.stdin:\n if l.lstrip().startswith('--'):continue\n s+=l\n if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''\nprint(json.dumps(a))"],{input:s,encoding:"utf8",maxBuffer:12e6}));
async function init(){
 env={F1_RUNTIME_ENABLED:"test_local_only",EXTENSION_RUNTIME_ENABLED:"test_local_only",EXTENSION_REDIRECT_URIS:redirect,EXTENSION_CONSENT_SECRET:randomSecret(),ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:aud,APP_ORIGIN:origin,EXTENSION_DOCUMENT_IMPORT_ENABLED:"test_local_only",EXTENSION_COMPRAS_ENABLED:"test_local_only",EXTENSION_NATIVE_FETCH_ENABLED:"workerd_lab_only",GOOGLE_DRIVE_CLIENT_ID:"synthetic",GOOGLE_DRIVE_CLIENT_SECRET:"synthetic",DRIVE_TOKEN_ENCRYPTION_KEY:randomSecret()};
 mf=makeParityMiniflare({modules:true,scriptPath:"web/ui/worker/index.mjs",modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],compatibilityDate:(process.env.LICITA_PARITY_DEPLOY_DATE==="1"?JSON.parse(readFileSync("wrangler.jsonc","utf8")).compatibility_date:"2026-08-06"),cf:false,d1Databases:{DB:"16300000-0000-4000-8000-0000000000c1"},bindings:env,outboundService:outbound});
 db=await mf.getD1Database("DB");
 for(const p of [...readdirSync("migrations").filter(x=>/^00\d\d_.*\.sql$/.test(x)).sort().map(x=>"migrations/"+x),"tests/fixtures/r163b-extension-schema.sql","tests/fixtures/r164b2-pncp-documents.sql"])for(const s of split(candidateMigration(p.split("/").at(-1),readFileSync(p,"utf8"))))await db.prepare(s).run();
 for(const s of ["INSERT INTO empresas(id,nome) VALUES('e1','Teste A'),('e2','Teste B')","INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u1','"+issuer+"','a','a@invalid.test'),('u2','"+issuer+"','b','b@invalid.test')","INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('u1','e1','OPERADOR'),('u2','e2','CONSULTA')"])await db.prepare(s).run();

}
const call=(path,{method="GET",sub,token,form,json,from=origin,host=origin}={})=>mf.dispatchFetch(host+path,{method,headers:{...(sub?{"cf-access-jwt-assertion":jwt(sub)}:{}),...(token?{authorization:"Bearer "+token}:{}),...(method==="POST"?{origin:from}:{}),...(form?{"content-type":"application/x-www-form-urlencoded"}:json?{"content-type":"application/json"}:{})},...(form?{body:new URLSearchParams(form).toString()}:json?{body:JSON.stringify(json)}:{}),redirect:"manual"});
const count=async(table)=>(await db.prepare("SELECT count(*) AS n FROM "+table).first()).n;
const input=async(companyId="e1")=>{const verifier=randomSecret();return {verifier,form:{companyId,redirectUri:redirect,state:randomSecret(),challenge:await challenge(verifier),method:"S256",consent:"yes"}};};
async function prepare(sub,form){const q={...form};delete q.consent;const r=await call("/extensao/autorizar?"+new URLSearchParams(q),{sub});assert.equal(r.status,200,await r.clone().text());const ticket=(await r.text()).match(/name="ticket" value="([^"]+)"/)?.[1];assert.ok(ticket);return {...form,ticket};}
async function issue(sub="a",company="e1"){const x=await input(company);x.form=await prepare(sub,x.form);const r=await call("/extensao/autorizar",{method:"POST",sub,form:x.form});assert.equal(r.status,303,await r.clone().text());const u=new URL(r.headers.get("location"));assert.equal(u.searchParams.get("state"),x.form.state);return {code:u.searchParams.get("code"),code_verifier:x.verifier,redirect_uri:redirect};}
const exchange=json=>call("/api/v1/extension/auth/exchange",{method:"POST",json});

// Only one ephemeral instance per browser process. All upstream fetchers are fake.
export async function createBrowserLab(extensionId){
 redirect="https://"+extensionId+".chromiumapp.org/";
 await init();
 try{
 await db.prepare("INSERT INTO orgaos(id,empresa_id,nome,origem_dado,conferencia) VALUES('org1','e1','Órgão sintético','LEGADO','PENDENTE')").run();
 await db.prepare("INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,origem_dado,conferencia) VALUES('lic1','e1','org1','001','LEGADO','PENDENTE')").run();
 await db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) VALUES('link1','e1','VINCULAR_REFERENCIA_EXTERNA',?,'u1','CONCLUIDA','NATIVO','VALIDADO')").bind("a".repeat(64)).run();
 await db.prepare("INSERT INTO licitacao_referencias_externas(id,empresa_id,provedor,referencia_externa,modo_captura) VALUES('ref1','e1','PNCP',?,'API')").bind(ctl).run();
 await db.prepare("INSERT INTO licitacao_capturas_externas(id,empresa_id,referencia_id,revisao,chave_idempotencia,payload_bruto_json,hash_bruto_sha256) VALUES('cap1','e1','ref1',1,'cap','{}',?)").bind(await sha256("{}")).run();
 await db.prepare("UPDATE licitacao_referencias_externas SET licitacao_id='lic1',vinculada_por_operacao_id='link1' WHERE id='ref1'").run();
 const s=await seal(env,"synthetic-refresh","drive-refresh:e1");
 await db.prepare("INSERT INTO f8_drive_conexoes(empresa_id,refresh_ciphertext,refresh_iv,drive_user_permission_id,pasta_id,pasta_nome,configurado_por) VALUES(?,?,?,?,?,?,?)").bind("e1",s.ciphertext,s.iv,"perm-local-a","root-local-a","Synthetic","u1").run();

 const issued=await exchange(await issue());assert.equal(issued.status,200,await issued.clone().text());const credential=await issued.json();
 return {ctl,buy,db,token:credential.access_token,expires:Date.now()+credential.expires_in*1000,
  dispatch:async(req)=>mf.dispatchFetch(req.url,{method:req.method,headers:Object.fromEntries(req.headers),...(req.body?{body:await req.arrayBuffer()}:{}),redirect:"manual"}),jwt:()=>jwt("a"),
  unexpectedOutbound:()=>unexpected,
  state:()=>({downloaded:[...downloaded],uploads,folderCreates,files:files.size}),
  changeVersion:(delta=1)=>revision+=delta,dispose:()=>mf.dispose()};
 }catch(e){await mf?.dispose();throw e;}
}
