// Only public Compras.gov.br pages; no forms, cookies, proposal data or portal actions.
(()=>{
 "use strict";
 const ORIGIN="https://cnetmobile.estaleiro.serpro.gov.br",LIST="/comprasnet-web/public/compras",DETAIL=LIST+"/acompanhamento-compra",LANDING="/comprasnet-web/public/landing",MARK="data-lunaris-compras";
 if(window.top!==window||location.origin!==ORIGIN)return;
 const known=new Map();let timer,lastScan=0;
 function parse(raw){
  try{const u=new URL(raw,ORIGIN),id=u.searchParams.get("compra"),m=/^(\d{6})(\d{2})(\d{5})(\d{4})$/.exec(id||"");
   const keys=[...u.searchParams.keys()].sort().join(","),supported=(u.pathname===DETAIL&&keys==="compra")||(u.pathname===LANDING&&keys==="compra,destino"&&u.searchParams.get("destino")==="acompanhamento-compra");
   return u.origin===ORIGIN&&!u.username&&!u.password&&!u.hash&&supported&&m&&Number(m[1])>0&&Number(m[2])>0&&Number(m[3])>0&&Number(m[4])>=2000&&Number(m[4])<=2100?id:null;
  }catch{return null;}
 }
 function widget(id,anchor){
  const host=document.createElement("span");host.setAttribute(MARK,"");host.style.cssText="display:inline-flex;gap:6px;align-items:center;margin:6px;flex-wrap:wrap";
  const status=document.createElement("span");status.setAttribute("role","status");status.textContent="Licita: compra identificada";status.style.cssText="font:600 12px system-ui;color:#173b68;background:#eef4ff;padding:4px 8px;border-radius:6px";
  const buttons=[];
  for(const [type,label] of [["compras-status","Verificar vínculo"],["compras-open","Conferir no Licita"],["compras-documents","Anexos"]]){
   const b=document.createElement("button");b.type="button";b.textContent=label;b.style.cssText="font:600 12px system-ui;color:white;background:#173b68;border:0;border-radius:5px;padding:6px 9px;cursor:pointer";
   b.addEventListener("click",async e=>{
    e.preventDefault();e.stopPropagation();if(!e.isTrusted||b.disabled||!host.isConnected)return;
    if([DETAIL,LANDING].includes(location.pathname)&&parse(location.href)!==id)return;
    if(![LIST,LIST+"/",DETAIL,LANDING].includes(location.pathname))return;
    buttons.forEach(x=>x.disabled=true);status.textContent="Consultando fontes oficiais…";
    try{const r=await chrome.runtime.sendMessage({type,compraId:id});
     if(!host.isConnected)return;
     const labels={VINCULADA:"Vínculo confirmado",NAO_CONFIRMADA:"Vínculo não confirmado",IDENTIDADE_NAO_CONFIRMADA:"Correspondência PNCP não confirmada"};
     status.textContent=r?.ok?(labels[r.compra?.estado]||"Status indisponível"):r?.error==="unauthorized"?"Conecte a extensão":"Consulta indisponível";
    }catch{status.textContent="Consulta indisponível";}finally{buttons.forEach(x=>x.disabled=false);}
   });
   buttons.push(b);
  }
  host.append(status,...buttons);anchor.after(host);return {host,anchor};
 }
 function scan(){
  lastScan=Date.now();const candidates=new Map();
  if([DETAIL,LANDING].includes(location.pathname)){const id=parse(location.href),h=document.querySelector("main h1,main h2,h1,h2")||document.querySelector("main");if(id&&h)candidates.set(id,h);}
  else if([LIST,LIST+"/"].includes(location.pathname)){
   const links=document.querySelectorAll('a[href*="acompanhamento-compra"]');
   for(let i=0;i<Math.min(links.length,500)&&candidates.size<50;i++){const a=links[i],id=parse(a.getAttribute("href"));if(id&&!candidates.has(id))candidates.set(id,a);}
  }
  for(const [id,w] of known)if(candidates.get(id)!==w.anchor||!w.host.isConnected){w.host.remove();known.delete(id);}
  for(const [id,a] of candidates)if(!known.has(id))known.set(id,widget(id,a));
 }
 function schedule(){clearTimeout(timer);timer=setTimeout(scan,Math.max(300,1000-(Date.now()-lastScan)));}
 new MutationObserver(rs=>{if(rs.some(r=>!r.target.closest?.("["+MARK+"]")))schedule();}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["href"]});
 window.addEventListener("popstate",schedule);window.addEventListener("focus",schedule);schedule();
})();
