#!/usr/bin/env node
// R158 — executor de homologação DENTRO do contêiner (rede desativada pelo compose).
// Clona o HEAD de /repo (somente leitura) em /work/src, liga dependências fixadas,
// executa as suítes e grava relatório JSON + log sanitizado em /saida.
// Nunca acessa Cloudflare, D1 produtivo, Google ou provedor de e-mail.
import {execFileSync,spawnSync} from "node:child_process";
import {existsSync,mkdirSync,rmSync,symlinkSync,writeFileSync,readFileSync,readdirSync,mkdtempSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
const REPO="/repo",SRC="/work/src",OUT="/saida";
const started=new Date().toISOString();
const report={formato:"lunaris-r158-docker-1",inicio:started,ambiente:{},etapas:[],resultado:"FALHA"};
let log="";
const run=(cmd,args,opts={})=>{
 const r=spawnSync(cmd,args,{cwd:opts.cwd||SRC,encoding:"utf8",maxBuffer:256*1024*1024,
  env:{...process.env,...(opts.env||{})},timeout:opts.timeout||1800000});
 const out=(r.stdout||"")+(r.stderr||"");
 log+="\n\n===== "+cmd+" "+args.join(" ")+" (exit "+r.status+") =====\n"+out;
 return {status:r.status,out};
};
// Contagens reais das saídas (node:test e vitest), sem denominadores inventados.
function nodeCounts(out){
 const g=k=>{const m=[...out.matchAll(new RegExp("^ℹ "+k+" (\\d+)$","gm"))];return m.length?Number(m[m.length-1][1]):null;};
 return {tests:g("tests"),pass:g("pass"),fail:g("fail"),skipped:g("skipped")};
}
function vitestCounts(raw){
 const out=raw.replace(new RegExp(String.fromCharCode(27)+"[[][0-9;]*m","g"),"");
 const m=/Tests\s+(\d+) passed(?:\s*\|\s*(\d+) failed)?|Tests\s+(\d+) failed \| (\d+) passed/.exec(out);
 if(!m)return {tests:null,pass:null,fail:null};
 if(m[1])return {tests:Number(m[1])+Number(m[2]||0),pass:Number(m[1]),fail:Number(m[2]||0)};
 return {tests:Number(m[3])+Number(m[4]),pass:Number(m[4]),fail:Number(m[3])};
}
// R158 (ativação autorizada): cron, binding e flags de e-mail somente no formato EXATO da política.
function emailMatchesPolicy(raw){
 const cfg=JSON.parse(raw),pol=JSON.parse(readFileSync(join(SRC,"tools/deploy/prod-deploy-policy.json"),"utf8")).emailNotificacoes;
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 return !!pol&&same(cfg.triggers,pol.triggers)&&same(cfg.send_email,pol.sendEmail)&&
  Object.entries(pol.valores).every(([k,v])=>cfg.vars?.[k]===v);
}
function step(id,fn){
 const t0=Date.now();let r;
 try{r=fn();}catch(e){r={ok:false,erro:String(e?.message||e).slice(0,300)};}
 report.etapas.push({id,duracaoMs:Date.now()-t0,...r});
 console.log("R158_DOCKER_"+(r.ok?"PASS":"FAIL")+" "+id+(r.contagem?" "+JSON.stringify(r.contagem):""));
}
try{
 if(!existsSync(join(REPO,".git")))throw Error("repositorio_nao_montado");
 const git=(a,cwd=REPO)=>execFileSync("git",a,{cwd,encoding:"utf8",env:{...process.env,GIT_OPTIONAL_LOCKS:"0"}}).trim();
 const sha=git(["rev-parse","HEAD"]),branch=git(["rev-parse","--abbrev-ref","HEAD"]);
 const dirty=git(["status","--porcelain","--untracked-files=no"]);
 rmSync(SRC,{recursive:true,force:true});mkdirSync("/work",{recursive:true});
 execFileSync("git",["clone","--quiet","--shared","--no-checkout",REPO,SRC]);
 execFileSync("git",["-c","advice.detachedHead=false","checkout","--quiet","--detach",sha],{cwd:SRC});
 // Mesma identidade de repositório/branch da origem, para que o guard avalie o caso real
 // (branch de trabalho fora da main) e recuse ANTES de qualquer chamada Cloudflare.
 execFileSync("git",["remote","set-url","origin","https://github.com/caiolunardi/Lunaris_Licita.git"],{cwd:SRC});
 if(branch!=="HEAD")execFileSync("git",["checkout","--quiet","-B",branch],{cwd:SRC});
 symlinkSync("/opt/deps/root/node_modules",join(SRC,"node_modules"));
 symlinkSync("/opt/deps/ui/node_modules",join(SRC,"web/ui/node_modules"));
 report.ambiente={sha,branchOrigem:branch,arvoreOrigemLimpa:dirty==="",
  node:process.version,npm:run("npm",["--version"]).out.trim(),
  python:run("python3",["--version"]).out.trim(),git:run("git",["--version"]).out.trim(),
  so:run("uname",["-srm"]).out.trim(),
  miniflare:JSON.parse(readFileSync("/opt/deps/root/node_modules/miniflare/package.json","utf8")).version,
  wrangler:JSON.parse(readFileSync("/opt/deps/root/node_modules/wrangler/package.json","utf8")).version,
  vitest:JSON.parse(readFileSync("/opt/deps/ui/node_modules/vitest/package.json","utf8")).version,
  typescript:JSON.parse(readFileSync("/opt/deps/ui/node_modules/typescript/package.json","utf8")).version};
 step("rede_externa_bloqueada",()=>{
  const r=run(process.execPath,["-e","fetch('https://licita.lunaris.dev.br/',{signal:AbortSignal.timeout(5000)}).then(()=>{console.log('REDE_ACESSIVEL');process.exit(1)},()=>{console.log('REDE_BLOQUEADA')})"]);
  return {ok:r.status===0&&r.out.includes("REDE_BLOQUEADA")};
 });
 step("unitarios_node",()=>{
  const files=readdirSync(join(SRC,"web/tests")).filter(f=>f.endsWith(".test.mjs")).map(f=>"web/tests/"+f);
  const r=run(process.execPath,["--test",...files]);const c=nodeCounts(r.out);
  return {ok:r.status===0&&c.fail===0,contagem:c,arquivos:files.length};
 });
 // Auditoria 27/11: TODAS as integrações versionadas (antes: subconjunto da R158).
 const integ=readdirSync(join(SRC,"web/integration")).filter(f=>f.endsWith(".test.mjs")).sort();
 for(const file of integ)
  step("integracao_"+file.replace(/.test.mjs$/,""),()=>{
   const r=run(process.execPath,["--test","web/integration/"+file],{timeout:3600000});const c=nodeCounts(r.out);
   return {ok:r.status===0&&c.fail===0&&c.tests>0,contagem:c};
  });
 step("ui_typecheck_vitest_build",()=>{
  const r=run("npm",["run","check"],{cwd:join(SRC,"web/ui")});
  return {ok:r.status===0&&/F0_BUDGET_PASS/.test(r.out),contagem:vitestCounts(r.out),
   typecheck:!/error TS\d+/.test(r.out),build:/F0_BUDGET_PASS/.test(r.out)};
 });
 step("context_delta",()=>{
  const r=run(process.execPath,["tools/f11-context-delta-check.mjs"]);
  const m=/newErrors[=:"\s]+(\d+)/.exec(r.out);
  return {ok:r.status===0,newErrors:m?Number(m[1]):null,marcador:(r.out.match(/F11_CONTEXT_[A-Z_]+/g)||[]).slice(-1)[0]||null};
 });
 step("dry_run_local_bundle",()=>{
  const out=mkdtempSync(join(tmpdir(),"r158-dry-"));
  const r=run(process.execPath,["node_modules/wrangler/bin/wrangler.js","deploy","--config","wrangler.jsonc",
   "--name","lunaris-licita","--dry-run","--outdir",out],{env:{WRANGLER_SEND_METRICS:"false"}});
  const bundle=readdirSync(out).filter(f=>f.endsWith(".js")).map(f=>readFileSync(join(out,f),"utf8")).join("\n");
  const cfg=readFileSync(join(SRC,"wrangler.jsonc"),"utf8");
  const checks={exit0:r.status===0,d1Produtivo:/env\.DB \(lunaris-licita-prod\)/.test(r.out),
   f11Encerrada:/F11_GATE_MODE\s*=\s*"ENCERRADO"/.test(bundle),motorR158:bundle.includes("r158-notificacoes-v1"),
   emailConformePolitica:emailMatchesPolicy(cfg)};
  rmSync(out,{recursive:true,force:true});
  return {ok:Object.values(checks).every(Boolean),checks};
 });
 step("dry_run_protegido_recusa_fora_da_main",()=>{
  const r=run(process.execPath,["tools/deploy/prod-deploy.mjs","--modo","dry-run","--repo",SRC,
   "--config",join(SRC,"wrangler.jsonc"),"--worker","lunaris-licita","--commit",sha.slice(0,7),"--saida","/tmp/r158-guard"]);
  const last=r.out.trim().split("\n").filter(l=>l.startsWith("{")).pop()||"{}";
  let j={};try{j=JSON.parse(last);}catch{}
  // Esperado: RECUSADO antes de qualquer chamada Cloudflare (branch não autorizada).
  return {ok:r.status!==0&&j.resultado==="RECUSADO"&&j.erro?.codigo==="BRANCH_NAO_AUTORIZADA",resultado:j.resultado,erro:j.erro?.codigo||null};
 });
 report.resultado=report.etapas.every(e=>e.ok)?"R158_DOCKER_HOMOLOGATION_PASS":"R158_DOCKER_HOMOLOGATION_FAIL";
}catch(e){report.erro=String(e?.message||e).slice(0,300);}
report.fim=new Date().toISOString();
mkdirSync(OUT,{recursive:true});
const stamp=started.replace(/[:.]/g,"");
// Log sanitizado: e-mails sintéticos já são .test/.invalid; remove caminhos de host por segurança.
writeFileSync(join(OUT,"r158-docker-"+stamp+".json"),JSON.stringify(report,null,1));
writeFileSync(join(OUT,"r158-docker-"+stamp+".log"),log.replace(/[A-Za-z]:\\Users\\[^\\\s]+/g,"<HOME>"));
console.log(report.resultado);
process.exitCode=report.resultado.endsWith("_PASS")?0:1;
