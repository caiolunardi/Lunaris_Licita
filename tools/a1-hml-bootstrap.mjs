// A1: assistente SOMENTE LOCAL para preparar SQL ficticio apos identidade JWT verificada.
// Execucao: node --experimental-sqlite tools/a1-hml-bootstrap.mjs
// Nao chama Cloudflare, nao concede permissoes por email e NUNCA roda --remote.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve,dirname} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createInterface} from "node:readline/promises";
import {stdin,stdout} from "node:process";

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const BACKUP=resolve(ROOT,".wrangler/a1-prebootstrap.sql");
const OUTPUT=resolve(ROOT,".wrangler/a1-bootstrap.sql");
const EXPECTED_SHA="74E8A2A74490EA1541B2D93CCCD8E10CBA8B5355036595407FB19FC0E3182B4C";
const ISSUER=/^https:\/\/[a-z0-9][a-z0-9-]*\.cloudflareaccess\.com$/;
const SUBJECT=/^[A-Za-z0-9_:@./-]{4,512}$/;
const SQL_QUOTE=x=>"'"+x.replace(/'/g,"''")+"'";
const ids={a:"a1-hml-empresa-a",b:"a1-hml-empresa-b",c:"a1-hml-empresa-c",u:"a1-hml-usuario-admin"};

export function buildBootstrapSql(issuer,subject){
 if(!ISSUER.test(issuer)||!SUBJECT.test(subject))throw Error("IDENTIDADE_INVALIDA: copiar issuer e subject da rota JWT verificada no HML");
 const q=SQL_QUOTE;
 // Somente D1 de homologacao: nomes e contato ficticios. Sem email pessoal.
 return [
 "-- A1 HML SOMENTE: preparar manualmente, nunca executar em producao.",
 "-- A integridade foi checada em SQLite local; verificar D1 alvo/estado antes do --remote.",
 `INSERT INTO empresas(id,nome) VALUES (${q(ids.a)},'TESTE - Empresa Azul'),(${q(ids.b)},'TESTE - Empresa Verde'),(${q(ids.c)},'TESTE - Empresa Consulta');`,
 `INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado,nome) VALUES (${q(ids.u)},${q(issuer)},${q(subject)},'operador-a1@invalid.test','TESTE - Operador Homologacao');`,
 `INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) VALUES (${q(ids.u)},${q(ids.a)},'ADMIN',1),(${q(ids.u)},${q(ids.b)},'OPERADOR',1),(${q(ids.u)},${q(ids.c)},'CONSULTA',1);`,
 ""].join("\n");
}

export async function verifyOffline(backupBytes,sql){
 const {DatabaseSync}=await import("node:sqlite");
 const hash=createHash("sha256").update(backupBytes).digest("hex").toUpperCase();
 if(hash!==EXPECTED_SHA)throw Error("BACKUP_SHA_DIVERGENTE: nao usar dump alterado sem nova auditoria");
 const db=new DatabaseSync(":memory:");
 try{
  db.exec(backupBytes.toString("utf8").replace(/^\uFEFF/,""));
  const tables=db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n;
  if(tables!==49||db.prepare("PRAGMA quick_check").get().quick_check!=="ok"||
   db.prepare("PRAGMA foreign_key_check").all().length)
   throw Error("BACKUP_SQLITE_NAO_VALIDADO");
  for(const table of ["empresas","usuarios","usuarios_empresas","orgaos","fornecedores"]){
   if(db.prepare("SELECT count(*) AS n FROM "+table).get().n!==0)
    throw Error("D1_PRE_BOOTSTRAP_NAO_VAZIO: "+table);
  }
  db.exec(sql);
  const counts=[["empresas",3],["usuarios",1],["usuarios_empresas",3]];
  for(const [table,expected] of counts)
   if(db.prepare("SELECT count(*) n FROM "+table).get().n!==expected)
    throw Error("BOOTSTRAP_CONTAGEM_INCORRETA: "+table);
  if(db.prepare("PRAGMA quick_check").get().quick_check!=="ok"||
   db.prepare("PRAGMA foreign_key_check").all().length!==0)
   throw Error("BOOTSTRAP_FK_OU_SQLITE_INVALIDO");
  return true;
 }finally{db.close();}
}

async function main(){
 if(process.argv.length!==2||!stdin.isTTY)
  throw Error("Execute interativamente, sem parametros e SEM envio de JWT/segredos na linha de comando.");
 if(!existsSync(BACKUP))throw Error("BACKUP_A1_NAO_ENCONTRADO");
 if(existsSync(OUTPUT))throw Error("ARQUIVO_SQL_JA_EXISTE: nao sobrescrever nem repetir bootstrap sem auditoria");
 console.log("A1: PREPARACAO LOCAL — NAO executa escrita remota.");
 console.log("Antes do bootstrap remoto, confirme copia independente do backup e controle de acesso HML.");
 console.log("Abra /api/v1/a1/bootstrap-identity em licita-hml.lunaris.dev.br apos deploy protegido.");
 console.log("Copie SOMENTE issuer e subject da resposta; nao cole JWT, email ou senha.");
 const cli=createInterface({input:stdin,output:stdout});
 let issuer,subject;
 try{
  issuer=(await cli.question("issuer verificado (https://...cloudflareaccess.com): ")).trim();
  subject=(await cli.question("subject verificado: ")).trim();
 }finally{cli.close();}
 const sql=buildBootstrapSql(issuer,subject);
 await verifyOffline(readFileSync(BACKUP),sql);
 mkdirSync(dirname(OUTPUT),{recursive:true});
 writeFileSync(OUTPUT,sql,{flag:"wx",mode:0o600});
 console.log("BOOTSTRAP_SQL_LOCAL_VALIDADO: .wrangler/a1-bootstrap.sql");
 console.log("3 empresas ficticias; 1 usuario de teste; papeis ADMIN/OPERADOR/CONSULTA.");
 console.log("NENHUMA alteracao no D1 remoto. Nao enviar arquivo ou dados pessoais para Git/chat.");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
 main().catch(error=>{console.error(error.message);process.exitCode=1;});
