// A1: gera manifest EXCLUSIVAMENTE local e ignorado; nunca editar wrangler.jsonc produtivo.
// Executar do root: node tools/a1-hml-ui-manifest.mjs --d1-id=<UUID do D1 HML>
// Revisar em seguida o Worker Access, o custom domain e o dry-run antes de deploy.
// Nenhum acesso Cloudflare e nenhuma operacao remota sao feitos por esta ferramenta.
import {mkdirSync,readFileSync,writeFileSync,existsSync} from "node:fs";
import {resolve,dirname,relative} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const TARGET=resolve(ROOT,"web/ui/.wrangler/a1-hml.jsonc");
const SHA_UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BAD_ID="00000000-0000-4000-8000-000000000000";
// Roteamento nativo Cloudflare: JS/CSS em /assets não atravessam o Worker.
// O Worker continua interceptando páginas, API e rotas não liberadas;
// Cloudflare Access no hostname HML protege a origem inteira.
export const A1_HML_WORKER_ROUTES=Object.freeze(["/*","!/assets/*"]);
const matchesRouting=routes=>Array.isArray(routes)&&
 routes.length===A1_HML_WORKER_ROUTES.length&&
 routes.every((route,index)=>route===A1_HML_WORKER_ROUTES[index]);

export function createManifest(databaseId){
 if(typeof databaseId!=="string"||!SHA_UUID.test(databaseId)||databaseId===BAD_ID)
  throw Error("D1_ID_INVALIDO: informe apenas o UUID conferido no D1 HML; nunca use o placeholder");
 return {
  name:"lunaris-licita-hml",
  main:"../../src/hml/a1-ui-entry.mjs",
  compatibility_date:"2026-11-09",
  workers_dev:false,
  preview_urls:false,
  keep_vars:true,
  // Manter o padrão de logs já habilitado no dashboard HML.
  // O primeiro deploy A1 exibiu drift de observability/logs true -> false.
  observability:{enabled:true,logs:{enabled:true}},
  // HTML/API/rotas futuras ainda passam pelo Worker HML.
  // JS/CSS em /assets são entregues pelo serviço estático da Cloudflare;
  // não interceptar ETag/304, MIME e cache pelo nosso código.
  assets:{binding:"ASSETS",not_found_handling:"single-page-application",
   run_worker_first:[...A1_HML_WORKER_ROUTES]},
  d1_databases:[{binding:"DB",database_name:"lunaris-licita-hml",database_id:databaseId}],
  r2_buckets:[{binding:"R2",bucket_name:"lunaris-licita-hml-anexos"}]
 };
}
export function validateManifest(manifest){
 if(!manifest||manifest.name!=="lunaris-licita-hml"||
    manifest.main!=="../../src/hml/a1-ui-entry.mjs"||
    manifest.workers_dev!==false||manifest.preview_urls!==false||
    manifest.keep_vars!==true||manifest.vars!==undefined||
    manifest.observability?.enabled!==true||manifest.observability?.logs?.enabled!==true||
    manifest.routes!==undefined||manifest.route!==undefined||
    manifest.triggers!==undefined||
    manifest.assets?.binding!=="ASSETS"||
    !matchesRouting(manifest.assets?.run_worker_first)||
    manifest.assets?.not_found_handling!=="single-page-application"||
    manifest.d1_databases?.length!==1||
    manifest.d1_databases[0].binding!=="DB"||
    manifest.d1_databases[0].database_name!=="lunaris-licita-hml"||
    !SHA_UUID.test(manifest.d1_databases[0].database_id)||
    manifest.d1_databases[0].database_id===BAD_ID||
    manifest.r2_buckets?.length!==1||
    manifest.r2_buckets[0].binding!=="R2"||
    manifest.r2_buckets[0].bucket_name!=="lunaris-licita-hml-anexos")
   throw Error("MANIFESTO_A1_HML_BLOQUEADO: configuracao insegura ou incompleta");
 return true;
}
function main(){
 const args=process.argv.slice(2);
 if(args.includes("--verify")){
  if(args.length!==1)throw Error("USO: --verify sem outros parametros");
  const manifest=JSON.parse(readFileSync(TARGET,"utf8"));
  validateManifest(manifest);
  console.log("A1_HML_MANIFEST_LOCAL_OK (sem deploy)");
  return;
 }
 if(args.length!==1||!args[0].startsWith("--d1-id="))
  throw Error("USO: node tools/a1-hml-ui-manifest.mjs --d1-id=<UUID do banco lunaris-licita-hml>");
 const manifest=createManifest(args[0].slice("--d1-id=".length));
 validateManifest(manifest);
 mkdirSync(dirname(TARGET),{recursive:true});
 writeFileSync(TARGET,JSON.stringify(manifest,null,2)+"\n",{flag:"w",mode:0o600});
 console.log("A1_HML_MANIFESTO_GERADO: web/ui/.wrangler/a1-hml.jsonc");
 console.log("Worker/DB/R2 exclusivos HML; keep_vars=true; JS/CSS nativos em /assets; paginas e APIs passam pelo Worker.");
 console.log("NAO executar deploy sem inspecionar o build, Access All traffic e rollback 503.");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{main();}catch(e){console.error(e.message);process.exitCode=1;}
}
