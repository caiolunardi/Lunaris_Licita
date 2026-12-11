const form=document.querySelector("#connect"),company=document.querySelector("#company"),status=document.querySelector("#status"),actor=document.querySelector("#actor"),disconnect=document.querySelector("#disconnect"),refresh=document.querySelector("#refresh");
const errors={forbidden:"Solicitação não autorizada.",busy:"Uma operação já está em andamento.",invalid_request:"Identificador inválido.",invalid_callback:"Retorno de autenticação inválido ou cancelado.",invalid_response:"Resposta inválida do servidor.",unauthorized:"Sessão inválida. Reconecte.",rate_limited:"Limite atingido. Tente novamente em instantes.",unavailable:"Serviço local indisponível ou autorização cancelada.",disconnect_first:"Desconecte a sessão atual antes de trocar de empresa."};
async function run(message){
 for(const b of document.querySelectorAll("button,input"))b.disabled=true;
 status.textContent="Processando…";
 try{
  const r=await chrome.runtime.sendMessage(message);
  if(!r?.ok){status.textContent=errors[r?.error]||errors.unavailable;return;}
  form.hidden=!!r.connected;disconnect.hidden=!r.connected;actor.hidden=!r.connected;
  actor.textContent=r.connected?"Empresa: "+r.actor.companyId+"\nUsuário: "+r.actor.userId+"\nPapel: "+r.actor.role+"\nExpira: "+new Date(r.expires).toLocaleString("pt-BR"):"";
  status.textContent=r.connected?"Conectado.":r.revoked===false?"Sessão local removida. Revogue também no painel do Licita; servidor indisponível.":"Desconectado.";
 }catch{status.textContent=errors.unavailable;}
 finally{for(const b of document.querySelectorAll("button,input"))b.disabled=false;}
}
form.addEventListener("submit",e=>{e.preventDefault();run({type:"connect",companyId:company.value.trim()});});
disconnect.addEventListener("click",()=>run({type:"disconnect"}));
refresh.addEventListener("click",()=>run({type:"state"}));
run({type:"state"});
