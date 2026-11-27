// F8 Drive — sem chamar Google nem D1 remoto. Node 22+.
import test from "node:test";
import {requestEnvironment} from "../ui/worker/f8-drive-hml-env.mjs";
import {parseDriveOAuthCallback} from "../ui/worker/f8-drive-storage.mjs";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {driveSettingsEnabled,seal,unseal,sha256,driveUpload,driveDownload,
 chooseFolder,createDriveFolder,connectionPublic,beginOAuth,finishOAuth,driveAccountIdentity,
 driveConnectionMode,driveFileRuntime} from "../ui/worker/f8-drive-service.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const key=Buffer.from(Array.from({length:32},(_,i)=>i+1)).toString("base64");
const env={GOOGLE_DRIVE_CLIENT_ID:"client-test",GOOGLE_DRIVE_CLIENT_SECRET:"secret-test",
 DRIVE_TOKEN_ENCRYPTION_KEY:key,DRIVE_PICKER_API_KEY:"picker-test",
 APP_ORIGIN:"https://licita.lunaris.dev.br",
 LICITA_DRIVE_CONNECT_ENABLED:"f8_drive_connect_v1",
 LICITA_PROD_F8_DRIVE_ENABLED:"f8_drive_live",
 LICITA_PROD_F1F2_ENABLED:"f1_f2_live",LICITA_PROD_F3F7_ENABLED:"f3_f7_live",
 DB:{prepare(){},batch(){}}};
const row={empresa_id:"tenant-a",refresh_ciphertext:null,refresh_iv:null,
 pasta_id:"folderGoogle12345",pasta_nome:"Documentos",versao:2};
function db(rowValue,updates=[]){
 return {prepare:(sql)=>({bind:(...args)=>({
  first:async()=>sql.includes("FROM f8_drive_conexoes")?rowValue:null,
  run:async()=>{updates.push({sql,args});return {meta:{changes:1}};}
 })})};
}
const binary=new TextEncoder().encode("%PDF-1.7\nDrive fake ".repeat(700));
test("F8 Drive only on exact production origin and complete secrets",()=>{
 const req=new Request("https://licita.lunaris.dev.br/api/v1/companies/tenant-a/storage");
 assert.equal(driveSettingsEnabled(req,env),true);
 assert.equal(driveSettingsEnabled(new Request("https://evil.example/api"),env),false);
 assert.equal(driveSettingsEnabled(req,{...env,DRIVE_TOKEN_ENCRYPTION_KEY:undefined}),false);
 assert.equal(driveSettingsEnabled(req,{...env,LICITA_DRIVE_CONNECT_ENABLED:undefined}),false);
});
test("company-specific AES-GCM never reveals refresh, rejects wrong company",async()=>{
 const token="refresh-secret-should-not-be-stored-in-cleartext";
 const result=await seal(env,token,"drive-refresh:tenant-a");
 assert.ok(!result.ciphertext.includes("refresh-secret"));
 assert.notEqual(result.ciphertext,token);
 assert.equal(await unseal(env,result.ciphertext,result.iv,"drive-refresh:tenant-a"),token);
 await assert.rejects(()=>unseal(env,result.ciphertext,result.iv,"drive-refresh:tenant-b"));
});
test("storage public status never reveals encrypted tokens",()=>{
 const c=connectionPublic({...row,refresh_ciphertext:"secret-value",refresh_iv:"iv-value"});
 assert.equal(c.connected,true);assert.equal(c.folderConfigured,true);
 assert.ok(!JSON.stringify(c).includes("secret-value"));
 assert.equal(connectionPublic(null).connected,false);
});
test("Drive picker folder validated server-side and CAS updated",async()=>{
 const refresh=await seal(env,"refresh-value","drive-refresh:tenant-a");
 const ops=[],database=db({...row,refresh_ciphertext:refresh.ciphertext,refresh_iv:refresh.iv},ops);
 const fetcher=async(url,init)=>{
  if(url==="https://oauth2.googleapis.com/token")
   return new Response(JSON.stringify({access_token:"access-ephemeral",expires_in:3600}),{status:200});
  assert.match(url,/\/drive\/v3\/files\/folderGoogle12345/);
  assert.equal(init.headers.authorization,"Bearer access-ephemeral");
  return new Response(JSON.stringify({id:"folderGoogle12345",name:"Pasta Empresa",
   mimeType:"application/vnd.google-apps.folder",trashed:false,
   capabilities:{canAddChildren:true}}),{status:200});
 };
 const result=await chooseFolder(database,env,"tenant-a","user-a","folderGoogle12345",2,fetcher);
 assert.equal(result.folderName,"Pasta Empresa");
 assert.equal(ops.length,1);
 assert.equal(ops[0].args[3],"tenant-a");
});
test("Drive upload validates independent byte readback and never uploads to guessed folder",async()=>{
 const digest=await sha256(binary),refresh=await seal(env,"refresh-value","drive-refresh:tenant-a");
 const database=db({...row,refresh_ciphertext:refresh.ciphertext,refresh_iv:refresh.iv});
 const calls=[];
 const fetcher=async(url,init={})=>{
  calls.push({url,method:init.method||"GET"});
  if(url==="https://oauth2.googleapis.com/token")
   return new Response(JSON.stringify({access_token:"access-ephemeral",expires_in:3600}),{status:200});
  if(url.startsWith("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable")){
   const meta=JSON.parse(init.body);
   assert.deepEqual(meta.parents,["folderGoogle12345"]);
   assert.equal(meta.appProperties.licita_company,"tenant-a");
   return new Response(null,{status:200,headers:{location:"https://www.googleapis.com/upload/drive/v3/files?upload_id=known"}});
  }
  if(url.includes("upload_id=known")){
   const got=new Uint8Array(await new Response(init.body).arrayBuffer());
   assert.deepEqual(got,binary);
   return new Response(JSON.stringify({id:"googleFile12345",size:String(binary.length)}),{status:200});
  }
  if(url.includes("alt=media"))return new Response(binary,{status:200});
  throw Error("unexpected Google URL "+url);
 };
 const request=new Request("https://licita.lunaris.dev.br/upload",{
  method:"POST",headers:{"content-type":"application/pdf"},body:binary
 });
 const fileId=await driveUpload(database,env,"tenant-a",request,"Teste.pdf",
  "application/pdf",binary.length,"doc-1","version-1",digest,fetcher);
 assert.equal(fileId,"googleFile12345");
 assert.equal(calls.filter(x=>x.url.includes("upload_id=known")).length,1);
 const bad=async(url,init)=>{
  const r=await fetcher(url,init);
  if(url.includes("alt=media"))return new Response(new Uint8Array(binary.length),{status:200});
  return r;
 };
 await assert.rejects(()=>driveDownload(database,env,"tenant-a",fileId,binary.length,digest,bad),
  e=>e.code==="drive_integrity_conflict");
});


test("Drive identifies account only by Google permissionId using drive.file",async()=>{
 const id=await driveAccountIdentity("temporary",async(url,init)=>{
  assert.equal(url,"https://www.googleapis.com/drive/v3/about?fields=user(permissionId)");
  assert.equal(init.headers.authorization,"Bearer temporary");
  return new Response(JSON.stringify({user:{permissionId:"googlePermission123"}}),{status:200});
 });
 assert.equal(id,"googlePermission123");
 await assert.rejects(()=>driveAccountIdentity("temporary",async()=>
  new Response(JSON.stringify({user:{emailAddress:"private@example.test"}}),{status:200})),
  e=>e.code==="drive_account_invalid");
});
function oauthHarness(existing,withDocs=false,changed=1){
 const record={empresa_id:"tenant-a",ator_id:"user-a",
  expira_em:Math.floor(Date.now()/1000)+300,consumido_em:null};
 const pending=[],sqlCalls=[];
 return {
  calls:sqlCalls,
  db:{prepare:sql=>({bind:(...args)=>({
   first:async()=>{
    sqlCalls.push({sql,args,kind:"first"});
    if(sql.includes("FROM f8_drive_oauth_pending"))return {
     ...record,pkce_ciphertext:pending[0].ciphertext,pkce_iv:pending[0].iv};
    if(sql.includes("FROM f8_drive_conexoes"))return existing;
    if(sql.includes("FROM documento_localizacoes"))return withDocs?{item:1}:null;
    throw Error("unexpected query: "+sql);
   },
   run:async()=>{
    sqlCalls.push({sql,args,kind:"run"});
    return {meta:{changes:sql.startsWith("UPDATE f8_drive_conexoes")?changed:1}};
   }
  })})},
  pending
 };
}
function oauthGoogle(permissionId){
 return async(url)=>{
  if(url==="https://oauth2.googleapis.com/token")
   return new Response(JSON.stringify({
    access_token:"temporary",refresh_token:"refresh-after-consent",
    scope:"https://www.googleapis.com/auth/drive.file",expires_in:3600
   }),{status:200});
  if(url==="https://www.googleapis.com/drive/v3/about?fields=user(permissionId)")
   return new Response(JSON.stringify({user:{permissionId}}),{status:200});
  throw Error("unrecognized OAuth endpoint");
 };
}
test("same Google account can reauthorize without losing folder or documents",async()=>{
 const permissionId="googlePermission123";
 const {db,pending,calls}=oauthHarness({...row,drive_user_permission_id:permissionId},true);
 pending.push(await seal(env,"pkce-verifier","drive-pkce:tenant-a:user-a"));
 const result=await finishOAuth(db,env,"state-test","oauth-code","tenant-a","user-a",
  oauthGoogle(permissionId));
 assert.equal(result.connected,true);
 const u=calls.find(c=>c.kind==="run"&&c.sql.startsWith("UPDATE f8_drive_conexoes"));
 assert.ok(u);
 assert.equal(u.args[2],permissionId);
 assert.equal(u.args[3],1);
 assert.equal(u.args[4],1);
 assert.ok(u.sql.includes("CASE WHEN ? THEN pasta_id ELSE NULL END"));
 // O UPDATE contém uma subconsulta NOT EXISTS por segurança; ela não
 // corresponde a uma consulta independente no mesmo-usuário.
 assert.ok(!calls.some(c=>c.kind==="first"&&
  c.sql.startsWith("SELECT 1 AS item FROM documento_localizacoes")));
 assert.match(u.sql,/\? OR NOT EXISTS\(SELECT 1 FROM documento_localizacoes/);
});
test("another account may not silently take over an established Drive archive",async()=>{
 const {db,pending,calls}=oauthHarness({...row,drive_user_permission_id:"oldGooglePermission"},true);
 pending.push(await seal(env,"pkce-verifier","drive-pkce:tenant-a:user-a"));
 await assert.rejects(()=>finishOAuth(db,env,"state-test","oauth-code","tenant-a",
  "user-a",oauthGoogle("newGooglePermission")),e=>e.code==="drive_account_switch_denied");
 assert.equal(calls.some(c=>c.sql.startsWith("UPDATE f8_drive_conexoes")),false);
});
test("OAuth state cleanup only targets rows expired for more than 24h",async()=>{
 const queries=[];
 const db={prepare:sql=>({bind:(...args)=>({run:async()=>{
  queries.push({sql,args});return {meta:{changes:1}};
 }})})};
 const auth=await beginOAuth(db,env,"tenant-a","user-a");
 assert.equal(new URL(auth.authorizationUrl).origin,"https://accounts.google.com");
 assert.match(new URL(auth.authorizationUrl).searchParams.get("scope"),
  /drive\.file/);
 assert.match(queries[0].sql,/DELETE FROM f8_drive_oauth_pending WHERE expira_em/);
 const expectedThreshold=Math.floor(Date.now()/1000)-86400;
 assert.ok(Math.abs(queries[0].args[0]-expectedThreshold)<=2);
 assert.match(queries[1].sql,/INSERT INTO f8_drive_oauth_pending/);
});
test("Drive read refuses oversized remote stream before allocating it",async()=>{
 const digest=await sha256(binary),refresh=await seal(env,"refresh-value","drive-refresh:tenant-a");
 const database=db({...row,refresh_ciphertext:refresh.ciphertext,refresh_iv:refresh.iv});
 let cancelled=false;
 const f=async(url)=>{
  if(url==="https://oauth2.googleapis.com/token")
   return new Response(JSON.stringify({access_token:"access-ephemeral"}),{status:200});
  return new Response(new ReadableStream({
   start(controller){controller.enqueue(new Uint8Array(binary.length+1));},
   cancel(){cancelled=true;}
  }),{status:200});
 };
 await assert.rejects(()=>driveDownload(database,env,"tenant-a","googleFile12345",
  binary.length,digest,f),e=>e.code==="drive_integrity_conflict");
 assert.equal(cancelled,true);
});


test("HML Drive requires isolated synthetic A1/A2, no R2 and exact hostname",()=>{
 const url=new Request("https://licita-hml.lunaris.dev.br/api/v1/companies/tenant-a/storage");
 const hml={...env,APP_ORIGIN:"https://licita-hml.lunaris.dev.br",
  LICITA_DRIVE_CONNECT_ENABLED:undefined,LICITA_PROD_F8_DRIVE_ENABLED:undefined,
  LICITA_PROD_F1F2_ENABLED:undefined,LICITA_PROD_F3F7_ENABLED:undefined,
  LICITA_DRIVE_HML_ENABLED:"f8_drive_hml_only",
  A1_HML_ORIGIN:"https://licita-hml.lunaris.dev.br",
  A1_HML_STAGE:"a1_hml_synthetic_only",A1_HML_ENABLED:"f1_f2_only",
  A2_HML_ENABLED:"f3_f7_synthetic_only",A2_HML_STAGE:"a2_synthetic_financial",
  A2_HML_SCOPE:"isolated_hml_d1_only",R2:undefined
 };
 assert.equal(driveConnectionMode(url,hml),"hml");
 assert.equal(driveFileRuntime(url,hml),"hml_drive");
 assert.equal(driveConnectionMode(url,{...hml,R2:{put(){}}}),null);
 assert.equal(driveConnectionMode(url,{...hml,APP_ORIGIN:"https://licita.lunaris.dev.br"}),null);
 assert.equal(driveConnectionMode(url,{...hml,LICITA_DRIVE_HML_ENABLED:undefined}),null);
 assert.equal(driveConnectionMode(new Request("https://licita.lunaris.dev.br/api"),hml),null);
 assert.equal(driveConnectionMode(url,{...hml,LICITA_PROD_F8_DRIVE_ENABLED:"f8_drive_live"}),null);
});

test("HML Drive Worker hides existing R2 binding for every handler, without deleting binding",()=>{
 const req=new Request("https://licita-hml.lunaris.dev.br/api/v1/files/capabilities");
 const r2={get(){throw Error("R2 access must be disabled")},put(){throw Error("R2 access must be disabled")}};
 const hml={APP_ORIGIN:"https://licita-hml.lunaris.dev.br",
  LICITA_DRIVE_HML_ENABLED:"f8_drive_hml_only",R2:r2,DB:{prepare(){},batch(){}}};
 const effective=requestEnvironment(req,hml);
 assert.equal(effective.R2,undefined);
 assert.equal(hml.R2,r2,"original Cloudflare binding must not be altered");
 assert.equal(requestEnvironment(new Request("https://licita.lunaris.dev.br/api"),hml),hml);
 assert.equal(requestEnvironment(req,{...hml,LICITA_DRIVE_HML_ENABLED:undefined}).R2,r2);
 assert.equal(requestEnvironment(req,{...hml,LICITA_PROD_F8_DRIVE_ENABLED:"f8_drive_live"}).R2,r2);
 assert.equal(requestEnvironment(req,{...hml,A3_HML_ENABLED:"f8_r2_synthetic_only"}).R2,r2);
});

// Regressao: Google devolve iss=https://accounts.google.com no callback OAuth.
test("Google OAuth callback accepts canonical iss and refuses spoofing/unknown params",()=>{
 const root="https://licita.lunaris.dev.br/api/v1/drive/oauth/callback";
 const parse=(qs)=>parseDriveOAuthCallback(new URL(root+"?"+qs));
 assert.deepEqual(parse("state=testState&iss=https%3A%2F%2Faccounts.google.com&code=testCode"),
  {state:"testState",code:"testCode"});
 assert.deepEqual(parse("state=testState&code=testCode&scope=drive.file&authuser=0"),
  {state:"testState",code:"testCode"});
 for(const qs of [
  "state=s&code=c&iss=https%3A%2F%2Fevil.example",
  "state=s&code=c&iss=https%3A%2F%2Faccounts.google.com&iss=https%3A%2F%2Faccounts.google.com",
  "state=s&code=c&redirect_uri=https%3A%2F%2Fevil.example",
  "state=s&code=c&code=duplicate",
  "state=s&iss=https%3A%2F%2Faccounts.google.com",
 ])assert.throws(()=>parse(qs),e=>e.code==="drive_oauth_invalid"&&e.status===400);
});


test("create folder in the authorized Google root and select it with D1 CAS",async()=>{
 const refresh=await seal(env,"refresh-value","drive-refresh:tenant-a");
 const ops=[],database=db({...row,pasta_id:null,pasta_nome:null,
  refresh_ciphertext:refresh.ciphertext,refresh_iv:refresh.iv},ops);
 const calls=[];
 const fetcher=async(url,init={})=>{
  calls.push({url,method:init.method||"GET"});
  if(url==="https://oauth2.googleapis.com/token")
   return new Response(JSON.stringify({access_token:"access-ephemeral",expires_in:3600}));
  if(init.method==="POST"){
   assert.match(url,/^https:\/\/www\.googleapis\.com\/drive\/v3\/files\?fields=/);
   assert.equal(init.headers.authorization,"Bearer access-ephemeral");
   const meta=JSON.parse(init.body);
   assert.deepEqual(meta,{name:"Lunaris Licita",mimeType:"application/vnd.google-apps.folder",
    appProperties:{licita_company:"tenant-a",licita_purpose:"primary_docs"}});
   assert.equal(meta.parents,undefined,"must create only in authorized account root");
   return new Response(JSON.stringify({id:"folderNew12345",name:"Lunaris Licita",
    mimeType:"application/vnd.google-apps.folder"}),{status:200});
  }
  assert.match(url,/\/drive\/v3\/files\/folderNew12345/);
  return new Response(JSON.stringify({id:"folderNew12345",name:"Lunaris Licita",
   mimeType:"application/vnd.google-apps.folder",trashed:false,
   capabilities:{canAddChildren:true}}),{status:200});
 };
 const result=await createDriveFolder(database,env,"tenant-a","user-a",
  "Lunaris Licita",2,fetcher);
 assert.deepEqual(result,{folderId:"folderNew12345",folderName:"Lunaris Licita",version:3});
 // chooseFolder consulta novo access token antes de confirmar pasta gravavel.
 // A autenticação OAuth também é POST; somente um POST cria a pasta no Drive.
 assert.equal(calls.filter(x=>x.url==="https://oauth2.googleapis.com/token"&&
  x.method==="POST").length,2);
 assert.equal(calls.filter(x=>x.method==="POST"&&
  x.url.startsWith("https://www.googleapis.com/drive/v3/files?")).length,1);
 assert.equal(ops.length,1,"somente a escolha CAS grava o vinculo da pasta no D1");
 assert.equal(ops[0].args[0],"folderNew12345");
 assert.equal(ops[0].args[3],"tenant-a");
});
test("create folder refuses invalid names, stale version and configured folders before Google write",async()=>{
 const refresh=await seal(env,"refresh-value","drive-refresh:tenant-a");
 const ops=[],database=db({...row,pasta_id:null,pasta_nome:null,
  refresh_ciphertext:refresh.ciphertext,refresh_iv:refresh.iv},ops);
 let posts=0;
 const fetcher=async(url,init={})=>{
  if(url==="https://oauth2.googleapis.com/token")
   return new Response(JSON.stringify({access_token:"access-ephemeral",expires_in:3600}));
  if(init.method==="POST"){posts++;throw Error("should not create folder");}
  throw Error("unexpected Drive GET in negative test: "+url);
 };
 for(const invalid of ["","  Nome  ","x","../up","Lunaris/2026","Nome\ncontaminado"])
  await assert.rejects(()=>createDriveFolder(database,env,"tenant-a","user-a",
   invalid,2,fetcher),e=>e.code==="drive_folder_name_invalid");
 await assert.rejects(()=>createDriveFolder(database,env,"tenant-a","user-a",
  "Lunaris Licita",1,fetcher),e=>e.code==="drive_connection_conflict");
 const configured=db({...row,refresh_ciphertext:refresh.ciphertext,refresh_iv:refresh.iv});
 await assert.rejects(()=>createDriveFolder(configured,env,"tenant-a","user-a",
  "Lunaris Licita",2,fetcher),e=>e.code==="drive_folder_already_configured");
 assert.equal(posts,0);
 assert.equal(ops.length,0);
});
test("create folder network failure reports uncertainty without retry or delete",async()=>{
 const refresh=await seal(env,"refresh-value","drive-refresh:tenant-a");
 const database=db({...row,pasta_id:null,pasta_nome:null,
  refresh_ciphertext:refresh.ciphertext,refresh_iv:refresh.iv});
 let attempts=0;
 const fetcher=async(url,init={})=>{
  if(url==="https://oauth2.googleapis.com/token")
   return new Response(JSON.stringify({access_token:"access-ephemeral",expires_in:3600}));
  if(init.method==="POST"&&url.startsWith("https://www.googleapis.com/drive/v3/files?")){
   attempts++;throw Error("connection reset");
  }
  throw Error("unexpected Google endpoint: "+url);
 };
 await assert.rejects(()=>createDriveFolder(database,env,"tenant-a","user-a",
  "Lunaris Licita",2,fetcher),e=>e.code==="drive_folder_creation_uncertain");
 assert.equal(attempts,1);
});
test("27/11: refresh token expirado/revogado pede reconexão do Drive, sem tratar como indisponível",async()=>{
 const refresh=await seal(env,"refresh-value","drive-refresh:tenant-a");
 const database=db({...row,refresh_ciphertext:refresh.ciphertext,refresh_iv:refresh.iv});
 let googleCalled=false;
 const f=async(url)=>{
  if(url==="https://oauth2.googleapis.com/token")
   return new Response(JSON.stringify({error:"invalid_grant",error_description:"Token has been expired or revoked."}),{status:400});
  googleCalled=true;return new Response("x");
 };
 await assert.rejects(()=>driveDownload(database,env,"tenant-a","googleFile12345",10,"a".repeat(64),f),
  e=>e.code==="drive_reconnect_required"&&e.status===409);
 assert.equal(googleCalled,false);
 const other=async()=>new Response(JSON.stringify({error:"temporarily_unavailable"}),{status:503});
 await assert.rejects(()=>driveDownload(database,env,"tenant-a","googleFile12345",10,"a".repeat(64),other),
  e=>e.code==="drive_token_rejected");
});
