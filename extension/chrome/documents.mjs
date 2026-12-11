import {pncpId,selectedDocuments} from "./protocol.mjs";
const status=document.querySelector("#status"),list=document.querySelector("#list"),all=document.querySelector("#all"),count=document.querySelector("#count"),reload=document.querySelector("#reload");
const reconcileButton=document.querySelector("#reconcile"),importButton=document.querySelector("#import"),gate=document.querySelector("#gate"),results=document.querySelector("#results");
let catalog=null,selection=new Set(),loading=false,importing=false;
function update(){
 const eligible=catalog?.documents.filter(d=>d.selecionavel)||[];
 all.disabled=importing||!eligible.length;importButton.disabled=importing||!catalog?.documentImportAvailable||!selection.size||selection.size>20;reconcileButton.disabled=importButton.disabled;gate.textContent=catalog?.documentImportAvailable?"Até 20 anexos por operação.":"Importação indisponível neste ambiente ou sem vínculo autorizado.";all.checked=eligible.length>0&&selection.size===eligible.length;all.indeterminate=selection.size>0&&selection.size<eligible.length;
 count.textContent=selection.size+" selecionado(s)";
}
function render(){
 list.replaceChildren();
 for(const d of catalog.documents){
  const article=document.createElement("article"),label=document.createElement("label"),check=document.createElement("input");
  check.type="checkbox";check.disabled=importing||!d.selecionavel;check.checked=selection.has(d.key);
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
 if(loading||importing)return;loading=true;reload.disabled=true;catalog=null;selection.clear();list.replaceChildren();results.replaceChildren();update();status.textContent="Consultando documentos oficiais…";
 try{const p=new URL(location.href).searchParams;if([...p.keys()].join(",")!=="pncpId")throw Error();const id=pncpId(p.get("pncpId"));document.querySelector("#identity").textContent=id;
 const r=await chrome.runtime.sendMessage({type:"documents-list",pncpId:id});
 if(!r?.ok){status.textContent=r?.error==="unauthorized"?"Conecte a extensão e atualize a lista.":"Documentos indisponíveis. Tente atualizar.";return;}
 catalog=r.catalog;render();status.textContent=catalog.cobertura==="completa"?catalog.documents.length+" documento(s) retornado(s) pelo PNCP.":"Cobertura parcial: a lista pode estar incompleta.";
 }catch{status.textContent="Não foi possível consultar os documentos.";}finally{loading=false;reload.disabled=false;}
}
reload.addEventListener("click",load);load();

async function perform(event,reconcile=false){
 if(!event.isTrusted)return;
 if(importing||!catalog?.documentImportAvailable||!selection.size||selection.size>20)return;
 const ids=selectedDocuments(catalog,[...selection]);
 if(!confirm(reconcile?"Conferir os documentos selecionados no Drive, sem reenviar arquivos?":"Importar somente os "+ids.length+" documentos selecionados para a pasta da licitação?"))return;
 importing=true;reload.disabled=true;render();results.replaceChildren();
 try{
  for(const seq of ids){
   const line=document.createElement("p");line.textContent="Anexo "+seq+": processando…";results.append(line);
   let r;try{r=await chrome.runtime.sendMessage({type:reconcile?"documents-reconcile":"documents-import",pncpId:catalog.pncpId,sequencial:seq});}catch{}
   if(r?.ok){const labels={IMPORTADO:"Importado",JA_IMPORTADO:"Já importado",NOVA_VERSAO:"Nova versão",RECUPERADO:"Recuperado sem novo upload",SEM_ENVIO_CONFIRMADO:"Nenhum envio de arquivo iniciado; confira a conexão e a pasta do Drive antes de repetir"};line.textContent="Anexo "+seq+": "+labels[r.result.estado];if(r.result.estado==="SEM_ENVIO_CONFIRMADO")break;const d=catalog.documents.find(d=>d.sequencialDocumento===seq);selection.delete(d.key);}
   else{line.textContent="Anexo "+seq+": resultado não confirmado — use Conferir importações incertas; se a conexão mudou, solicite revisão administrativa.";break;}
  }
 }finally{importing=false;reload.disabled=false;render();}
}
importButton.addEventListener("click",e=>perform(e));
reconcileButton.addEventListener("click",e=>perform(e,true));
