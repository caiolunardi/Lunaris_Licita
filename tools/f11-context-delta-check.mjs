#!/usr/bin/env node
// F11: auditoria diferencial do Context. O verificador canônico continua estrito.
// Não altera documentação histórica nem interpreta pass incremental como pass global.
import {execFileSync} from "node:child_process";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {loadSnapshot,verifyContextSnapshot} from "./verify-context.mjs";

export const F11_BASE_SHA="adbd583302395581d41ac14154883bd80920d82f";

// Compara multiconjuntos, não apenas totais: uma categoria nova nunca deve ser
// ocultada porque outra categoria antiga desapareceu no mesmo commit.
export function newContextErrors(baseline,current){
 const old=new Map();
 for(const issue of baseline)old.set(issue,(old.get(issue)||0)+1);
 const added=[];
 for(const issue of current){
  const remaining=old.get(issue)||0;
  if(remaining)old.set(issue,remaining-1);
  else added.push(issue);
 }
 return added;
}
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
function git(args,{maxBuffer=16*1024*1024}={}){
 return execFileSync("git",args,{cwd:root,encoding:"utf8",windowsHide:true,maxBuffer});
}
export function baselineFromGit(ref=F11_BASE_SHA,gitRun=git){
 const names=gitRun(["ls-tree","-r","--name-only","-z",ref,"--",
  "AGENTS.md","START_HERE.md","STATUS.md","contexto/CONTINUIDADE.md",
  "contexto/CONTEXT_SYSTEM.md","contexto/RODADAS.md","contexto/PENDENCIAS.md",
  "contexto/rodadas"]).split("\0").filter(Boolean);
 if(names.length<30)throw Error("F11_CONTEXT_BASELINE_MISSING_TRACKED_FILES");
 const files={};
 for(const name of names){
  if(!name.endsWith(".md"))continue;
  files[name]=gitRun(["show",ref+":"+name]);
 }
 const config=JSON.parse(gitRun(["show",ref+":context.config.json"]));
 return {config,files};
}
export function auditContextDelta(base,current,validator=verifyContextSnapshot){
 const old=validator(base.config,base.files);
 const now=validator(current.config,current.files);
 const added=newContextErrors(old.errors,now.errors);
 return {baselineErrors:old.errors.length,currentErrors:now.errors.length,
  newErrors:added,baselineChecked:old.checked,currentChecked:now.checked};
}
async function main(){
 // NUNCA usar main mutável ou regressão contra HEAD aleatório como referência:
 // a base fixa é o commit de criação do PR #67.
 git(["merge-base","--is-ancestor",F11_BASE_SHA,"HEAD"]);
 const changed=git(["status","--porcelain","--untracked-files=no"]).trim();
 if(changed)throw Error("F11_CONTEXT_DIRTY_TRACKED_FILES: commit/stash before validation");
 const base=baselineFromGit();
 const current=loadSnapshot(root,"context.config.json");
 const result=auditContextDelta(base,current);
 const sha=git(["rev-parse","HEAD"]).trim();
 console.log("F11_CONTEXT_SNAPSHOT "+JSON.stringify({
  head:sha,base:F11_BASE_SHA,
  baselineErrors:result.baselineErrors,
  currentErrors:result.currentErrors,
  newErrors:result.newErrors.length,
  baselineRounds:result.baselineChecked.rounds,
  currentRounds:result.currentChecked.rounds
 }));
 for(const issue of result.newErrors)console.error("F11_CONTEXT_REGRESSION "+issue);
 if(result.newErrors.length){
  process.exitCode=1;
  return;
 }
 if(result.currentErrors)
  console.log("F11_CONTEXT_LEGACY_DEBT "+result.currentErrors+
   " issues remain in full canonical validator; global context NOT approved.");
 else console.log("F11_CONTEXT_CANONICAL_FULL_PASS");
 console.log("F11_CONTEXT_DELTA_PASS: no context regressions relative to immutable PR base");
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main().catch(e=>{console.error("F11_CONTEXT_DELTA_ERROR "+String(e));process.exitCode=2;});
}
