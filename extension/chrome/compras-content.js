// Neutral navigation only. No status query or session-dependent DOM mutations.
(()=>{
 "use strict";
 if(window.top!==window||location.origin!=="https://cnetmobile.estaleiro.serpro.gov.br")return;
 const MARK="data-lunaris-compras";
 function parse(raw){try{const u=new URL(raw),id=u.searchParams.get("compra"),m=/^(\d{6})(\d{2})(\d{5})(\d{4})$/.exec(id||""),keys=[...u.searchParams.keys()].sort().join(","),base="/comprasnet-web/public/";return u.origin===location.origin&&!u.hash&&((u.pathname===base+"compras/acompanhamento-compra"&&keys==="compra")||(u.pathname===base+"landing"&&keys==="compra,destino"&&u.searchParams.get("destino")==="acompanhamento-compra"))&&m&&Number(m[1])>0&&Number(m[2])>0&&Number(m[3])>0&&Number(m[4])>=2000&&Number(m[4])<=2100?id:null;}catch{return null;}}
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
   void chrome.runtime.sendMessage({type:"compras-review",compraId:id}).catch(()=>{});
  });
  host.append(b);h.after(host);
 }
 function schedule(){clearTimeout(timer);timer=setTimeout(scan,300);}
 new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["href"]});
 window.addEventListener("popstate",schedule);window.addEventListener("focus",schedule);schedule();
})();
