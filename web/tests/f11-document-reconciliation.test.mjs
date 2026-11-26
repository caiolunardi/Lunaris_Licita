// F11D: pruebas puramente locais. Nunca acessa Google/D1 remoto.
import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,sign,webcrypto} from "node:crypto";
import {createF11AttachmentHandler,f11AttachmentSpec}
 from "../ui/worker/f11-document-reconciliation.mjs";
import {sha256} from "../ui/worker/f8-drive-service.mjs";
import {hashIntent,DomainError} from "../src/r7/domain.mjs";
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
function makeDB({active=0,stage="CONFERENCIA",refExists=true,ownerExists=true,
 recoverOperation=null}={}){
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
      if(sql.includes("SELECT tipo,hash_pedido,estado,ator_id,plano_json,criado_em "+
       "FROM operacoes"))return recoverOperation;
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

async function recoveryFixture(overrides={}){
 const plan={schema:"f11d-v1",lotId:"job-001",referenceId:"attachment-f11",
  sourceTab:"Boletos",sourceField:"Arquivo",sourceId:"boleto-001",
  ownerId:"title-001",ownerColumn:"titulo_pagar_id",role:"BOLETO",kind:"BOLETO",
  name:"TESTE.pdf",size:PDF.length,sha256:await sha256(PDF),
  documentId:"f11-doc-test",versionId:"f11-version-test",
  linkId:"f11-link-test",locationId:"f11-location-test",...overrides};
 const hash=await hashIntent("F11_RECONCILIAR_DOCUMENTO",[
  plan.lotId,plan.referenceId,plan.sourceTab,plan.sourceField,
  plan.ownerId,plan.role,plan.name,plan.sha256,plan.size]);
 return {plan,operation:{tipo:"F11_RECONCILIAR_DOCUMENTO",
  hash_pedido:hash,estado:"PENDENTE",ator_id:"actor-admin",
  plano_json:JSON.stringify(plan),criado_em:"2026-01-01T00:00:00.000Z"}};
}
test("recover: existing Drive PDF commits typed link without re-upload",async()=>{
 const {operation}=await recoveryFixture(),db=makeDB({recoverOperation:operation});
 let copyCalls=0;
 const recovery=createF11AttachmentHandler({fetchKeys,
  uploadToDrive:async()=>{throw Error("must never reupload")},
  findUploadedDriveFile:async(_db,_env,tenant,plan)=>{
   copyCalls++;assert.equal(tenant,COMPANY);
   assert.equal(plan.referenceId,"attachment-f11");return "googleFile12345";
  }});
 const response=await recovery(request("recover",{method:"POST",headers:{
  origin:ORIGIN,"content-type":"application/json"},
  bytes:JSON.stringify({intentId:"uuid-safe-test"})}),makeEnv(db.database));
 assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
 assert.deepEqual(await response.json(),{
  referenceId:"attachment-f11",intentId:"uuid-safe-test",verified:true,recovered:true});
 assert.equal(copyCalls,1);assert.equal(db.state.writes,0);
 assert.equal(db.state.batchCount,1);
});
test("recover: reservation must settle before reading Google Drive",async()=>{
 const {operation}=await recoveryFixture(),db=makeDB({recoverOperation:{
  ...operation,criado_em:new Date().toISOString()}});
 let called=false;
 const recovery=createF11AttachmentHandler({fetchKeys,
  findUploadedDriveFile:async()=>{called=true;throw Error("must not run")}});
 const response=await recovery(request("recover",{method:"POST",headers:{
  origin:ORIGIN,"content-type":"application/json"},
  bytes:JSON.stringify({intentId:"uuid-safe-test"})}),makeEnv(db.database));
 assert.equal(response.status,409);assert.equal(called,false);
 assert.equal((await response.json()).error,"f11_recovery_settlement_pending");
 assert.equal(db.state.batchCount,0);
});
test("recover: mismatched original reference cannot be paired with a Drive file",async()=>{
 const {operation}=await recoveryFixture({ownerId:"another-title"});
 const db=makeDB({recoverOperation:operation});
 let fetched=false;
 const recovery=createF11AttachmentHandler({fetchKeys,
  findUploadedDriveFile:async()=>{fetched=true;return "googleFile12345"}});
 const response=await recovery(request("recover",{method:"POST",headers:{
  origin:ORIGIN,"content-type":"application/json"},
  bytes:JSON.stringify({intentId:"uuid-safe-test"})}),makeEnv(db.database));
 assert.equal(response.status,409);assert.equal(fetched,false);
 assert.equal((await response.json()).error,"f11_recovery_reference_changed");
 assert.equal(db.state.batchCount,0);
});
test("recover: missing or ambiguous Drive copy remains pending and locked",async()=>{
 const {operation}=await recoveryFixture();
 for(const code of ["f11_recovery_copy_missing","f11_recovery_drive_ambiguous"]){
  const db=makeDB({recoverOperation:operation});
  const recovery=createF11AttachmentHandler({fetchKeys,
   findUploadedDriveFile:async()=>{throw new DomainError(code,409)}});
  const response=await recovery(request("recover",{method:"POST",headers:{
   origin:ORIGIN,"content-type":"application/json"},
   bytes:JSON.stringify({intentId:"uuid-safe-test"})}),makeEnv(db.database));
  assert.equal(response.status,409);assert.equal((await response.json()).error,code);
  assert.equal(db.state.batchCount,0);
 }
});
test("recover: invalid request cannot touch Drive or commit",async()=>{
 const {operation}=await recoveryFixture();
 for(const bytes of ["{}",JSON.stringify({intentId:"safe",extra:true}),"not-json"]){
  const db=makeDB({recoverOperation:operation});
  const recovery=createF11AttachmentHandler({fetchKeys,
   findUploadedDriveFile:async()=>{throw Error("not reachable")}});
  const response=await recovery(request("recover",{method:"POST",headers:{
   origin:ORIGIN,"content-type":"application/json"},bytes}),makeEnv(db.database));
  assert.equal(response.status,400);
  assert.equal(db.state.batchCount,0);
 }
});


test("PDF Blob size header works without Content-Length; actual bytes remain authoritative",async()=>{
 const db=makeDB(),digest=await sha256(PDF);
 let uploads=0;
 const h={"origin":ORIGIN,"content-type":"application/pdf","x-doc-size":String(PDF.length),
  "x-f11-reference-id":"attachment-f11","x-doc-intent":"blob-size-test",
  "x-doc-name":"TESTE.pdf","x-content-sha256":digest};
 const positive=createF11AttachmentHandler({fetchKeys,
  uploadToDrive:async()=>{uploads++;return "googleFile12345";}});
 const req=request("upload",{method:"POST",headers:h});
 assert.equal(req.headers.get("content-length"),null,
  "test must exercise browser-like missing Content-Length");
 const res=await positive(req,makeEnv(db.database));
 assert.equal(res.status,201,JSON.stringify(await res.clone().json()));
 assert.equal((await res.json()).verified,true);
 assert.equal(uploads,1);
 assert.equal(db.state.batchCount,1);
});
test("PDF conflicting Content-Length and Blob size rejects before D1 reservation",async()=>{
 const db=makeDB();
 const h={"origin":ORIGIN,"content-type":"application/pdf",
  "content-length":String(PDF.length+1),"x-doc-size":String(PDF.length),
  "x-f11-reference-id":"attachment-f11","x-doc-intent":"conflicting-size-test",
  "x-doc-name":"TESTE.pdf","x-content-sha256":await sha256(PDF)};
 const res=await handler(request("upload",{method:"POST",headers:h}),makeEnv(db.database));
 assert.equal(res.status,400);
 assert.equal((await res.json()).error,"f11_invalid_pdf");
 assert.equal(db.state.writes,0);
 assert.equal(db.state.batchCount,0);
});
test("PDF body larger than declared size fails before Drive or D1 reservation",async()=>{
 const db=makeDB(),digest=await sha256(PDF);
 const h={"origin":ORIGIN,"content-type":"application/pdf","x-doc-size":"5",
  "x-f11-reference-id":"attachment-f11","x-doc-intent":"wrong-size-test",
  "x-doc-name":"TESTE.pdf","x-content-sha256":digest};
 const res=await handler(request("upload",{method:"POST",headers:h}),makeEnv(db.database));
 assert.equal(res.status,409);
 assert.equal((await res.json()).error,"f11_pdf_integrity_mismatch");
 assert.equal(db.state.writes,0);
 assert.equal(db.state.batchCount,0);
});
test("oversized untrusted PDF stream fails at 8 MiB before reservation",async()=>{
 const db=makeDB(),overlong=new Uint8Array(8*1024*1024+1);
 overlong.set(new TextEncoder().encode("%PDF-"),0);
 const h={"origin":ORIGIN,"content-type":"application/pdf","x-doc-size":"5",
  "x-f11-reference-id":"attachment-f11","x-doc-intent":"oversize-body-test",
  "x-doc-name":"TESTE.pdf","x-content-sha256":"a".repeat(64)};
 const res=await handler(request("upload",{method:"POST",headers:h,bytes:overlong}),
  makeEnv(db.database));
 assert.equal(res.status,413);
 assert.equal((await res.json()).error,"f11_pdf_too_large");
 assert.equal(db.state.writes,0);
 assert.equal(db.state.batchCount,0);
});


test("batch changes anomalous confirms full D1 readback before responding 201",async()=>{
 const db=makeDB(),digest=await sha256(PDF);
 let uploads=0,readbacks=0;
 const originalPrepare=db.database.prepare;
 db.database.prepare=function(sql){
  if(sql.includes("SELECT 1 AS verified FROM operacoes o")){
   return {bind(...args){
    assert.equal(args.length,22,"full D1 readback must bind every proof");
    return {async first(){readbacks++;return {verified:1};}};
   }};
  }
  return originalPrepare.call(db.database,sql);
 };
 db.database.batch=async(statements)=>{
  db.state.batchCount++;
  return statements.map((_,i)=>({success:true,meta:{changes:i===0?2:1}}));
 };
 const positive=createF11AttachmentHandler({fetchKeys,
  uploadToDrive:async()=>{uploads++;return "googleFile12345";}});
 const response=await positive(request("upload",{method:"POST",headers:{
  origin:ORIGIN,"content-type":"application/pdf","x-doc-size":String(PDF.length),
  "x-f11-reference-id":"attachment-f11","x-doc-intent":"anomalous-readback-test",
  "x-doc-name":"TESTE.pdf","x-content-sha256":digest
 }}),makeEnv(db.database));
 assert.equal(response.status,201,await response.clone().text());
 assert.equal((await response.json()).verified,true);
 assert.equal(uploads,1);assert.equal(readbacks,1);assert.equal(db.state.batchCount,1);
});
test("batch changes anomalous with incomplete D1 readback remains 409",async()=>{
 const db=makeDB(),digest=await sha256(PDF);
 let checked=0;
 const originalPrepare=db.database.prepare;
 db.database.prepare=function(sql){
  if(sql.includes("SELECT 1 AS verified FROM operacoes o"))
   return {bind(){return {async first(){checked++;return null;}}}};
  return originalPrepare.call(db.database,sql);
 };
 db.database.batch=async(statements)=>{
  db.state.batchCount++;
  return statements.map((_,i)=>({success:true,meta:{changes:i===3?0:1}}));
 };
 const positive=createF11AttachmentHandler({fetchKeys,
  uploadToDrive:async()=> "googleFile12345"});
 const res=await positive(request("upload",{method:"POST",headers:{
  origin:ORIGIN,"content-type":"application/pdf","x-doc-size":String(PDF.length),
  "x-f11-reference-id":"attachment-f11","x-doc-intent":"anomalous-readback-incomplete",
  "x-doc-name":"TESTE.pdf","x-content-sha256":digest
 }}),makeEnv(db.database));
 assert.equal(res.status,409);
 assert.equal((await res.json()).error,"f11_db_uncertain_check_progress");
 assert.equal(checked,1);assert.equal(db.state.batchCount,1);
});

test("R155: F11D Drive scope flag enables only F11D, never the general F8 document flow",async()=>{
 const {driveFileRuntime}=await import("../ui/worker/f8-drive-service.mjs");
 const {f11DriveRuntimeAllowed}=await import("../ui/worker/f11-document-reconciliation.mjs");
 const base={...makeEnv(makeDB().database),LICITA_PROD_F8_DRIVE_ENABLED:undefined};
 const scoped={...base,LICITA_PROD_F11_DRIVE_SCOPE:"f11d_drive_only"};
 const req=request("list");
 assert.equal(driveFileRuntime(req,scoped),null,"F8 geral continua desligado");
 assert.equal(f11DriveRuntimeAllowed(req,scoped),true);
 assert.equal(f11DriveRuntimeAllowed(req,base),false);
 for(const extra of [{LICITA_PROD_F11_DRIVE_SCOPE:"x"},{LICITA_PROD_F8_ENABLED:"f8_r2_write_live"},
  {F8_RUNTIME_ENABLED:"1"},{R2:{get(){},put(){}}},{LICITA_DRIVE_CONNECT_ENABLED:undefined},{DRIVE_TOKEN_ENCRYPTION_KEY:undefined}])
  assert.equal(f11DriveRuntimeAllowed(req,{...scoped,...extra}),false,JSON.stringify(Object.keys(extra)));
 const db=makeDB();
 const ok=await handler(request("list"),{...scoped,DB:db.database});
 assert.equal(ok.status,200);assert.equal(db.state.writes,0);
 const off=await handler(request("list"),{...base,DB:makeDB().database});
 assert.equal(off.status,503);assert.equal((await off.json()).error,"f11_attachment_disabled");
});
// R156: leitura independente dos bytes do PDF migrado direto do Drive (somente GET, sem escrita).
function contentDB(options={},row={id:"attachment-f11",versao_id:"ver-1",sha256:"0".repeat(64),
 tamanho_bytes:PDF.byteLength,drive_file_id:"drive-file-1"}){
 const base=makeDB(options),seen=[];
 const database={...base.database,prepare(sql){
  if(sql.includes("v.id AS versao_id"))return {bind(...args){seen.push(args);return {async first(){return row;}};}};
  return base.database.prepare(sql);
 }};
 return {...base,database,seen};
}
test("R156: content/<ref> devolve os bytes lidos do Drive pela conexao oficial, sem escrita",async()=>{
 const digest=await sha256(PDF);
 const calls=[];
 const h=createF11AttachmentHandler({fetchKeys,
  uploadToDrive:async()=>{throw Error("upload proibido");},
  downloadFromDrive:async(db,env,company,fileId,size,sha)=>{calls.push({company,fileId,size,sha});return PDF;}});
 const db=contentDB({}, {id:"attachment-f11",versao_id:"ver-1",sha256:digest,tamanho_bytes:PDF.byteLength,drive_file_id:"drive-file-1"});
 const r=await h(request("content/attachment-f11"),makeEnv(db.database));
 assert.equal(r.status,200);
 assert.deepEqual(new Uint8Array(await r.arrayBuffer()),PDF);
 assert.equal(r.headers.get("cache-control"),"private, no-store, max-age=0");
 assert.equal(r.headers.get("content-type"),"application/octet-stream");
 assert.equal(r.headers.get("x-f11-reference-id"),"attachment-f11");
 assert.deepEqual(calls,[{company:COMPANY,fileId:"drive-file-1",size:PDF.byteLength,sha:digest}]);
 assert.deepEqual(db.seen[0],[COMPANY,"job-001","attachment-f11"]);
 assert.equal(db.state.writes,0);assert.equal(db.state.batchCount,0);
});
test("R156: content exige GET, gates F11D, empresa inativa, CONFERENCIA e anexo VERIFICADO",async()=>{
 const h=createF11AttachmentHandler({fetchKeys,downloadFromDrive:async()=>{throw Error("nao deve ler o Drive");}});
 const env=d=>makeEnv(d.database);
 assert.equal((await h(request("content/attachment-f11",{method:"POST"}),env(contentDB()))).status,405);
 assert.equal((await h(request("content/attachment-f11",{hasJWT:false}),env(contentDB()))).status,401);
 for(const off of [{LICITA_PROD_F11_ATTACHMENT_RECONCILE_ENABLED:undefined},{LICITA_PROD_F11_BATCHED_ENABLED:undefined}])
  assert.equal((await h(request("content/attachment-f11"),{...env(contentDB()),...off})).status,503);
 for(const o of [{active:1},{stage:"EM_ANDAMENTO"},{stage:"LIBERADO"}])
  assert.ok([403,409].includes((await h(request("content/attachment-f11"),env(contentDB(o)))).status),JSON.stringify(o));
 assert.equal((await h(request("content/attachment-f11",{company:"outra-empresa"}),env(contentDB()))).status,503);
 const missing=await h(request("content/attachment-f11"),env(contentDB({},null)));
 assert.equal(missing.status,404);assert.equal((await missing.json()).error,"f11_attachment_not_verified");
 for(const bad of ["content","content/","content/a/b","content/a.b"])
  assert.equal(await h(request(bad),env(contentDB())),null,bad);
});
test("R156: content nunca entrega bytes divergentes do registrado (conflito de integridade 409)",async()=>{
 const {DomainError:DE}=await import("../src/r7/domain.mjs");
 const h=createF11AttachmentHandler({fetchKeys,downloadFromDrive:async()=>{throw new DE("drive_integrity_conflict",409);}});
 const r=await h(request("content/attachment-f11"),makeEnv(contentDB().database));
 assert.equal(r.status,409);assert.equal((await r.json()).error,"drive_integrity_conflict");
 const h2=createF11AttachmentHandler({fetchKeys,downloadFromDrive:async()=>{throw Error("rede");}});
 const r2=await h2(request("content/attachment-f11"),makeEnv(contentDB().database));
 assert.equal(r2.status,503);assert.equal((await r2.json()).error,"f11_attachment_content_unavailable");
});
