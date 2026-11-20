// F11D recovery: Google Drive APIs simuladas em memoria; zero rede real.
import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {seal,sha256} from "../ui/worker/f8-drive-service.mjs";
import {findF11DriveCopy} from "../ui/worker/f11-drive-recovery.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;

const company="tenant-recovery";
const folder="folderGoogle12345";
const documentId="f11-doc-synthetic";
const versionId="f11-version-synthetic";
const fileId="googleFile12345";
const bytes=new TextEncoder().encode("%PDF-1.7\nTESTE DE RECUPERACAO\n");
const key=Buffer.from(Array.from({length:32},(_,i)=>i+1)).toString("base64");
const env={GOOGLE_DRIVE_CLIENT_ID:"test-id",GOOGLE_DRIVE_CLIENT_SECRET:"test-secret",
 DRIVE_TOKEN_ENCRYPTION_KEY:key};
const plan={documentId,versionId,name:"TESTE - F11D.pdf",size:bytes.length,sha256:""};
async function fixture(){
 const refresh=await seal(env,"fake-google-refresh","drive-refresh:"+company);
 const db={prepare(sql){
  assert.ok(sql.includes("FROM f8_drive_conexoes"),sql);
  return {bind:(tenant)=>{assert.equal(tenant,company);return{
   first:async()=>({empresa_id:company,pasta_id:folder,pasta_nome:"Arquivos",
    refresh_ciphertext:refresh.ciphertext,refresh_iv:refresh.iv,versao:1})
  };}};
 }};
 const finalPlan={...plan,sha256:await sha256(bytes)};
 return {db,finalPlan};
}
function candidate(changes={}){
 return {id:fileId,name:plan.name,mimeType:"application/pdf",size:String(bytes.length),
  trashed:false,parents:[folder],
  appProperties:{licita_company:company,licita_document:documentId,
   licita_version:versionId},...changes};
}
function google({files=[candidate()],nextPageToken,content=bytes}={}){
 const calls=[];
 const fetcher=async(url,options={})=>{
  calls.push({url:String(url),options});
  if(String(url)==="https://oauth2.googleapis.com/token")
   return new Response(JSON.stringify({access_token:"fake-token",expires_in:3600}),
    {status:200,headers:{"content-type":"application/json"}});
  if(String(url).startsWith("https://www.googleapis.com/drive/v3/files?")){
   const parsed=new URL(String(url)),query=parsed.searchParams.get("q");
   assert.ok(query.includes(folder));
   assert.ok(query.includes(documentId));
   assert.equal(parsed.searchParams.get("pageSize"),"100");
   assert.equal(options.headers.authorization,"Bearer fake-token");
   return new Response(JSON.stringify({files,...(nextPageToken?{nextPageToken}:{})}),
    {status:200,headers:{"content-type":"application/json"}});
  }
  if(String(url).includes("/drive/v3/files/"+fileId+"?")){
   assert.equal(options.headers.authorization,"Bearer fake-token");
   return new Response(content,{status:200,
    headers:{"content-length":String(content.length)}});
  }
  throw Error("Unexpected Google endpoint: "+url);
 };
 return {fetcher,calls};
}
test("finds exactly one app-owned Drive copy and independently reads exact PDF bytes",async()=>{
 const {db,finalPlan}=await fixture();
 const g=google();
 const result=await findF11DriveCopy(db,env,company,finalPlan,g.fetcher);
 assert.equal(result,fileId);
 assert.equal(g.calls.filter(x=>x.url.includes("alt=media")).length,1);
 assert.equal(g.calls.filter(x=>x.url.includes("/upload/")).length,0);
 assert.ok(g.calls.every(x=>x.url.startsWith("https://")));
});
test("missing, duplicate, paginated, trashed and foreign metadata are fail-closed",async()=>{
 const {db,finalPlan}=await fixture();
 const samples=[
  {args:{files:[]},code:"f11_recovery_copy_missing"},
  {args:{files:[candidate(),candidate()]},code:"f11_recovery_drive_ambiguous"},
  {args:{nextPageToken:"otherPage"},code:"f11_recovery_drive_ambiguous"},
  {args:{files:[candidate({trashed:true})]},code:"f11_recovery_copy_missing"},
  {args:{files:[candidate({parents:["otherFolder"]})]},code:"f11_recovery_copy_missing"},
  {args:{files:[candidate({appProperties:{licita_company:"foreign",
   licita_document:documentId,licita_version:versionId}})]},code:"f11_recovery_copy_missing"},
  {args:{files:[candidate({appProperties:{licita_company:company,
   licita_document:documentId,licita_version:"wrong-version"}})]},code:"f11_recovery_copy_missing"}
 ];
 for(const s of samples){
  const g=google(s.args);
  await assert.rejects(()=>findF11DriveCopy(db,env,company,finalPlan,g.fetcher),
   e=>e.code===s.code,s.code);
  assert.equal(g.calls.some(x=>x.url.includes("alt=media")),false,
   "no download for unproven metadata");
 }
});
test("incorrect Drive bytes cannot be recorded as verified",async()=>{
 const {db,finalPlan}=await fixture(),corrupt=bytes.slice();
 corrupt[10]^=1;
 const g=google({content:corrupt});
 await assert.rejects(()=>findF11DriveCopy(db,env,company,finalPlan,g.fetcher),
  e=>e.code==="drive_integrity_conflict");
});
test("invalid recovery intent plan rejected before token or Drive fetch",async()=>{
 const {db,finalPlan}=await fixture();const g=google();
 await assert.rejects(()=>findF11DriveCopy(db,env,company,
  {...finalPlan,size:8*1024*1024+1},g.fetcher),
  e=>e.code==="f11_recovery_invalid_plan");
 assert.equal(g.calls.length,0);
});
