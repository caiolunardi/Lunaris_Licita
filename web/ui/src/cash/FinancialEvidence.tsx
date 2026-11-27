import {useCallback,useEffect,useState,type ChangeEvent} from "react";
import {Paperclip,Download,UploadCloud,Eye} from "lucide-react";
import {Button} from "../components/UI";
import FileViewer,{VIEWABLE,viewerUrl,type ViewerFile} from "../components/FileViewer";
import type {IdentityState} from "../identity/session";

export type EvidenceType="titulo"|"baixa"|"recorrencia"|"conta"|"credito"|
 "receita-regra"|"receita-lancamento"|"receita-evento";
type Proof={id:string;nome_original:string;mime_type:string;
 tamanho_bytes:number;sha256:string;criado_em:string};
type LinkedDoc={documento_id:string;papel:string;titulo:string|null;versao_id:string;
 nome_original:string;mime_type:string;tamanho_bytes:number;sha256:string;
 estado_integridade:string;href:string};
const ROLE:Record<string,string>={BOLETO:"Boleto",COMPROVANTE_PAGAMENTO:"Comprovante de pagamento",
 COMPROVANTE_RETENCAO:"Comprovante de retenção",NF_FORNECEDOR:"Nota fiscal"};
const asProof=(d:LinkedDoc):Proof=>({id:d.documento_id,nome_original:d.nome_original,
 mime_type:d.mime_type,tamanho_bytes:d.tamanho_bytes,sha256:d.sha256,criado_em:""});
const MB=8*1024*1024;
const allowed=new Set(["application/pdf","image/png","image/jpeg","text/plain","application/xml"]);
const sha=async(bytes:ArrayBuffer)=>{
 const raw=new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
 return Array.from(raw,v=>v.toString(16).padStart(2,"0")).join("");
};
const nameOk=(s:string)=>s.length>0&&s.length<=180&&!/[\/\\\u0000-\u001f\u007f]/.test(s);
/**
 * R159C: envio de comprovante reaproveitável (ex.: logo após registrar um pagamento).
 * Nunca desfaz nem repete o evento financeiro: se falhar, o evento continua válido e o
 * comprovante pode ser anexado depois pela ficha.
 */
export async function uploadFinanceEvidence(companyId:string,type:EvidenceType,id:string,file:File):
 Promise<{ok:true}|{ok:false;message:string}>{
 if(!nameOk(file.name)||!allowed.has(file.type)||file.size<1||file.size>MB)
  return {ok:false,message:"Escolha PDF, JPG, PNG, XML ou TXT, com até 8 MB e nome válido."};
 const root="/api/v1/companies/"+encodeURIComponent(companyId);
 try{
  const st=await fetch(root+"/storage",{credentials:"same-origin",cache:"no-store"});
  if(!st.ok){const f=await failure(st,"drive");return {ok:false,message:cause(f.status,f.code)};}
  const data=await st.json() as {connected?:boolean;folderConfigured?:boolean};
  if(!data.connected||!data.folderConfigured)
   return {ok:false,message:"O Google Drive da empresa não está conectado. Um administrador precisa conectá-lo em Configurações."};
  const digest=await sha(await file.arrayBuffer());
  const res=await fetch(root+"/finance-evidence/"+encodeURIComponent(type)+"/"+encodeURIComponent(id),
   {method:"POST",credentials:"same-origin",cache:"no-store",
    headers:{"content-type":file.type,"x-fin-intent":crypto.randomUUID(),"x-fin-name":file.name,"x-fin-sha256":digest},
    body:file});
  if(!res.ok){const f=await failure(res,"upload");return {ok:false,message:cause(f.status,f.code)};}
  return {ok:true};
 }catch{return {ok:false,message:"Sem conexão com o servidor durante o envio."};}
}
export const EVIDENCE_ACCEPT="application/pdf,image/png,image/jpeg,text/plain,application/xml";
export const DRIVE_RECONNECT_MESSAGE="A autorização do Google Drive expirou. Um administrador precisa reconectar o Drive em Configurações → Google Drive (mesma conta); depois os arquivos voltam a abrir.";
async function failure(res:Response,label:string){
 let code="";try{code=String((await res.json() as {error?:unknown}).error||"");}catch{/* sem corpo JSON */}
 return Object.assign(Error(label),{status:res.status,code});
}
function cause(status:number,code?:string){
 if(code==="drive_reconnect_required")return DRIVE_RECONNECT_MESSAGE;
 if(status===403)return "Você não possui permissão para esse comprovante.";
 if(status===404)return "O lançamento ou comprovante não está mais disponível.";
 if(status===409)return "A vinculação ficou incerta. Confira no Drive e atualize, sem reenviar automaticamente.";
 if(status===503)return "Os comprovantes ainda não estão habilitados ou o Drive está indisponível.";
 return "Não foi possível concluir a operação (HTTP "+status+").";
}
export default function FinancialEvidence({identity,type,id}:{
 identity:IdentityState;type:EvidenceType;id:string
}){
 const company=identity.active?.id||"";
 const verified=identity.stage==="verified"&&identity.source==="server"&&!!company;
 const canWrite=!!identity.active?.permissions.canWrite;
 const root="/api/v1/companies/"+encodeURIComponent(company);
 const path=root+"/finance-evidence/"+encodeURIComponent(type)+"/"+encodeURIComponent(id);
 const [items,setItems]=useState<Proof[]>([]),[docs,setDocs]=useState<LinkedDoc[]>([]);
 const [loadedKey,setLoadedKey]=useState("");
 const [open,setOpen]=useState(false),[needsDrive,setNeedsDrive]=useState(false);
 const [expanded,setExpanded]=useState(false);
 const [file,setFile]=useState<File|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [viewer,setViewer]=useState<{file:ViewerFile;url:string}|null>(null);
 useEffect(()=>()=>{if(viewer)URL.revokeObjectURL(viewer.url);},[viewer]);
 const load=useCallback(async()=>{
  if(!verified||!expanded)return;
  try{
   const res=await fetch(path,{credentials:"same-origin",cache:"no-store"});
   if(!res.ok)throw Object.assign(Error("comprovantes"),{status:res.status});
   const data=await res.json() as {items?:Proof[];documents?:LinkedDoc[]};
   setItems(Array.isArray(data.items)?data.items:[]);
   setDocs(Array.isArray(data.documents)?data.documents.filter(d=>typeof d.href==="string"&&
    d.href.startsWith(root+"/files/")):[]);
   setLoadedKey(path);
  }catch(e){setError(cause((e as {status?:number}).status||503));}
 },[verified,path,expanded]);
 useEffect(()=>{setOpen(false);setNeedsDrive(false);setFile(null);setError(null);
  setExpanded(false);},[path]);
 useEffect(()=>{if(expanded)void load();},[expanded,load]);
 async function begin(){
  if(!canWrite||busy)return;
  setBusy(true);setError(null);setNotice(null);
  try{
   const r=await fetch(root+"/storage",{credentials:"same-origin",cache:"no-store"});
   if(!r.ok)throw Object.assign(Error("drive"),{status:r.status});
   const data=await r.json() as {connected?:boolean;folderConfigured?:boolean};
   if(!data.connected||!data.folderConfigured){setNeedsDrive(true);setOpen(false);return;}
   setNeedsDrive(false);setOpen(true);
  }catch(e){setError(cause((e as {status?:number}).status||503));}
  finally{setBusy(false);}
 }
 function selected(ev:ChangeEvent<HTMLInputElement>){
  setFile(ev.target.files?.[0]||null);setError(null);setNotice(null);
 }
 async function upload(){
  if(!file||busy||!canWrite)return;
  if(!nameOk(file.name)||!allowed.has(file.type)||file.size<1||file.size>MB){
   setError("Escolha PDF, JPG, PNG, XML ou TXT, com até 8 MB e nome válido.");return;
  }
  setBusy(true);setError(null);setNotice(null);
  try{
   const digest=await sha(await file.arrayBuffer());
   // Browser fornece Content-Length. Não enviar esse cabeçalho manualmente.
   const response=await fetch(path,{method:"POST",credentials:"same-origin",cache:"no-store",
    headers:{"content-type":file.type,"x-fin-intent":crypto.randomUUID(),
     "x-fin-name":file.name,"x-fin-sha256":digest},
    body:file});
   if(!response.ok)throw Object.assign(Error("upload"),{status:response.status});
   setOpen(false);setFile(null);
   setNotice("Comprovante armazenado e conferido no Drive da empresa.");
   await load();
  }catch(e){setError(cause((e as {status?:number}).status||409));}
  finally{setBusy(false);}
 }
 // Busca e confere (tamanho + SHA-256) antes de baixar OU visualizar.
 async function verifiedBytes(item:Proof,href?:string){
  const res=await fetch(href||root+"/finance-evidence/file/"+encodeURIComponent(item.id)+
   "/content",{credentials:"same-origin",cache:"no-store"});
  if(!res.ok)throw await failure(res,"download");
  const bytes=await res.arrayBuffer();
  if(bytes.byteLength!==item.tamanho_bytes||await sha(bytes)!==item.sha256)
   throw Error("Os bytes não conferem com o hash armazenado. Arquivo bloqueado.");
  return bytes;
 }
 async function view(item:Proof,href?:string){
  if(busy)return;setBusy(true);setError(null);
  try{
   const file={name:item.nome_original,mime:item.mime_type,bytes:await verifiedBytes(item,href)};
   setViewer({file,url:viewerUrl(file)});
  }catch(e){setError((e as {status?:number}).status?
   cause((e as {status:number}).status,(e as {code?:string}).code):
   e instanceof Error?e.message:"Visualização indisponível.");}
  finally{setBusy(false);}
 }
 function saveBytes(name:string,mime:string,bytes:ArrayBuffer){
  const url=URL.createObjectURL(new Blob([bytes],{type:mime})),link=document.createElement("a");
  link.href=url;link.download=nameOk(name)?name:"comprovante";
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),0);
 }
 async function download(item:Proof,href?:string){
  if(busy)return;setBusy(true);setError(null);
  try{
   const bytes=await verifiedBytes(item,href);
   const blob=new Blob([bytes],{type:item.mime_type});
   const url=URL.createObjectURL(blob),link=document.createElement("a");
   link.href=url;link.download=nameOk(item.nome_original)?item.nome_original:"comprovante";
   document.body.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),0);
  }catch(e){setError((e as {status?:number}).status?
   cause((e as {status:number}).status,(e as {code?:string}).code):
   e instanceof Error?e.message:"Download indisponível.");}
  finally{setBusy(false);}
 }
 if(!verified)return null;
 return <section className="finance-evidence" aria-label="Comprovantes do lançamento">
  <Button type="button" variant="ghost" aria-expanded={expanded}
   onClick={()=>setExpanded(v=>!v)}><Paperclip size={15}/> Anexos e comprovantes</Button>
  {expanded&&<div className="finance-evidence-body">
  <div className="finance-evidence-head">
   <strong><Paperclip size={16} aria-hidden="true"/> Comprovantes</strong>
   {canWrite&&<Button type="button" variant="secondary" disabled={busy}
    onClick={()=>void begin()}><UploadCloud size={16}/> Anexar comprovante</Button>}
  </div>
  {loadedKey===path&&items.length>0?<ul>{items.map(item=><li key={item.id}>
   <span>{item.nome_original} <small>({Math.ceil(item.tamanho_bytes/1024)} KB)</small></span>
   <span className="finance-evidence-actions">
    {VIEWABLE.has(item.mime_type)&&<Button type="button" variant="secondary" disabled={busy}
     onClick={()=>void view(item)}><Eye size={15}/> Visualizar</Button>}
    <Button type="button" variant="ghost" disabled={busy} onClick={()=>void download(item)}>
     <Download size={15}/> Baixar</Button></span>
  </li>)}</ul>:docs.length===0&&<p className="f9-muted">Nenhum arquivo associado a este lançamento.</p>}
  {loadedKey===path&&docs.length>0&&<><strong className="finance-evidence-sub">Documentos do acervo</strong>
   <ul>{docs.map(d=><li key={d.documento_id}>
    <span>{ROLE[d.papel]||d.papel}: {d.nome_original} <small>({Math.ceil(d.tamanho_bytes/1024)} KB)</small></span>
    <span className="finance-evidence-actions">
     {VIEWABLE.has(d.mime_type)&&<Button type="button" variant="secondary" disabled={busy}
      onClick={()=>void view(asProof(d),d.href)}><Eye size={15}/> Visualizar</Button>}
     <Button type="button" variant="ghost" disabled={busy} onClick={()=>void download(asProof(d),d.href)}>
      <Download size={15}/> Baixar</Button></span>
   </li>)}</ul></>}
  {needsDrive&&<div className="f4-error" role="alert">
   Para anexar, primeiro conecte e selecione uma pasta Google Drive nesta empresa.
   <a href="/configuracoes"> Configurar Google Drive</a>.
  </div>}
  {open&&canWrite&&<div className="finance-evidence-upload">
   <label>Arquivo comprobatório (PDF, XML, PNG, JPG ou TXT; até 8 MB)
    <input type="file" accept=".pdf,.xml,.png,.jpg,.jpeg,.txt" onChange={selected}/>
   </label>
   <p className="f9-muted">Ex.: para o salário de dezembro, associe o holerite ao
    lançamento de dezembro, não à regra genérica do salário.</p>
   <div className="f9-inline-form">
    <Button type="button" disabled={!file||busy} onClick={()=>void upload()}>
     {busy?"Verificando…":"Guardar comprovante"}</Button>
    <Button type="button" variant="ghost" onClick={()=>{setOpen(false);setFile(null);}}>Cancelar</Button>
   </div>
  </div>}
  {error&&<p className="f4-error" role="alert">{error}</p>}
  {notice&&<p className="f4-success" role="status">{notice}</p>}
  </div>}
  {viewer&&<FileViewer file={viewer.file} url={viewer.url}
   onClose={()=>setViewer(null)}
   onDownload={()=>saveBytes(viewer.file.name,viewer.file.mime,viewer.file.bytes)}/>}
 </section>;
}
