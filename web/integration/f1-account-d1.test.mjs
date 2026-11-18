// F1: integracao da gestao de contas contra esquema D1 REAL, apenas local.
// Nenhum D1 remoto, credencial Google real ou dados de producao.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {webcrypto} from "node:crypto";
import {Miniflare} from "miniflare";
import {enroll,createOwnedCompany,updateOwnName,enrollmentStatus}
 from "../ui/worker/f1-account-management.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const principal={issuer:"https://local-tester.cloudflareaccess.com",
 subject:"google-account-spouse",email:"lunaris.licitacoes@gmail.com"};
const approved={LICITA_PROD_SELF_SERVICE_EMAILS:"lunaris.licitacoes@gmail.com"};
const localId="10000000-0000-4000-8000-000000000051";
let mf,db;
function splitSQL(sql){
 const program=[
  "import sqlite3,json,sys",
  "s=''; a=[]",
  "for line in sys.stdin:",
  "  if line.lstrip().startswith('--'):continue",
  "  s+=line",
  "  if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''",
  "if s.strip():raise RuntimeError('SQL_INCOMPLETO')",
  "print(json.dumps(a))"
 ].join("\n");
 const python=process.env.LICITA_PYTHON||
  (process.platform==="win32"?"python":"python3");
 return JSON.parse(execFileSync(python,["-c",program],{
  input:sql,encoding:"utf8",maxBuffer:8*1024*1024}));
}
before(async()=>{
 mf=new Miniflare({scriptPath:"web/ui/worker/test-local-entry.mjs",modules:true,
  modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],
  // O Workerd instalado nos testes locais suporta ate 2026-08-06.
  // A data PROD continua 2026-11-06 no wrangler.jsonc e nao se altera.
  compatibilityDate:"2026-08-06",cf:false,d1Databases:{DB:localId}});
 db=await mf.getD1Database("DB");
 const names=readdirSync("migrations").filter(x=>/^00\d\d_.*\.sql$/.test(x)).sort();
 for(const name of names){
  for(const sql of splitSQL(readFileSync("migrations/"+name,"utf8")))
   await db.prepare(sql).run();
 }
 // Simula empresa preexistente do gestor (dados ficticios): nunca compartilhar.
 await db.prepare("INSERT INTO empresas(id,nome) VALUES (?,?)")
  .bind("dev-only","Lunaris DEV").run();
 await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado,nome) VALUES (?,?,?,?,?)")
  .bind("developer-only",principal.issuer,"google-developer",
   "developer@invalid.test","Desenvolvedor").run();
 await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES (?,?,?)")
  .bind("developer-only","dev-only","ADMIN").run();
});
after(async()=>{await mf?.dispose();});
test("D1 0014 multiempresa: primeiro login cria conta e empresa isoladas com auditoria",async()=>{
 assert.deepEqual(await enrollmentStatus(db,approved,principal),
  {eligible:true,email:principal.email});
 const created=await enroll(db,approved,principal,
  {name:"Operadora Licitacoes",companyName:"Empresa Real"});
 assert.equal(created.created,true);
 const user=await db.prepare("SELECT id,nome,email_normalizado,access_subject FROM usuarios "+
  "WHERE access_issuer=? AND access_subject=?").bind(principal.issuer,principal.subject).first();
 assert.equal(user.nome,"Operadora Licitacoes");
 assert.equal(user.email_normalizado,principal.email);
 const company=await db.prepare("SELECT id,nome FROM empresas WHERE id=?")
  .bind(created.companyId).first();
 assert.equal(company.nome,"Empresa Real");
 const member=await db.prepare("SELECT papel,ativo FROM usuarios_empresas "+
  "WHERE usuario_id=? AND empresa_id=?").bind(user.id,created.companyId).first();
 assert.deepEqual({role:member.papel,active:member.ativo},{role:"ADMIN",active:1});
 const wifeDev=await db.prepare("SELECT 1 AS present FROM usuarios_empresas WHERE usuario_id=? AND empresa_id=?")
  .bind(user.id,"dev-only").first();
 const devReal=await db.prepare("SELECT 1 AS present FROM usuarios_empresas WHERE usuario_id=? AND empresa_id=?")
  .bind("developer-only",created.companyId).first();
 assert.equal(wifeDev,null,"operadora nao herda a empresa DEV");
 assert.equal(devReal,null,"desenvolvedor nao herda a empresa operacional");
 const audit=await db.prepare("SELECT COUNT(*) AS n FROM eventos_auditoria "+
  "WHERE empresa_id=?").bind(created.companyId).first();
 assert.equal(audit.n,1);
 await assert.rejects(()=>enroll(db,approved,principal,
  {name:"Outra",companyName:"Empresa Duplicada"}),e=>e.code==="already_registered");
});
test("usuaria cria segunda empresa, mantem duas memberships segregadas e edita somente nome",async()=>{
 const first=await db.prepare("SELECT id FROM empresas WHERE nome='Empresa Real'").first();
 const second=await createOwnedCompany(db,principal,{
  companyName:"Empresa Dois",intentId:"intent-empresa-002"});
 assert.ok(second.created);
 assert.notEqual(second.companyId,first.id);
 const user=await db.prepare("SELECT id FROM usuarios WHERE access_subject=?")
  .bind(principal.subject).first();
 const memberships=await db.prepare("SELECT empresa_id,papel FROM usuarios_empresas "+
  "WHERE usuario_id=? ORDER BY empresa_id").bind(user.id).all();
 assert.equal(memberships.results.length,2);
 assert.ok(memberships.results.every(x=>x.papel==="ADMIN"));
 const again=await createOwnedCompany(db,principal,{
  companyName:"Empresa Dois",intentId:"intent-empresa-002"});
 assert.equal(again.replayed,true);
 assert.equal(again.companyId,second.companyId);
 await updateOwnName(db,principal,{name:"Nome revisado"});
 const p=await db.prepare("SELECT nome,email_normalizado FROM usuarios WHERE id=?")
  .bind(user.id).first();
 assert.equal(p.nome,"Nome revisado");
 assert.equal(p.email_normalizado,principal.email);
 const foreign={...principal,subject:"other-google-sub",email:"other@gmail.com"};
 await assert.rejects(()=>createOwnedCompany(db,foreign,{
  companyName:"Empresa Invasora",intentId:"intent-invasor-1"}),e=>e.code==="forbidden");
});
