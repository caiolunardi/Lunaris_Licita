#!/usr/bin/env node
// Preflight F8/F9. Nenhuma alteracao de D1, secrets ou Cloudflare por este script.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {resolve,dirname} from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=p=>readFileSync(resolve(root,p),"utf8");
const parse=p=>JSON.parse(read(p));
const prod=parse("wrangler.jsonc");
const hml=parse("tests/wrangler-f8-f9-hml.activation-candidate.jsonc");
const HML="27baeb94-1561-4737-85b0-96c86c92e4bd";
const PROD="8f844480-af15-4917-9d48-1a0b40e9f7ec";
const has=(obj,k)=>Object.prototype.hasOwnProperty.call(obj||{},k);
const flags=["LICITA_PROD_F8_DRIVE_ENABLED","LICITA_DRIVE_CONNECT_ENABLED",
 "LICITA_PROD_EMAIL_ENABLED","LICITA_PROD_EMAIL_CRON_ENABLED"];
const deny=(cfg,list,label)=>{for(const key of list)assert.equal(has(cfg.vars,key),false,label+": "+key+" deve estar AUSENTE");};

assert.equal(prod.name,"lunaris-licita");
assert.equal(prod.main,"./web/ui/worker/index.mjs");
assert.equal(prod.d1_databases?.[0]?.database_id,PROD);
assert.equal(prod.d1_databases?.[0]?.database_name,"lunaris-licita-prod");
assert.equal(prod.vars?.APP_ORIGIN,"https://licita.lunaris.dev.br");
assert.equal(prod.vars?.LICITA_PROD_F9_ENABLED,"f9_tools_live");
deny(prod,flags,"PROD");
assert.equal(has(prod,"send_email"),false,"Email binding nao pode ser adicionado automaticamente");
assert.equal(has(prod,"triggers"),false,"Cron nao deve ser adicionado automaticamente");

assert.equal(hml.name,"lunaris-licita-hml");
assert.equal(hml.workers_dev,false);
assert.equal(hml.preview_urls,false);
assert.equal(hml.account_id,"09ad7e248022291c478341825459526c");
assert.equal(hml.main,"./web/ui/worker/index.mjs");
assert.equal(hml.d1_databases?.[0]?.database_id,HML);
assert.notEqual(hml.d1_databases?.[0]?.database_id,PROD);
assert.equal(hml.d1_databases?.[0]?.database_name,"lunaris-licita-hml");
assert.equal(hml.r2_buckets?.[0]?.bucket_name,"lunaris-licita-hml-anexos");
assert.equal(hml.vars?.APP_ORIGIN,"https://licita-hml.lunaris.dev.br");
assert.equal(hml.vars?.LICITA_DRIVE_HML_ENABLED,"f8_drive_hml_only");
assert.equal(hml.vars?.A1_HML_ENABLED,"f1_f2_only");
assert.equal(hml.vars?.A2_HML_ENABLED,"f3_f7_synthetic_only");
assert.equal(hml.vars?.A2_HML_SCOPE,"isolated_hml_d1_only");
deny(hml,[...flags,"LICITA_PROD_F8_ENABLED","LICITA_PROD_F9_ENABLED",
 "GEMINI_API_KEY","F10_GEMINI_ENABLED","A3_HML_ENABLED","A3_HML_SCOPE","A3_HML_STAGE"],"HML");
assert.equal(has(hml,"triggers"),false);
assert.equal(has(hml,"send_email"),false);

const worker=read("web/ui/worker/index.mjs");
assert.match(worker,/createDriveStorageHandler/);
assert.match(worker,/createF9Handler/);
assert.doesNotMatch(worker,/createF11ImportHandler|f10-gabi/);
const drive=read("web/ui/worker/f8-drive-service.mjs");
assert.match(drive,/f8_drive_hml_only/);
assert.match(drive,/f8_drive_connect_v1/);
assert.match(drive,/f8_drive_live/);
const f9=read("web/ui/worker/f9-email-scheduler.mjs");
assert.match(f9,/email_cron_v1/);
assert.match(f9,/scheduledMailEnabled/);
const sql=read("migrations/0014_f8_drive_por_empresa.sql");
assert.match(sql,/CREATE TABLE f8_drive_conexoes/);
assert.match(sql,/CREATE TABLE f8_drive_oauth_pending/);
assert.match(sql,/trg_f8_drive_conexao_sem_delete/);
console.log("F8_F9_OFFLINE_PREFLIGHT_PASS: PROD e HML segregados; gates externos fechados");
console.log("IMPORTANTE: candidato HML muda a entrada do Worker existente. NAO PUBLICAR sem validacao de Access/rollback.");

function run(label,command,args){
 console.log("\n> "+label);
 // Node.exe pode estar em "C:\\Program Files": nunca passar .exe por cmd.exe.
 // Somente launchers .cmd/.bat precisam do shell no Windows.
 const needsShell=process.platform==="win32"&&/\.(?:cmd|bat)$/i.test(command);
 execFileSync(command,args,{cwd:root,env:process.env,stdio:"inherit",
  shell:needsShell});
}
if(process.argv.includes("--tests")){
 // Windows PowerShell novo nao herda LICITA_PYTHON de sessoes antigas.
 if(process.platform==="win32"&&!process.env.LICITA_PYTHON){
  try{
   process.env.LICITA_PYTHON=execFileSync("py.exe",
    ["-3","-c","import sys; print(sys.executable)"],
    {encoding:"utf8",windowsHide:true}).trim();
  }catch{throw Error("Python 3 indisponivel via py -3; testes D1 nao serao omitidos.");}
  assert.ok(process.env.LICITA_PYTHON,"Python 3 nao encontrado.");
  console.log("Python 3 detectado para converter SQL dos testes Workerd.");
 }
 const node=process.execPath;
 run("Node F8/F9",node,["--test","web/tests/f8-drive-service.test.mjs",
  "web/tests/f8-prod-runtime-gate.test.mjs","web/tests/f9-email-sender.test.mjs",
  "web/tests/f9-email-scheduler.test.mjs","web/tests/f8-f9-release-boundary.test.mjs"]);
 run("Miniflare F8/F9",node,["--test",
  "web/integration/f8-miniflare.test.mjs",
  "web/integration/f9-miniflare.test.mjs"]);
 run("TypeScript, Vitest e bundle",process.platform==="win32"?"npm.cmd":"npm",
  ["--prefix","web/ui","run","check"]);
 console.log("\nF8_F9_TEST_GATES_PASS (nenhum deploy executado)");
}
if(process.argv.includes("--remote-readonly")){
 // Apenas SELECT e somente contra o nome EXATO do D1 HML.
 const query="SELECT name FROM sqlite_master WHERE type='table' AND name IN "+
  "('f8_drive_conexoes','f8_drive_oauth_pending') ORDER BY name;";
 // No cmd.exe, preservar a query como um unico argumento com aspas duplas.
 const sqlArg=process.platform==="win32"?'--command="'+query+'"':'--command='+query;
 run("HML D1 somente leitura",process.platform==="win32"?"npx.cmd":"npx",
  ["wrangler","d1","execute","lunaris-licita-hml","--config",
   "tests/wrangler-f8-f9-hml.activation-candidate.jsonc","--remote",sqlArg]);
 console.log("HML_D1_READ_ONLY_COMPLETED — nenhuma migration aplicada");
}
