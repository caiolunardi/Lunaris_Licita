import {READ_ONLY} from "./target.mjs";
import * as actions from "./document-actions.mjs";
import {pncpId,compraId} from "./protocol.mjs";
const status=document.querySelector("#status"),buttons=[...document.querySelectorAll("button")];
let kind,id;
try{
 const p=new URL(location.href).searchParams,key=[...p.keys()].join(",");
 if(key==="pncpId"){kind="pncp";id=pncpId(p.get(key));}else if(key==="compraId"){kind="compras";id=compraId(p.get(key));}else throw Error();
 document.querySelector("#identity").textContent=id;
 if(READ_ONLY&&!actions.showScope(status,kind,id)){
  id=null;
  buttons.forEach(b=>{b.disabled=true;b.hidden=true;});
 }
}catch{status.textContent="Identidade inválida.";buttons.forEach(b=>b.disabled=true);}
const labels={VINCULADA:"Vínculo confirmado",NAO_CONFIRMADA:"Vínculo não confirmado",IDENTIDADE_NAO_CONFIRMADA:"Correspondência PNCP não confirmada"};
async function run(e,action){
 if(!e.isTrusted||!id||buttons.some(b=>b.disabled))return;
 buttons.forEach(b=>b.disabled=true);status.textContent="Consultando…";
 try{
  const m=kind==="compras"?{type:"compras-"+action,compraId:id}:action==="status"?{type:"pncp-status",pncpIds:[id]}:{type:"pncp-"+action,pncpId:id};
  const r=await chrome.runtime.sendMessage(m);
  if(READ_ONLY&&!r?.ok){status.textContent=actions.explain(r?.error);return;}
  if(READ_ONLY&&(r.compra?.estado||r.items?.[0]?.estado)==="NAO_CONFIRMADA"&&!r.opened){
   status.textContent="Vínculo não confirmado. A homologação só permite consultar e selecionar anexos. Nenhuma licitação será cadastrada.";
   return;
  }
  status.textContent=!r?.ok?(r?.error==="unauthorized"?"Conecte a extensão":"Consulta indisponível"):r.opened?"Aberto em outra aba":labels[r.compra?.estado||r.items?.[0]?.estado]||"Consulta indisponível";
 }catch{status.textContent="Consulta indisponível";}finally{buttons.forEach(b=>b.disabled=false);}
}
document.querySelector("#verify").addEventListener("click",e=>run(e,"status"));
document.querySelector("#open").addEventListener("click",e=>run(e,"open"));
document.querySelector("#docs").addEventListener("click",e=>run(e,"documents"));
