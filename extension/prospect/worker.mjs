import {pncpMessage,comprasMessage,pncpId,compraId} from "./portal.mjs";

function openPanel(windowId,ref){
 if(!Number.isInteger(windowId)||windowId<0)return;
 // Keep the user gesture. Never wait for storage before opening the panel.
 const fallback=()=>chrome.tabs.create({windowId,url:chrome.runtime.getURL("panel.html")});
 try{
  if(chrome.sidePanel?.open)void chrome.sidePanel.open({windowId}).catch(fallback);
  else void fallback();
 }catch{void fallback();}
 if(ref)void chrome.storage.session.set({["target:"+windowId]:{ref,nonce:crypto.randomUUID()}});
}
chrome.action.onClicked.addListener(tab=>openPanel(tab.windowId));
chrome.windows.onRemoved.addListener(async id=>{
 void chrome.storage.session.remove("target:"+id);
 // Other windows still use the connection. The last one closes it, as closing the browser does.
 if(!(await chrome.windows.getAll()).length)await chrome.storage.session.remove("account:0");
});
chrome.runtime.onMessage.addListener((message,sender)=>{
 const id=chrome.runtime.id;
 if(pncpMessage(message,sender,id))openPanel(sender.tab.windowId,{pncpId:pncpId(message.pncpId)});
 else if(comprasMessage(message,sender,id))openPanel(sender.tab.windowId,{compraId:compraId(message.compraId)});
});

import {createClient} from "./client.mjs";
import {createQueue} from "./queue.mjs";
void chrome.storage.local.setAccessLevel({accessLevel:"TRUSTED_CONTEXTS"});
createQueue(chrome,createClient(chrome)).listen();
