// A2 HML local gates: NEVER deploys, edits remote Cloudflare or executes SQL.
// Run only from the private A2 branch: node tools/a2-hml-predeploy-check.mjs
import {readFileSync,existsSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {validateManifest as verifyA1} from "./a1-hml-ui-manifest.mjs";
import {saveA2Manifest,validateA2Manifest,A2_MANIFEST} from "./a2-hml-ui-manifest.mjs";
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),".."),UI=resolve(ROOT,"web/ui");
const A1=resolve(UI,".wrangler/a1-hml.jsonc");
function run(cmd,args,{cwd=ROOT,env=process.env}={}){
 const win=process.platform==="win32"&&["npm","npx"].includes(cmd);
 const r=spawnSync(win?cmd+".cmd":cmd,args,{cwd,env,stdio:"inherit",windowsHide:true,shell:win});
 if(r.error||r.status!==0)throw Error("A2_GATE_REPROVADO: "+cmd+" "+args.join(" "));
}
function requireCleanBranch(){
 const branch=spawnSync("git",["branch","--show-current"],{cwd:ROOT,encoding:"utf8"});
 if(branch.status!==0||branch.stdout.trim()!=="feat/a2-ui-hml-20261110")
  throw Error("A2_BRANCH_INCORRETA");
 const status=spawnSync("git",["status","--porcelain","--untracked-files=no"],{cwd:ROOT,encoding:"utf8"});
 if(status.status!==0||status.stdout.trim())throw Error("A2_WORKTREE_NAO_LIMPA");
}
function localHmlDatabase(){
 if(existsSync(A1)){
  const prior=JSON.parse(readFileSync(A1,"utf8"));
  verifyA1(prior);
  return prior.d1_databases[0].database_id;
 }
 if(existsSync(A2_MANIFEST)){
  const current=JSON.parse(readFileSync(A2_MANIFEST,"utf8"));
  validateA2Manifest(current);
  return current.d1_databases[0].database_id;
 }
 throw Error("A2_MANIFEST_LOCAL_AUSENTE: configurar HML offline primeiro");
}
try{
 if(process.argv.length!==2)throw Error("A2_USO: sem argumentos, somente --dry-run implícito");
 requireCleanBranch();
 const id=localHmlDatabase();
 run(process.execPath,["--test",
  "web/tests/r7-e5-a2-ui-entry.test.mjs",
  "web/tests/r7-e5-a2-ui-manifest.test.mjs",
  "web/tests/r7-e5-a2-gate.test.mjs",
  "web/tests/r7-e5-a1-ui-entry.test.mjs"]);
 run(process.execPath,["tools/verify-context.mjs",".","context.config.json"]);
 const generated=saveA2Manifest(id);
 validateA2Manifest(generated);
 console.log("A2_HML_CHECK: testes + Context OK, manifesto HML SEM R2 validado");
 run("npm",["run","build"],{cwd:UI,env:{...process.env,
  CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH:".wrangler/a2-hml.jsonc"}});
 run(process.execPath,["tools/a2-hml-ui-preflight.mjs"]);
 run("npx",["--no-install","wrangler","deploy","--dry-run"],{cwd:UI});
 console.log("A2_HML_PREDEPLOY_PASS: testes, build, preflight e dry-run; SEM DEPLOY, SEM SQL");
}catch(e){console.error(e.message);process.exitCode=1;}
