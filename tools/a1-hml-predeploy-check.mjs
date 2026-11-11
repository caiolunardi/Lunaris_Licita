// A1 HML: bloco unico para prova LOCAL, SEM deploy real e SEM alteracao remota D1/R2.
// Execucao: node tools/a1-hml-predeploy-check.mjs (na branch privada feat/a1-ui-hml-20261110)
// A ferramenta so invoca testes, build Vite, preflight e "wrangler deploy --dry-run".
import {readFileSync,writeFileSync,existsSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createManifest,validateManifest} from "./a1-hml-ui-manifest.mjs";

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const UI=resolve(ROOT,"web/ui");
const LOCAL_MANIFEST=resolve(UI,".wrangler/a1-hml.jsonc");
const OLD_UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function run(program,args,{cwd=ROOT,env=process.env}={}){
 const isWindowsTool=process.platform==="win32"&&["npm","npx"].includes(program);
 const result=spawnSync(isWindowsTool?program+".cmd":program,args,{
  cwd,env,stdio:"inherit",windowsHide:true,shell:isWindowsTool
 });
 if(result.error)throw Error("FALHA_EXECUCAO: "+program+" (sem deploy)");
 if(result.status!==0)throw Error("GATE_REPROVADO: "+program+" "+args.join(" "));
}
function hmlUUID(){
 if(!existsSync(LOCAL_MANIFEST))
  throw Error("MANIFEST_LOCAL_INEXISTENTE: gerar primeiro com tools/a1-hml-ui-manifest.mjs");
 const old=JSON.parse(readFileSync(LOCAL_MANIFEST,"utf8"));
 const id=old?.d1_databases?.[0]?.database_id;
 if(old.name!=="lunaris-licita-hml"||
    old.main!=="../../src/hml/a1-ui-entry.mjs"||
    old.workers_dev!==false||old.preview_urls!==false||
    old.keep_vars!==true||
    old.d1_databases?.length!==1||
    old.d1_databases[0].binding!=="DB"||
    old.d1_databases[0].database_name!=="lunaris-licita-hml"||
    !OLD_UUID.test(id||"")||
    old.r2_buckets?.length!==1||
    old.r2_buckets[0].binding!=="R2"||
    old.r2_buckets[0].bucket_name!=="lunaris-licita-hml-anexos"||
    old.assets?.binding!=="ASSETS"||
    JSON.stringify(old.assets?.run_worker_first)!==
      JSON.stringify(["/*","!/assets/*"])||
    old.assets?.not_found_handling!=="single-page-application"||
    old.vars!==undefined||old.routes!==undefined||old.route!==undefined||
    old.triggers!==undefined||old.env!==undefined)
  throw Error("MANIFEST_LOCAL_HML_INVALIDO: nao prosseguir");
 return id;
}
function main(){
 if(process.argv.length!==2)
  throw Error("USO: node tools/a1-hml-predeploy-check.mjs (sem parametros)");
 const id=hmlUUID(); // UUID ja conferido e salvo no manifesto privado, nao imprimir.
 const tests=[
  "web/tests/r7-e5-a1-auth-stage.test.mjs",
  "web/tests/r7-e5-a1-jwks-network.test.mjs",
  "web/tests/r7-e5-a1-jwks-pin.test.mjs",
  "web/tests/r7-e5-a1-ui-entry.test.mjs",
  "web/tests/r7-e5-a1-ui-manifest.test.mjs",
  "web/tests/r7-e5-a1-ui-preflight.test.mjs",
  "web/tests/r7-e5-a1-bootstrap.test.mjs",
  "web/tests/r7-e5-a1-gate.test.mjs"
 ];
 console.log("A1_HML_CHECK: testar codigo e contexto (SEM rede Cloudflare)");
 run(process.execPath,["--test",...tests]);
 run(process.execPath,["tools/verify-context.mjs",".","context.config.json"]);

 const next=createManifest(id);
 validateManifest(next);
 // Recria manifesto LOCAL ignorado, incluindo observabilidade habilitada.
 writeFileSync(LOCAL_MANIFEST,JSON.stringify(next,null,2)+"\n",{mode:0o600});
 console.log("A1_HML_CHECK: manifesto regenerado para Worker/D1/R2 HML (dados nao impressos)");
 console.log("A1_HML_CHECK: build Vite com configuração HML exclusiva");
 run("npm",["run","build"],{cwd:UI,env:{
  ...process.env,CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH:".wrangler/a1-hml.jsonc"
 }});
 run(process.execPath,["tools/a1-hml-ui-preflight.mjs"]);
 console.log("A1_HML_CHECK: apenas wrangler --dry-run, nunca publicacao");
 run("npx",["--no-install","wrangler","deploy","--dry-run"],{cwd:UI});
 console.log("A1_HML_PREDEPLOY_PASS: SEM DEPLOY REAL, SEM D1 SQL, SEM PRODUCAO");
}
try{main();}catch(error){
 console.error(error instanceof Error?error.message:"GATE_REPROVADO");
 process.exitCode=1;
}
