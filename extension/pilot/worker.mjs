import {pncpMessage,comprasMessage,pncpId,compraId} from "./portal.mjs";
const origin="https://licita.lunaris.dev.br";
chrome.action.onClicked.addListener(()=>chrome.tabs.create({url:origin+"/"}));
chrome.runtime.onMessage.addListener((m,sender)=>{
 const client=chrome.runtime.id;
 let ref;
 if(pncpMessage(m,sender,client))ref={pncpId:pncpId(m.pncpId)};
 else if(comprasMessage(m,sender,client))ref={compraId:compraId(m.compraId)};
 else return;
 const url=new URL("/api/v1/piloto/edital",origin);
 url.search=new URLSearchParams({client,...ref});
 void chrome.tabs.create({url:url.href});
});
