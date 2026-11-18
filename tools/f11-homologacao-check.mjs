#!/usr/bin/env node
// F11: gate unico, exclusivamente LOCAL. Nenhum wrangler deploy, D1 --remote, OAuth ou e-mail.
import {readFileSync,readdirSync,existsSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const config=JSON.parse(readFileSync(resolve(root,"wrangler.jsonc"),"utf8"));
assert.equal(config.name,"lunaris-licita");
assert.equal(config.main,"./web/ui/worker/index.mjs");
assert.equal(config.keep_vars,true);
assert.equal(config.d1_databases?.[0]?.database_name,"lunaris-licita-prod");
for(const key of Object.keys(config.vars||{}))
 assert.ok(!/F11|SINGLE_OPERATOR/.test(key),"F11 must be disabled in Git: "+key);
for(const migration of ["0015_financeiro_receitas_recorrentes_e_evidencias.sql",
 "0016_f11_legado_staging.sql"])
 assert.ok(existsSync(resolve(root,"migrations",migration)),migration+" missing");
console.log("F11_PREFLIGHT_PASS: local only, M015/M016 separate, import flags OFF");
if(process.platform==="win32"&&!process.env.LICITA_PYTHON){
 process.env.LICITA_PYTHON=execFileSync("py.exe",
  ["-3","-c","import sys; print(sys.executable)"],
  {encoding:"utf8",windowsHide:true}).trim();
}
function run(label,cmd,args){
 console.log("\n>>> "+label);
 execFileSync(cmd,args,{cwd:root,env:process.env,stdio:"inherit",
  shell:process.platform==="win32"&&cmd==="npm.cmd"});
}
const f11=readdirSync(resolve(root,"web/tests"))
 .filter(f=>/^f11-.*\.test\.mjs$/.test(f)).sort()
 .map(f=>"web/tests/"+f);
assert.ok(f11.length>=3);
run("F11 isolated Node tests",process.execPath,["--test",...f11]);
run("F11 M001-M016 Miniflare transactional test",process.execPath,
 ["--test","web/integration/f11-legacy-import-d1.test.mjs"]);
run("M015 income regression",process.execPath,
 ["--test","web/integration/f7-independent-income-d1.test.mjs"]);
run("F1 identity-account regression",process.execPath,
 ["--test","web/integration/f1-account-d1.test.mjs"]);
run("UI TypeScript, Vitest, build and bundle budget",
 process.platform==="win32"?"npm.cmd":"npm",
 ["--prefix","web/ui","run","check"]);
run("F11 Context delta (against immutable base; canonical legacy debt reported)",process.execPath,
 ["tools/f11-context-delta-check.mjs"]);
console.log("\nF11_LOCAL_SCOPED_GATES_PASS: tests and context regression gate passed; "+
 "full canonical Context verifier may still report historical debt. "+
 "D1 PROD, import, deploy NOT authorized");
