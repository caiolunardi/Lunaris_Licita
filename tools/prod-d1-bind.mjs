// Monta o binding produtivo D1 na config versionada; sem rede nem deploy.
// O UUID correto vem de 'wrangler d1 list', nunca da base HML.
import {readFileSync,writeFileSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const WRANGLER=resolve(ROOT,"wrangler.jsonc");
export const PRODUCTION_DB_NAME="lunaris-licita-prod";
export const PRODUCTION_ORIGIN="https://licita.lunaris.dev.br";
const HML_ID="27baeb94-1561-4737-85b0-96c86c92e4bd";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function buildProductionD1Manifest(current,databaseId){
 if(!current||typeof current!=="object"||Array.isArray(current)||
  current.name!=="lunaris-licita"||
  current.main!=="./web/ui/worker/index.mjs"||
  current.workers_dev!==false||current.preview_urls!==false||
  !current.assets||current.assets.directory!=="./web/ui/dist/client"||
  current.assets.binding!=="ASSETS")
  throw Error("MANIFESTO_PRODUCAO_INVALIDO");
 if(!UUID.test(databaseId||"")||databaseId.toLowerCase()===HML_ID||
    /^00000000-0000-4000-8000-000000000000$/i.test(databaseId))
  throw Error("ID_D1_PRODUCAO_INVALIDO");
 if(current.r2_buckets?.length||current.env||current.routes||current.route)
  throw Error("BINDINGS_PRODUCAO_INESPERADOS");
 const previous=current.d1_databases;
 if(previous!==undefined&&
   !(Array.isArray(previous)&&previous.length===1&&
    previous[0]?.binding==="DB"&&
    previous[0]?.database_name===PRODUCTION_DB_NAME&&
    previous[0]?.database_id===databaseId))
  throw Error("D1_JA_VINCULADO_A_OUTRO_BANCO");
 const vars=current.vars||{};
 if(Object.keys(vars).some(k=>!["APP_ORIGIN","LICITA_PROD_F1F2_ENABLED",
  "LICITA_PROD_F3F7_ENABLED"].includes(k)))throw Error("VARS_PRODUCAO_NAO_ESPERADAS");
 const next={
  ...current,
  keep_vars:true,
  d1_databases:[{
   binding:"DB",database_name:PRODUCTION_DB_NAME,database_id:databaseId,
   migrations_dir:"migrations"
  }],
  vars:{
   APP_ORIGIN:PRODUCTION_ORIGIN,
   LICITA_PROD_F1F2_ENABLED:"f1_f2_live",
   LICITA_PROD_F3F7_ENABLED:"f3_f7_live"
  }
 };
 return next;
}
function main(){
 const args=process.argv.slice(2);
 if(args.length<1||args.length>2||!args[0].startsWith("--database-id=")||
  (args.length===2&&args[1]!=="--write"))
  throw Error("Uso: node tools/prod-d1-bind.mjs --database-id=<UUID do lunaris-licita-prod> [--write]");
 const id=args[0].slice("--database-id=".length);
 const existing=JSON.parse(readFileSync(WRANGLER,"utf8"));
 const next=buildProductionD1Manifest(existing,id);
 if(args.includes("--write")){
  writeFileSync(WRANGLER,JSON.stringify(next,null,2)+"\n");
  console.log("WRANGLER_PRODUCAO_D1_ATUALIZADO: DB lunaris-licita-prod");
  console.log("Config versificada localmente. Ainda NAO fez deploy, migrations ou Git commit.");
 }else{
  console.log("WRANGLER_PRODUCAO_D1_PRONTO: use --write apos confirmar o UUID do D1 PROD.");
  console.log("Vars de origem e F1-F7 incluidas; sem R2, HML ou secrets no Git.");
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
 try{main();}catch(e){console.error(e.message);process.exitCode=1;}
