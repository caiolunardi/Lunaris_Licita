// Neutral navigation only. No status query or session-dependent DOM mutations.
(()=>{
 "use strict";
 if(window.top!==window||location.origin!=="https://cnetmobile.estaleiro.serpro.gov.br")return;
 const MARK="data-lunaris-compras";
 function parse(raw){try{const u=new URL(raw),id=u.searchParams.get("compra"),m=/^(\d{6})(\d{2})(\d{5})(\d{4})$/.exec(id||""),keys=[...u.searchParams.keys()].sort().join(","),base="/comprasnet-web/public/";return u.origin===location.origin&&!u.hash&&((u.pathname===base+"compras/acompanhamento-compra"&&keys==="compra")||(u.pathname===base+"landing"&&keys==="compra,destino"&&u.searchParams.get("destino")==="acompanhamento-compra"))&&m&&Number(m[1])>0&&Number(m[2])>0&&Number(m[3])>0&&Number(m[4])>=2000&&Number(m[4])<=2100?id:null;}catch{return null;}}
 // The global H1 belongs to the screen-reader header. The purchase title
 // is a paragraph. Never mount under the fixed top bar or a hidden heading.
 function placement(){
  const main=document.querySelector("main");
  if(!main)return null;
  const title=main.querySelector("app-cabecalho-compra p.titulo, p.titulo");
  if(title&&!title.closest('[hidden],[inert],[aria-hidden="true"]')){
   const rect=title.getBoundingClientRect(),css=getComputedStyle(title);
   if(rect.width>1&&rect.height>1&&css.visibility==="visible"&&css.opacity!=="0")return title;
  }
  return main;
 }
 let timer=null,host=null,anchor=null,current=null;
 function scan(){
  timer=null;
  const id=parse(location.href),h=id&&placement();
  if(host&&(!id||id!==current||anchor!==h||!host.isConnected||
    (h.tagName==="MAIN"?host.parentNode!==h:host.parentNode!==h.parentNode))){
   host.remove();host=null;
  }
  if(!h||host)return;
  current=id;anchor=h;
  host=document.createElement("div");host.setAttribute(MARK,"");
  host.style.cssText="display:block;position:relative;padding:5px 0 9px;text-align:left";
  const b=document.createElement("button");b.type="button";b.textContent="Consultar no Licita";
  b.style.cssText="display:inline-flex;align-items:center;min-height:34px;font:600 14px/1.25 system-ui,sans-serif;color:white;background:#173b68;border:0;border-radius:7px;padding:8px 14px;cursor:pointer";
  const owned=host;
  b.addEventListener("click",e=>{
   e.preventDefault();e.stopPropagation();
   if(!e.isTrusted||owned!==host||!owned.isConnected||parse(location.href)!==id)return;
   // Only the public purchase ID goes to the extension. No session-dependent UI here.
   void chrome.runtime.sendMessage({type:"compras-review",compraId:id}).catch(()=>{});
  });
  host.append(b);
  if(h.tagName==="MAIN")h.prepend(host);
  else h.after(host);
 }
 // A busy SPA must not postpone the first render indefinitely.
 function schedule(){if(timer===null)timer=setTimeout(scan,100);}
 new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true,attributes:true,
  attributeFilter:["href","hidden","aria-hidden","inert","class"]});
 for(const event of ["popstate","hashchange","pageshow","focus","resize"])window.addEventListener(event,schedule);
 if(window.navigation)window.navigation.addEventListener("currententrychange",schedule);
 schedule();
})();
