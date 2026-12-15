import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {applyMigrations} from "../../tools/f11e/lib/local-d1.mjs";
import {generateKeyPairSync,sign} from "node:crypto";
import {makeParityMiniflare} from "./helpers/r164c1-parity-miniflare.mjs";
import {challenge,randomSecret,sha256} from "../src/extension/crypto.mjs";
import {seal} from "../ui/worker/f8-drive-service.mjs";
import {authenticateExtension} from "../src/extension/auth.mjs";
const origin="https://licita.local.test",issuer="https://r163-local.cloudflareaccess.com",aud="local";
const redirect="https://"+"a".repeat(32)+".chromiumapp.org/";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"r163",alg:"RS256",use:"sig"};
const jwtCache=new Map();
const jwt=(sub,ttl=600)=>{if(jwtCache.has(sub))return jwtCache.get(sub);const t=Math.floor(Date.now()/1000),h=Buffer.from(JSON.stringify({alg:"RS256",kid:jwk.kid})).toString("base64url"),p=Buffer.from(JSON.stringify({iss:issuer,aud:[aud],sub,iat:t-1,exp:t+ttl})).toString("base64url");const token=h+"."+p+"."+sign("RSA-SHA256",Buffer.from(h+"."+p),privateKey).toString("base64url");jwtCache.set(sub,token);return token;};
let calls=0,mode="ok",revision=1,uploads=0,folderCreates=0,failUpload=false,failFolder=false,searchMode="ok";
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
 if(u.pathname==="/drive/v3/files"&&method==="GET"){
  const q=u.searchParams.get("q"),props=[...q.matchAll(/key='([^']+)' and value='([^']+)'/g)],parent=q.match(/'([^']+)' in parents/)?.[1];
  const found=[...folders.values(),...files.values()].filter(f=>f.parents?.includes(parent)&&props.every(([,k,v])=>f.appProperties?.[k]===v));
  return Response.json({incompleteSearch:searchMode==="incomplete",files:searchMode==="missing"?[]:searchMode==="ambiguous"&&found.length?[{id:found[0].id},{id:"duplicate-file"}]:found.map(f=>({id:f.id}))});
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
  if(folders.has(id))return searchMode==="folder-hidden"?new Response("",{status:404}):Response.json(folders.get(id));
  if(files.has(id)){const f=files.get(id);if(u.searchParams.has("fields")){if(searchMode==="missing")return new Response("",{status:404});if(searchMode==="incomplete")return new Response("",{status:503});return Response.json({...f,id:searchMode==="ambiguous"?"wrong-file-id":id,bytes:undefined,trashed:false,size:String(f.bytes.length)});}return new Response(searchMode==="tampered"?new Uint8Array(f.bytes.length):f.bytes);}
 }
 return new Response("",{status:404});
};
const ctl="11222333000144-1-000001/2026";
const pncpFetch=async url=>{
 calls++;const u=new URL(url);assert.equal(u.hostname,"pncp.gov.br");
 if(mode==="missing")return Response.json({}, {status:404});
 if(u.pathname.endsWith("/itens/quantidade"))return Response.json(1);
 if(u.pathname.endsWith("/itens"))return Response.json(mode==="large"?Array.from({length:50},(_,i)=>({numeroItem:i+1,descricao:"x".repeat(9000)})):[{numeroItem:1,descricao:"Papel",quantidade:10}]);
 if(u.pathname.endsWith("/arquivos"))return Response.json([1,2,3,4,5].map(n=>({sequencialDocumento:n,titulo:"Anexo "+n,url:"https://pncp.gov.br/pncp-api/v1/orgaos/11222333000144/compras/2026/1/arquivos/"+n})));
 if(/\/arquivos\/\d+$/.test(u.pathname)){const n=Number(u.pathname.split("/").at(-1));downloaded.push(n);return new Response("%PDF-1.7\nAnexo "+n+" revisao "+(n===1?revision:1)+"\n%%EOF",{headers:{"content-type":"application/octet-stream"}});}
 return Response.json({numeroControlePNCP:mode==="wrong"?"11222333000144-1-000002/2026":ctl,anoCompra:2026,sequencialCompra:1,objetoCompra:"Papel",orgaoEntidade:{cnpj:"11222333000144",razaoSocial:"Teste"},numeroCompra:"314",unidadeOrgao:{ufSigla:"SP",codigoUnidade:"113205"}});
};
const buy="11320505003142026";
let redirectTarget=null,unexpected=0,externalCalls=0,heldPdf=null;
async function outbound(req){
 const u=new URL(req.url);externalCalls++;
 if(u.hostname===new URL(issuer).hostname&&u.pathname==="/cdn-cgi/access/certs")return Response.json({keys:[jwk]});
 if(u.hostname==="dadosabertos.compras.gov.br"){
  if(redirectTarget==="compras")return new Response(null,{status:302,headers:{location:"https://evil.invalid/never"}});
  assert.equal(u.searchParams.get("codigo"),buy);
  return Response.json({resultado:[{idCompra:buy,numeroControlePNCP:ctl,orgaoEntidadeCnpj:"11222333000144",anoCompraPncp:2026,sequencialCompraPncp:1,unidadeOrgaoCodigoUnidade:"113205",codigoModalidade:5,numeroCompra:"00314",contratacaoExcluida:false}],totalRegistros:1,totalPaginas:1,paginasRestantes:0});
 }
 if(u.hostname==="pncp.gov.br"){
  if(heldPdf&&u.pathname.endsWith("/arquivos/5"))return heldPdf();
  if(redirectTarget==="pdf"&&/\/arquivos\/\d+$/.test(u.pathname))return new Response(null,{status:302,headers:{location:"https://evil.invalid/never"}});
  return pncpFetch(u.href);
 }
 if(["www.googleapis.com","oauth2.googleapis.com"].includes(u.hostname)){
  if(redirectTarget==="folder"&&u.pathname==="/drive/v3/files"&&req.method==="POST"){await driveFetch(u.href,{method:"POST",body:await req.text()});return new Response(null,{status:302,headers:{location:"https://evil.invalid/never"}});}
  if(redirectTarget==="search"&&u.pathname.startsWith("/drive/v3/files/generated-drive-")&&req.method==="GET")return new Response(null,{status:302,headers:{location:"https://evil.invalid/never"}});
  try{return await driveFetch(u.href,{method:req.method,body:req.method==="PUT"?req.body:req.method==="POST"?await req.text():undefined});}catch{return new Response("Synthetic response lost",{status:503});}
 }
 unexpected++;
 return new Response("Blocked by laboratory outbound allowlist",{status:502});
}
let mf,db,env;
before(async()=>{
 env={F1_RUNTIME_ENABLED:"test_local_only",EXTENSION_RUNTIME_ENABLED:"test_local_only",EXTENSION_REDIRECT_URIS:redirect,EXTENSION_CONSENT_SECRET:randomSecret(),ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUD:aud,APP_ORIGIN:origin,EXTENSION_DOCUMENT_IMPORT_ENABLED:"test_local_only",EXTENSION_COMPRAS_ENABLED:"test_local_only",EXTENSION_NATIVE_FETCH_ENABLED:"workerd_lab_only",GOOGLE_DRIVE_CLIENT_ID:"synthetic",GOOGLE_DRIVE_CLIENT_SECRET:"synthetic",DRIVE_TOKEN_ENCRYPTION_KEY:randomSecret()};
 const compatibilityDate=(process.env.LICITA_PARITY_DEPLOY_DATE==="1"?JSON.parse(readFileSync("wrangler.jsonc","utf8")).compatibility_date:"2026-08-06");
 mf=makeParityMiniflare({modules:true,scriptPath:"web/ui/worker/index.mjs",modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],compatibilityDate,cf:false,d1Databases:{DB:"16400000-0000-4000-8000-000000004c01"},bindings:env,outboundService:outbound});
 db=await mf.getD1Database("DB");
 await applyMigrations(db);
 for(const s of ["INSERT INTO empresas(id,nome) VALUES('e1','Teste A'),('e2','Teste B')","INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u1','"+issuer+"','a','a@invalid.test'),('u2','"+issuer+"','b','b@invalid.test')","INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('u1','e1','OPERADOR'),('u2','e2','CONSULTA')"])await db.prepare(s).run();

});
after(async()=>mf?.dispose());
const call=(path,{method="GET",sub,token,form,json,from=origin,host=origin}={})=>mf.dispatchFetch(host+path,{method,headers:{...(sub?{"cf-access-jwt-assertion":jwt(sub)}:{}),...(token?{authorization:"Bearer "+token}:{}),...(method==="POST"?{origin:from}:{}),...(form?{"content-type":"application/x-www-form-urlencoded"}:json?{"content-type":"application/json"}:{})},...(form?{body:new URLSearchParams(form).toString()}:json?{body:JSON.stringify(json)}:{}),redirect:"manual"});
const count=async(table)=>(await db.prepare("SELECT count(*) AS n FROM "+table).first()).n;
const input=async(companyId="e1")=>{const verifier=randomSecret();return {verifier,form:{companyId,redirectUri:redirect,state:randomSecret(),challenge:await challenge(verifier),method:"S256",consent:"yes"}};};
async function prepare(sub,form){const q={...form};delete q.consent;const r=await call("/extensao/autorizar?"+new URLSearchParams(q),{sub});assert.equal(r.status,200,await r.clone().text());const ticket=(await r.text()).match(/name="ticket" value="([^"]+)"/)?.[1];assert.ok(ticket);return {...form,ticket};}
async function issue(sub="a",company="e1"){const x=await input(company);x.form=await prepare(sub,x.form);const r=await call("/extensao/autorizar",{method:"POST",sub,form:x.form});assert.equal(r.status,303,await r.clone().text());const u=new URL(r.headers.get("location"));assert.equal(u.searchParams.get("state"),x.form.state);return {code:u.searchParams.get("code"),code_verifier:x.verifier,redirect_uri:redirect};}
const exchange=json=>call("/api/v1/extension/auth/exchange",{method:"POST",json});

let a,b;
const api=(route,token,json,opts={})=>call("/api/v1/extension/pncp/"+route,{method:"POST",token,json,...opts});
const imp=(n,opts={})=>api("documents-import",a,{pncpId:ctl,sequencial:n},opts);
test("R164B.2: gate, papel, vínculo e Drive sintéticos",async()=>{
 a=(await(await exchange(await issue())).json()).access_token;b=(await(await exchange(await issue("b","e2"))).json()).access_token;
 assert.ok(a&&b);
 assert.equal((await imp(1)).status,404);assert.equal(downloaded.length,0);
 assert.equal((await api("documents-import",b,{pncpId:ctl,sequencial:1})).status,403);
 await db.prepare("INSERT INTO orgaos(id,empresa_id,nome,origem_dado,conferencia) VALUES('org1','e1','Órgão sintético','LEGADO','PENDENTE')").run();
 await db.prepare("INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,origem_dado,conferencia) VALUES('lic1','e1','org1','001','LEGADO','PENDENTE')").run();
 await db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) VALUES('link1','e1','VINCULAR_REFERENCIA_EXTERNA',?,'u1','CONCLUIDA','NATIVO','VALIDADO')").bind("a".repeat(64)).run();
 await db.prepare("INSERT INTO licitacao_referencias_externas(id,empresa_id,provedor,referencia_externa,modo_captura) VALUES('ref1','e1','PNCP',?,'API')").bind(ctl).run();
 await db.prepare("INSERT INTO licitacao_capturas_externas(id,empresa_id,referencia_id,revisao,chave_idempotencia,payload_bruto_json,hash_bruto_sha256) VALUES('cap1','e1','ref1',1,'cap','{}',?)").bind(await sha256("{}")).run();
 await db.prepare("UPDATE licitacao_referencias_externas SET licitacao_id='lic1',vinculada_por_operacao_id='link1' WHERE id='ref1'").run();
 const s=await seal(env,"synthetic-refresh","drive-refresh:e1");
 await db.prepare("INSERT INTO f8_drive_conexoes(empresa_id,refresh_ciphertext,refresh_iv,drive_user_permission_id,pasta_id,pasta_nome,configurado_por) VALUES(?,?,?,?,?,?,?)").bind("e1",s.ciphertext,s.iv,"perm-local-a","root-local-a","Synthetic","u1").run();
 const v=await api("preview",a,{pncpId:ctl});assert.equal(v.status,200,await v.clone().text());assert.equal((await v.json()).documentImportAvailable,true);
 assert.equal((await imp(1,{host:"https://licita.lunaris.dev.br"})).status,503);
 assert.equal((await api("import",a,{pncpId:ctl})).status,503);
});
test("R164C1 runtime parity: Compras resolves and external redirects never follow",async()=>{
 const resolve=()=>call("/api/v1/extension/compras/resolve",{method:"POST",token:a,json:{compraId:buy}});
 const r=await resolve();assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).pncpId,ctl);
 redirectTarget="compras";try{assert.equal((await resolve()).status,503);}finally{redirectTarget=null;}
 const before=await count("pncp_document_jobs");
 redirectTarget="pdf";try{assert.equal((await imp(1)).status,503);}finally{redirectTarget=null;}
 assert.equal(await count("pncp_document_jobs"),before);assert.equal(folderCreates,0);assert.equal(uploads,0);assert.equal(unexpected,0);
});
test("R164C1: resposta de pasta 302 após efeito externo, envio não iniciado, recuperação sem criar segunda pasta",async()=>{
 redirectTarget="folder";let r;try{r=await imp(1);}finally{redirectTarget=null;}
 assert.equal(r.status,200,await r.clone().text());assert.deepEqual(await r.json(),{sequencial:1,estado:"SEM_ENVIO_CONFIRMADO"});
 assert.equal(uploads,0);assert.equal(folderCreates,1);
 const job=await db.prepare("SELECT id,estado FROM pncp_document_jobs WHERE sequencial=1").first();assert.equal(job.estado,"CANCELADA_SEM_ENVIO");
 await assert.rejects(()=>db.prepare("UPDATE pncp_document_jobs SET estado='INCERTA' WHERE id=?").bind(job.id).run());
 assert.equal((await db.prepare("SELECT estado FROM pncp_document_folders WHERE licitacao_id='lic1'").first()).estado,"RESERVADA");
 redirectTarget="search";r=await imp(1);redirectTarget=null;assert.equal((await r.json()).estado,"SEM_ENVIO_CONFIRMADO");
 searchMode="folder-hidden";r=await imp(1);searchMode="ok";assert.equal((await r.json()).estado,"SEM_ENVIO_CONFIRMADO");assert.equal(folderCreates,1);assert.equal(uploads,0);
});
test("R164B.2: somente selecionados, subpasta única, grafo F8 e integridade",async()=>{
 for(const n of [1,3]){const r=await imp(n);assert.equal(r.status,200,await r.clone().text());assert.deepEqual(await r.json(),{sequencial:n,estado:"IMPORTADO"});}
 assert.deepEqual(downloaded,[1,1,1,1,3]);assert.equal(folderCreates,1);assert.equal(uploads,2);
 const f=[...folders.values()][0];assert.deepEqual(f.parents,["root-local-a"]);assert.ok([...files.values()].every(x=>x.parents[0]===f.id));
 assert.equal(await count("documentos"),2);assert.equal(await count("documento_versoes"),2);assert.equal(await count("pncp_document_identities"),2);
 assert.equal((await db.prepare("SELECT count(*) n FROM documento_vinculos WHERE licitacao_id='lic1' AND papel='ANEXO_PNCP' AND ativo=1").first()).n,2);
 assert.equal((await db.prepare("SELECT count(*) n FROM documento_localizacoes WHERE provedor='DRIVE' AND status='VERIFICADO'").first()).n,2);
 assert.equal(await count("licitacoes"),1);
});
test("R164B.2: replay não duplica e mudança gera nova versão",async()=>{
 let r=await imp(1);assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).estado,"JA_IMPORTADO");assert.equal(uploads,2);
 revision=2;r=await imp(1);assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).estado,"NOVA_VERSAO");
 assert.equal(uploads,3);assert.equal(folderCreates,1);assert.equal(await count("documentos"),2);assert.equal(await count("documento_versoes"),3);
 const v=await db.prepare("SELECT v.numero_versao,v.sha256 FROM pncp_document_identities i JOIN documento_versoes v ON v.documento_id=i.documento_id WHERE i.sequencial=1 ORDER BY v.numero_versao").all();
 assert.deepEqual(v.results.map(x=>x.numero_versao),[1,2]);assert.notEqual(v.results[0].sha256,v.results[1].sha256);
});
test("R164B.2: corrida e perda de resposta não duplicam upload",async()=>{
 const pair=await Promise.all([imp(2),imp(2)]);assert.ok(pair.some(x=>x.status===200));assert.ok(pair.every(x=>[200,409].includes(x.status)));assert.equal(uploads,4);
 failUpload=true;let r=await imp(4);assert.equal(r.status,409,await r.clone().text());failUpload=false;assert.equal(uploads,5);
 r=await imp(4);assert.equal(r.status,409);assert.equal(uploads,5);assert.equal((await db.prepare("SELECT estado FROM pncp_document_jobs WHERE sequencial=4").first()).estado,"INCERTA");
 assert.equal((await db.prepare("SELECT count(*) n FROM pncp_document_identities WHERE sequencial=4").first()).n,0);
 await assert.rejects(()=>db.prepare("UPDATE pncp_document_jobs SET estado='CANCELADA_SEM_ENVIO' WHERE sequencial=4").run());
});
test("R164D.3: recuperação exata; 404/identidade divergente/503/adulteração bloqueiam falso sucesso",async()=>{
 const reconcile=(token=a)=>api("documents-reconcile",token,{pncpId:ctl,sequencial:4});
 for(const mode of ["missing","ambiguous","incomplete","tampered"]){
  searchMode=mode;const r=await reconcile();assert.ok([409,503].includes(r.status),await r.clone().text());assert.equal(uploads,5);
  assert.equal((await db.prepare("SELECT estado FROM pncp_document_jobs WHERE sequencial=4").first()).estado,"INCERTA");
 }
 searchMode="ok";
 assert.equal((await reconcile(b)).status,403);
 assert.equal((await call("/api/v1/extension/auth/revoke",{method:"POST",token:a})).status,200);
 assert.equal((await reconcile()).status,401);
 a=(await(await exchange(await issue())).json()).access_token;
 const r=await reconcile();assert.equal(r.status,200,await r.clone().text());assert.deepEqual(await r.json(),{sequencial:4,estado:"RECUPERADO"});
 const j=await db.prepare("SELECT estado,credencial_id,recovery_credential_id FROM pncp_document_jobs WHERE sequencial=4").first();
 assert.equal(j.estado,"VERIFICADA");assert.ok(j.recovery_credential_id&&j.credencial_id!==j.recovery_credential_id);
 assert.equal(uploads,5);assert.equal(folderCreates,1);
 assert.equal((await(await imp(4)).json()).estado,"JA_IMPORTADO");assert.equal(uploads,5);
 const none=await api("documents-reconcile",a,{pncpId:ctl,sequencial:5});assert.equal(none.status,409);assert.equal(uploads,5);
});
test("R164B.2: negativa ACL antes de baixar e sem efeito externo",async()=>{
 await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('admin',?,'admin','admin@invalid.test')").bind(issuer).run();
 await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('admin','e1','ADMIN')").run();
 // Independent actor/bucket: the previous scenario intentionally made many imports.
 await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('acl-test',?,'acl-test','acl-test@invalid.test')").bind(issuer).run();
 await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('acl-test','e1','OPERADOR')").run();
 const aclToken=(await(await exchange(await issue("acl-test","e1"))).json()).access_token;assert.ok(aclToken);
 await db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) VALUES('acl1','e1','R7_BLOQUEAR_ACL',?,'admin','CONCLUIDA','NATIVO','VALIDADO')").bind("b".repeat(64)).run();
 await db.prepare("INSERT INTO r7_acl_bloqueios(id,empresa_id,usuario_id,tipo_entidade,entidade_id,acao,motivo,ator_id,operacao_id) VALUES('block1','e1','acl-test','LICITACAO','lic1','WRITE','Teste negativo ACL','admin','acl1')").run();
 const n=downloaded.length;const r=await api("documents-import",aclToken,{pncpId:ctl,sequencial:5});assert.equal(r.status,404);assert.equal(downloaded.length,n);assert.equal(uploads,5);
});

test("R164C1: no outbound outside synthetic allowlist",()=>{assert.equal(unexpected,0);assert.ok(externalCalls>0);console.log(JSON.stringify({result:"R164C1_WORKERD_OUTBOUND_CHECK",entry:"web/ui/worker/index.mjs",externalServices:"synthetic",externalCalls,unexpected,uploads}));});

test("R164C1: native Drive remains disabled without explicit local opt-in",async()=>{
 const bindings={...env};delete bindings.EXTENSION_NATIVE_FETCH_ENABLED;
 const m=makeParityMiniflare({modules:true,scriptPath:"web/ui/worker/index.mjs",modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],compatibilityDate:(process.env.LICITA_PARITY_DEPLOY_DATE==="1"?JSON.parse(readFileSync("wrangler.jsonc","utf8")).compatibility_date:"2026-08-06"),cf:false,d1Databases:{DB:"16400000-0000-4000-8000-000000004c02"},bindings,outboundService:()=>{throw Error("unexpected outbound");}});
 try{
  const r=await m.dispatchFetch(origin+"/api/v1/extension/pncp/documents-import",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({pncpId:ctl,sequencial:1})});
  assert.equal(r.status,503);assert.equal((await r.json()).error,"document_import_disabled");
 }finally{await m.dispose();}
});

test("F07 workerd: 125 unknown codes do not allocate quota or block a valid exchange",async()=>{
 const valid=await issue(),before=await count("extensao_limites");
 for(let i=0;i<125;i++){const r=await exchange({...valid,code:randomSecret()});assert.equal(r.status,401);}
 assert.equal(await count("extensao_limites"),before);
 const r=await exchange(valid);assert.equal(r.status,200,await r.clone().text());
});
test("F03 workerd: code and bearer expire with signed Access JWT",async()=>{
 await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('short',?,'short','short@invalid.test')").bind(issuer).run();
 await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('short','e1','OPERADOR')").run();
 jwt("short",8);
 const pending=await issue("short","e1"),x=await issue("short","e1"),r=await exchange(x);assert.equal(r.status,200,await r.clone().text());
 const v=await r.json(),claim=JSON.parse(Buffer.from(jwt("short").split(".")[1],"base64url").toString()).exp;
 assert.ok(v.expires_in>0&&v.expires_in<=8);
 assert.equal((await call("/api/v1/extension/me",{token:v.access_token})).status,200);
 await new Promise(resolve=>setTimeout(resolve,Math.max(0,claim*1000-Date.now()+250)));
 assert.equal((await call("/api/v1/extension/me",{token:v.access_token})).status,401);
 assert.equal((await exchange(pending)).status,401);
});

test("F05: A → B → A creates version 3; only current verified hash is replay",async()=>{
 const admin=(await(await exchange(await issue("admin","e1"))).json()).access_token;assert.ok(admin);
 const run=()=>api("documents-import",admin,{pncpId:ctl,sequencial:1});
 const before=uploads;revision=1;
 const r=await run();assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).estado,"NOVA_VERSAO");
 assert.equal(uploads,before+1);
 const versions=(await db.prepare("SELECT v.id,v.numero_versao,v.sha256,d.versao_corrente_id FROM pncp_document_identities i JOIN documentos d ON d.id=i.documento_id JOIN documento_versoes v ON v.documento_id=d.id WHERE i.sequencial=1 ORDER BY v.numero_versao").all()).results;
 assert.deepEqual(versions.map(x=>x.numero_versao),[1,2,3]);assert.equal(versions[0].sha256,versions[2].sha256);assert.notEqual(versions[1].sha256,versions[2].sha256);assert.equal(versions[2].versao_corrente_id,versions[2].id);
 assert.equal((await(await run()).json()).estado,"JA_IMPORTADO");assert.equal(uploads,before+1);
 assert.equal((await db.prepare("SELECT count(*) n FROM pncp_document_jobs WHERE sequencial=1 AND estado='VERIFICADA'").first()).n,3);
});
test("F04: original uncertain version recovered by another ADMIN after PNCP changes and same-account reconnect",async()=>{
 for(const [uid,role] of [["source-op","OPERADOR"],["other-op","OPERADOR"]]){
  await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES(?,?,?,?)").bind(uid,issuer,uid,uid+"@invalid.test").run();
  await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES(?,'e1',?)").bind(uid,role).run();
 }
 const source=(await(await exchange(await issue("source-op","e1"))).json()).access_token;
 const other=(await(await exchange(await issue("other-op","e1"))).json()).access_token;
 const admin=(await(await exchange(await issue("admin","e1"))).json()).access_token;
 assert.ok(source&&other&&admin);
 const payload={pncpId:ctl,sequencial:1},before=uploads;
 revision=3;failUpload=true;let r;try{r=await api("documents-import",source,payload);}finally{failUpload=false;}
 assert.equal(r.status,409,await r.clone().text());assert.equal(uploads,before+1);
 const pending=await db.prepare("SELECT * FROM pncp_document_jobs WHERE sequencial=1 AND estado='INCERTA'").first();assert.equal(pending.ator_id,"source-op");
 const previousFolder=await db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id='e1' AND licitacao_id='lic1'").first();
 await db.prepare("UPDATE f8_drive_conexoes SET versao=versao+1 WHERE empresa_id='e1'").run();
 revision=4;mode="missing";const downloads=downloaded.length,pncpCalls=calls;
 try{
  assert.equal((await api("documents-reconcile",other,payload)).status,409);
  assert.equal((await api("documents-import",admin,payload)).status,409);
  r=await api("documents-reconcile",admin,payload);
  assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).estado,"RECUPERADO");
  assert.equal(downloaded.length,downloads);assert.equal(calls,pncpCalls);assert.equal(uploads,before+1);
 }finally{mode="ok";}
 const job=await db.prepare("SELECT j.estado,j.ator_id,j.sha256,a.usuario_id AS recovered_by FROM pncp_document_jobs j JOIN extensao_credenciais c ON c.id=j.recovery_credential_id JOIN extensao_autorizacoes a ON a.id=c.autorizacao_id WHERE j.id=?").bind(pending.id).first();
 assert.deepEqual(job,{estado:"VERIFICADA",ator_id:"source-op",sha256:pending.sha256,recovered_by:"admin"});
 const folder=await db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id='e1' AND licitacao_id='lic1'").first();assert.equal(folder.folder_id,previousFolder.folder_id);assert.equal(folder.connection_version,previousFolder.connection_version+1);
 const current=await db.prepare("SELECT v.sha256,v.numero_versao FROM pncp_document_identities i JOIN documentos d ON d.id=i.documento_id JOIN documento_versoes v ON v.id=d.versao_corrente_id WHERE i.sequencial=1").first();
 assert.equal(current.sha256,pending.sha256);assert.equal(current.numero_versao,4);
 r=await api("documents-import",admin,payload);assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).estado,"NOVA_VERSAO");assert.equal(uploads,before+2);
 assert.equal(folderCreates,1);
});

test("Drive Recovery: folder error before create, exact reserved ID reused; root history preserved",async()=>{
 await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('drive-admin',?,'drive-admin','drive-admin@invalid.test')").bind(issuer).run();
 await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('drive-admin','e1','ADMIN')").run();
 const token=(await(await exchange(await issue("drive-admin","e1"))).json()).access_token;assert.ok(token);
 const payload={pncpId:ctl,sequencial:1},run=()=>api("documents-import",token,payload);
 const previous=await db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id='e1' AND licitacao_id='lic1' AND root_id='root-local-a'").first(),n=folderCreates,before=uploads;
 await db.prepare("UPDATE f8_drive_conexoes SET pasta_id='root-local-b',versao=versao+1 WHERE empresa_id='e1'").run();
 revision=5;failBeforeFolder=true;let r;try{r=await run();}finally{failBeforeFolder=false;}
 assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).estado,"SEM_ENVIO_CONFIRMADO");assert.equal(folderCreates,n);assert.equal(uploads,before);
 const reservation=await db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id='e1' AND root_id='root-local-b'").first();assert.equal(reservation.estado,"RESERVADA");
 assert.ok(reservedIds.has(reservation.folder_id));assert.equal(createAttempts.at(-1).id,reservation.folder_id);
 r=await run();assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).estado,"NOVA_VERSAO");
 assert.equal(folderCreates,n+1);assert.equal(uploads,before+1);
 assert.equal((await db.prepare("SELECT estado FROM pncp_document_folders WHERE folder_id=?").bind(reservation.folder_id).first()).estado,"VERIFICADA");
 assert.ok(folders.has(previous.folder_id)&&folders.has(reservation.folder_id));
 assert.equal((await db.prepare("SELECT count(*) n FROM pncp_document_folders WHERE empresa_id='e1' AND licitacao_id='lic1'").first()).n,2);
 assert.equal(createAttempts.filter(x=>x.kind==="folder"&&x.id===reservation.folder_id).length,2);
});
test("Drive Recovery: failed before file create; reconcile same ID; old-root positive recovery; admin releases unresolved job",async()=>{
 const token=(await(await exchange(await issue("drive-admin","e1"))).json()).access_token;
 const payload={pncpId:ctl,sequencial:1},run=(route,extra={})=>api(route,token,{...payload,...extra});
 const currentJob=()=>db.prepare("SELECT * FROM pncp_document_jobs WHERE empresa_id='e1' AND sequencial=1 AND estado='INCERTA'").first();
 const original=crypto.randomUUID(),recovery=crypto.randomUUID(),abandoned=crypto.randomUUID();
 const check=async(attemptId,estado)=>{
  const n=uploads,reads=downloaded.length,prior=calls;
  const status=await run("documents-status",{attemptId});
  assert.equal(status.status,200,await status.clone().text());
  assert.deepEqual(await status.json(),{estado,attemptId,sequencial:1});
  assert.equal(uploads,n);assert.equal(downloaded.length,reads);assert.equal(calls,prior);
 };
 revision=6;const before=uploads;failBeforeUpload=true;let r;try{r=await run("documents-import",{attemptId:original});}finally{failBeforeUpload=false;}
 assert.equal(r.status,409,await r.clone().text());const reserved=await currentJob();assert.ok(reservedIds.has(reserved.drive_file_id));assert.equal(uploads,before);
 await check(original,"INCERTA");
 r=await run("documents-reconcile",{attemptId:recovery});assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).estado,"RECUPERADO");assert.equal(uploads,before+1);
 await check(original,"VERIFICADA");await check(recovery,"VERIFICADA");assert.ok(files.has(reserved.drive_file_id));
 assert.equal(createAttempts.filter(x=>x.kind==="file"&&x.id===reserved.drive_file_id).length,2);
 const stored=await db.prepare("SELECT l.drive_file_id FROM documento_localizacoes l WHERE l.versao_id=?").bind(reserved.versao_id).first();assert.equal(stored.drive_file_id,reserved.drive_file_id);
 revision=7;failUpload=true;try{r=await run("documents-import");}finally{failUpload=false;}
 assert.equal(r.status,409);const old=await currentJob();assert.ok(files.has(old.drive_file_id));
 await db.prepare("UPDATE f8_drive_conexoes SET pasta_id='root-local-a',versao=versao+1 WHERE empresa_id='e1'").run();
 const u=uploads;mode="missing";try{r=await run("documents-reconcile");}finally{mode="ok";}
 assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).estado,"RECUPERADO");assert.equal(uploads,u);
 revision=8;failBeforeUpload=true;try{r=await run("documents-import",{attemptId:abandoned});}finally{failBeforeUpload=false;}
 assert.equal(r.status,409);const stuck=await currentJob();assert.ok(stuck&&!files.has(stuck.drive_file_id));
 revision=9;r=await run("documents-reconcile");assert.equal(r.status,409);assert.equal((await r.json()).error,"document_source_changed");
 const pend=await run("documents-pending");assert.equal(pend.status,200,await pend.clone().text());assert.equal((await pend.json()).jobId,stuck.id);
 const ack={acknowledge:"PRESERVAR_EFEITO_INCERTO"};
 assert.equal((await run("documents-abandon",{...ack,jobId:old.id})).status,409);
 // Use a fresh identity, not the earlier high-volume import actor whose
 // quota can legitimately be exhausted. Keep the production quota unchanged.
 const denied=(await(await exchange(await issue("other-op","e1"))).json()).access_token;assert.ok(denied);
 const deniedResponse=await api("documents-abandon",denied,{...payload,...ack,jobId:stuck.id});
 assert.equal(deniedResponse.status,403,await deniedResponse.clone().text());
 assert.equal((await deniedResponse.json()).error,"forbidden");
 assert.equal((await currentJob()).id,stuck.id);
 assert.equal((await run("documents-abandon",{jobId:stuck.id})).status,400);
 r=await run("documents-abandon",{...ack,jobId:stuck.id});assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).estado,"ABANDONADA_ADMIN");
 await check(abandoned,"ABANDONADA_ADMIN");
 const archived=await db.prepare("SELECT * FROM pncp_document_jobs WHERE id=?").bind(stuck.id).first();
 assert.equal(archived.estado,"ABANDONADA_ADMIN");assert.equal(archived.drive_file_id,stuck.drive_file_id);assert.ok(archived.recovery_credential_id);
 await assert.rejects(()=>db.prepare("UPDATE pncp_document_jobs SET estado='INCERTA' WHERE id=?").bind(stuck.id).run());
 r=await run("documents-import");assert.equal(r.status,200,await r.clone().text());assert.equal((await r.json()).estado,"NOVA_VERSAO");
 assert.equal(uploads,u+1);assert.ok(files.has(old.drive_file_id));assert.equal((await db.prepare("SELECT count(*) n FROM pncp_document_folders WHERE empresa_id='e1' AND licitacao_id='lic1'").first()).n,2);
});

test("F08 workerd: duas credenciais, uma transferência de 8 MiB, sem bloqueio de leitura",async()=>{
 const user="f08-operator";
 await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES(?,?,?,?)")
  .bind(user,issuer,user,user+"@invalid.test").run();
 await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES(?,'e1','OPERADOR')").bind(user).run();
 const token=async()=>(await(await exchange(await issue(user,"e1"))).json()).access_token;
 const one=await token(),two=await token();
 assert.ok(one&&two&&one!==two);
 const entered=Promise.withResolvers(),release=Promise.withResolvers();
 const before=uploads,size=8*1024*1024;
 let reads=0;
 heldPdf=async()=>{
  reads++;
  if(reads!==1)return new Response(null,{status:503});
  entered.resolve();
  await release.promise;
  const bytes=new Uint8Array(size);
  bytes.set(new TextEncoder().encode("%PDF-1.7\n"));
  bytes.set(new TextEncoder().encode("\n%%EOF"),size-6);
  return new Response(bytes,{headers:{"content-type":"application/octet-stream","content-length":String(size)}});
 };
 const attempt={pncpId:ctl,sequencial:5,attemptId:crypto.randomUUID()};
 const first=api("documents-import",one,attempt);
 const safety=setTimeout(()=>release.resolve(),8000);
 try{
  const early=await Promise.race([entered.promise,first]);
  if(early)assert.fail("unexpected early result "+early.status+" "+await early.clone().text());
  const prior=calls;
  assert.equal((await (await api("documents-status",two,attempt)).json()).estado,"NAO_LOCALIZADA");
  assert.equal(await count("pncp_document_slots"),1);
  for(const route of ["documents-import","documents-reconcile"]){
   const response=await api(route,two,{pncpId:ctl,sequencial:1});
   assert.equal(response.status,409,await response.clone().text());
   assert.equal((await response.json()).error,"document_import_busy");
  }
  assert.equal(calls,prior);
  assert.equal(uploads,before);
  assert.equal((await api("status",two,{pncpIds:[ctl]})).status,200);
 }finally{
  clearTimeout(safety);
  release.resolve();
  await first;
  heldPdf=null;
 }
 const result=await first;
 assert.equal(result.status,200,await result.clone().text());
 assert.equal((await result.json()).estado,"IMPORTADO");
 assert.equal(reads,1);
 assert.equal(uploads,before+1);
 assert.equal(await count("pncp_document_slots"),0);
 const job=await db.prepare("SELECT source_size, drive_file_id FROM pncp_document_jobs WHERE sequencial=5 AND estado='VERIFICADA'").first();
 assert.equal(job.source_size,size);
 assert.equal(files.get(job.drive_file_id).bytes.byteLength,size);
 const previousCalls=calls;
 const receipt=await api("documents-status",two,attempt);
 assert.deepEqual(await receipt.json(),{sequencial:5,estado:"VERIFICADA",attemptId:attempt.attemptId});
 assert.equal(calls,previousCalls);
 const retry=await api("documents-reconcile",two,{pncpId:ctl,sequencial:5});
 assert.equal((await retry.json()).error,"document_reconciliation_required");
 assert.equal(await count("pncp_document_slots"),0);
 assert.equal(unexpected,0);
 console.log(JSON.stringify({result:"F08_WORKERD_PASS",size,reads,uploads:uploads-before,unexpected}));
});
