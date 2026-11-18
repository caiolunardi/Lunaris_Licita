#!/usr/bin/env node
// F3/F7R dashboard: safe local preflight + tests. NO D1 remote, Worker deploy, Google, email.
import {readFileSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const cfg=JSON.parse(readFileSync(resolve(root,"wrangler.jsonc"),"utf8"));
assert.equal(cfg.name,"lunaris-licita");
assert.equal(cfg.main,"./web/ui/worker/index.mjs");
assert.equal(cfg.d1_databases?.[0]?.database_name,"lunaris-licita-prod");
assert.equal(cfg.keep_vars,true);
assert.equal(cfg.vars?.LICITA_PROD_F3F7_ENABLED,"f3_f7_live");
assert.equal(Object.hasOwn(cfg.vars,"LICITA_PROD_INCOME_ENABLED"),false,
 "A configuração já existente na Cloudflare deve permanecer fora do Git");
console.log("F3_F7_MONTH_PREFLIGHT_PASS: código apenas de apresentação; sem migração/flag/remoto");
function run(name,cmd,args){
 console.log("\n>>> "+name);
 execFileSync(cmd,args,{cwd:root,stdio:"inherit",env:process.env,
  shell:process.platform==="win32"&&cmd==="npm.cmd"});
}
run("F7R backend regression",process.execPath,["--test","web/tests/f7-independent-income.test.mjs"]);
run("TypeScript + Vitest (inclui F3/F7R) + Vite build + budget",
 process.platform==="win32"?"npm.cmd":"npm",
 ["--prefix","web/ui","run","check"]);
console.log("\nF3_F7_MONTHLY_ALL_GATES_PASS (LOCAL ONLY; no production changes)");
