#!/usr/bin/env node
// F1 PR #61: validacao LOCAL, sem comandos Wrangler, D1 remoto ou deploy.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const wrangler=JSON.parse(readFileSync(resolve(root,"wrangler.jsonc"),"utf8"));
assert.equal(wrangler.name,"lunaris-licita");
assert.equal(wrangler.main,"./web/ui/worker/index.mjs");
assert.equal(wrangler.d1_databases?.[0]?.database_name,"lunaris-licita-prod");
assert.equal(wrangler.d1_databases?.[0]?.database_id,
 "8f844480-af15-4917-9d48-1a0b40e9f7ec");
assert.equal(wrangler.vars?.APP_ORIGIN,"https://licita.lunaris.dev.br");
assert.equal(wrangler.vars?.LICITA_PROD_ACCOUNT_MANAGEMENT_ENABLED,"accounts_v1");
assert.equal(Object.hasOwn(wrangler.vars,"LICITA_PROD_SELF_SERVICE_EMAILS"),false,
 "Allowlist deve permanecer somente no Cloudflare, nunca no Git");
for(const key of ["LICITA_PROD_F8_DRIVE_ENABLED",
 "LICITA_PROD_EMAIL_ENABLED","LICITA_PROD_EMAIL_CRON_ENABLED"]){
 assert.equal(Object.hasOwn(wrangler.vars,key),false,
  key+" nao pode ser ligado por este PR");
}
console.log("F1_PRECHECK: PROD D1 correto; cadastro gated; segredo nao publicado.");

if(process.platform==="win32"&&!process.env.LICITA_PYTHON){
 process.env.LICITA_PYTHON=execFileSync("py.exe",[
  "-3","-c","import sys; print(sys.executable)"
 ],{encoding:"utf8",windowsHide:true}).trim();
 assert.ok(process.env.LICITA_PYTHON,"Python 3 indisponivel");
 console.log("F1_PRECHECK: Python 3 localizado para testes D1");
}
function run(label,cmd,args){
 console.log("\n>>> "+label);
 const shell=process.platform==="win32"&&/\.(?:cmd|bat)$/i.test(cmd);
 execFileSync(cmd,args,{cwd:root,env:process.env,stdio:"inherit",shell});
}
run("Node backend F1",process.execPath,["--test",
 "web/tests/f1-account-management.test.mjs"]);
run("Miniflare D1 LOCAL F1",process.execPath,["--test",
 "web/integration/f1-account-d1.test.mjs"]);
run("TypeScript, Vitest, build",process.platform==="win32"?"npm.cmd":"npm",
 ["--prefix","web/ui","run","check"]);
console.log("\nF1_ACCOUNT_MANAGEMENT_ALL_GATES_PASS (nenhuma alteracao remota)");
