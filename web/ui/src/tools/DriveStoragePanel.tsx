import {useCallback,useEffect,useState} from "react";
import {Badge,Button,Card,Notice,SectionHeading} from "../components/UI";
import type {IdentityState} from "../identity/session";

type Status={connected:boolean;folderConfigured:boolean;folderId:string|null;folderName:string|null;
 version:number;provider:"GOOGLE_DRIVE";backupEnabled:false};
type PickerResult={action?:string;docs?:Array<{id?:string}>};
type PickerAPI={ViewId:{FOLDERS:string};Action:{PICKED:string};
 DocsView:new (type:string)=>{setIncludeFolders:(enabled:boolean)=>unknown;
  setSelectFolderEnabled:(enabled:boolean)=>unknown};
 PickerBuilder:new()=>{addView:(view:unknown)=>unknown;setOAuthToken:(token:string)=>unknown;
  setDeveloperKey:(key:string)=>unknown;setTitle:(title:string)=>unknown;
  setAppId:(id:string)=>unknown;setCallback:(fn:(result:PickerResult)=>void)=>unknown;
  build:()=>{setVisible:(visible:boolean)=>void}}};
type PickerWindow=Window&{gapi?:{load:(name:string,callback:()=>void)=>void};
 google?:{picker:PickerAPI}};
async function pickerAPI():Promise<PickerAPI>{
 const w=window as PickerWindow;
 if(!w.gapi?.load)await new Promise<void>((resolve,reject)=>{
  const script=document.createElement("script");
  script.src="https://apis.google.com/js/api.js";script.async=true;
  script.onload=()=>resolve();
  script.onerror=()=>reject(Error("Não foi possível carregar o Google Picker."));
  document.head.appendChild(script);
 });
 await new Promise<void>((resolve,reject)=>{
  if(!w.gapi?.load){reject(Error("Seletor Google indisponível."));return;}
  w.gapi.load("picker",()=>resolve());
 });
 if(!w.google?.picker)throw Error("Google Picker indisponível.");
 return w.google.picker;
}
async function api<T>(url:string,method:"GET"|"POST"="GET",data?:unknown):Promise<T>{
 const response=await fetch(url,{method,cache:"no-store",credentials:"same-origin",
  headers:{accept:"application/json",...(method==="POST"?{"content-type":"application/json"}:{})},
  ...(method==="POST"?{body:JSON.stringify(data??{})}:{})});
 if(!response.ok){
  if(response.status===503){
   const detail=await response.json().catch(()=>null) as {error?:string}|null;
   if(detail?.error==="drive_folder_create_failed")
    throw Error("O Google Drive não permitiu criar a pasta. Confira a autorização da conta e tente novamente.");
   throw Error("O armazenamento Drive está indisponível neste momento.");
  }
  if(response.status===403)throw Error("Apenas um ADMIN da empresa pode configurar o Drive.");
  if(response.status===409){
   const detail=await response.json().catch(()=>null) as {error?:string}|null;
   if(detail?.error==="drive_folder_creation_uncertain")
    throw Error("A pasta pode ter sido criada no Google Drive, mas não foi selecionada. Confira no Drive antes de tentar novamente.");
   if(detail?.error==="drive_folder_already_configured")
    throw Error("Já existe uma pasta configurada. Para trocar, use Selecionar pasta.");
   throw Error("Conflito de conexão, pasta ou versão. Atualize antes de tentar novamente.");
  }
  throw Error("Não foi possível confirmar o Google Drive ("+response.status+").");
 }
 return response.json() as Promise<T>;
}
export default function DriveStoragePanel({identity}:{identity:IdentityState}){
 const company=identity.active?.id||"";
 const enabled=!!company&&identity.source==="server"&&identity.stage==="verified"&&
  !!identity.active?.permissions.canApprove;
 const root="/api/v1/companies/"+encodeURIComponent(company)+"/storage";
 const [connection,setConnection]=useState<Status|null>(null);
 const [error,setError]=useState<string|null>(null);
 const [message,setMessage]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [createOpen,setCreateOpen]=useState(false);
 const hml=window.location.origin==="https://licita-hml.lunaris.dev.br";
 const [newFolderName,setNewFolderName]=useState(hml?"TESTE - Lunaris Licita":"Lunaris Licita");
 const reload=useCallback(async()=>{
  if(!enabled)return;
  try{setConnection(await api<Status>(root));setError(null);}
  catch(e){setConnection(null);setError(e instanceof Error?e.message:"Drive indisponível.");}
 },[enabled,root]);
 useEffect(()=>{void reload();},[reload]);
 useEffect(()=>{if(new URLSearchParams(location.search).get("drive")==="connected")
  setMessage("Conta autorizada. Agora escolha a pasta da empresa.");},[]);
 async function connect(){
  if(!enabled||busy)return;
  setBusy(true);setError(null);
  try{
   const result=await api<{authorizationUrl:string}>(root+"/oauth-start","POST",{});
   const u=new URL(result.authorizationUrl);
   if(u.origin!=="https://accounts.google.com"||u.pathname!=="/o/oauth2/v2/auth")
    throw Error("Destino de autorização inválido.");
   location.assign(u.toString());
  }catch(e){setError(e instanceof Error?e.message:"Conexão não iniciada.");setBusy(false);}
 }
 async function createFolder(){
  const name=newFolderName;
  if(!enabled||busy||!connection?.connected||connection.folderConfigured||
   name.length<3||name.length>80||name.trim()!==name||
   /[\/\\\u0000-\u001f\u007f]/.test(name)||
   (hml&&!name.startsWith("TESTE - ")))return;
  setBusy(true);setError(null);setMessage(null);
  try{
   const result=await api<{folderName:string}>(root+"/create-folder","POST",{
    name,expectedVersion:connection.version
   });
   await reload();
   setCreateOpen(false);
   setMessage("Pasta "+result.folderName+" criada e selecionada no Google Drive da empresa.");
  }catch(e){
   setError(e instanceof Error?e.message:"Não foi possível criar a pasta.");
  }finally{setBusy(false);}
 }
 async function folder(){
  if(!enabled||busy||!connection?.connected)return;
  setBusy(true);setError(null);
  try{
   const session=await api<{accessToken:string;apiKey:string;appId:string}>(root+"/picker-session");
   const picker=await pickerAPI();
   const view=new picker.DocsView(picker.ViewId.FOLDERS);
   view.setIncludeFolders(true);view.setSelectFolderEnabled(true);
   const builder=new picker.PickerBuilder();
   builder.addView(view);builder.setOAuthToken(session.accessToken);
   builder.setDeveloperKey(session.apiKey);
   builder.setAppId(session.appId);
   builder.setTitle("Escolha a pasta do Lunaris Licita");
   builder.setCallback((result:PickerResult)=>{
    if(result.action!==picker.Action.PICKED){setBusy(false);return;}
    const id=result.docs?.[0]?.id;
    if(!id){setError("Nenhuma pasta foi selecionada.");setBusy(false);return;}
    void api<{folderName:string}>(root+"/folder","POST",{
     folderId:id,expectedVersion:connection.version
    }).then(async result=>{
      setMessage("Pasta "+result.folderName+" configurada para esta empresa.");
      await reload();
    }).catch(e=>setError(e instanceof Error?e.message:"Pasta não confirmada."))
     .finally(()=>setBusy(false));
   });
   builder.build().setVisible(true);
  }catch(e){setError(e instanceof Error?e.message:"Seletor indisponível.");setBusy(false);}
 }
 if(!enabled)return null;
 return <Card className="f9-card">
  <SectionHeading eyebrow="F8 · Armazenamento" title="Gerenciar armazenamento Google Drive">
   <Badge tone={connection?.folderConfigured?"success":"warning"}>
    {connection?.folderConfigured?"Pronto":"Não configurado"}</Badge>
  </SectionHeading>
  <p className="f9-muted">O administrador conecta a conta Google e escolhe uma pasta para a empresa.
   O seletor do Google permite escolher pastas existentes; para criar uma nova, utilize
   <strong> Criar nova pasta</strong> neste painel, sem abrir outra aba. A pasta será selecionada automaticamente.
   Os documentos seguem as permissões da empresa.</p>
  {error&&<div role="alert" className="f4-error">{error}</div>}
  {message&&<div role="status" className="f4-success">{message}</div>}
  {connection?.connected?<div className="f9-list">
   <div className="f9-list-line"><strong>Conta Google conectada</strong><Badge tone="success">Autorizada</Badge></div>
   <div className="f9-list-line"><div><strong>Pasta escolhida</strong>
    <small>{connection.folderName||"Selecione uma pasta"}</small></div>
    <Badge tone={connection.folderConfigured?"success":"warning"}>
     {connection.folderConfigured?"Pronta":"Pendente"}</Badge></div>
  </div>:<Notice title="Conexão opcional">O Drive é autorizado separadamente do login.
   O aplicativo solicitará acesso limitado a arquivos criados ou selecionados para ele.</Notice>}
  <div className="f9-inline-form">
   <Button disabled={busy} onClick={()=>void connect()}>
    {connection?.connected?"Reautorizar Google Drive":"Conectar Google Drive"}</Button>
   <Button disabled={busy||!connection?.connected} variant="secondary" onClick={()=>void folder()}>
    Selecionar pasta</Button>
   <Button disabled={busy||!connection?.connected||connection.folderConfigured}
    variant="secondary" onClick={()=>setCreateOpen(v=>!v)}>
    Criar nova pasta</Button>
  </div>
  {createOpen&&connection?.connected&&!connection.folderConfigured&&
   <form className="f9-form" onSubmit={e=>{e.preventDefault();void createFolder();}}>
    <label className="f9-field"><span>Nome da nova pasta no Google Drive</span>
     <input value={newFolderName} maxLength={80} autoComplete="off" required
      onChange={e=>setNewFolderName(e.target.value)}/></label>
    <p className="f9-muted">A pasta será criada na raiz do Drive conectado e selecionada para esta empresa.
     Nenhum arquivo existente será movido ou excluído.</p>
    <div className="f9-inline-form">
     <Button type="submit" disabled={busy||newFolderName.length<3||
      newFolderName.length>80||newFolderName.trim()!==newFolderName||
      /[\/\\\u0000-\u001f\u007f]/.test(newFolderName)||
      (hml&&!newFolderName.startsWith("TESTE - "))}>Criar e selecionar pasta</Button>
     <Button type="button" disabled={busy} variant="ghost"
      onClick={()=>setCreateOpen(false)}>Cancelar</Button>
    </div>
   </form>}
  <p className="f9-muted">Revogar o acesso ou excluir a pasta no Google poderá interromper os downloads.
   Nenhum documento é apagado automaticamente pelo aplicativo.</p>
  <div className="f9-list-line"><div><strong>Backup por empresa (.licita)</strong>
   <small>Exportação e restauração serão implementadas em outra fase.</small></div>
   <Badge tone="neutral">Futuro</Badge></div>
 </Card>;
}
