// LICITA R7 E5/D1 HML - inventario E PLANO 100% OFFLINE.
// NUNCA conecta ao Cloudflare. Nao executa SQL ou Wrangler remotamente.
// Lê apenas migrations versionadas e, opcionalmente, um resultado exportado
// DE consulta somente-leitura executada pelo responsavel no painel/terminal.
import {readFileSync,readdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import {resolve,dirname} from "node:path";
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
export const HML_NAME="lunaris-licita-hml";
export const MIGRATIONS=Object.freeze([
 "0001_ddl_v1.sql",
 "0002_ddl_v1r_r4.sql",
 "0003_ddl_v1r_r5.sql",
 "0004_ddl_v1r_r6.sql",
 "0005_ddl_v1r_r7_w1.sql",
 "0006_ddl_v1r_r7_quantidades.sql",
 "0007_ddl_v1r_r7_etapa1.sql",
 "0008_ddl_v1r_r7_etapa2_guardas.sql",
 "0009_ddl_v1r_r7_etapa2_retificacoes.sql",
 "0010_ddl_v1r_r7_etapa2_retencao_strict.sql",
 "0011_ddl_v1r_r7_etapa2_ciclos_workerd.sql",
 "0012_ddl_v1r_r7_etapa3_iam.sql",
 "0013_ddl_v1r_r7_etapa4_backup_ledger.sql"
]);
// Migrations posteriores ao estagio E5, revisadas e integradas nas rodadas F8 (0014),
// financeiro (0015), F11 (0016), F11B (0017), F11D (0018) e cache PNCP R160 (0019). Sao aceitas somente como
// prefixo exato desta sequencia e com o conteudo fixado (SHA-256 com finais LF), de modo
// que qualquer arquivo desconhecido, ausente, fora de ordem ou alterado continua exigindo
// revisao manual. O manifesto do estagio HML continua cobrindo somente as 13 da E5.
export const LATER_REVIEWED_MIGRATIONS=Object.freeze([
 Object.freeze({name:"0014_f8_drive_por_empresa.sql",sha256:"45e4d6f6209f91dda66e941e5520788b57478a1c1243e802729ee39c954d983d"}),
 Object.freeze({name:"0015_financeiro_receitas_recorrentes_e_evidencias.sql",sha256:"b55355c9d209dc3eab867631b9311db7ec03e37a40437f5b88430921daf06c37"}),
 Object.freeze({name:"0016_f11_legado_staging.sql",sha256:"45f62a151d39272179a317624c4a409ab62e3c75c1b762fc1413740fff1ca896"}),
 Object.freeze({name:"0017_f11_lotes_retomaveis.sql",sha256:"08d265500b3cf01aa79b92d47a0844f064b2b25b1152dc90ec01ce600e6cb0f1"}),
 Object.freeze({name:"0018_f11d_intencoes_pendentes.sql",sha256:"ee65ddd5dced76be8ee7cb7751cee9797e253dd99e08a6c4b92112f4eb6c6c59"}),
 // R160: M019 cache público do PNCP (revisado; não aplicado em produção sem preflight e autorização)
 Object.freeze({name:"0019_pncp_cache.sql",sha256:"7362b19f7e86dcab2d3456c7e556b2c5a10b7a0c600ccfd562031c50c70c65e4"}),
 // R161: M020 sessões do radar (revisada; não aplicada em produção sem preflight e autorização)
 Object.freeze({name:"0020_busca_sessoes.sql",sha256:"94b0fffad08a18799052b0c0aa087f192b20b6e7c63306789b6f0e5dcd9439ed"}),
 // R161C: M021 revisões imutáveis de cotações
 Object.freeze({name:"0021_cotacao_revisoes.sql",sha256:"d7b78cd6f186e762bc4a615749f30fd041cafa6677784deeace3f9c7b38d7a12"}),
 Object.freeze({name:"0022_cotacao_compra.sql",sha256:"a7760051147ac58169f1d5c000edee53252fc79890b04695cabf64aea6031083"}),
 // M023 · conferência offline. Esta entrada não altera o alvo E5.
 Object.freeze({name:"0023_extensao_documental.sql",sha256:"b754d52c6921a6f15c10f82b8ce71f4e6fc14c4924b114d8f7545a5069c67551"})
]);
export const INVENTORY_SQL=
 "SELECT type,name FROM sqlite_master "+
 "WHERE type IN ('table','index','trigger','view') "+
 "AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' "+
 "ORDER BY type,name;";
export const EXPECTED_TABLES=49;
function sha(s){return createHash("sha256").update(s,"utf8").digest("hex");}
export function buildMigrationManifest({list,read}={}){
 if(typeof list!=="function"||typeof read!=="function")
  throw Error("offline_readers_required");
 const names=list().filter(n=>/^[0-9]{4}_[a-z0-9_]+\.sql$/.test(n)).sort();
 const base=[...MIGRATIONS].sort(),later=names.slice(base.length);
 if(JSON.stringify(names.slice(0,base.length))!==JSON.stringify(base)||
    later.length>LATER_REVIEWED_MIGRATIONS.length||
    later.some((n,i)=>n!==LATER_REVIEWED_MIGRATIONS[i].name))
  throw Error("migration_list_changed_manual_review_required");
 for(const [i,name] of later.entries()){
  const sql=read(name);
  if(typeof sql!=="string"||sha(sql.replace(/\r\n/g,"\n"))!==LATER_REVIEWED_MIGRATIONS[i].sha256)
   throw Error("migration_list_changed_manual_review_required");
 }
 const files=MIGRATIONS.map(name=>{
  const sql=read(name);
  if(typeof sql!=="string"||sql.length<40||!/\bCREATE\s+(?:TABLE|TRIGGER|INDEX|VIEW)\b/i.test(sql)||
     /(\bATTACH\s+DATABASE\b|\bVACUUM\s+INTO\b)/i.test(sql))
   throw Error("migration_sql_unexpected_"+name);
  return {name,sha256:sha(sql),bytes:Buffer.byteLength(sql,"utf8")};
 });
 const digest=sha(files.map(f=>f.name+":"+f.sha256).join("\n"));
 return Object.freeze({database:HML_NAME,migrations:files,
  migrationCount:files.length,manifestSha256:digest,
  // Não confundir inventário offline com estado do D1 remoto.
  readyForRemoteApply:false});
}
function unwrapRows(payload){
 // Wrangler --json retorna array de resultados; console pode exportar rows.
 const x=typeof payload==="string"?JSON.parse(payload):payload;
 const item=Array.isArray(x)&&x[0]?.results?x[0]:x;
 const rows=Array.isArray(item)?item:item?.results;
 if(!Array.isArray(rows))throw Error("inventory_rows_missing");
 if(item?.success===false)throw Error("inventory_query_failed");
 return rows;
}
export function assessReadOnlyInventory(input,{database=HML_NAME}={}){
 if(database!==HML_NAME)throw Error("wrong_target_database");
 const rows=unwrapRows(input);
 const seen=new Set(),types=new Set(["table","index","trigger","view"]);
 const normalized=[];
 for(const row of rows){
  if(!row||typeof row!=="object"||Array.isArray(row)||
     !types.has(row.type)||
     typeof row.name!=="string"||row.name.length>180||
     !/^[A-Za-z0-9_]+$/.test(row.name)||
     row.name.startsWith("_cf_")||row.name.startsWith("sqlite_"))
   throw Error("inventory_has_unexpected_format");
  const key=row.type+":"+row.name;
  if(seen.has(key))throw Error("inventory_has_duplicate_entry");
  seen.add(key);normalized.push({type:row.type,name:row.name});
 }
 const tables=normalized.filter(x=>x.type==="table").length;
 const status=normalized.length===0?"EMPTY_SCHEMA_CANDIDATE":
  "BLOCKED_EXISTING_SCHEMA";
 return Object.freeze({
  database:HML_NAME,status,objectCount:normalized.length,tableCount:tables,
  // Resultado exportado pode ser forjado/desatualizado: exige prova humana
  // contemporânea no Cloudflare e bookmark antes de qualquer gravação.
  source:"user_supplied_read_only_inventory",
  liveEvidenceVerified:false,backupVerified:false,
  readyForRemoteApply:false
 });
}
function run(){
 const manifest=buildMigrationManifest({
  list:()=>readdirSync(resolve(ROOT,"migrations")),
  read:name=>readFileSync(resolve(ROOT,"migrations",name),"utf8")
 });
 const args=process.argv.slice(2);
 if(args.length!==0&&!(args.length===2&&args[0]==="--inventory-file"))
  throw Error("usage: node tools/d1-hml-preflight.mjs [--inventory-file read-only.json]");
 const out={...manifest,status:"REMOTE_NOT_INSPECTED"};
 if(args.length===2){
  const file=resolve(args[1]);
  const txt=readFileSync(file,"utf8");
  if(Buffer.byteLength(txt,"utf8")>256000)throw Error("inventory_file_too_large");
  out.inventory=assessReadOnlyInventory(txt);
  out.status=out.inventory.status;
 }
 process.stdout.write(JSON.stringify(out,null,2)+"\n");
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{run();}catch(e){process.stderr.write("d1_hml_plan_blocked: "+e.message+"\n");process.exitCode=1;}
}
