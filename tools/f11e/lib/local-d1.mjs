// F11E — D1 local (Miniflare/workerd) para o migrador Docker.
// Nenhuma chamada Cloudflare: d1Persist em diretorio local/volume privado.
import {Miniflare} from "miniflare";
import {readFileSync,readdirSync,existsSync,statSync} from "node:fs";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {generateKeyPairSync,sign,createHash} from "node:crypto";

export const ORIGIN="https://licita.lunaris.dev.br"; // so dispatchFetch local
export const OPERATOR_EMAIL="lunaris.licitacoes@gmail.com";
export const ISSUER="https://f11e-local-only.cloudflareaccess.com"; // nunca contatado
export const AUDIENCE="f11e-local-only";
export const SUBJECT="f11e-local-operadora";
export const LOCAL_USER_ID="f11e-local-admin";
export const DB_ID="00000000-0000-4000-8000-0000000f11e0";
export const ENTRY="web/ui/worker/f11e-local-migrador-entry.mjs";
export const COMPANY_RE=/^[A-Za-z0-9_-]{1,128}$/;

export function splitSQL(sql){
 const py=["import sqlite3,json,sys","buf='';out=[]",
  "for line in sys.stdin:","  if line.lstrip().startswith('--'):continue",
  "  buf+=line",
  "  if sqlite3.complete_statement(buf.strip()):out.append(buf.strip());buf=''",
  "if buf.strip():raise RuntimeError('SQL incompleto')",
  "print(json.dumps(out))"].join("\n");
 const bin=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
 return JSON.parse(execFileSync(bin,["-c",py],{input:sql,encoding:"utf8",
  maxBuffer:16*1024*1024}));
}
export function migrationFiles(dir="migrations"){
 return readdirSync(dir).filter(x=>/^\d{4}_.*\.sql$/.test(x)).sort().map(name=>{
  const bytes=readFileSync(join(dir,name));
  return {name,sha256:createHash("sha256").update(bytes).digest("hex"),bytes:bytes.length};
 });
}
export function createIdentity(){
 const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
 const jwk={...publicKey.export({format:"jwk"}),kid:"f11e-local-"+Date.now().toString(36),
  alg:"RS256",use:"sig"};
 const token=({email=OPERATOR_EMAIL,subject=SUBJECT}={})=>{
  const enc=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
  const now=Math.floor(Date.now()/1000);
  const data=enc({alg:"RS256",kid:jwk.kid})+"."+enc({iss:ISSUER,sub:subject,email,
   aud:[AUDIENCE],iat:now-2,exp:now+900});
  return data+"."+sign("RSA-SHA256",Buffer.from(data),privateKey).toString("base64url");
 };
 return {jwks:JSON.stringify({keys:[jwk]}),token};
}
function bindings({company,identity,approvedFingerprint,overrides={}}){
 return {...bindingsBase({company,identity,approvedFingerprint}),...overrides};
}
function bindingsBase({company,identity,approvedFingerprint}){
 return {
  F11E_LOCAL_ONLY:"miniflare_local_f11e",
  F11E_TEST_JWKS_PUBLIC:identity.jwks,
  APP_ORIGIN:ORIGIN,ACCESS_TEAM_DOMAIN:ISSUER,ACCESS_AUD:AUDIENCE,
  LICITA_SINGLE_OPERATOR_COMPANY_ID:company,
  LICITA_SINGLE_OPERATOR_EMAIL:OPERATOR_EMAIL,
  LICITA_PROD_F1F2_ENABLED:"f1_f2_live",
  LICITA_PROD_F3F7_ENABLED:"f3_f7_live",
  // Flags F11 existem APENAS nesta instancia Miniflare local.
  LICITA_PROD_F11_IMPORT_PREVIEW_ENABLED:"legacy_preview_v1",
  LICITA_PROD_F11_BATCHED_ENABLED:"f11_batches_v1",
  LICITA_PROD_F11_IMPORT_APPLY_ENABLED:"legacy_import_once",
  LICITA_PROD_F11_IMPORT_APPROVED_FINGERPRINT:approvedFingerprint||"0".repeat(64),
  LICITA_PROD_F11_RELEASE_ENABLED:"f11_release_once",
  LICITA_PROD_F11_ATTACHMENT_RECONCILE_ENABLED:"f11_documents_once",
  LICITA_DRIVE_CONNECT_ENABLED:"f8_drive_connect_v1",
  LICITA_PROD_F8_DRIVE_ENABLED:"f8_drive_live",
  GOOGLE_DRIVE_CLIENT_ID:"LOCAL-NO-NETWORK",
  GOOGLE_DRIVE_CLIENT_SECRET:"LOCAL-NO-NETWORK",
  DRIVE_TOKEN_ENCRYPTION_KEY:"LOCAL-NO-NETWORK"
 };
}
// overrides: somente testes locais (ex.: flag de RELEASE ausente) — nunca usado contra PROD.
export async function openLocal({persist,company,identity,approvedFingerprint=null,overrides={}}){
 if(!COMPANY_RE.test(company||""))throw Error("F11E_EMPRESA_ID_INVALIDO");
 if(typeof persist!=="string"||!persist.startsWith("/"))throw Error("F11E_PERSIST_OBRIGATORIO");
 const options=fp=>({scriptPath:ENTRY,modules:true,
  modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],
  compatibilityDate:"2026-08-06",cf:false,
  d1Databases:{DB:DB_ID},d1Persist:persist,
  // Adaptador Drive LOCAL (bytes conferidos) persistido junto ao D1 local.
  kvNamespaces:{F11E_DRIVE:"f11e-drive-local"},kvPersist:persist,
  bindings:bindings({company,identity,approvedFingerprint:fp,overrides})});
 const mf=new Miniflare(options(approvedFingerprint));
 await mf.ready;
 const local={mf,db:await mf.getD1Database("DB"),company,identity,
  dispatch:(url,init)=>mf.dispatchFetch(url,init),
  // setOptions invalida os stubs: recriar o binding D1 apos aprovar o fingerprint.
  async approve(fp){await mf.setOptions(options(fp));local.db=await mf.getD1Database("DB");},
  async dispose(){await mf.dispose();}};
 return local;
}
export async function applyMigrations(db,dir="migrations",{filter=()=>true}={}){
 await db.prepare("CREATE TABLE IF NOT EXISTS d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT,"+
  " name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)").run();
 const done=new Set((await db.prepare("SELECT name FROM d1_migrations").all()).results.map(r=>r.name));
 const applied=[],skipped=[];
 for(const m of migrationFiles(dir)){
  if(!filter(m.name))continue;
  if(done.has(m.name)){skipped.push(m.name);continue;}
  // M023 rebuilds a populated table. Both schema and ledger must roll back on error.
  if(m.name==="0023_extensao_documental.sql"){
   const sql=splitSQL(readFileSync(join(dir,m.name),"utf8"));
   await db.batch([...sql.map(s=>db.prepare(s)),
    db.prepare("INSERT INTO d1_migrations(name) VALUES(?)").bind(m.name)]);
   applied.push(m.name);
   continue;
  }
  let i=0;
  for(const sql of splitSQL(readFileSync(join(dir,m.name),"utf8"))){
   try{await db.prepare(sql).run();}
   catch(e){throw Error("F11E_MIGRATION_LOCAL_FALHOU "+m.name+" #"+i+" "+String(e?.message||e).slice(0,200));}
   i++;
  }
  await db.prepare("INSERT INTO d1_migrations(name) VALUES(?)").bind(m.name).run();
  applied.push(m.name);
 }
 return {applied,skipped,total:applied.length+skipped.length};
}
// Empresa operadora local, ATIVA e vazia, com um ADMIN Access (sintetico).
export async function seedOperator(db,company,{label="Empresa operadora (local F11E)"}={}){
 const existing=await db.prepare("SELECT id,ativo FROM empresas WHERE id=?").bind(company).first();
 if(!existing)await db.prepare("INSERT INTO empresas(id,nome) VALUES(?,?)").bind(company,label).run();
 const user=await db.prepare("SELECT id FROM usuarios WHERE id=?").bind(LOCAL_USER_ID).first();
 if(!user)await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) "+
  "VALUES(?,?,?,?)").bind(LOCAL_USER_ID,ISSUER,SUBJECT,OPERATOR_EMAIL).run();
 const link=await db.prepare("SELECT 1 AS ok FROM usuarios_empresas WHERE usuario_id=? AND empresa_id=?")
  .bind(LOCAL_USER_ID,company).first();
 if(!link)await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) "+
  "VALUES(?,?,'ADMIN',1)").bind(LOCAL_USER_ID,company).run();
 return {created:!existing};
}
export function findSqlite(persist){
 const out=[];
 const walk=d=>{for(const e of readdirSync(d,{withFileTypes:true})){
  const p=join(d,e.name);
  if(e.isDirectory())walk(p);
  else if(/^[0-9a-f]{64}\.sqlite$/.test(e.name)&&p.includes("D1DatabaseObject"))out.push(p);}};
 if(existsSync(persist))walk(persist);
 if(out.length!==1)throw Error("F11E_SQLITE_LOCAL_AMBIGUO "+out.length+" "+out.map(p=>p.slice(persist.length)).join(","));
 return {path:out[0],bytes:statSync(out[0]).size};
}
export async function companyState(db,company){
 return db.prepare("SELECT ativo FROM empresas WHERE id=?").bind(company).first();
}
export async function tableCounts(db,tables){
 const out={};
 for(const t of tables){
  if(!/^[a-z0-9_]+$/.test(t))throw Error("bad_table");
  out[t]=Number((await db.prepare("SELECT COUNT(*) AS n FROM "+t).first()).n);
 }
 return out;
}
