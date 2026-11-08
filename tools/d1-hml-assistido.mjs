// R7 E5 D1 HML. Uma migration por execucao e confirmacao humana.
// NUNCA toca main, deploy, D1 PROD ou dados legados; sem execucao em CI.
import { readFileSync, readdirSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { buildMigrationManifest, MIGRATIONS, HML_NAME } from "./d1-hml-preflight.mjs";
import { HML_OBSERVED_ID } from "./d1-hml-first-stage.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BRANCH = "fix/ddl-v1r-r7-worker-seguranca-20261107";
const STAGE_MIN = 5;
const STAGE_MAX = 13;
const SCHEMA_SQL = "SELECT type,name,sql FROM sqlite_master WHERE type IN ('table','index','trigger','view') ORDER BY type,name;";
const EMPTY_SQL = "SELECT (SELECT COUNT(*) FROM empresas) AS empresas, (SELECT COUNT(*) FROM usuarios) AS usuarios, (SELECT COUNT(*) FROM operacoes) AS operacoes;";

function ensure(ok, reason) { if (!ok) throw Error("BLOQUEADO: " + reason); }

export function snapshotAfter(readMigration, stage) {
  ensure(Number.isInteger(stage) && stage >= 1 && stage <= STAGE_MAX, "estagio_invalido");
  const state = new Map(["table","index","trigger","view"].map(type => [type,new Set()]));
  const pattern = /^\s*(CREATE|DROP)\s+(?:UNIQUE\s+)?(TABLE|INDEX|TRIGGER|VIEW)\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?([A-Za-z_][A-Za-z_0-9]*)/gmi;
  for (let i = 0; i < stage; i++) {
    const sql = readMigration(MIGRATIONS[i]);
    ensure(typeof sql === "string" && sql.length > 40, "arquivo_migration_ausente");
    for (const match of sql.matchAll(pattern)) {
      const type = match[2].toLowerCase(), name = match[3];
      if (match[1].toUpperCase() === "CREATE") state.get(type).add(name);
      else state.get(type).delete(name);
    }
  }
  return state;
}

function flatNames(snapshot) {
  return new Set([...snapshot].flatMap(([type, names]) =>
    [...names].map(name => type+":"+name)));
}
function isInternal(name) { return name.startsWith("sqlite_") || name.startsWith("_cf_"); }
export function inventoryFromRows(rows) {
  ensure(Array.isArray(rows), "inventario_nao_e_lista");
  const out = new Map();
  for (const row of rows) {
    ensure(row && ["table","index","trigger","view"].includes(row.type)
      && typeof row.name === "string", "inventario_malformado");
    if (isInternal(row.name)) continue;
    ensure(/^[A-Za-z_][A-Za-z_0-9]*$/.test(row.name), "nome_sql_inesperado");
    const key=row.type+":"+row.name;
    ensure(!out.has(key), "objeto_duplicado");
    out.set(key, typeof row.sql==="string" ? row.sql : "");
  }
  return out;
}

function hasNewTemporalTriggers(inventory) {
  const e = (inventory.get("trigger:trg_r5_encerramento_insercao_temporal")||"")
     .replace(/\s+/g," ").toLowerCase();
  const r = (inventory.get("trigger:trg_r5_reabertura_temporal")||"")
     .replace(/\s+/g," ").toLowerCase();
  const newerA=e.includes("and substr(new.encerrada_em,1,4) glob");
  const newerB=r.includes("and substr(new.reaberta_em,1,4) glob");
  ensure(newerA===newerB, "0011_parcial_ou_drift_temporal");
  return newerA;
}
export function detectStage(inventory, readMigration) {
  ensure(inventory instanceof Map, "inventario_obrigatorio");
  const actual=new Set(inventory.keys()), matches=[];
  const rewritten=hasNewTemporalTriggers(inventory);
  for(let stage=STAGE_MIN;stage<=STAGE_MAX;stage++){
    const expected=flatNames(snapshotAfter(readMigration,stage));
    if(expected.size!==actual.size ||
      [...expected].some(k=>!actual.has(k))) continue;
    if(stage<=10 && rewritten) continue;
    if(stage>=11 && !rewritten) continue;
    matches.push(stage);
  }
  ensure(matches.length===1,
    "schema_diferente_do_esperado_ou_migration_parcial; nao repetir SQL; investigar");
  const stage=matches[0];
  const tables=[...inventory.keys()].filter(x=>x.startsWith("table:")).length;
  const expectedTables={5:43,6:43,7:45,8:45,9:46,10:46,11:46,12:48,13:49};
  ensure(tables===expectedTables[stage],"contagem_tabelas_incorreta");
  return {stage,tables,objects:inventory.size};
}

export function parseJsonRows(text) {
  let data;
  try { data=JSON.parse(text); } catch { throw Error("BLOQUEADO: wrangler_json_invalido"); }
  ensure(Array.isArray(data) && data.length>=1,"wrangler_json_sem_resultados");
  const rows=[];
  for(const item of data){
    ensure(item && item.success===true && Array.isArray(item.results),
      "wrangler_resposta_sem_sucesso_comprovado");
    rows.push(...item.results);
  }
  return rows;
}
export function validateRemoteInfo(json) {
  let info;
  try { info=JSON.parse(json); } catch { throw Error("BLOQUEADO: d1_info_json_invalido"); }
  ensure(info?.name===HML_NAME && info?.uuid===HML_OBSERVED_ID,
    "BANCO/UUID INCORRETO; NENHUMA ESCRITA PERMITIDA");
  return {name:info.name,uuid:info.uuid};
}
export function validateHealth(fk,quick,empty) {
  ensure(Array.isArray(fk) && fk.length===0, "foreign_key_check_violacoes");
  ensure(Array.isArray(quick) && quick.length===1 &&
    String(quick[0]?.quick_check).toLowerCase()==="ok","quick_check_nao_ok");
  ensure(Array.isArray(empty) && empty.length===1 &&
    ["empresas","usuarios","operacoes"].every(k=>Number(empty[0]?.[k])===0),
    "HML_com_dados_de_negocio; exige_homologacao_manual");
}

function git(args, extra={}) {
  const r=spawnSync("git",args,{cwd:ROOT,encoding:"utf8",timeout:15000,...extra});
  ensure(!r.error && r.status===0, "git_falhou_"+args[0]+": "+(r.stderr||"").slice(0,200));
  return String(r.stdout||"").trim();
}
function preflightGit() {
  ensure(git(["branch","--show-current"])===BRANCH,"branch_incorreta");
  ensure(git(["status","--porcelain"]).length===0,"git_nao_esta_limpo");
  const origin=git(["remote","get-url","origin"]);
  ensure(/github\.com[:/]caiolunardi\/Lunaris_Licita(?:\.git)?\/?$/.test(origin),
    "remote_git_incorreto");
  git(["merge-base","--is-ancestor","c8d55e25a59ba00167b2916aab5a72d94535b908","HEAD"]);
  const manifest=buildMigrationManifest({
    list:()=>readdirSync(join(ROOT,"migrations")),
    read:name=>readFileSync(join(ROOT,"migrations",name),"utf8")
  });
  return {sha:git(["rev-parse","--short","HEAD"]),manifest};
}
function quoted(value) {
  ensure(typeof value==="string" && !/["%!&|<>^\r\n]/.test(value),
     "argumento_windows_inesperado");
  return '"'+value+'"';
}
export function buildWindowsWranglerCommand(args) {
  // cmd.exe interpreta npx.cmd "wrangler" como pacote chamado literalmente
  // '"wrangler"'. Palavras/flags confiaveis NAO recebem aspas; SQL recebe.
  ensure(Array.isArray(args) && args[0]==="wrangler" && args[1]==="d1",
    "comando_nao_permitido");
  return "npx.cmd "+args.map(value =>
    /^[a-zA-Z0-9_./:-]+$/.test(value)?value:quoted(value)).join(" ");
}
export function windowsWranglerInvocation(args,{
  nodeExe=process.execPath,exists=existsSync
}={}) {
  ensure(Array.isArray(args) && args[0]==="wrangler" && args[1]==="d1",
    "comando_nao_permitido");
  // Primeiro usar o CLI npm diretamente via Node: nenhum shell, aspas
  // transparentes e caracteres SQL preservados como argumentos distintos.
  const cli=join(dirname(nodeExe),"node_modules","npm","bin","npx-cli.js");
  if(exists(cli)) return {command:nodeExe,args:[cli,...args],via:"node-npx"};
  // Node via nvm/scoop sem npm no mesmo diretorio: fallback cmd.exe.
  return {command:"cmd.exe",args:["/d","/s","/c",
    buildWindowsWranglerCommand(args)],via:"cmd-fallback"};
}
function runWrangler(args,{timeout=120000}={}) {
  // Todos os argumentos vem de lista fixa/versionada, nunca do input humano.
  const cmd=process.platform==="win32"
    ? windowsWranglerInvocation(args)
    : {command:"npx",args,via:"npx-posix"};
  const r=spawnSync(cmd.command,cmd.args,{
    cwd:ROOT,encoding:"utf8",windowsHide:true,timeout,maxBuffer:8*1024*1024
  });
  ensure(!r.error && r.status===0,
    "WRANGLER FALHOU; ESTADO REMOTO PODE SER INCERTO; NAO REPETIR. "+
    String(r.stderr||r.stdout||r.error||"").slice(-500));
  return String(r.stdout||"").trim();
}
function query(sql) {
  return parseJsonRows(runWrangler(["wrangler","d1","execute",HML_NAME,
    "--remote","--command",sql,"--json"]));
}
function inspect() {
  const info=validateRemoteInfo(runWrangler(["wrangler","d1","info",HML_NAME,"--json"]));
  const inventory=inventoryFromRows(query(SCHEMA_SQL));
  const fk=query("PRAGMA foreign_key_check;");
  const quick=query("PRAGMA quick_check;");
  const empty=query(EMPTY_SQL);
  validateHealth(fk,quick,empty);
  const stage=detectStage(inventory,name=>
    readFileSync(join(ROOT,"migrations",name),"utf8"));
  return {info,...stage};
}

function preserveEvidence(before,after,sha) {
  const dest=join(ROOT,".wrangler","d1-hml-comprovantes");
  mkdirSync(dest,{recursive:true});
  const date=new Date().toISOString().replaceAll(":","-");
  const file=join(dest,date+"-migration-"+String(after.stage).padStart(4,"0")+".json");
  writeFileSync(file,JSON.stringify({
    database:HML_NAME,uuid:HML_OBSERVED_ID,
    gitSha:sha,beforeStage:before.stage,afterStage:after.stage,
    countTables:after.tables,objectCount:after.objects,
    foreignKeys:"sem_violacoes",quickCheck:"ok",
    command:"uma_migration",timestamp:new Date().toISOString()
  },null,2)+"\n",{flag:"wx",mode:0o600});
  return file;
}

async function main() {
  ensure(process.argv.length===2 || (process.argv.length===3 && process.argv[2]==="--apply"),
    "uso: node tools/d1-hml-assistido.mjs [--apply]");
  const apply=process.argv[2]==="--apply";
  const {sha}=preflightGit();
  console.log("LICITA HML | branch e Git limpos | commit "+sha);
  const before=inspect();
  console.log("D1 "+before.info.name+" | UUID "+before.info.uuid);
  console.log("Estado remoto: migration "+String(before.stage).padStart(4,"0")+
    " | tabelas "+before.tables+" | FK OK | quick_check OK | sem dados de negocio");
  if(before.stage===STAGE_MAX) {
    console.log("As 13 migrations estao presentes. E5/E6 e producao continuam BLOQUEADAS.");
    return;
  }
  const next=before.stage+1,filename=MIGRATIONS[next-1];
  console.log("Proxima: "+filename+" (uma migration nesta execucao).");
  if(!apply) {
    console.log("Somente leitura. Para aplicar uma etapa: node tools/d1-hml-assistido.mjs --apply");
    return;
  }
  ensure(stdin.isTTY && stdout.isTTY,
    "escrita_exige_terminal_interativo_humano; proibido_CI");
  const phrase="APLICAR "+String(next).padStart(4,"0")+" HML";
  const rl=createInterface({input:stdin,output:stdout});
  let answer;
  try { answer=await rl.question("Digite exatamente '"+phrase+"' para gravar SOMENTE no HML: "); }
  finally {rl.close();}
  ensure(answer===phrase,"confirmacao_nao_corresponde; nenhuma_escrita");
  console.log("Aplicando "+filename+" no D1 HML somente. Nao interrompa manualmente.");
  runWrangler(["wrangler","d1","execute",HML_NAME,"--remote",
    "--file","./migrations/"+filename,"--json"],{timeout:180000});
  // O formato JSON do import pode variar entre versões do Wrangler.
  // Aceitar apenas exit=0 MAIS nova prova remota completa do schema/saude.
  // Se a leitura falhar, NAO repetir automaticamente o SQL.
  const after=inspect();
  ensure(after.stage===next,
    "POSTCHECK INCONCLUSIVO; NAO REPETIR migration; investigar estado remoto");
  const evidence=preserveEvidence(before,after,sha);
  console.log("SUCESSO | "+String(next).padStart(4,"0")+" | "+
    after.tables+" tabelas | FK OK | quick_check OK");
  console.log("Comprovante local (ignorado pelo Git): "+evidence);
  console.log("Para a proxima, repita o MESMO comando com --apply; uma etapa por vez.");
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  main().catch(error=>{
    console.error(String(error?.message||error));
    console.error("PARADO. Nao repetir migration com erro/estado incerto.");
    process.exitCode=1;
  });
}
