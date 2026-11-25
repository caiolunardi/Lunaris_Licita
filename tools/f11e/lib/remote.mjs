// F11E — execucao REMOTA da promocao (NAO executada na rodada F11E/R150).
// So e carregada depois de validatePromotion() aprovar TODAS as travas.
// Usa as APIs autenticadas existentes do Worker; respeita a trava F11 (503).
import {appendFileSync} from "node:fs";
import {createApi,previewAndBegin,runNext,finish} from "./protocol.mjs";
const ORIGIN="https://licita.lunaris.dev.br";
export async function remotePromotion({pkg,book,company,cookie,journal,log}){
 const note=(k,d={})=>{appendFileSync(journal,JSON.stringify({t:new Date().toISOString(),k,...d})+"\n");log(k,d);};
 const dispatch=(url,init)=>fetch(url,{...init,redirect:"manual"});
 const api=createApi({dispatch,origin:ORIGIN,company,auth:()=>({cookie:"CF_Authorization="+cookie})});
 const p=await api.progress();
 if(p.status===503&&p.data.error==="f11_production_release_locked"){
  note("ABORTADO_TRAVA_F11",{status:p.status});throw Error("F11E_TRAVA_F11_ATIVA_NO_WORKER");
 }
 if(p.status>=300&&p.status<400){note("ABORTADO_SESSAO_ACCESS",{status:p.status});throw Error("F11E_SESSAO_ACCESS_INVALIDA");}
 if(p.status!==200){note("ABORTADO_PROGRESS",{status:p.status,error:p.data.error});throw Error("F11E_PROGRESS_REMOTO "+p.status);}
 note("PROGRESS",{job:p.data.job?{estado:p.data.job.estado,cursor:p.data.job.cursor}:null});
 const b=await previewAndBegin(api,{book,fingerprint:pkg.importacao.fingerprint,log:note});
 const run=await runNext(api,{book,fingerprint:pkg.importacao.fingerprint,job:b.job,log:note});
 const f=await finish(api,{book,fingerprint:pkg.importacao.fingerprint});
 note("FINISH",{reconciled:!!f.reconciled,alreadyChecked:!!f.alreadyChecked,next:run.nextOk,retomadas:run.retries});
 note("PROXIMO_PASSO",{acao:"Conferir pos-importacao.sql; anexos via painel F11D; RELEASE somente com 0 pendencias"});
}
