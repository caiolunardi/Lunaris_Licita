#!/usr/bin/env node
// F7R/M015: somente testes LOCAIS. Proibidos D1 remote, deploy e Google real.
import {readFileSync,existsSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const config=JSON.parse(readFileSync(resolve(root,"wrangler.jsonc"),"utf8"));
assert.equal(config.name,"lunaris-licita");
assert.equal(config.vars?.APP_ORIGIN,"https://licita.lunaris.dev.br");
assert.equal(config.d1_databases?.[0]?.database_name,"lunaris-licita-prod");
assert.equal(config.d1_databases?.[0]?.database_id,"8f844480-af15-4917-9d48-1a0b40e9f7ec");
assert.equal(config.keep_vars,true);
assert.equal(Object.hasOwn(config.vars,"LICITA_PROD_INCOME_ENABLED"),false,
 "FINANCE INCOME MUST STAY OFF until M015 PROD migration + backup");
assert.equal(Object.hasOwn(config.vars,"LICITA_PROD_F8_DRIVE_ENABLED"),false,
 "F7R MUST NOT enable the general F8 upload flags");
assert.equal(Object.hasOwn(config.vars,"LICITA_PROD_EMAIL_ENABLED"),false);
assert.ok(existsSync(resolve(root,"migrations/0015_financeiro_receitas_recorrentes_e_evidencias.sql")));
console.log("F7R_PREFLIGHT_PASS: PROD flag OFF; M015 present; DB binding and secrets unchanged");
if(process.platform==="win32"&&!process.env.LICITA_PYTHON){
 process.env.LICITA_PYTHON=execFileSync("py.exe",[
  "-3","-c","import sys; print(sys.executable)"
 ],{encoding:"utf8",windowsHide:true}).trim();
 assert.ok(process.env.LICITA_PYTHON,"Python 3 unavailable");
}
function run(label,bin,args){
 console.log("\n>>> "+label);
 execFileSync(bin,args,{cwd:root,env:process.env,stdio:"inherit",
  shell:process.platform==="win32"&&bin==="npm.cmd"});
}
run("Income F7R unit tests",process.execPath,["--test",
 "web/tests/f7-independent-income.test.mjs"]);
run("M015 in real local Miniflare D1, company isolation and ledger",
 process.execPath,["--test","web/integration/f7-independent-income-d1.test.mjs"]);
run("F8 Google Drive regression",process.execPath,["--test",
 "web/tests/f8-drive-service.test.mjs"]);
run("TypeScript, React/Vitest and production build",
 process.platform==="win32"?"npm.cmd":"npm",["--prefix","web/ui","run","check"]);
console.log("\nF7_INCOME_EVIDENCE_ALL_GATES_PASS (LOCAL ONLY, no production changes)");
