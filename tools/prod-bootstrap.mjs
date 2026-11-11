// First ADMIN + company setup for an EMPTY production D1, never HML.
// Generates SQL locally under .wrangler/; does not contact Cloudflare or mutate D1.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {randomUUID} from "node:crypto";
import {createInterface} from "node:readline/promises";
import {stdin,stdout} from "node:process";
import {MIGRATIONS} from "./d1-hml-preflight.mjs";

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
export const PROD_BOOTSTRAP_FILE=resolve(ROOT,".wrangler/prod-bootstrap.sql");
const ISSUER=/^https:\/\/[a-z0-9][a-z0-9-]*\.cloudflareaccess\.com$/;
const SUBJECT=/^[A-Za-z0-9_:@./-]{4,512}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const quote=x=>"'"+x.replace(/'/g,"''")+"'";
const text=(value,max)=>{
 if(typeof value!=="string")throw Error("CAMPO_OBRIGATORIO");
 const v=value.trim().replace(/\s+/g," ");
 if(!v||v.length>max||/[\u0000-\u001f\u007f]/.test(v))throw Error("CAMPO_INVALIDO");
 return v;
};
export function validateProductionIdentity(input){
 if(!input||typeof input!=="object"||Array.isArray(input)||
  Object.keys(input).sort().join(",")!=="companyName,email,issuer,subject,userName")
  throw Error("IDENTIDADE_PRODUCAO_INVALIDA");
 const issuer=text(input.issuer,256);
 const subject=text(input.subject,512);
 const email=text(input.email,254).toLowerCase();
 const userName=text(input.userName,140);
 const companyName=text(input.companyName,180);
 if(!ISSUER.test(issuer)||!SUBJECT.test(subject)||!/^([^\s@]+)@([^\s@]+)\.([^\s@]+)$/.test(email)||
    /(?:@invalid\\.test$|\\.invalid$|\\.test$)/i.test(email)||/^TESTE -/i.test(companyName))
  throw Error("IDENTIDADE_PRODUCAO_INVALIDA");
 return {issuer,subject,email,userName,companyName};
}
export function buildProductionBootstrapSql(input,ids={
 companyId:randomUUID(),userId:randomUUID()
}){
 const values=validateProductionIdentity(input);
 if(!ids||!UUID.test(ids.companyId||"")||!UUID.test(ids.userId||"")||
   ids.companyId===ids.userId)throw Error("IDENTIFICADORES_INVALIDOS");
 const now=new Date().toISOString(),q=quote;
 return [
  "-- PRIMEIRO ADMIN EM PRODUCAO, SOMENTE EM D1 VAZIO lunaris-licita-prod.",
  "-- Validar nome e UUID do banco alvo antes de aplicar. Nunca usar em HML.",
  "INSERT INTO empresas(id,nome,ativo,criado_em) VALUES ("+
   [ids.companyId,values.companyName].map(q).join(",")+",1,"+q(now)+");",
  "INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado,nome,ativo,criado_em) VALUES ("+
   [ids.userId,values.issuer,values.subject,values.email,values.userName].map(q).join(",")+
   ",1,"+q(now)+");",
  "INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) VALUES ("+
   q(ids.userId)+","+q(ids.companyId)+",'ADMIN',1);",
  ""
 ].join("\n");
}
export async function verifyProductionBootstrapOffline(sql){
 if(typeof sql!=="string"||!sql.startsWith("-- PRIMEIRO ADMIN EM PRODUCAO"))
  throw Error("SQL_PRODUCAO_INVALIDO");
 if(MIGRATIONS.length!==13)throw Error("MIGRATIONS_INCOMPLETAS");
 const {DatabaseSync}=await import("node:sqlite");
 const db=new DatabaseSync(":memory:");
 try{
  for(const name of MIGRATIONS){
   const file=resolve(ROOT,"migrations",name);
   db.exec(readFileSync(file,"utf8"));
  }
  const tables=db.prepare("SELECT count(*) AS n FROM sqlite_master "+
   "WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n;
  if(tables!==49)throw Error("SCHEMA_PROD_NAO_CONFERE");
  for(const table of ["empresas","usuarios","usuarios_empresas"]){
   if(db.prepare("SELECT count(*) n FROM "+table).get().n!==0)
    throw Error("BOOTSTRAP_DEVE_USAR_SCHEMA_VAZIO");
  }
  db.exec(sql);
  const counts=[["empresas",1],["usuarios",1],["usuarios_empresas",1]];
  for(const [table,count] of counts){
   if(db.prepare("SELECT count(*) n FROM "+table).get().n!==count)
    throw Error("BOOTSTRAP_CONTAGEM_INVALIDA");
  }
  const admin=db.prepare("SELECT papel FROM usuarios_empresas LIMIT 1").get();
  if(admin?.papel!=="ADMIN"||db.prepare("PRAGMA quick_check").get().quick_check!=="ok"||
     db.prepare("PRAGMA foreign_key_check").all().length)
   throw Error("BOOTSTRAP_INTEGRIDADE_INVALIDA");
  return true;
 }finally{db.close();}
}
async function main(){
 if(process.argv.length!==2||!stdin.isTTY)
  throw Error("Execute sem parametros em terminal interativo; NAO informe JWT, senha ou secrets.");
 if(existsSync(PROD_BOOTSTRAP_FILE))
  throw Error("BOOTSTRAP_JA_PREPARADO: nao sobrescrever nem repetir no D1 remoto");
 console.log("PREPARACAO LOCAL do primeiro ADMIN de producao. Zero escrita na Cloudflare.");
 console.log("Acesse https://licita.lunaris.dev.br/api/v1/setup/identity no browser autorizado.");
 console.log("Use APENAS issuer e subject autenticados da resposta. NUNCA cole JWT, senha ou chaves.");
 const rl=createInterface({input:stdin,output:stdout});
 let input;
 try{
  input={
   issuer:(await rl.question("issuer JWT Cloudflare (https://...cloudflareaccess.com): ")).trim(),
   subject:(await rl.question("subject da propria sessao Access: ")).trim(),
   userName:(await rl.question("Nome do primeiro administrador: ")).trim(),
   email:(await rl.question("Email do administrador: ")).trim(),
   companyName:(await rl.question("Nome real da empresa: ")).trim()
  };
 }finally{rl.close();}
 const sql=buildProductionBootstrapSql(input);
 await verifyProductionBootstrapOffline(sql);
 mkdirSync(dirname(PROD_BOOTSTRAP_FILE),{recursive:true});
 writeFileSync(PROD_BOOTSTRAP_FILE,sql,{flag:"wx",mode:0o600});
 console.log("PROD_BOOTSTRAP_SQL_VALIDADO: .wrangler/prod-bootstrap.sql");
 console.log("Uma empresa, um usuario e um vinculo ADMIN. Nenhuma gravacao remota.");
 console.log("Confira a base lunaris-licita-prod VAZIA antes de aplicar este arquivo uma unica vez.");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
 main().catch(e=>{console.error(e.message);process.exitCode=1;});
