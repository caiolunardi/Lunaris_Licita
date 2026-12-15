// Use only from an isolated checkout whose git SHA was checked by the operator.
// No login flow, repository changes, automatic retry or sideload installation.
import {execFileSync} from "node:child_process";
import {join} from "node:path";
import {readdirSync,writeFileSync,existsSync} from "node:fs";
import {root,check,hash} from "../h0/plan.mjs";
import {verifyProvenance} from "../../deploy/build-provenance.mjs";
import {checkout,readApproval,evidenceKeys} from "./c1a-gate.mjs";

const [mode,sha,...extra]=process.argv.slice(2);
const dir=join(root,"tools/extension/pilot");
const marker=join(root,".git","licita-piloto-iniciado");
const popts={cwd:root,encoding:"utf8"};
let phase="CHECKOUT";
try{
 check(["preparar","ativar","atualizar","migrar-cliente","corrigir-painel","corrigir-drive","corrigir-c1a"].includes(mode)&&/^[a-f0-9]{40}$/.test(sha)&&!extra.length,"MODO");
 const git=(...args)=>execFileSync("git",args,{...popts,stdio:"pipe"}).trim();
 check(git("rev-parse","HEAD")===sha&&git("status","--porcelain")===""&&!existsSync(marker),"CHECKOUT");
 const c1a=mode==="corrigir-c1a";
 if(c1a){phase="C1A_AUTORIZACAO";checkout(sha,git,process.env);readApproval(process.env,sha);}
 const env={...process.env};
 for(const k of Object.keys(env))if(/^(CF_|CLOUDFLARE_|LICITA_|WRANGLER_)/i.test(k))delete env[k];
 const run=(cmd,args,vars=env)=>execFileSync(cmd,args,{...popts,env:vars,stdio:"inherit"});
 const [major,minor]=process.versions.node.split(".").map(Number);
 phase="NODE";
 check(major>=24||major===22&&minor>=13,"NODE");
 if(mode!=="preparar"){
  phase="TESTADORES";
  const emails=JSON.parse(process.env.LICITA_TESTERS);
  check(Array.isArray(emails)&&emails.length===2&&hash(emails.join("\n"))==="dbcb11fc15a9fb22349539802b7238f95c46401fd716f833bcb28f65377661c2","TESTADORES");
 }
 phase="TESTES";
 const tests=readdirSync(dir).filter(f=>f.endsWith(".test.mjs")).sort();
 check(tests.includes("site.test.mjs")&&tests.includes("preflight.test.mjs")&&tests.includes("rehearsal.test.mjs"),"TESTES");
 run(process.execPath,["--test",...tests.map(f=>join(dir,f))]);
 for(const [stage,args] of [["DEPENDENCIAS",["ci","--no-audit","--no-fund"]],["BUILD",["run","build"]]]){
  phase=stage;
  const command=["--prefix","web/ui",...args];
  if(process.platform==="win32")run(join(process.env.SystemRoot,"System32","cmd.exe"),["/d","/c","npm.cmd "+command.join(" ")]);
  else run("npm",command);
 }
 phase="PROVENIENCIA";
 check(!verifyProvenance(root,sha)&&git("rev-parse","HEAD")===sha&&!git("status","--porcelain","--untracked-files=no"),"BUILD");
 console.log(JSON.stringify({etapa:"PILOTO_BUILD_OK",commit:sha.slice(0,12)}));
 if(mode!=="preparar"){
  phase="ATIVADOR";
  writeFileSync(marker,sha+"\n",{flag:"wx"});
  run(process.execPath,[join(dir,"activate.mjs"),mode,sha],{...env,LICITA_TESTERS:process.env.LICITA_TESTERS,...(c1a?Object.fromEntries(evidenceKeys.map(k=>[k,process.env[k]])):{})});
 }
}catch{
 if(phase!=="ATIVADOR")console.log(JSON.stringify({etapa:"PILOTO_PREPARACAO_INTERROMPIDA",fase:phase,possivelAlteracao:false}));
 else console.log("Nao repita. Confira a ultima etapa PILOTO_.");
 process.exitCode=1;
}
