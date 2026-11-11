// A2: compare effective generated Vite/Wrangler output to guarded HML manifest.
import {existsSync,readFileSync} from "node:fs";
import {resolve,dirname,relative,isAbsolute} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {A2_MANIFEST,validateA2Manifest} from "./a2-hml-ui-manifest.mjs";
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const UI=resolve(ROOT,"web/ui"),POINTER=resolve(UI,".wrangler/deploy/config.json");
const read=p=>JSON.parse(readFileSync(p,"utf8"));
const inside=(base,path)=>{const rel=relative(base,path);
 return !!rel&&!rel.startsWith("..")&&!isAbsolute(rel);};
const emptyObj=v=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===0;
export function verifyA2Generated(original,g){
 validateA2Manifest(original);
 const failures=[];
 const check=(name,ok)=>{if(!ok)failures.push(name);};
 check("name",g?.name==="lunaris-licita-hml");
 check("workers_dev",g?.workers_dev===false);
 check("preview_urls",g?.preview_urls===false);
 check("keep_vars",g?.keep_vars===true);
 check("observability.enabled",g?.observability?.enabled===true);
 check("observability.logs",g?.observability?.logs?.enabled===true);
 check("routes",g?.routes===undefined&&g?.route===undefined);
 check("vars",g?.vars===undefined||emptyObj(g.vars));
 check("env",g?.env===undefined);
 check("triggers",g?.triggers===undefined||emptyObj(g.triggers));
 check("r2_buckets",g?.r2_buckets===undefined||
   (Array.isArray(g.r2_buckets)&&g.r2_buckets.length===0));
 check("other_bindings",["durable_objects","services","queues","account_id","zone_id"]
  .every(k=>g?.[k]===undefined));
 check("d1_databases",g?.d1_databases?.length===1&&
  g.d1_databases[0].binding==="DB"&&
  g.d1_databases[0].database_name==="lunaris-licita-hml"&&
  g.d1_databases[0].database_id===original.d1_databases[0].database_id);
 check("assets",g?.assets?.binding==="ASSETS"&&
  g.assets.not_found_handling==="single-page-application"&&
  JSON.stringify(g.assets.run_worker_first)===JSON.stringify(["/*","!/assets/*"]));
 check("main",typeof g?.main==="string");
 check("assets.directory",typeof g?.assets?.directory==="string");
 if(failures.length)throw Error("A2_PREFLIGHT_BLOQUEADO (campos: "+failures.join(", ")+")");
 return true;
}
export function preflightA2(){
 if(!existsSync(A2_MANIFEST)||!existsSync(POINTER))throw Error("A2_BUILD_INEXISTENTE");
 const ptr=read(POINTER);
 if(typeof ptr?.configPath!=="string")throw Error("A2_CONFIG_REDIRECT_INVALIDO");
 const generatedPath=resolve(dirname(POINTER),ptr.configPath);
 if(!inside(resolve(UI,"dist"),generatedPath)||!existsSync(generatedPath))
  throw Error("A2_CONFIG_FORA_DIST");
 const input=read(A2_MANIFEST),g=read(generatedPath);
 verifyA2Generated(input,g);
 const js=resolve(dirname(generatedPath),g.main);
 const staticDir=resolve(dirname(generatedPath),g.assets.directory);
 if(!inside(resolve(UI,"dist"),js)||!existsSync(js)||
  !inside(resolve(UI,"dist"),staticDir)||!existsSync(resolve(staticDir,"index.html")))
  throw Error("A2_BUNDLE_OU_ASSETS_AUSENTES");
 return true;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{preflightA2();console.log("A2_HML_BUILD_PREFLIGHT_OK (SEM DEPLOY)");}
 catch(e){console.error(e.message);process.exitCode=1;}
}
