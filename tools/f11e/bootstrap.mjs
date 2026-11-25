#!/usr/bin/env node
// F11E bootstrap (dentro do conteiner). Clona o commit HEAD do repositorio
// montado somente-leitura em /repo para /work/src, liga as dependencias
// fixadas da imagem e executa tools/f11e/migrador.mjs desse commit.
// Nao acessa rede, nao altera /repo e nao imprime dados privados.
import {execFileSync,spawnSync} from "node:child_process";
import {existsSync,mkdirSync,rmSync,symlinkSync,writeFileSync,readFileSync,
 copyFileSync,statSync} from "node:fs";
import {dirname,join} from "node:path";

const REPO="/repo",SRC="/work/src";
const git=(args,cwd=REPO)=>execFileSync("git",["-c","core.autocrlf=true",...args],
 {cwd,encoding:"utf8",stdio:["ignore","pipe","pipe"],maxBuffer:64*1024*1024,
  env:{...process.env,GIT_OPTIONAL_LOCKS:"0"}}).trim();
function fail(msg){console.error("F11E_BOOTSTRAP_ERRO "+msg);process.exit(3);}

if(!existsSync(join(REPO,".git")))fail("repositorio_nao_montado_em_/repo");
const mode=(process.env.F11E_CODIGO||"head").toLowerCase();
if(!["head","worktree"].includes(mode))fail("F11E_CODIGO deve ser head ou worktree");
let sha,branch,dirty;
try{
 sha=git(["rev-parse","HEAD"]);
 branch=git(["rev-parse","--abbrev-ref","HEAD"]);
 // -z: entradas separadas por NUL e sem trim (o trim removia o espaco inicial
 // do status da 1a linha, corrompendo o caminho do primeiro arquivo alterado).
 const z=execFileSync("git",["-c","core.autocrlf=true","status","--porcelain","-z","--untracked-files=all"],
  {cwd:REPO,encoding:"utf8",stdio:["ignore","pipe","pipe"],maxBuffer:64*1024*1024,
   env:{...process.env,GIT_OPTIONAL_LOCKS:"0"}}).split("\0");
 dirty=[];
 for(let i=0;i<z.length;i++){
  const e=z[i];if(!e)continue;
  if(/^[RC]/.test(e)){i++;dirty.push(e.slice(0,3)+"(renomeado) -> "+z[i]);continue;}
  if(!/__pycache__\//.test(e))dirty.push(e);
 }
}catch(e){fail("git_indisponivel "+String(e.message||e).slice(0,160));}

rmSync(SRC,{recursive:true,force:true});
mkdirSync(dirname(SRC),{recursive:true});
execFileSync("git",["clone","--quiet","--shared","--no-checkout",REPO,SRC],{stdio:"inherit"});
execFileSync("git",["-c","advice.detachedHead=false","checkout","--quiet","--detach",sha],
 {cwd:SRC,stdio:"inherit"});

const overlaid=[];
if(mode==="worktree"){
 // Desenvolvimento apenas: aplica alteracoes locais nao commitadas (LF).
 for(const line of dirty){
  const status=line.slice(0,2),file=line.slice(3);
  if(file.includes(" -> "))continue;
  const from=join(REPO,file),to=join(SRC,file);
  if(status.includes("D")){rmSync(to,{force:true});overlaid.push(file);continue;}
  if(!existsSync(from)||!statSync(from).isFile())continue;
  mkdirSync(dirname(to),{recursive:true});
  const bytes=readFileSync(from);
  if(bytes.includes(0))copyFileSync(from,to);
  else writeFileSync(to,bytes.toString("utf8").replace(/\r\n/g,"\n"));
  overlaid.push(file);
 }
}
for(const [link,target] of [[join(SRC,"node_modules"),join(process.env.F11E_DEPS_ROOT||"/opt/deps/root","node_modules")],
 [join(SRC,"web/ui/node_modules"),join(process.env.F11E_DEPS_UI||"/opt/deps/ui","node_modules")]]){
 rmSync(link,{recursive:true,force:true});symlinkSync(target,link,"dir");
}
const provenance={commit:sha,branch,mode,workingTreeDirty:dirty.length>0,
 dirtyFiles:dirty.length,overlaidFiles:overlaid.length,
 cloneOf:"/repo (bind somente-leitura)",createdAt:new Date().toISOString()};
writeFileSync(join(SRC,".f11e-codigo.json"),JSON.stringify(provenance,null,1));
console.log("F11E_CODIGO "+JSON.stringify(provenance));
const r=spawnSync(process.execPath,[join(SRC,"tools/f11e/migrador.mjs"),...process.argv.slice(2)],
 {cwd:SRC,stdio:"inherit",env:{...process.env,F11E_CODE_SHA:sha,F11E_CODE_MODE:mode,
  F11E_CODE_DIRTY:String(dirty.length>0)}});
process.exit(r.status??4);
