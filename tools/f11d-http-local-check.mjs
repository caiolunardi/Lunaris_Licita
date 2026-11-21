#!/usr/bin/env node
// F11D HTTP: porta isolada para Miniflare LOCAL, sem rede/Google/Cloudflare real.
// Execute depois da rodada 134 aprovada. Nao reexecuta todos os testes anteriores.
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
run(["tools/f11-context-delta-check.mjs"]);
console.log("F11D_HTTP_WORKERD_LOCAL_PASS: apenas HTTP+JWT+D1 mock Drive local; "+
 "CPU Free remoto, Access/Google Drive reais e corte PROD ainda NAO aprovados");
