import {createClient} from "./client.mjs";
const $=id=>document.getElementById(id);
const show=(id,visible)=>{$(id).hidden=!visible;};
const put=(id,text)=>{$(id).textContent=text;};
const api=createClient(chrome),storage=chrome.storage.session;
const money=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const time=new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"});
const messages={
 cancelled:"Conexão cancelada ou indisponível. Confira a conta autorizada no piloto.",
 network:"Sem resposta do Licita. Confira a conexão e a sessão do Access.",
 disabled:"A versão do servidor para o painel ainda não está ativa.",
 expired:"A prévia venceu ou o destino mudou. Confira a seleção novamente.",
 unconfirmed:"O Compras não confirmou o vínculo. Abra o edital diretamente no PNCP.",
 preview_changed:"O edital mudou. Atualize a prévia para revisar os dados.",
 drive_root_unavailable:"Confira a permissão de escrita da pasta no Licita.",
 drive_folder_required:"Conecte a pasta da empresa no Licita.",
 site_item_limit:"Este edital excede o limite de 500 itens por ficha.",
 site_document_limit:"A ficha comporta até 100 documentos ativos.",
 incomplete_items:"O PNCP não confirmou todos os itens. Atualize a prévia antes de importar.",
 pncp_unavailable:"O PNCP não respondeu à consulta. Tente novamente.",
 pncp_not_found:"Edital não encontrado no PNCP.",
 pending:"Envio sem confirmação. Confira os anexos no Licita antes de tentar novamente."
};
const labels={
 IMPORTADO:"Vinculado",JA_IMPORTADO:"Já vinculado",RECUPERADO:"Recuperado e verificado",
 NOVA_VERSAO:"Nova versão verificada",INCOMPATIBLE:"Formato ou tamanho incompatível",SENDING:"Enviando…"
};
let account,preview,target,pending,busy=false,rows=[],key,sessionKey;
function status(text,error=false){
 put("status",text);
 $("status").classList.toggle("error",error);
}
function reset(){
 preview=null;rows=[];
 for(const id of ["empty","review","controls","result","drive","reload"])show(id,false);
 put("log","");put("list","");
 $("drive").removeAttribute("href");
 status("");
}
function profile(info){
 show("account",!!info);show("leave",!!info);show("welcome",!info);
 put("company",info?.company||"");put("email",info?.email||"");put("folder",info?.folder||"");
}
async function forget(){
 account=null;reset();profile(null);await storage.remove(sessionKey);
}
function chosen(){return rows.filter(row=>row.input.checked).map(row=>row.n);}
function update(){
 const n=chosen().length,available=rows.filter(row=>!row.input.disabled).length;
 const known=preview.current;
 $("all").checked=n>0&&n===available;
 $("all").indeterminate=n>0&&n<available;
 show("allRow",available>0&&available<=20);
 put("count",n>20?"Selecione até 20 PDFs":n+" de "+available+" disponíveis selecionados");
 put("save",known?"Vincular à ficha existente":n?"Importar e enviar ao Drive":"Importar sem anexos");
 put("note",known?"Os dados da ficha serão preservados.":"A oportunidade ficará em análise no Licita.");
 $("save").disabled=!!preview.issue||n>20||(known&&!n);
}
function render(p){
 preview=p;
 put("badge",p.current?"Já está no Licita":"Nova oportunidade");
 for(const field of ["title","agency","object","items"])put(field,p[field]);
 put("number","PNCP · "+p.pncpId);
 put("value",p.value!=null&&Number.isSafeInteger(Number(p.value))?money.format(Number(p.value)/100):"Não informado");
 put("deadline",[p.situation,p.deadline?"Prazo em Brasília · "+time.format(new Date(p.deadline)):"Prazo a conferir no portal"].filter(Boolean).join("\n"));
 put("files",p.missing?"Anexos":"Anexos ("+p.documents.length+")");
 const warning=messages[p.issue]||(p.missing?"O PNCP não confirmou a lista de anexos. Atualize a prévia ou importe sem arquivos.":"");
 put("warning",warning);show("warning",!!warning);
 for(const d of p.documents){
  const label=document.createElement("label"),input=document.createElement("input");
  input.type="checkbox";input.disabled=!d.enabled||p.missing;
  input.onchange=update;rows.push({input,n:d.n});
  label.append(input,d.title+(input.disabled?" · indisponível":""));$("list").append(label);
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
 status("");render(p);
}
async function run(work){
 if(busy)return;
 busy=true;$("leave").disabled=$("login").disabled=$("reload").disabled=true;
 const saving=work===save;
 try{await work();}
 catch(e){
  const denied=[401,403].includes(e.status);
  if(denied)await forget();
  else if(saving){
   if($("summary").textContent==="Conferindo edital e destino…")put("summary","Cadastro sem confirmação");
   for(const line of $("log").children)line.textContent=line.textContent.replace(/Enviando…$/,"Sem confirmação");
  }
  const msg=denied?"Conecte novamente com a conta do piloto. Confira a empresa e a pasta no Licita.":
   e.status===429?"Aguarde um minuto antes de repetir.":messages[e.code]||"Não foi possível concluir. Confira sua conta e tente novamente.";
  status((saving?"Importação interrompida. Confira a ficha e os anexos antes de repetir. ":"")+msg,true);
  show("reload",!!account&&!!target);
  $("status").scrollIntoView({block:"nearest"});
 }finally{
  busy=false;$("leave").disabled=$("login").disabled=$("reload").disabled=false;
  if(pending&&!saving){target=pending;pending=null;show("next",false);await run(load);}
  else show("next",!!pending);
 }
}
async function save(){
 const p=preview,selection=chosen(),lines=new Map();
 if(!p)return;
 show("controls",false);show("reload",false);show("result",true);
 for(const input of document.querySelectorAll("input"))input.disabled=true;
 put("summary","Conferindo edital e destino…");
 status("Mantenha este painel aberto até terminar.");
 $("result").scrollIntoView({block:"start"});
 const result=await account.save(p,selection,({state,n,folder})=>{
  if(state==="CADASTRADA"||state==="JA_CADASTRADA"){
   put("summary",state==="CADASTRADA"?"Salva em análise":"Ficha existente localizada");return;
  }
  if(!lines.has(n)){
   const line=document.createElement("li");lines.set(n,line);$("log").append(line);
  }
  lines.get(n).textContent=state==="FINISH_PENDING"?"Encerramento da autorização de envio sem confirmação.":
   p.documents.find(d=>d.n===n).title+" · "+labels[state];
  if(folder){
   $("drive").href="https://drive.google.com/drive/folders/"+encodeURIComponent(folder);
   show("drive",true);
  }
 });
 const partial=result.verified!==result.total;
 status((result.total?result.verified+" de "+result.total+" PDFs confirmados. ":"")+
  (partial?"Confira os arquivos pendentes.":"Você já pode escolher outro edital."),partial);
 show("reload",true);
}
async function start(){
 const win=await chrome.windows.getCurrent();
 key="target:"+win.id;sessionKey="account:"+win.id;
 $("login").onclick=()=>run(async()=>{
  status("Aguardando autorização…");
  const info=await api.connect();
  await storage.set({[sessionKey]:info.session});
  account=api.account(info.session);profile(info);await load();
 });
 $("leave").onclick=()=>run(async()=>{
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
   if(area!=="session")return;
   if(changes[sessionKey]&&!changes[sessionKey].newValue&&!busy){
    account=null;reset();profile(null);
   }
   const entry=changes[key]?.newValue;
   if(!entry||entry.nonce===target?.nonce)return;
   pending=entry;
   if(!busy){target=pending;pending=null;show("next",false);void run(load);}
  });
  const initial=await storage.get([key,sessionKey]);
  target=initial[key];
  if(!initial[sessionKey]){profile(null);return;}
  account=api.account(initial[sessionKey]);
  try{profile(await account.state());}
  catch(e){await forget();throw e;}
  await load();
 });
}
void start();
