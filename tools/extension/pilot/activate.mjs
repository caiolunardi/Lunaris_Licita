// C1A-R2: publication delegated to the official guard. Historical modes are retired.
import {spawnSync} from "node:child_process";
import {join} from "node:path";
import {mkdtempSync,readdirSync,readFileSync} from "node:fs";
import {homedir} from "node:os";
import {root,check} from "../h0/plan.mjs";
let started=false,out=null,commit=null;
try{
 const [mode,sha,...rest]=process.argv.slice(2);commit=sha;
 check(mode==="corrigir-c1a"&&/^[a-f0-9]{40}$/.test(commit)&&rest.length===0,"MODO_HISTORICO_ENCERRADO");
 out=mkdtempSync(join(process.env.LOCALAPPDATA||homedir(),"Licita-C1A-Deploy-"));
 started=true;
 const child=spawnSync(process.execPath,[join(root,"tools/deploy/prod-deploy.mjs"),"--modo","deploy","--perfil",mode,"--repo",root,"--config",join(root,"wrangler.jsonc"),"--worker","lunaris-licita","--commit",commit,"--saida",out,"--confirmar",process.env.LICITA_C1A_CONFIRM||"SEM_AUTORIZACAO"],{cwd:root,stdio:"inherit",env:process.env});
 if(child.error||child.status!==0)throw Error("CONSULTE_RELATORIO_PROD_DEPLOY");
 console.log(JSON.stringify({etapa:"PILOTO_PUBLICADO",commit,aguardando:"TESTE_REAL"}));
}catch(e){
 // Unknown termination without a trustworthy report is conservative, not a proven refusal.
 let possible=started;
 if(started&&out)try{
  const files=readdirSync(out).filter(f=>/^prod-deploy-.*\.json$/.test(f));
  if(files.length===1){const r=JSON.parse(readFileSync(join(out,files[0]),"utf8"));
   if(r.formato==="lunaris-prod-deploy-1"&&r.resultado==="RECUSADO"&&r.fim&&r.possivelAlteracao===false&&!r.deployIniciado)possible=false;
  }
 }catch{}
 console.log(JSON.stringify({etapa:"PILOTO_INTERROMPIDO",motivo:!started&&e.message==="MODO_HISTORICO_ENCERRADO"?e.message:"CONSULTE_RELATORIO_PROD_DEPLOY",possivelAlteracao:possible}));process.exitCode=1;
}
