// R7 E5 D1: gera plano da PRIMEIRA migration para aprovação humana.
// Este arquivo NAO executa processos, rede, Wrangler, SQL nem escrita remota.
import {readFileSync,readdirSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {buildMigrationManifest,HML_NAME,MIGRATIONS} from "./d1-hml-preflight.mjs";

export const HML_OBSERVED_ID="27baeb94-1561-4737-85b0-96c86c92e4bd";
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const FIRST="0001_ddl_v1.sql";
function ensure(cond,why){if(!cond)throw new Error("d1_hml_first_stage_blocked:"+why);}
export function prepareFirstHmlStage({
 databaseName,databaseId,manifest,firstSql
}){
 ensure(databaseName===HML_NAME,"unexpected_database_name");
 ensure(databaseId===HML_OBSERVED_ID,"unexpected_database_id");
 ensure(manifest?.database===HML_NAME&&manifest?.migrationCount===13,
   "migration_set_incomplete");
 ensure(manifest?.migrations?.length===13 &&
   manifest.migrations.every((m,i)=>m.name===MIGRATIONS[i]) &&
   /^[a-f0-9]{64}$/.test(manifest.manifestSha256||""),
   "migration_manifest_invalid");
 const item=manifest.migrations[0];
 ensure(item?.name===FIRST&&/^[a-f0-9]{64}$/.test(item.sha256||""),
   "first_migration_missing");
 ensure(typeof firstSql==="string"&&firstSql.includes("CREATE TABLE empresas"),
   "first_migration_unexpected");
 const names=[...firstSql.matchAll(/^\s*CREATE TABLE\s+([A-Za-z_]+)/gm)]
   .map(match=>match[1]);
 ensure(names.length===40&&new Set(names).size===40,
   "first_migration_table_contract_changed");
 // A lista vem de um manifesto verificado localmente, mas nenhum dado remoto
 // é checado automaticamente; as validações humanas seguem obrigatórias.
 return Object.freeze({
  status:"PREPARED_MANUAL_EXECUTION_ONLY",
  database:HML_NAME,
  observedDatabaseId:HML_OBSERVED_ID,
  firstMigration:FIRST,
  firstMigrationSha256:item.sha256,
  manifestSha256:manifest.manifestSha256,
  expectedFirstMigrationTables:40,
  expectedFinalTables:49,
  remoteDatabaseInspectedByThisTool:false,
  recoveryExportTestedByThisTool:false,
  executedRemoteSql:false,
  readyForRemoteD1:false,
  powerShell:Object.freeze({
   info:'npx.cmd wrangler d1 info lunaris-licita-hml --json',
   inventory:'npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "SELECT COUNT(*) AS tabelas FROM sqlite_master WHERE type = \'table\' AND name NOT LIKE \'sqlite_%\' AND name NOT LIKE \'_cf_%\';" --json',
   firstFileHash:'Get-FileHash ".\\migrations\\0001_ddl_v1.sql" -Algorithm SHA256',
   // Escrito como sugestão; NÃO é executado por este programa.
   applyFirst:'npx.cmd wrangler d1 execute lunaris-licita-hml --remote --file ".\\migrations\\0001_ddl_v1.sql"',
   integrity:'npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA integrity_check;"',
   foreignKeys:'npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA foreign_key_check;"'
  })
 });
}
export function localStage(){
 const manifest=buildMigrationManifest({
  list:()=>readdirSync(resolve(ROOT,"migrations")),
  read:name=>readFileSync(resolve(ROOT,"migrations",name),"utf8")
 });
 return prepareFirstHmlStage({
  databaseName:HML_NAME,
  databaseId:HML_OBSERVED_ID,
  manifest,
  firstSql:readFileSync(resolve(ROOT,"migrations",FIRST),"utf8")
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  if(process.argv.length!==2)throw Error("usage: node tools/d1-hml-first-stage.mjs");
  process.stdout.write(JSON.stringify(localStage(),null,2)+"\n");
 }catch(err){
  process.stderr.write(String(err.message||err)+"\n");
  process.exitCode=1;
 }
}
