#!/usr/bin/env node
// F11D: gate LOCAL, nenhum deploy, nenhuma chamada remota ou PDF real.
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const config=JSON.parse(readFileSync(resolve(root,"wrangler.jsonc"),"utf8"));
assert.equal(config.name,"lunaris-licita");
assert.equal(config.keep_vars,true);
for(const key of Object.keys(config.vars||{}))
 assert.ok(!/(?:F11|SINGLE_OPERATOR)/.test(key),"F11_FLAG_IN_PROD_CONFIG "+key);
console.log("F11D_LOCAL_PREFLIGHT_PASS: sem flags F11 e sem SQL remoto");

if(process.platform==="win32"&&!process.env.LICITA_PYTHON)
 process.env.LICITA_PYTHON=execFileSync("py.exe",["-3","-c",
  "import sys;print(sys.executable)"],{encoding:"utf8",windowsHide:true}).trim();
function run(name,exe,args){
 console.log("\n>>> "+name);
 execFileSync(exe,args,{cwd:root,stdio:"inherit",env:process.env,
  shell:process.platform==="win32"&&exe==="npm.cmd"});
}
const npm=process.platform==="win32"?"npm.cmd":"npm";
run("F11D Node: authorization, PDF and reconciliation mocks",process.execPath,
 ["--test","web/tests/f11-document-reconciliation.test.mjs",
  "web/tests/f11-drive-recovery.test.mjs"]);
run("F11D D1 M018 + F11B BEGIN / FINISH / RELEASE + owners",process.execPath,
 ["--test","web/integration/f11-batches-d1.test.mjs"]);
run("F11D TypeScript",npm,["--prefix","web/ui","run","typecheck"]);
run("F11D frontend build + bundle",npm,["--prefix","web/ui","run","build"]);
run("F11D Context differential",process.execPath,["tools/f11-context-delta-check.mjs"]);
console.log("\nF11D_LOCAL_SCOPED_GATES_PASS: PR draft; HML Access/Drive, CPU Free, "+
 "backup/restauracao e migracao PROD ainda NAO aprovados");
