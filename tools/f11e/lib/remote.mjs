// F11E — cliente da promocao REMOTA (NUNCA executado nas rodadas F11E locais).
// So e carregado depois de validatePromotion() aprovar TODAS as travas, incluindo a
// prova de backup restauravel (backup_check.py). Executa a sequencia COMPLETA pelos
// mecanismos oficiais F11B/F11D (runFullSequence): dados, anexos com replay/recover,
// conferencia documental e RELEASE — este ultimo somente com confirmacao propria.
// Journal append-only: cada etapa fica registrada para retomada/auditoria.
// dispatch/auth sao injetaveis para o MESMO codigo ser testado contra Miniflare local.
import {appendFileSync} from "node:fs";
import {createApi} from "./protocol.mjs";
import {runFullSequence,SETTLEMENT_MS} from "./sequence.mjs";
export const PROD_ORIGIN="https://licita.lunaris.dev.br";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function remotePromotion({pkg,book,documentos,company,cookie,journal,releaseConfirm=null,
 approve,stopAfterData=false,log=()=>{},dispatch=(url,init)=>fetch(url,{...init,redirect:"manual"}),
 auth=()=>({cookie:"CF_Authorization="+cookie}),origin=PROD_ORIGIN,waitSettlement}){
 const note=(k,d={})=>{appendFileSync(journal,JSON.stringify({t:new Date().toISOString(),k,...d})+"\n");log(k,d);};
 const api=createApi({dispatch,origin,company,auth});
 // Recover F11D so e aceito apos a janela de assentamento (5 min) do servidor.
 const wait=waitSettlement||(async(retry,intentId)=>{
  let r;
  for(let i=0;i<4;i++){
   note("AGUARDANDO_ASSENTAMENTO",{intentId,ms:i?60000:SETTLEMENT_MS+30000});
   await sleep(i?60000:SETTLEMENT_MS+30000);
   r=await retry();
   if(!(r.status===409&&r.data.error==="f11_recovery_settlement_pending"))return r;
  }
  return r;
 });
 note("INICIO",{pacote:pkg.pacoteFingerprint,fingerprint:pkg.importacao.fingerprint,
  documentosDisponiveis:documentos.size,releaseConfirmado:!!releaseConfirm});
 let res;
 try{res=await runFullSequence(api,{pkg,book,documentos,releaseConfirm,waitSettlement:wait,approve,stopAfterData,log:note});}
 catch(e){note("ERRO",{erro:String(e?.message||e).slice(0,200)});throw e;}
 note("RESULTADO",{estado:res.estado,motivo:res.motivo});
 return res;
}
