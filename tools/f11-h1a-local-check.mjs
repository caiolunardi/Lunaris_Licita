#!/usr/bin/env node
// H1A: um comando LOCAL 93 NEXT em Miniflare. Sem chamadas Cloudflare/GDrive.
// Windows PowerShell 5.1 + Node 22+; não precisa mexer em wrangler ou D1 remoto.
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const prod=JSON.parse(readFileSync(resolve(root,"wrangler.jsonc"),"utf8"));
const hml=JSON.parse(readFileSync(resolve(root,"wrangler.hml.jsonc"),"utf8"));
assert.equal(prod.name,"lunaris-licita");
assert.equal(prod.keep_vars,true);
for(const key of Object.keys(prod.vars||{}))
 assert.ok(!/(?:F11|SINGLE_OPERATOR)/.test(key),"F11_FEATURE_FLAG_IN_PROD: "+key);
assert.equal(prod.d1_databases?.[0]?.database_name,"lunaris-licita-prod");
assert.equal(prod.workers_dev,false);
assert.equal(hml.name,"lunaris-licita-hml");
assert.equal(hml.d1_databases?.[0]?.database_id,"00000000-0000-4000-8000-000000000000");
assert.equal(hml.workers_dev,false);
assert.equal(hml.preview_urls,false);
assert.equal(prod.limits?.cpu_ms,60000,
 "O limite configurado no Git deve permanecer 60000 ms; CPU remota ainda exige telemetria");
assert.ok(existsSync(resolve(root,"migrations/0018_f11d_intencoes_pendentes.sql")));
const script=readFileSync(resolve(root,"web/integration/f11-h1-93next-local.test.mjs"),"utf8");
assert.match(script,/Miniflare/);
assert.match(script,/TARGET_NEXT=93/);
assert.match(script,/TARGET_ROWS=486/);
assert.match(script,/cf:false/);
const executableLines=script.split("\n").filter(x=>!x.trimStart().startsWith("//")).join("\n");
assert.doesNotMatch(executableLines,/\bwrangler\b|\bfetch\s*\(|--remote|\bdeploy\b|https?:\/\//i,
 "F11 H1A jamais deve tocar rede, Wrangler ou Worker remoto");
console.log("F11_H1A_STATIC_GUARD_PASS: 93 NEXT e 486 registros fictícios, HML/PROD desabilitados");
if(process.platform==="win32"&&!process.env.LICITA_PYTHON)
 process.env.LICITA_PYTHON=execFileSync("py.exe",["-3","-c",
  "import sys;print(sys.executable)"],{encoding:"utf8",windowsHide:true}).trim();
execFileSync(process.execPath,["--test","web/integration/f11-h1-93next-local.test.mjs"],{
 cwd:root,env:process.env,stdio:"inherit"
});
console.log("F11_H1A_LOCAL_GATE_PASS: CPU real Cloudflare/Access/Drive ainda NÃO homologados");
