import {pncpId,selectedDocuments} from "./protocol.mjs";
const status=document.querySelector("#status"),list=document.querySelector("#list"),all=document.querySelector("#all"),count=document.querySelector("#count"),reload=document.querySelector("#reload");
const reconcileButton=document.querySelector("#reconcile"),importButton=document.querySelector("#import"),gate=document.querySelector("#gate"),results=document.querySelector("#results");
const abandonButton=document.querySelector("#abandon"),manual=document.querySelector("#pending-seq"),recoverSeq=document.querySelector("#recover-seq");
let identity=null;
function pendingSequence(){const n=Number(manual.value);if(manual.value&&Number.isSafeInteger(n)&&n>0)return n;if(catalog&&selection.size===1)return selectedDocuments(catalog,[...selection])[0];return null;}
let catalog=null,selection=new Set(),loading=false,importing=false;
function update(){
 const eligible=catalog?.documents.filter(d=>d.selecionavel)||[];
 all.disabled=importing||!eligible.length;importButton.disabled=importing||!catalog?.documentImportAvailable||!selection.size||selection.size>20;reconcileButton.disabled=importButton.disabled;gate.textContent=catalog?.documentImportAvailable?"Até 20 anexos por operação.":"Importação indisponível neste ambiente ou sem vínculo autorizado.";all.checked=eligible.length>0&&selection.size===eligible.length;all.indeterminate=selection.size>0&&selection.size<eligible.length;
 abandonButton.disabled=importing||loading||!identity||!pendingSequence();recoverSeq.disabled=abandonButton.disabled;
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
 try{const p=new URL(location.href).searchParams;if([...p.keys()].join(",")!=="pncpId")throw Error();const id=pncpId(p.get("pncpId"));identity=id;document.querySelector("#identity").textContent=id;
 const r=await chrome.runtime.sendMessage({type:"documents-list",pncpId:id});
 if(!r?.ok){status.textContent=r?.error==="unauthorized"?"Conecte a extensão e atualize a lista.":"Documentos indisponíveis. Tente atualizar.";return;}
 catalog=r.catalog;render();status.textContent=catalog.cobertura==="completa"?catalog.documents.length+" documento(s) retornado(s) pelo PNCP.":"Cobertura parcial: a lista pode estar incompleta.";
 }catch{status.textContent="Não foi possível consultar os documentos.";}finally{loading=false;reload.disabled=false;update();}
}
reload.addEventListener("click",load);load();

const busyMessage="Esta solicitação não foi iniciada. Aguarde a operação em andamento e tente novamente.";
async function perform(event,reconcile=false){
 if(!event.isTrusted)return;
 if(importing||!catalog?.documentImportAvailable||!selection.size||selection.size>20)return;
 const ids=selectedDocuments(catalog,[...selection]);
 if(!confirm(reconcile?"Conferir os documentos selecionados no Drive? Se o objeto não puder ser localizado, o sistema poderá tentar o MESMO identificador e os mesmos bytes, sem substituir arquivos existentes.":"Importar somente os "+ids.length+" documentos selecionados para a pasta da licitação?"))return;
 importing=true;reload.disabled=true;render();results.replaceChildren();
 try{
  for(const seq of ids){
   const line=document.createElement("p");line.textContent="Anexo "+seq+": processando…";results.append(line);
   let r;try{r=await chrome.runtime.sendMessage({type:reconcile?"documents-reconcile":"documents-import",pncpId:catalog.pncpId,sequencial:seq});}catch{}
   if(r?.ok){const labels={IMPORTADO:"Importado",JA_IMPORTADO:"Já importado",NOVA_VERSAO:"Nova versão",RECUPERADO:"Recuperado e verificado",SEM_ENVIO_CONFIRMADO:"Nenhum envio de arquivo iniciado; confira a conexão e a pasta do Drive antes de repetir"};line.textContent="Anexo "+seq+": "+labels[r.result.estado];if(r.result.estado==="SEM_ENVIO_CONFIRMADO")break;const d=catalog.documents.find(d=>d.sequencialDocumento===seq);selection.delete(d.key);}
   else if(r?.error==="busy"){line.textContent="Anexo "+seq+": "+busyMessage;break;}
   else{line.textContent="Anexo "+seq+": resultado não confirmado — use Conferir importações incertas; se a conexão mudou, solicite revisão administrativa.";break;}
  }
 }finally{importing=false;reload.disabled=false;render();}
}
importButton.addEventListener("click",e=>perform(e));
reconcileButton.addEventListener("click",e=>perform(e,true));

abandonButton.addEventListener("click",async e=>{
 if(!e.isTrusted||importing||loading||!identity||!pendingSequence())return;
 const seq=pendingSequence();importing=true;update();reload.disabled=true;
 try{
  const r=await chrome.runtime.sendMessage({type:"documents-pending",pncpId:identity,sequencial:seq});
  if(!r?.ok){status.textContent="Pendência não localizada ou acesso administrativo indisponível.";return;}
  if(!confirm("Encerrar a pendência "+r.pending.jobId+" do anexo "+seq+"? O arquivo anterior pode existir ou ainda ser criado. Nenhum objeto será apagado. O histórico e o ID reservado serão preservados. Uma nova importação poderá criar outro objeto. Confirme apenas após revisão administrativa."))return;
  const a=await chrome.runtime.sendMessage({type:"documents-abandon",pncpId:identity,sequencial:seq,jobId:r.pending.jobId});
  status.textContent=a?.ok?"Pendência encerrada administrativamente; efeito anterior continua incerto e registrado.":"Encerramento não confirmado.";
 }catch{status.textContent="Encerramento não confirmado.";}finally{importing=false;reload.disabled=false;if(catalog)render();else update();}
});

manual.addEventListener("input",update);
recoverSeq.addEventListener("click",async e=>{
 const seq=pendingSequence();if(!e.isTrusted||importing||loading||!identity||!seq)return;
 if(!confirm("Conferir a pendência do anexo "+seq+"? Apenas o mesmo identificador reservado e os mesmos bytes podem ser reenviados."))return;
 importing=true;update();reload.disabled=true;
 try{const r=await chrome.runtime.sendMessage({type:"documents-reconcile",pncpId:identity,sequencial:seq});status.textContent=r?.ok?"Pendência: "+r.result.estado:r?.error==="busy"?busyMessage:"Pendência não confirmada. Não repita uma importação sem revisão.";}
 catch{status.textContent="Pendência não confirmada.";}finally{importing=false;reload.disabled=false;if(catalog)render();else update();}
});
