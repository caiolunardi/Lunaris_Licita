// Neutral navigation only. No status query or session-dependent DOM mutations.
(()=>{
 "use strict";
 if(window.top!==window||location.origin!=="https://pncp.gov.br")return;
 const MARK="data-lunaris-licita";
 function parse(raw){try{const u=new URL(raw),m=/^\/app\/editais\/(\d{14})\/(\d{4})\/(\d{1,10})\/?$/.exec(u.pathname);return u.origin===location.origin&&!u.search&&!u.hash&&m&&Number(m[2])>=2000&&Number(m[2])<=2100&&Number(m[3])>0&&Number(m[3])<=99999999?m[1]+"-1-"+String(Number(m[3])).padStart(6,"0")+"/"+m[2]:null;}catch{return null;}}
 let timer,host=null,anchor=null,current=null;
 function scan(){
  const id=parse(location.href),h=document.querySelector("main h1,main h2,h1,h2")||document.querySelector("main");
  if(host&&(!id||id!==current||anchor!==h||!host.isConnected)){host.remove();host=null;}
  if(!id||!h||host)return;
  current=id;anchor=h;host=document.createElement("span");host.setAttribute(MARK,"");
  const b=document.createElement("button");b.type="button";b.textContent="Consultar no Licita";
  b.style.cssText="margin:6px;font:600 12px system-ui;color:white;background:#173b68;border:0;border-radius:5px;padding:6px 9px;cursor:pointer";
  const owned=host;b.addEventListener("click",e=>{
   e.preventDefault();e.stopPropagation();if(!e.isTrusted||!owned.isConnected||parse(location.href)!==id)return;
   // Intentionally ignore all responses; no private state or timing-dependent UI.
   void chrome.runtime.sendMessage({type:"pncp-review",pncpId:id}).catch(()=>{});
  });
  host.append(b);h.after(host);
 }
 function schedule(){clearTimeout(timer);timer=setTimeout(scan,300);}
 new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["href"]});
 window.addEventListener("popstate",schedule);window.addEventListener("focus",schedule);schedule();
})();
