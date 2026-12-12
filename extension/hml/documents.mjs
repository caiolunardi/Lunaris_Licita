import {pncpId} from "./protocol.mjs";
const status=document.querySelector("#status"),list=document.querySelector("#list");
const selected=new Set();
function count(){
 document.querySelector("#selected").textContent="Anexos selecionados nesta aba · "+selected.size;
}
function show(d){
 const item=document.createElement("li"),label=document.createElement("label");
 const check=document.createElement("input");
 check.type="checkbox";
 check.disabled=!d.selecionavel;
 check.addEventListener("change",()=>{
  if(check.checked)selected.add(d.key);
  else selected.delete(d.key);
  count();
 });
 label.append(check," "+d.titulo);
 item.append(label);
 if(d.selecionavel){
  const link=document.createElement("a");
  link.href=d.urlOficial;
  link.target="_blank";
  link.rel="noopener noreferrer";
  link.textContent="Abrir no PNCP";
  item.append(" · ",link);
 }else item.append(" · Indisponível");
 list.append(item);
}
try{
 const params=new URL(location.href).searchParams;
 if([...params.keys()].join(",")!=="pncpId")throw Error();
 const id=pncpId(params.get("pncpId"));
 document.querySelector("#identity").textContent=id;
 const r=await chrome.runtime.sendMessage({type:"documents-list",pncpId:id});
 if(!r?.ok||r.catalog?.pncpId!==id||r.catalog.documentImportAvailable!==false)throw Error();
 for(const doc of r.catalog.documents)show(doc);
 status.textContent="Consulta "+r.catalog.cobertura+" · "+r.catalog.documents.length+" anexos";
 count();
}catch{
 list.replaceChildren();
 status.textContent="Não foi possível consultar os anexos. Verifique sua conexão na extensão e recarregue a página.";
}
