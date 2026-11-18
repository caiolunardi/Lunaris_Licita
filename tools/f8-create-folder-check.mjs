#!/usr/bin/env node
// F8: nenhum SQL remoto, comando Wrangler, Google real ou deploy.
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const wrangler=JSON.parse(readFileSync(resolve(root,"wrangler.jsonc"),"utf8"));
assert.equal(wrangler.name,"lunaris-licita");
assert.equal(wrangler.vars?.APP_ORIGIN,"https://licita.lunaris.dev.br");
assert.equal(Object.hasOwn(wrangler.vars,"LICITA_PROD_F8_DRIVE_ENABLED"),false,
 "Criacao da pasta nao deve habilitar o upload F8 de producao");
assert.equal(Object.hasOwn(wrangler.vars,"LICITA_PROD_EMAIL_ENABLED"),false);
function run(label,cmd,args){
 console.log("\n>>> "+label);
 const isWindows=process.platform==="win32";
 execFileSync(cmd,args,{cwd:root,stdio:"inherit",env:process.env,
  shell:isWindows&&cmd==="npm.cmd"});
}
run("F8 Node backend",process.execPath,["--test","web/tests/f8-drive-service.test.mjs"]);
run("TypeScript + React/Vitest + build",process.platform==="win32"?"npm.cmd":"npm",
 ["--prefix","web/ui","run","check"]);
console.log("\nF8_CREATE_FOLDER_ALL_GATES_PASS (nenhuma alteracao remota)");
