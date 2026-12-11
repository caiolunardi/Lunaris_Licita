import {pncpId,selectedDocuments} from "./protocol.mjs";
const status=document.querySelector("#status"),list=document.querySelector("#list"),all=document.querySelector("#all"),count=document.querySelector("#count"),reload=document.querySelector("#reload");
let catalog=null,selection=new Set(),loading=false;
function update(){
 const eligible=catalog?.documents.filter(d=>d.selecionavel)||[];
 all.disabled=!eligible.length;all.checked=eligible.length>0&&selection.size===eligible.length;all.indeterminate=selection.size>0&&selection.size<eligible.length;
 count.textContent=selection.size+" selecionado(s)";
}
function render(){
 list.replaceChildren();
 for(const d of catalog.documents){
  const article=document.createElement("article"),label=document.createElement("label"),check=document.createElement("input");
  check.type="checkbox";check.disabled=!d.selecionavel;check.checked=selection.has(d.key);
  check.addEventListener("change",()=>{if(check.checked)selection.add(d.key);else selection.delete(d.key);selectedDocuments(catalog,[...selection]);update();});
  label.append(check,document.createTextNode(" "+d.titulo));article.append(label);
  const info=document.createElement("p");info.textContent=(d.tipo||"Tipo não informado")+" · "+(!d.ativo?"Inativo":d.selecionavel?"Importação não verificada":"Identidade ou link não confirmado");article.append(info);
  if(d.urlOficial){const a=document.createElement("a");a.href=d.urlOficial;a.target="_blank";a.rel="noopener noreferrer";a.textContent="Abrir original no PNCP";article.append(a);}
  list.append(article);
 }
 update();
}
all.addEventListener("change",()=>{selection=new Set(all.checked?catalog.documents.filter(d=>d.selecionavel).map(d=>d.key):[]);render();});
async function load(){
 if(loading)return;loading=true;reload.disabled=true;catalog=null;selection.clear();list.replaceChildren();update();status.textContent="Consultando documentos oficiais…";
 try{const p=new URL(location.href).searchParams;if([...p.keys()].join(",")!=="pncpId")throw Error();const id=pncpId(p.get("pncpId"));document.querySelector("#identity").textContent=id;
 const r=await chrome.runtime.sendMessage({type:"documents-list",pncpId:id});
 if(!r?.ok){status.textContent=r?.error==="unauthorized"?"Conecte a extensão e atualize a lista.":"Documentos indisponíveis. Tente atualizar.";return;}
 catalog=r.catalog;render();status.textContent=catalog.cobertura==="completa"?catalog.documents.length+" documento(s) retornado(s) pelo PNCP.":"Cobertura parcial: a lista pode estar incompleta.";
 }catch{status.textContent="Não foi possível consultar os documentos.";}finally{loading=false;reload.disabled=false;}
}
reload.addEventListener("click",load);load();
