// F11D — HTTP Workerd/D1 LOCAL com JWT Access RS256 e falso Drive.
// NUNCA publica, acessa rede, real Google Drive, Cloudflare PROD ou snapshot privado.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {generateKeyPairSync,sign,webcrypto} from "node:crypto";
import {Miniflare} from "miniflare";
import {buildLegacyImportPlan} from "../src/r7/legacy-import-plan.mjs";
import {completeBook} from "../tests/fixtures/f11-book.mjs";
import {sha256} from "../ui/worker/f8-drive-service.mjs";
import {requireCompanyRole} from "../src/r7/security.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;

const ORIGIN="https://licita.lunaris.dev.br"; // So dispatchFetch local; NUNCA rede externa.
const COMPANY="f11d-http-local-company";
const EMAIL="lunaris.licitacoes@gmail.com";
const ISSUER="https://f11d-http-local.cloudflareaccess.com";
const AUDIENCE="f11d-http-local-only";
const SUBJECT="f11d-http-local-admin";
const PDF=new TextEncoder().encode("%PDF-1.7\nTESTE LOCAL F11D SEM DADOS REAIS\n");
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),
 kid:"f11d-local-workerd",alg:"RS256",use:"sig"};
let mf,db,plan,attachmentId;

function token({email=EMAIL,subject=SUBJECT,expired=false,badSignature=false}={}){
 const encode=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
 const now=Math.floor(Date.now()/1000);
 const h=encode({alg:"RS256",kid:jwk.kid});
 const p=encode({iss:ISSUER,sub:subject,email,aud:[AUDIENCE],
  iat:now-2,exp:expired?now-1:now+600});
 const data=h+"."+p;
 const signature=sign("RSA-SHA256",Buffer.from(data),privateKey).toString("base64url");
 return data+"."+(badSignature?signature.slice(0,-2)+"xx":signature);
}
function split(sql){
 const py=["import sqlite3,json,sys","text='';parts=[]",
  "for line in sys.stdin:",
  "  if line.lstrip().startswith('--'):continue",
  "  text+=line",
  "  if sqlite3.complete_statement(text.strip()):parts.append(text.strip());text=''",
  "if text.strip():raise RuntimeError('SQL incompleto')",
  "print(json.dumps(parts))"].join("\n");
 const bin=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
 return JSON.parse(execFileSync(bin,["-c",py],{
  input:sql,encoding:"utf8",windowsHide:true,maxBuffer:12*1024*1024}));
}
async function call(action="list",{
 method="GET",jwt=token(),company=COMPANY,origin=ORIGIN,
 headers={},body,hostname=ORIGIN}={}){
 const h={...(jwt?{"cf-access-jwt-assertion":jwt}:{}),
  ...(method==="POST"?{origin}:{}),...headers};
 return mf.dispatchFetch(hostname+"/api/v1/companies/"+company+
  "/legacy-attachments/"+action,{method,headers:h,...(body!==undefined?{body}:{})});
}

before(async()=>{
 mf=new Miniflare({scriptPath:"web/ui/worker/f11d-http-local-entry.mjs",
  modules:true,modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],
  // Compatibilidade minima suportada pelo binario Workerd local (2026-08-06).
  // NAO alterar wrangler.jsonc da producao (2026-11-06).
  compatibilityDate:"2026-08-06",cf:false,
  d1Databases:{DB:"b6bfc20d-0000-4000-8000-000000000018"},
  bindings:{
   APP_ORIGIN:ORIGIN,ACCESS_TEAM_DOMAIN:ISSUER,ACCESS_AUD:AUDIENCE,
   F11D_TEST_JWKS_PUBLIC:JSON.stringify({keys:[jwk]}),
   LICITA_SINGLE_OPERATOR_COMPANY_ID:COMPANY,
   LICITA_SINGLE_OPERATOR_EMAIL:EMAIL,
   LICITA_PROD_F1F2_ENABLED:"f1_f2_live",
   LICITA_PROD_F3F7_ENABLED:"f3_f7_live",
   LICITA_PROD_F11_IMPORT_PREVIEW_ENABLED:"legacy_preview_v1",
   LICITA_PROD_F11_BATCHED_ENABLED:"f11_batches_v1",
   LICITA_PROD_F11_ATTACHMENT_RECONCILE_ENABLED:"f11_documents_once",
   LICITA_DRIVE_CONNECT_ENABLED:"f8_drive_connect_v1",
   LICITA_PROD_F8_DRIVE_ENABLED:"f8_drive_live",
   GOOGLE_DRIVE_CLIENT_ID:"LOCAL-NO-NETWORK",
   GOOGLE_DRIVE_CLIENT_SECRET:"LOCAL-NO-NETWORK",
   DRIVE_TOKEN_ENCRYPTION_KEY:"LOCAL-NO-NETWORK"
  }});
 db=await mf.getD1Database("DB");
 const migrations=readdirSync("migrations").filter(x=>/^00\d\d_.*\.sql$/.test(x)).sort();
 assert.ok(migrations.includes("0018_f11d_intencoes_pendentes.sql"));
 for(const name of migrations){
  const statements=split(readFileSync("migrations/"+name,"utf8"));
  for(const [idx,statement] of statements.entries()){
   try{await db.prepare(statement).run();}
   catch(e){throw Error(name+" #"+idx+" "+String(e));}
  }
 }
 await db.prepare("INSERT INTO empresas(id,nome) VALUES(?,?)")
  .bind(COMPANY,"TESTE - F11D Workerd").run();
 await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) "+
  "VALUES('f11d-local-admin',?,?,?)").bind(ISSUER,SUBJECT,EMAIL).run();
 await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) "+
  "VALUES('f11d-local-admin',?,'ADMIN',1)").bind(COMPANY).run();
 plan=await buildLegacyImportPlan(completeBook(),{companyId:COMPANY});
 assert.equal(plan.summary.blocked,false);
 assert.equal(plan.summary.attachmentsPending,1);
 for(const [i,record] of plan.statements.entries()){
  try{await db.prepare(record.sql).bind(...record.args).run();}
  catch(e){throw Error("SYNTHETIC IMPORT SQL #"+i+" "+String(e));}
 }
 const attachment=await db.prepare("SELECT id FROM legado_anexos_pendentes "+
  "WHERE empresa_id=? AND lote_id=? AND aba='Boletos' AND campo='Arquivo' LIMIT 1")
 .bind(COMPANY,plan.lotId).first();
 assert.ok(attachment?.id);attachmentId=attachment.id;
 await db.prepare("INSERT INTO f11_migracao_jobs(id,empresa_id,fingerprint,"+
  "estado,cursor,total_statements,total_registros,resumo_json,versao_plano) "+
  "VALUES(?,?,?,'CONFERENCIA',?,?,?,?,'f11-legacy-v2-tenant-ids')")
 .bind(plan.lotId,COMPANY,plan.fingerprint,plan.statements.length,
  plan.statements.length,plan.summary.records,JSON.stringify(plan.summary)).run();
 await db.prepare("UPDATE empresas SET ativo=0 WHERE id=?").bind(COMPANY).run();
});
after(async()=>await mf?.dispose());

test("Workerd local probe: JWT, sessao, ADMIN e Origin com resposta sem segredos",async()=>{
 const reports=[];
 for(const method of ["GET","POST"]){
  const headers={"cf-access-jwt-assertion":token(),
   "x-f11d-local-probe":"synthetic",
   ...(method==="POST"?{origin:ORIGIN,"content-type":"application/json"}:{})};
  const response=await mf.dispatchFetch(ORIGIN+"/__f11d_local_auth_probe",{
   method,headers,...(method==="POST"?{body:"{}"}:{})});
  assert.equal(response.status,200);
  const diagnostic=await response.json();
  reports.push({method,...diagnostic});
 }
 // Apenas booleans e codigo de erro. Nunca emitir token, e-mail ou JWK.
 console.log("F11D_HTTP_AUTH_PROBE "+JSON.stringify(reports));
 for(const report of reports){
  assert.equal(report.jwtHeaderPresent,true,report.method+" jwt header missing");
  assert.equal(report.urlOriginMatch,true,report.method+" URL origin rewrite");
  assert.equal(report.jwtVerified,true,report.method+" JWT failed: "+report.code);
  assert.equal(report.sessionValid,true,report.method+" session failed: "+report.code);
  assert.equal(report.adminMatched,true,report.method+" ADMIN failed: "+report.code);
 }
 assert.equal(reports[1].originHeaderMatch,true,"POST origin header rewrite");
});
test("Workerd HTTP: DB real local e tenant em CONFERENCIA permanece bloqueado",async()=>{
 const row=await db.prepare("SELECT ativo FROM empresas WHERE id=?").bind(COMPANY).first();
 assert.equal(row.ativo,0);
 await assert.rejects(()=>requireCompanyRole(db,{
  issuer:ISSUER,subject:SUBJECT,email:EMAIL
 },COMPANY,"approve"),e=>e.code==="forbidden");
 const response=await call("list");
 assert.equal(response.status,200,await response.clone().text());
 const list=await response.json();
 assert.equal(list.lotId,plan.lotId);
 assert.equal(list.items.length,1);
 assert.equal(list.items[0].id,attachmentId);
 assert.ok(!JSON.stringify(list).includes("drive.google.com"));
});
test("Workerd HTTP: JWT faltante, assinatura falsa e token expirado sao negados",async()=>{
 for(const jwt of ["",token({badSignature:true}),token({expired:true})]){
  const response=await call("list",{jwt});
  assert.equal(response.status,401,await response.clone().text());
 }
});
test("Workerd HTTP: tenant estranho e origem alterada nao recebem permissao",async()=>{
 assert.equal((await call("list",{company:"foreign-company"})).status,503);
 const res=await call("upload",{method:"POST",origin:"https://other.example",
  headers:{"content-type":"application/pdf","x-doc-size":String(PDF.length)},
  body:PDF});
 assert.equal(res.status,403);
});
test("Workerd HTTP: PDF incorreto nao cria reserva nem arquivo",async()=>{
 const beforeCount=(await db.prepare("SELECT COUNT(*) AS n FROM operacoes WHERE "+
  "empresa_id=? AND tipo='F11_RECONCILIAR_DOCUMENTO'").bind(COMPANY).first()).n;
 const res=await call("upload",{method:"POST",headers:{
  "content-type":"application/pdf","x-doc-size":String(PDF.length),
  "x-f11-reference-id":attachmentId,"x-doc-intent":"f11d-hash-rejected",
  "x-doc-name":"TESTE.pdf","x-content-sha256":"a".repeat(64)
 },body:PDF});
 assert.equal(res.status,409,await res.clone().text());
 assert.equal((await res.json()).error,"f11_pdf_integrity_mismatch");
 const afterCount=(await db.prepare("SELECT COUNT(*) AS n FROM operacoes WHERE "+
  "empresa_id=? AND tipo='F11_RECONCILIAR_DOCUMENTO'").bind(COMPANY).first()).n;
 assert.equal(beforeCount,afterCount);
});
test("Workerd HTTP: PDF valido + Blob size, D1 atomicamente verifica owner",async()=>{
 const hash=await sha256(PDF);
 const res=await call("upload",{method:"POST",headers:{
  "content-type":"application/pdf","x-doc-size":String(PDF.length),
  "x-f11-reference-id":attachmentId,"x-doc-intent":"f11d-http-valid",
  "x-doc-name":"TESTE.pdf","x-content-sha256":hash
 },body:PDF});
 const batchMeta=res.headers.get("x-f11d-local-batch-meta");
 if(batchMeta)console.log("F11D_LOCAL_D1_BATCH_META "+batchMeta);
 assert.equal(res.status,201,await res.clone().text());
 assert.equal((await res.json()).verified,true);
 const link=await db.prepare("SELECT a.estado,v.estado_integridade,l.status,l.hash_verificado,"+
  "dv.papel,dv.titulo_pagar_id FROM legado_anexos_pendentes a "+
  "JOIN documento_versoes v ON v.id=a.documento_versao_id AND v.empresa_id=a.empresa_id "+
  "JOIN documento_localizacoes l ON l.versao_id=v.id AND l.empresa_id=v.empresa_id "+
  "JOIN documento_vinculos dv ON dv.documento_id=v.documento_id AND dv.empresa_id=v.empresa_id "+
  "WHERE a.id=? AND a.empresa_id=?").bind(attachmentId,COMPANY).first();
 assert.ok(link);
 assert.equal(link.estado,"VERIFICADO");
 assert.equal(link.estado_integridade,"VERIFICADO");
 assert.equal(link.status,"VERIFICADO");
 assert.equal(link.hash_verificado,hash);
 assert.equal(link.papel,"BOLETO");
 assert.ok(link.titulo_pagar_id);
 assert.equal((await db.prepare("SELECT ativo FROM empresas WHERE id=?")
  .bind(COMPANY).first()).ativo,0,"reconciliar nao libera empresa");
});
test("Workerd HTTP: replay mesma intencao nao duplica registros",async()=>{
 const response=await call("upload",{method:"POST",headers:{
  "content-type":"application/pdf","x-doc-size":String(PDF.length),
  "x-f11-reference-id":attachmentId,"x-doc-intent":"f11d-http-valid",
  "x-doc-name":"TESTE.pdf","x-content-sha256":await sha256(PDF)
 },body:PDF});
 assert.equal(response.status,200,await response.clone().text());
 assert.equal((await response.json()).replayed,true);
 const count=await db.prepare("SELECT COUNT(*) AS n FROM documento_vinculos "+
  "WHERE empresa_id=? AND papel='BOLETO'").bind(COMPANY).first();
 assert.equal(count.n,1);
});
test("Workerd HTTP: progresso 1/1 nao ativa empresa nem envia email",async()=>{
 const res=await call("progress");
 assert.equal(res.status,200,await res.clone().text());
 const data=await res.json();
 assert.equal(data.total,1);
 assert.equal(data.verified,1);
 assert.equal(data.remaining,0);
 assert.equal(data.pendingIntents.length,0);
 assert.equal((await db.prepare("SELECT ativo FROM empresas WHERE id=?")
  .bind(COMPANY).first()).ativo,0);
});
