// F8 Drive — sem chamar Google nem D1 remoto. Node 22+.
import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {driveSettingsEnabled,seal,unseal,sha256,driveUpload,driveDownload,
 chooseFolder,connectionPublic} from "../ui/worker/f8-drive-service.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const key=Buffer.from(Array.from({length:32},(_,i)=>i+1)).toString("base64");
const env={GOOGLE_DRIVE_CLIENT_ID:"client-test",GOOGLE_DRIVE_CLIENT_SECRET:"secret-test",
 DRIVE_TOKEN_ENCRYPTION_KEY:key,DRIVE_PICKER_API_KEY:"picker-test",
 APP_ORIGIN:"https://licita.lunaris.dev.br",
 LICITA_DRIVE_CONNECT_ENABLED:"f8_drive_connect_v1",
 LICITA_PROD_F8_DRIVE_ENABLED:"f8_drive_live",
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
