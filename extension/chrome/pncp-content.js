// Isolated-world script. No credentials, page API interception or automatic portal actions.
(()=>{
 "use strict";
 if(location.origin!=="https://pncp.gov.br"||!location.pathname.startsWith("/app/")||window.top!==window)return;
 const MARK="data-lunaris-licita",MAX=50;
 const known=new Map();
 let timer,scanning=false,lastSignature="",lastScan=0,epoch=0,pending=false;
 function fromLink(raw){
  let u;try{u=new URL(raw,location.origin);}catch{return null;}
  if(u.origin!=="https://pncp.gov.br"||u.username||u.password)return null;
  const m=/^\/app\/editais\/(\d{14})\/(\d{4})\/(\d{1,10})\/?$/.exec(u.pathname);
  if(!m||Number(m[2])<2000||Number(m[2])>2100||Number(m[3])<1||Number(m[3])>99999999)return null;
  return m[1]+"-1-"+String(Number(m[3])).padStart(6,"0")+"/"+m[2];
 }
 function label(s){
  return s==="VINCULADA"?"Vínculo confirmado":s==="NAO_CONFIRMADA"?"Vínculo não confirmado":"Status indisponível";
 }
 function widget(id){
  const host=document.createElement("span");host.setAttribute(MARK,"");host.style.cssText="display:inline-flex;gap:6px;align-items:center;margin:4px 8px;flex-wrap:wrap";
  const text=document.createElement("span");text.textContent="Consultando Licita…";text.setAttribute("role","status");text.style.cssText="font:600 12px system-ui;color:#173b68;background:#eef4ff;padding:4px 8px;border-radius:6px";
  const button=document.createElement("button");button.type="button";button.textContent="Conferir no Licita";button.style.cssText="font:600 12px system-ui;color:white;background:#173b68;border:0;border-radius:5px;padding:6px 9px;cursor:pointer";
  button.addEventListener("click",async e=>{
   e.preventDefault();e.stopPropagation();if(!e.isTrusted||button.disabled)return;
   button.disabled=true;
   try{const r=await chrome.runtime.sendMessage({type:"pncp-open",pncpId:id});if(!r?.ok)text.textContent=r?.error==="unauthorized"?"Conecte a extensão":"Não foi possível abrir";}
   catch{text.textContent="Licita indisponível";}finally{button.disabled=false;}
  });
  const docs=button.cloneNode(true);docs.textContent="Anexos";
  docs.addEventListener("click",async e=>{
   e.preventDefault();e.stopPropagation();if(!e.isTrusted||docs.disabled)return;
   docs.disabled=true;
   try{const r=await chrome.runtime.sendMessage({type:"pncp-documents",pncpId:id});if(!r?.ok)text.textContent=r?.error==="unauthorized"?"Conecte a extensão":"Não foi possível abrir anexos";}
   catch{text.textContent="Licita indisponível";}finally{docs.disabled=false;}
  });
  host.append(text,button,docs);return {host,text,id};
 }
 async function scan(){
  if(scanning){pending=true;return;}
  scanning=true;lastScan=Date.now();
  try{
   const candidates=new Map();
   const current=fromLink(location.href);
   if(current){const h=document.querySelector("main h1, main h2, h1");if(h)candidates.set(current,h);}
   const anchors=document.querySelectorAll('a[href*="/app/editais/"]');
   for(let i=0;i<Math.min(anchors.length,500)&&candidates.size<MAX;i++){
    const a=anchors[i],id=fromLink(a.getAttribute("href"));if(id&&!candidates.has(id))candidates.set(id,a);
   }
   for(const [id,w] of known)if(!candidates.has(id)||!w.host.isConnected||w.anchor!==candidates.get(id)){w.host.remove();known.delete(id);}
   for(const [id,a] of candidates)if(!known.has(id)){const w=widget(id);w.anchor=a;a.after(w.host);known.set(id,w);}
   const ids=[...known.keys()],sig=ids.join("|");
   if(!ids.length){lastSignature="";return;}
   if(sig===lastSignature)return;
   lastSignature=sig;
   const generation=epoch,route=location.href;
   let r;try{r=await chrome.runtime.sendMessage({type:"pncp-status",pncpIds:ids});}catch{}
   if(generation!==epoch||route!==location.href){lastSignature="";pending=true;return;}
   const results=new Map((r?.ok&&Array.isArray(r.items)?r.items:[]).map(x=>[x.pncpId,x.estado]));
   for(const [id,w] of known)w.text.textContent=r?.error==="unauthorized"?"Conecte a extensão":label(results.get(id));
  }finally{scanning=false;if(pending){pending=false;schedule();}}
 }
 function schedule(){clearTimeout(timer);timer=setTimeout(scan,Math.max(500,3000-(Date.now()-lastScan)));}
 const observer=new MutationObserver(records=>{if(records.some(r=>!r.target.closest?.("["+MARK+"]")))schedule();});
 observer.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["href"]});
 function invalidate(){epoch++;lastSignature="";for(const w of known.values())w.text.textContent="Verificação pendente";schedule();}
 window.addEventListener("popstate",invalidate);
 window.addEventListener("focus",invalidate);
 window.addEventListener("pagehide",()=>{epoch++;lastSignature="";});
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")invalidate();});
 schedule();
})();
