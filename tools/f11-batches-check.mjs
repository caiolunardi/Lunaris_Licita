#!/usr/bin/env node
// F11B M017: preflight e testes exclusivamente locais.
// Nunca escreve no D1 remoto, nunca faz deploy, OAuth real ou envia e-mails.
import {existsSync,readFileSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const conf=JSON.parse(readFileSync(resolve(root,"wrangler.jsonc"),"utf8"));
assert.equal(conf.name,"lunaris-licita");
assert.equal(conf.keep_vars,true);
for(const key of Object.keys(conf.vars||{}))
 assert.ok(!/(?:F11|SINGLE_OPERATOR)/.test(key),"FORBIDDEN_PROD_FLAG "+key);
for(const m of ["0015_financeiro_receitas_recorrentes_e_evidencias.sql",
 "0016_f11_legado_staging.sql","0017_f11_lotes_retomaveis.sql"])
 assert.ok(existsSync(resolve(root,"migrations",m)));
console.log("F11_BATCHES_PREFLIGHT_PASS: flags OFF, M015-M017 present, no remote writes");
if(process.platform==="win32"&&!process.env.LICITA_PYTHON){
 process.env.LICITA_PYTHON=execFileSync("py.exe",["-3","-c",
  "import sys; print(sys.executable)"],{encoding:"utf8",windowsHide:true}).trim();
}
function run(title,cmd,args){
 console.log("\n>>> "+title);
 execFileSync(cmd,args,{cwd:root,env:process.env,stdio:"inherit",
  shell:process.platform==="win32"&&cmd==="npm.cmd"});
}
// Primeiro validar TSX: evita esperar varios minutos de testes D1 antes de
// descobrir erro simples de compilacao do painel de migracao.
run("F11B frontend TypeScript fail-fast",process.platform==="win32"?"npm.cmd":"npm",
 ["--prefix","web/ui","run","typecheck"]);
run("F11B D1 local em blocos + tenant lock",process.execPath,
 ["--test","web/integration/f11-batches-d1.test.mjs"]);
run("F11 original + regressões F1/F7R + UI + contexto diferencial",
 process.execPath,["tools/f11-homologacao-check.mjs"]);
console.log("\nF11_BATCHES_LOCAL_SCOPED_GATES_PASS: local only; "+
 "F11B PROD/M017/Cloudflare/planilha real/merge NOT authorized");
