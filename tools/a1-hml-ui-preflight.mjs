// Preflight OFFLINE do build gerado pelo Cloudflare Vite plugin.
// Roda do root DEPOIS de npm --prefix web/ui run build com manifest HML.
// Nenhum deploy, rede ou alteracao no Cloudflare.
import {readFileSync,existsSync} from "node:fs";
import {resolve,dirname,relative,isAbsolute} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {validateManifest,A1_HML_WORKER_ROUTES} from "./a1-hml-ui-manifest.mjs";
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const UI=resolve(ROOT,"web/ui");
const INPUT=resolve(UI,".wrangler/a1-hml.jsonc");
const POINTER=resolve(UI,".wrangler/deploy/config.json");
function inside(base,target){const rel=relative(base,target);return rel!==""&&!rel.startsWith("..")&&!isAbsolute(rel);}
const json=p=>JSON.parse(readFileSync(p,"utf8"));
// Cloudflare/Vite pode serializar `vars: {}` e `triggers: {}`
// mesmo que o manifesto original nao tenha essas chaves.
// Somente objetos literalmente vazios sao aceitos: um cron, inclusive
// {crons: []}, e' alteracao operacional e deve continuar BLOQUEADO.
const emptyRecord=v=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&
 Object.keys(v).length===0;
export function verifyGenerated(input,generated){
 validateManifest(input);
 // Reportar APENAS nomes dos campos divergentes, nunca seus valores:
 // config gerada pode conter dados especificos da conta HML.
 const failures=[];
 const check=(name,valid)=>{if(!valid)failures.push(name);};
 check("name",generated?.name==="lunaris-licita-hml");
 check("workers_dev",generated?.workers_dev===false);
 check("preview_urls",generated?.preview_urls===false);
 check("keep_vars",generated?.keep_vars===true);
 check("observability.enabled",generated?.observability?.enabled===true);
 check("observability.logs.enabled",generated?.observability?.logs?.enabled===true);
 check("vars",generated?.vars===undefined||emptyRecord(generated.vars));
 check("routes",generated?.routes===undefined);
 check("route",generated?.route===undefined);
 check("triggers",generated?.triggers===undefined||emptyRecord(generated.triggers));
 check("env",generated?.env===undefined);
 check("d1_databases.length",generated?.d1_databases?.length===1);
 check("d1_databases.binding",generated?.d1_databases?.[0]?.binding==="DB");
 check("d1_databases.database_name",generated?.d1_databases?.[0]?.database_name==="lunaris-licita-hml");
 check("d1_databases.database_id",generated?.d1_databases?.[0]?.database_id===input.d1_databases[0].database_id);
 check("r2_buckets.length",generated?.r2_buckets?.length===1);
 check("r2_buckets.binding",generated?.r2_buckets?.[0]?.binding==="R2");
 check("r2_buckets.bucket_name",generated?.r2_buckets?.[0]?.bucket_name==="lunaris-licita-hml-anexos");
 check("assets.binding",generated?.assets?.binding==="ASSETS");
 check("assets.run_worker_first",Array.isArray(generated?.assets?.run_worker_first)&&
  generated.assets.run_worker_first.length===A1_HML_WORKER_ROUTES.length&&
  generated.assets.run_worker_first.every((value,i)=>value===A1_HML_WORKER_ROUTES[i]));
 check("assets.not_found_handling",generated?.assets?.not_found_handling==="single-page-application");
 check("assets.directory",typeof generated?.assets?.directory==="string");
 check("main",typeof generated?.main==="string");
 if(failures.length)throw Error("A1_HML_PREFLIGHT_BLOQUEADO (campos: "+failures.join(", ")+")");
 return true;
}

function main(){
 if(!existsSync(INPUT)||!existsSync(POINTER))
  throw Error("FALTA_MANIFEST_OU_BUILD_HML: execute primeiro o preparador e npm build com config HML");
 const input=json(INPUT),pointer=json(POINTER);
 if(!pointer||typeof pointer.configPath!=="string")throw Error("VITE_CONFIG_REDIRECT_INVALIDO");
 const generatedPath=resolve(dirname(POINTER),pointer.configPath);
 if(!inside(resolve(UI,"dist"),generatedPath)||!existsSync(generatedPath))
  throw Error("VITE_OUTPUT_FORA_DE_DIST");
 const generated=json(generatedPath);
 verifyGenerated(input,generated);
 const server=resolve(dirname(generatedPath),generated.main);
 const client=resolve(dirname(generatedPath),generated.assets.directory);
 if(!inside(resolve(UI,"dist"),server)||!existsSync(server)||!inside(resolve(UI,"dist"),client)||!existsSync(resolve(client,"index.html")))
  throw Error("A1_HML_ASSETS_OU_WORKER_NAO_EXISTEM");
 console.log("A1_HML_BUILD_PREFLIGHT_OK (OFFLINE, NAO DEPLOYED)");
 console.log("Target exclusivo: lunaris-licita-hml; DB/R2 HML; keep_vars; assets /assets/* nativos; paginas e API worker-first.");
 console.log("NEXT GATE: npx wrangler deploy --dry-run (de web/ui); validar Access e DNS ANTES do deploy real.");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{main();}catch(e){console.error(e.message);process.exitCode=1;}
}
