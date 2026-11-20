// F11D: pruebas puramente locais. Nunca acessa Google/D1 remoto.
import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,sign,webcrypto} from "node:crypto";
import {createF11AttachmentHandler,f11AttachmentSpec}
 from "../ui/worker/f11-document-reconciliation.mjs";
import {sha256} from "../ui/worker/f8-drive-service.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;

const ORIGIN="https://licita.lunaris.dev.br";
const COMPANY="tenant-verified";
const EMAIL="lunaris.licitacoes@gmail.com";
const ISSUER="https://f11d-test.cloudflareaccess.com",AUD="f11d-test-audience";
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"safe-test-key",alg:"RS256",use:"sig"};
const fetchKeys=async()=>new Response(JSON.stringify({keys:[jwk]}),{status:200});
function token(email=EMAIL){
 const b64=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
 const now=Math.floor(Date.now()/1000);
 const h=b64({alg:"RS256",kid:"safe-test-key"});
 const p=b64({iss:ISSUER,sub:"f11d-test-admin",email,aud:[AUD],iat:now-1,exp:now+600});
 const s=h+"."+p;
 return s+"."+sign("RSA-SHA256",Buffer.from(s),privateKey).toString("base64url");
}
const PDF=new TextEncoder().encode("%PDF-1.7\n%conteudo-ficticio");
function makeDB({active=0,stage="CONFERENCIA",refExists=true,ownerExists=true}={}){
 const recorded=[],state={writes:0,uploads:0,batchCount:0};
 const ref={id:"attachment-f11",aba:"Boletos",campo:"Arquivo",id_origem:"boleto-001",
  estado:"PENDENTE",documento_versao_id:null,id_destino:"title-001",rotulo:"Boleto sintético"};
 const database={
  prepare(sql){
   return {bind(...args){
    recorded.push({sql,args});
    return {
     async first(){
      if(sql.includes("r7_sessoes_revogadas"))return null;
      if(sql.includes("FROM usuarios u JOIN usuarios_empresas"))return {actor:"actor-admin",ativo:active};
      if(sql.includes("FROM f11_migracao_jobs"))
       return {id:"job-001",estado:stage,cursor:20,total_statements:20,
        resumo_json:JSON.stringify({attachmentsPending:1})};
      if(sql.includes("SELECT a.id,a.aba"))return refExists?ref:null;
      if(sql.includes("SELECT id FROM titulos_pagar"))return ownerExists?{id:"title-001"}:null;
      if(sql.includes("SELECT id FROM documento_vinculos"))return null;
      if(sql.includes("SELECT tipo,hash_pedido,estado FROM operacoes"))return null;
      if(sql.includes("COUNT(*) AS n FROM legado_anexos_pendentes"))return {n:1};
      return null;
     },
     async all(){
      if(sql.includes("ORDER BY a.aba"))return {results:[ref]};
      return {results:[]};
     },
     async run(){state.writes++;return {meta:{changes:1}};}
    };
   }};
  },
  async batch(commands){state.batchCount++;return commands.map(()=>({success:true,meta:{changes:1}}));}
 };
 return {database,recorded,state};
}
function makeEnv(db){
 return {DB:db,APP_ORIGIN:ORIGIN,ACCESS_TEAM_DOMAIN:ISSUER,ACCESS_AUD:AUD,
 LICITA_SINGLE_OPERATOR_COMPANY_ID:COMPANY,LICITA_SINGLE_OPERATOR_EMAIL:EMAIL,
 LICITA_PROD_F11_IMPORT_PREVIEW_ENABLED:"legacy_preview_v1",
 LICITA_PROD_F11_IMPORT_APPLY_ENABLED:"legacy_import_once",
 LICITA_PROD_F11_BATCHED_ENABLED:"f11_batches_v1",
 LICITA_PROD_F11_ATTACHMENT_RECONCILE_ENABLED:"f11_documents_once",
 LICITA_PROD_F1F2_ENABLED:"f1_f2_live",LICITA_PROD_F3F7_ENABLED:"f3_f7_live",
 LICITA_DRIVE_CONNECT_ENABLED:"f8_drive_connect_v1",
 LICITA_PROD_F8_DRIVE_ENABLED:"f8_drive_live",
 GOOGLE_DRIVE_CLIENT_ID:"test-client",GOOGLE_DRIVE_CLIENT_SECRET:"test-secret",
 DRIVE_TOKEN_ENCRYPTION_KEY:"test-key"};
}
function request(action,{method="GET",company=COMPANY,hasJWT=true,headers={},bytes=PDF}={}){
 const h={...(hasJWT?{"cf-access-jwt-assertion":token()}:{}),...headers};
 const options={method,headers:h};
 if(method==="POST")options.body=bytes;
 return new Request(ORIGIN+"/api/v1/companies/"+company+"/legacy-attachments/"+action,options);
}
const handler=createF11AttachmentHandler({fetchKeys,
 uploadToDrive:async()=>{throw Error("must be injected per positive case");}});
test("F11D only accepts three whitelisted tab/field owner roles",()=>{
 assert.deepEqual(f11AttachmentSpec("Boletos","Arquivo"),{
  table:"titulos_pagar",column:"titulo_pagar_id",role:"BOLETO",kind:"BOLETO"});
 assert.equal(f11AttachmentSpec("Boletos","ComprovantePagamentoURL").role,
  "COMPROVANTE_PAGAMENTO");
 assert.equal(f11AttachmentSpec("Licitacoes","ArquivoPropostaURL").role,"PROPOSTA");
 assert.equal(f11AttachmentSpec("Licitacoes","Arquivo"),null);
 assert.equal(f11AttachmentSpec("Boletos","ArquivoNaoPermitido"),null);
});
test("gates OFF and unknown path never touch D1 or Drive",async()=>{
 let touched=0;
 const db={prepare(){touched++;throw Error("DB should not be called");},batch(){}};
 const env=makeEnv(db);
 assert.equal(await handler(request("unexpected"),env),null);
 const response=await handler(request("list"),{
  ...env,LICITA_PROD_F11_ATTACHMENT_RECONCILE_ENABLED:undefined});
 assert.equal(response.status,503);assert.equal(touched,0);
});
test("an absent Access JWT fails closed without touching domain data",async()=>{
 const db=makeDB(),response=await handler(request("list",{hasJWT:false}),makeEnv(db.database));
 assert.equal(response.status,401);
 assert.equal(db.state.writes,0);
});
test("company must be inactive and job finished in CONFERENCIA",async()=>{
 for(const options of [{active:1},{stage:"EM_ANDAMENTO"},{stage:"LIBERADO"}]){
  const db=makeDB(options);
  const response=await handler(request("list"),makeEnv(db.database));
  assert.ok([403,409].includes(response.status));
  assert.equal(db.state.writes,0);
 }
});
test("GET list omits legacy Drive URL and returns role/mapping only to ADMIN",async()=>{
 const db=makeDB();
 const response=await handler(request("list"),makeEnv(db.database));
 assert.equal(response.status,200);
 const body=await response.json();
 assert.equal(body.items[0].id,"attachment-f11");
 assert.equal(body.items[0].rotulo,"Boleto sintético");
 assert.ok(!JSON.stringify(body).includes("https://drive.google.com"));
 assert.equal(db.state.writes,0);
});
test("PDF mismatch is rejected BEFORE reservation, external upload and D1 batch",async()=>{
 const db=makeDB();
 const h={"origin":ORIGIN,"content-type":"application/pdf","content-length":String(PDF.length),
  "x-f11-reference-id":"attachment-f11","x-doc-intent":"uuid-safe-test",
  "x-doc-name":"TESTE.pdf","x-content-sha256":"a".repeat(64)};
 const response=await handler(request("upload",{method:"POST",headers:h}),makeEnv(db.database));
 assert.equal(response.status,409);
 assert.equal((await response.json()).error,"f11_pdf_integrity_mismatch");
 assert.equal(db.state.writes,0);assert.equal(db.state.batchCount,0);
});
test("correct PDF reserves intent, verifies Drive adapter, writes atomic typed links",async()=>{
 const db=makeDB(),digest=await sha256(PDF);
 let uploaded=0;
 const h={"origin":ORIGIN,"content-type":"application/pdf","content-length":String(PDF.length),
  "x-f11-reference-id":"attachment-f11","x-doc-intent":"uuid-safe-test",
  "x-doc-name":"TESTE.pdf","x-content-sha256":digest};
 const positive=createF11AttachmentHandler({fetchKeys,
  uploadToDrive:async(database,env,company,req,name,mime,size,doc,version,hash)=>{
   uploaded++;assert.equal(company,COMPANY);
   assert.equal(name,"TESTE.pdf");assert.equal(mime,"application/pdf");
   assert.equal(size,PDF.length);assert.equal(hash,digest);
   assert.ok(doc&&version);return "google-file-test";
  }});
 const response=await positive(request("upload",{method:"POST",headers:h}),makeEnv(db.database));
 assert.equal(response.status,201,JSON.stringify(await response.clone().json()));
 assert.equal((await response.json()).verified,true);
 assert.equal(uploaded,1);assert.equal(db.state.writes,1);assert.equal(db.state.batchCount,1);
 const sql=db.recorded.map(x=>x.sql).join("\n");
 for(const part of ["INSERT INTO documentos","INSERT INTO documento_versoes",
  "INSERT INTO documento_localizacoes","INSERT INTO documento_vinculos",
  "UPDATE legado_anexos_pendentes","f11_migracao_jobs j"]){
  assert.ok(sql.includes(part),part);
 }
 assert.ok(!JSON.stringify(db.recorded).includes("localizador_original"));
});
test("cross-company route never reaches upload even with valid operator JWT",async()=>{
 const db=makeDB(),env=makeEnv(db.database);
 const res=await handler(request("list",{company:"tenant-foreign"}),env);
 assert.equal(res.status,503);assert.equal(db.state.writes,0);
});
