import {jobsOf,active,prefix} from "./queue.mjs";
import {createClient} from "./client.mjs";
const $=id=>document.getElementById(id);
const show=(id,visible)=>{$(id).hidden=!visible;};
const put=(id,text)=>{$(id).textContent=text;};
const api=createClient(chrome),storage=chrome.storage.session;
const money=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const clock=new Intl.DateTimeFormat("pt-BR",{timeStyle:"short"});
const time=new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"});
const messages={
 cancelled:"Conexão cancelada ou indisponível. Confira a conta autorizada no piloto.",
 network:"Sem resposta do Licita. Confira a conexão e a sessão do Access.",
 disabled:"A versão do servidor para o painel ainda não está ativa.",
 expired:"A prévia venceu ou o destino mudou. Confira a seleção novamente.",
 unconfirmed:"O Compras.gov ainda não informou o número deste edital no PNCP. Abra o edital pelo site do PNCP e importe por lá.",
 compras_source_unavailable:"O Compras.gov não respondeu. Abra o edital pelo site do PNCP e importe por lá.",
 pncp_source_unavailable:"O PNCP não respondeu à consulta. Tente novamente em alguns minutos.",
 pncp_response_budget_exceeded:"Este edital é grande demais para a importação automática. Cadastre pela tela de Licitações.",
 ambiguous_agency:"O Licita tem dois órgãos ativos com o mesmo CNPJ e a mesma UASG. Desative o repetido e tente novamente.",
 reference_unconfirmed:"Este edital está ligado a mais de uma ficha no Licita. Confira as fichas antes de importar.",
 invalid_tender:"O PNCP ainda não informou o órgão ou o número deste edital. Tente mais tarde.",
 preview_changed:"O edital mudou. Atualize a prévia para revisar os dados.",
 drive_root_unavailable:"Confira a permissão de escrita da pasta no Licita.",
 drive_folder_required:"Conecte a pasta da empresa no Licita.",
 site_item_limit:"Este edital excede o limite de 500 itens por ficha.",
 site_document_limit:"A ficha comporta até 100 documentos ativos.",
 incomplete_items:"O PNCP não confirmou todos os itens. Atualize a prévia antes de importar.",
 pncp_unavailable:"O PNCP não respondeu à consulta. Tente novamente em alguns minutos.",
 pncp_not_found:"O PNCP ainda não liberou os dados deste edital, nem na consulta nem na busca. Tente em alguns minutos.",
 document_source_unavailable:"O PNCP não entregou este arquivo.",
 document_integrity_unconfirmed:"O PNCP entregou o arquivo incompleto ou danificado.",
 document_size_not_supported:"O arquivo passa de 8 MB. Baixe pelo PNCP.",
 document_format_not_supported:"O Licita não guarda este formato. Baixe pelo PNCP.",
 document_import_timeout:"O envio demorou demais. Tente novamente.",
 document_owner_unavailable:"A ficha deste edital não está mais disponível para esta conta.",
 drive_folder_creation_uncertain:"O Drive não confirmou a pasta da licitação. Tente novamente em alguns minutos.",
 drive_folder_reconciliation_required:"A pasta desta licitação foi movida ou apagada no Drive. Confira no Drive da empresa.",
 document_source_unconfirmed:"O PNCP não confirmou o endereço deste arquivo.",
 document_selection_stale:"Este anexo mudou ou foi retirado do PNCP.",
 document_source_changed:"O arquivo mudou no PNCP durante o envio.",
 document_upload_uncertain:"O Drive não confirmou o envio. Confira os anexos da ficha.",
 document_reconciliation_required:"Envio sem confirmação. Confira os anexos da ficha.",
 not_sent:"Não chegou a ser enviado ao Drive.",
 document_catalog_unconfirmed:"O PNCP não confirmou a lista de anexos. Tente novamente.",
 document_import_busy:"Outro envio desta conta ainda está em andamento. Tente em alguns minutos.",
 drive_connection_conflict:"A conexão com o Drive mudou. Confira a pasta no Licita.",
 limit:"Muitas consultas seguidas. Aguarde um minuto e tente novamente.",
 session:"Sessão encerrada. Conecte novamente e continue a importação.",
 unknown:"O Licita não confirmou o resultado. Continue a importação para conferir a ficha.",
 pending:"Envio sem confirmação. Confira os anexos no Licita antes de tentar novamente."
};
const labels={
 IMPORTADO:"Vinculado",JA_IMPORTADO:"Já vinculado",RECUPERADO:"Recuperado e verificado",
 NOVA_VERSAO:"Nova versão verificada",INCOMPATIBLE:"Não importado",FAILED:"Não importado",SENDING:"Enviando…"
};
const refusal={format:"formato não aceito",withdrawn:"retirado do PNCP",unconfirmed:"não confirmado pelo PNCP"};
let scope,revision=0,account,preview,target,pending,busy=false,rows=[],key,sessionKey;
function status(text,error=false){
 put("status",text);
 $("status").classList.toggle("error",error);
}
function reset(){
 preview=null;rows=[];
 for(const id of ["empty","review","controls","reload"])show(id,false);
 put("list","");
 status("");
}
function profile(info){
 scope=info?.scope;put("history","");show("queue",!!scope);void historyView();
 show("account",!!info);show("leave",!!info);show("welcome",!info);
 put("company",info?.company||"");put("email",info?.email||"");put("folder",info?.folder||"");
}
async function forget(){
 account=null;reset();profile(null);await storage.remove(sessionKey);
}
function chosen(){return rows.filter(row=>row.input.checked).map(row=>row.n);}
function update(){
 const n=chosen().length,available=rows.filter(row=>!row.input.disabled).length;
 const known=preview.current||!!preview.link;
 $("all").checked=n>0&&n===available;
 $("all").indeterminate=n>0&&n<available;
 show("allRow",available>0&&available<=20);
 put("count",n>20?"Selecione até 20 arquivos":n+" de "+available+" disponíveis selecionados");
 put("save",known?"Vincular à ficha existente":n?"Importar e enviar ao Drive":"Importar sem anexos");
 put("note",known?"Os dados da ficha não mudam.":"A oportunidade ficará em análise no Licita.");
 $("save").disabled=!!preview.issue||n>20||(known&&!n);
}
function render(p){
 preview=p;
 put("badge",p.current?"Já está no Licita":p.link?"Já cadastrada à mão":"Nova oportunidade");
 for(const field of ["title","agency","object","items"])put(field,p[field]);
 put("number","PNCP · "+p.pncpId);
 put("value",p.value!=null&&Number.isSafeInteger(Number(p.value))?money.format(Number(p.value)/100):"Não informado");
 put("deadline",[p.situation,p.deadline?"Prazo em Brasília · "+time.format(new Date(p.deadline)):"Prazo a conferir no portal"].filter(Boolean).join("\n"));
 put("files",p.missing?"Anexos":"Anexos ("+p.documents.length+")");
 const warning=messages[p.issue]||(p.missing?"O PNCP não confirmou a lista de anexos. Atualize a prévia ou importe sem arquivos.":"");
 put("warning",warning);show("warning",!!warning);
 put("link",p.link?"O Licita já tem a ficha “"+p.link+"”. A importação será vinculada a ela.":"");show("link",!!p.link);
 for(const d of p.documents){
  const row=document.createElement("div"),label=document.createElement("label"),input=document.createElement("input");
  input.type="checkbox";input.disabled=!d.enabled||p.missing;
  input.checked=!input.disabled&&!!target?.missing?.includes(d.n);
  input.onchange=update;rows.push({input,n:d.n});
  label.append(input,d.title+(input.disabled?" · "+(refusal[d.reason]||"indisponível"):""));row.className="file";row.append(label);
  if(/^https:\/\/pncp\.gov\.br\/(pncp-api|api\/pncp)\/v1\//.test(d.url||"")){
   const link=element("a","Abrir ↗");link.href=d.url;link.target="_blank";link.rel="noreferrer";
   link.setAttribute("aria-label","Abrir no PNCP: "+d.title);row.append(link);
  }
  $("list").append(row);
 }
 $("all").onchange=()=>{
  for(const {input} of rows)if(!input.disabled)input.checked=$("all").checked;
  update();
 };
 show("review",true);show("controls",!p.issue);show("reload",!!p.issue||p.missing);update();
 window.scrollTo(0,0);
}
async function load(){
 reset();
 if(!account)return;
 if(!target){show("empty",true);return;}
 status("Consultando a fonte oficial…");
 const p=await account.preview(target.ref);
 status("");render(p);$("review").scrollIntoView({block:"start"});
}
async function run(work){
 if(busy)return;
 busy=true;$("leave").disabled=$("login").disabled=$("reload").disabled=true;
 const saving=work===save;
 try{await work();}
 catch(e){
  const denied=[401,403].includes(e.status);
  if(denied)await forget();
  const msg=denied?"Conecte novamente com a conta do piloto. Confira a empresa e a pasta no Licita.":
   e.status===429?messages.limit:messages[e.code]||"Não foi possível concluir. Confira sua conta e tente novamente.";
  status((saving?"Importação interrompida. Confira a ficha e os anexos antes de repetir. ":"")+msg,true);
  show("reload",!!account&&!!target);
  if(saving&&preview)update();
  $("status").scrollIntoView({block:"nearest"});
 }finally{
  busy=false;$("leave").disabled=$("login").disabled=$("reload").disabled=false;
  if(pending&&!saving){target=pending;pending=null;show("next",false);await run(load);}
  else show("next",!!pending);
 }
}
async function save(){
 const p=preview,selection=chosen();
 if(!p)return;
 $("save").disabled=true;
 const reply=await chrome.runtime.sendMessage({type:"queue",pncpId:p.pncpId,
  selection,box:p.box,scope,sessionKey,label:p.title+" · "+p.agency,titles:Object.fromEntries(p.documents.map(d=>[d.n,d.title])),fingerprint:p.fingerprint,
  marks:Object.fromEntries(p.documents.filter(d=>d.mark).map(d=>[d.n,d.mark]))});
 if(!reply?.id){
  update();
  status(reply?.error==="duplicate"?"Este edital já está na fila.":reply?.error==="full"?
   "Aguarde a fila liberar espaço.":"Fila indisponível. Confira sua conexão.",true);
  $("status").scrollIntoView({block:"center"});return;
 }
 reset();await historyView();window.scrollTo(0,0);
}
const stageText={waiting:"Na fila",confirming:"Cadastrando",ready:"Em andamento",
 sending:"Enviando",recovering:"Conferindo envio",finishing:"Finalizando",
 done:"Concluída",partial:"Parcial",review:"Revisão necessária"};
function element(tag,text){
 const node=document.createElement(tag);node.textContent=text;return node;
}
async function historyView(){
 const generation=++revision;
 if(!scope)return;
 const jobs=jobsOf(await chrome.storage.local.get(null)).filter(j=>j.scope===scope).reverse();
 const folders=await storage.get(jobs.flatMap(j=>["folder:"+j.id,"label:"+j.id]));
 if(generation!==revision)return;
 const count=jobs.filter(active).length,attention=jobs.filter(j=>!active(j)&&j.stage!=="done").length;
 put("progress",count+" em andamento · "+attention+" para revisar · "+(jobs.length-count-attention)+" concluídas");
 const history=$("history");
 const expanded=new Set(Array.from(history.querySelectorAll("details[open]"),d=>d.dataset.id));
 history.textContent="";
 for(const job of jobs.sort((a,b)=>Number(active(b))-Number(active(a)))){
  const section=document.createElement("details");
  section.dataset.id=job.id;section.open=expanded.has(job.id);
  const caption=folders["label:"+job.id];
  const summary=element("summary",caption?.title||job.pncpId);
  const verified=job.results.filter(r=>!["INCOMPATIBLE","FAILED"].includes(r.state)).length;
  const hint=job.selection.length?verified+"/"+job.selection.length+" arquivos":"Sem anexos";
  summary.append(element("small",(job.retryAt?"Nova tentativa às "+clock.format(new Date(job.retryAt)):stageText[job.stage])+" · "+hint));
  section.append(summary,element("small",job.pncpId));
  if(job.record)section.append(element("small",job.record==="CADASTRADA"?"Salva em análise":"Ficha existente"));
  for(const n of job.selection){
   const result=job.results.find(r=>r.n===n);
   section.append(element("small",(caption?.files?.[n]||"Arquivo "+n)+" · "+(labels[result?.state]||(active(job)?(job.current===n&&["sending","recovering"].includes(job.stage)?"Enviando…":job.tries?.[n]?"Vai tentar de novo":"Pendente"):"Não enviado"))+
    (result?.reason?". "+(messages[result.reason]||""):"")));
  }
  if(job.revocationPending)section.append(element("small","Encerramento da autorização de envio sem confirmação."));
  const folder=folders["folder:"+job.id];
  if(folder){
   const link=element("a","Pasta no Drive ↗");
   link.href="https://drive.google.com/drive/folders/"+encodeURIComponent(folder);
   link.target="_blank";link.rel="noreferrer";section.append(link);
  }
  if(!active(job)){
   const missing=job.selection.filter(n=>!job.results.some(r=>r.n===n&&r.state!=="FAILED"));
   if(job.stage!=="done")section.append(element("p",messages[job.reason]||"Confira a ficha e selecione somente o que faltou."));
   const review=element("button",job.record&&!missing.length?"Ver edital":"Continuar importação");
   review.onclick=()=>run(async()=>{
    target={ref:{pncpId:job.pncpId},missing};await load();$("review").scrollIntoView();
   });
   section.append(review);
  }
  history.append(section);
 }
 show("clear",jobs.some(j=>!active(j)));
 $("clear").onclick=async()=>{
  const ids=jobs.filter(j=>!active(j)).map(j=>j.id);
  await chrome.storage.local.remove(ids.map(id=>prefix+id));
  await storage.remove(ids.flatMap(id=>["folder:"+id,"label:"+id]));
 };
}
async function resume(session){
 account=api.account(session);
 try{profile(await account.state());}
 catch(e){
  // Keep the connection when the site is only out of reach.
  if([401,403,409].includes(e.status))await forget();else{account=null;profile(null);}
  throw e;
 }
 await load();
}
async function start(){
 const win=await chrome.windows.getCurrent();
 // The Access sign-in belongs to the browser profile, so one connection serves every window.
 key="target:"+win.id;sessionKey="account:0";
 $("login").onclick=()=>run(async()=>{
  status("Aguardando autorização…");
  const info=await api.connect();
  await storage.set({[sessionKey]:info.session});
  account=api.account(info.session);profile(info);await load();
 });
 $("leave").onclick=()=>run(async()=>{
  const jobs=jobsOf(await chrome.storage.local.get(null));
  if(jobs.some(j=>j.scope===scope&&active(j))&&!window.confirm("Há envios em andamento. Desconectar pode interrompê-los. Continuar?"))return;
  let revoked=false;
  try{revoked=(await account.disconnect()).revoked;}catch{}
  await forget();
  status(revoked?"Desconectado.":"Conexão local removida. Revogação no servidor sem confirmação.",!revoked);
 });
 $("reload").onclick=()=>run(load);
 $("save").onclick=()=>run(save);
 $("next").onclick=()=>{
  if(busy||!pending)return;
  target=pending;pending=null;show("next",false);void run(load);
 };
 await run(async()=>{
  chrome.storage.onChanged.addListener((changes,area)=>{
   if(area==="local"){void historyView();return;}
   if(area!=="session")return;
   if(changes[sessionKey]&&!busy){
    const session=changes[sessionKey].newValue;
    if(!session){account=null;reset();profile(null);}
    else if(!account)void run(()=>resume(session));
   }
   const entry=changes[key]?.newValue;
   if(!entry||entry.nonce===target?.nonce)return;
   pending=entry;
   if(!busy){target=pending;pending=null;show("next",false);void run(load);}
  });
  const initial=await storage.get([key,sessionKey]);
  target=initial[key];
  // The same selection can arrive by event and by this read when the panel opens.
  if(pending&&pending.nonce===target?.nonce)pending=null;
  if(!initial[sessionKey]){profile(null);return;}
  await resume(initial[sessionKey]);
 });
}
void start();
