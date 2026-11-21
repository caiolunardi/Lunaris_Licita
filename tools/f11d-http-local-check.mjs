#!/usr/bin/env node
// F11D HTTP: porta isolada para Miniflare LOCAL, sem rede/Google/Cloudflare real.
// Executa a integracao HTTP e a bateria completa, pois o commit D1 produtivo mudou.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const config=JSON.parse(readFileSync(resolve(root,"wrangler.jsonc"),"utf8"));
assert.equal(config.name,"lunaris-licita");
for(const key of Object.keys(config.vars||{}))
 assert.ok(!/(?:F11|SINGLE_OPERATOR)/.test(key),"F11_FLAG_IN_PROD_CONFIG "+key);
if(process.platform==="win32"&&!process.env.LICITA_PYTHON)
 process.env.LICITA_PYTHON=execFileSync("py.exe",["-3","-c",
  "import sys;print(sys.executable)"],{
   encoding:"utf8",windowsHide:true}).trim();
console.log("F11D_HTTP_LOCAL_PREFLIGHT_PASS: Worker/D1 sinteticos; sem host externo");
const run=(args)=>execFileSync(process.execPath,args,{
 cwd:root,stdio:"inherit",env:process.env});
run(["--test","web/integration/f11d-http-workerd.test.mjs"]);
console.log("F11D_HTTP_WORKERD_LOCAL_PASS: HTTP+JWT+D1/Drive sinteticos");
console.log("F11D_COMMIT_REGRESSION_RECHECK: codigo de confirmacao D1 alterado, validar gates completos");
run(["tools/f11d-local-check.mjs"]);
console.log("F11D_HTTP_AND_LOCAL_SCOPED_GATES_PASS: sem migracao remota; "+
 "CPU Free, Access/Google Drive reais, backup/restauracao e PROD NAO aprovados");
