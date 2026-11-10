// Preflight OFFLINE do build gerado pelo Cloudflare Vite plugin.
// Roda do root DEPOIS de npm --prefix web/ui run build com manifest HML.
// Nenhum deploy, rede ou alteracao no Cloudflare.
import {readFileSync,existsSync} from "node:fs";
import {resolve,dirname,relative,isAbsolute} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {validateManifest} from "./a1-hml-ui-manifest.mjs";
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const UI=resolve(ROOT,"web/ui");
const INPUT=resolve(UI,".wrangler/a1-hml.jsonc");
const POINTER=resolve(UI,".wrangler/deploy/config.json");
function inside(base,target){const rel=relative(base,target);return rel!==""&&!rel.startsWith("..")&&!isAbsolute(rel);}
const json=p=>JSON.parse(readFileSync(p,"utf8"));
export function verifyGenerated(input,generated){
 validateManifest(input);
 if(!generated||generated.name!=="lunaris-licita-hml"||
  generated.workers_dev!==false||generated.preview_urls!==false||
  generated.keep_vars!==true||generated.vars!==undefined||
  generated.routes!==undefined||generated.route!==undefined||
  generated.triggers!==undefined||generated.env!==undefined||
  generated.d1_databases?.length!==1||
  generated.d1_databases[0]?.binding!=="DB"||
  generated.d1_databases[0]?.database_name!=="lunaris-licita-hml"||
  generated.d1_databases[0]?.database_id!==input.d1_databases[0].database_id||
  generated.r2_buckets?.length!==1||
  generated.r2_buckets[0]?.binding!=="R2"||
  generated.r2_buckets[0]?.bucket_name!=="lunaris-licita-hml-anexos"||
  generated.assets?.binding!=="ASSETS"||
  generated.assets?.run_worker_first!==true||
  generated.assets?.not_found_handling!=="single-page-application"||
  typeof generated.assets?.directory!=="string"||
  typeof generated.main!=="string")
  throw Error("A1_HML_PREFLIGHT_BLOQUEADO: build/manifest divergente");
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
 console.log("Target exclusivo: lunaris-licita-hml; DB/R2 HML; keep_vars; SPA worker-first.");
 console.log("NEXT GATE: npx wrangler deploy --dry-run (de web/ui); validar Access e DNS ANTES do deploy real.");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{main();}catch(e){console.error(e.message);process.exitCode=1;}
}
