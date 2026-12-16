// C1A-R2/R3: publication delegated to the official guard. Historical modes are retired.
// C1A-R3: the guard runs as an asynchronous child so SIGINT/SIGTERM can be forwarded (POSIX); the
// final report is accepted only after the checks in c1a-report.mjs (exact file, SHA-256 printed by the
// guard, every required field). Anything else after the guard started is PILOTO_ESTADO_INCERTO.
import {spawn} from "node:child_process";
import {join} from "node:path";
import {mkdtempSync} from "node:fs";
import {homedir} from "node:os";
import {root,check} from "../h0/plan.mjs";
import {classify,parseSummary} from "./c1a-report.mjs";

const [mode,commit,...rest]=process.argv.slice(2);
let out=null,signal=null,child=null;
const forward=s=>{
 if(!signal){signal=s;console.error("SINAL "+s+": repassado ao lancador oficial; aguardando o encerramento para classificar a tentativa. "+
  "O Ctrl+C do terminal tambem chega ao Wrangler e pode abortar uma publicacao em curso: o resultado pode ser estado INCERTO, que exige conciliacao.");}
 // No Windows, kill() encerra o filho de forma abrupta (sem relatorio); o Ctrl+C do console ja chega
 // ao filho pelo mesmo console, entao nao repassamos. Em qualquer plataforma o Ctrl+C do terminal atinge
 // tambem o Wrangler (mesmo grupo de processos/console): uma interrupcao pode deixar estado incerto (C1AR3-02).
 if(child&&child.exitCode===null&&process.platform!=="win32")child.kill(s);
};
for(const s of ["SIGINT","SIGTERM","SIGHUP"])process.on(s,()=>forward(s));
const emit=(result,code)=>{console.log(JSON.stringify({...result,commit:commit||null,...(signal?{sinal:signal}:{})}));process.exitCode=code;};
try{
 check(mode==="corrigir-c1a"&&/^[a-f0-9]{40}$/.test(commit||"")&&rest.length===0,"MODO_HISTORICO_ENCERRADO");
 out=mkdtempSync(join(process.env.LOCALAPPDATA||homedir(),"Licita-C1A-Deploy-"));
}catch(e){
 // Nada foi iniciado: recusa comprovada.
 emit({etapa:"PILOTO_INTERROMPIDO",motivo:e?.message==="MODO_HISTORICO_ENCERRADO"?e.message:"SAIDA_INDISPONIVEL",possivelAlteracao:false},1);
}
if(out){
 child=spawn(process.execPath,[join(root,"tools/deploy/prod-deploy.mjs"),"--modo","deploy","--perfil",mode,"--repo",root,"--config",join(root,"wrangler.jsonc"),
  "--worker","lunaris-licita","--commit",commit,"--saida",out,"--confirmar",process.env.LICITA_C1A_CONFIRM||"SEM_AUTORIZACAO"],
  {cwd:root,stdio:["ignore","pipe","inherit"],env:process.env});
 let stdout="";
 child.stdout.setEncoding("utf8");
 child.stdout.on("data",d=>{stdout+=d;process.stderr.write(d);});
 const exit=await new Promise(res=>{child.on("error",()=>res(-1));child.on("close",code=>res(code===null?-1:code));});
 const result=classify({dir:out,summary:parseSummary(stdout),exit,commit,started:true});
 const published=result.etapa==="PILOTO_PUBLICADO";
 emit({...result,saida:out,...(published?{aguardando:"TESTE_REAL"}:{})},published?0:result.etapa==="PILOTO_INTERROMPIDO"?1:2);
}
