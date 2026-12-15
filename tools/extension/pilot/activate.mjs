// C1A-R1: publication delegated to the official guard. Historical modes are retired.
import {execFileSync} from "node:child_process";
import {join} from "node:path";
import {mkdtempSync} from "node:fs";
import {homedir} from "node:os";
import {root,check} from "../h0/plan.mjs";
try{
 const [mode,commit,...rest]=process.argv.slice(2);
 check(mode==="corrigir-c1a"&&/^[a-f0-9]{40}$/.test(commit)&&rest.length===0,"MODO_HISTORICO_ENCERRADO");
 const out=mkdtempSync(join(process.env.LOCALAPPDATA||homedir(),"Licita-C1A-Deploy-"));
 execFileSync(process.execPath,[join(root,"tools/deploy/prod-deploy.mjs"),"--modo","deploy","--perfil",mode,"--repo",root,"--config",join(root,"wrangler.jsonc"),"--worker","lunaris-licita","--commit",commit,"--saida",out,"--confirmar",process.env.LICITA_C1A_CONFIRM||"SEM_AUTORIZACAO"],{cwd:root,stdio:"inherit",env:process.env});
 console.log(JSON.stringify({etapa:"PILOTO_PUBLICADO",commit,aguardando:"TESTE_REAL"}));
}catch{console.log(JSON.stringify({etapa:"PILOTO_INTERROMPIDO",motivo:"CONSULTE_RELATORIO_PROD_DEPLOY",possivelAlteracao:true}));process.exitCode=1;}
