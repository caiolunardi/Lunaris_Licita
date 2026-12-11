import {pncpId,compraId} from "./protocol.mjs";
const status=document.querySelector("#status"),buttons=[...document.querySelectorAll("button")];
let kind,id;
try{
 const p=new URL(location.href).searchParams,key=[...p.keys()].join(",");
 if(key==="pncpId"){kind="pncp";id=pncpId(p.get(key));}else if(key==="compraId"){kind="compras";id=compraId(p.get(key));}else throw Error();
 document.querySelector("#identity").textContent=id;
}catch{status.textContent="Identidade inválida.";buttons.forEach(b=>b.disabled=true);}
const labels={VINCULADA:"Vínculo confirmado",NAO_CONFIRMADA:"Vínculo não confirmado",IDENTIDADE_NAO_CONFIRMADA:"Correspondência PNCP não confirmada"};
async function run(e,action){
 if(!e.isTrusted||!id||buttons.some(b=>b.disabled))return;
 buttons.forEach(b=>b.disabled=true);status.textContent="Consultando…";
 try{
  const m=kind==="compras"?{type:"compras-"+action,compraId:id}:action==="status"?{type:"pncp-status",pncpIds:[id]}:{type:"pncp-"+action,pncpId:id};
  const r=await chrome.runtime.sendMessage(m);
  status.textContent=!r?.ok?(r?.error==="unauthorized"?"Conecte a extensão":"Consulta indisponível"):r.opened?"Aberto em outra aba":labels[r.compra?.estado||r.items?.[0]?.estado]||"Consulta indisponível";
 }catch{status.textContent="Consulta indisponível";}finally{buttons.forEach(b=>b.disabled=false);}
}
document.querySelector("#verify").addEventListener("click",e=>run(e,"status"));
document.querySelector("#open").addEventListener("click",e=>run(e,"open"));
document.querySelector("#docs").addEventListener("click",e=>run(e,"documents"));
