import {useCallback,useEffect,useState,type ChangeEvent} from "react";
import {FileCheck2,UploadCloud,ShieldAlert} from "lucide-react";
import {Badge,Button,Card,Notice,SectionHeading} from "../components/UI";

type Reference={id:string;aba:string;campo:string;idOrigem:string;rotulo?:string;
 estado:string;role:string|null;verificado:boolean};
type Status={lotId:string;total:number;verified:number;remaining:number;
 pendingIntents:string[]};
type ApiError={error?:string};
const MAX=8*1024*1024;
const sha256=async(buffer:ArrayBuffer)=>Array.from(new Uint8Array(
 await crypto.subtle.digest("SHA-256",buffer)))
 .map(v=>v.toString(16).padStart(2,"0")).join("");

export default function F11AttachmentPanel({company,active}:{
 company:string;active:boolean}){
 const [items,setItems]=useState<Reference[]>([]),[status,setStatus]=useState<Status|null>(null);
 const [refId,setRefId]=useState(""),[file,setFile]=useState<File|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),
  [message,setMessage]=useState<string|null>(null);
 const root="/api/v1/companies/"+encodeURIComponent(company)+"/legacy-attachments";
 const load=useCallback(async()=>{
  if(!active||!company)return;
  const [a,b]=await Promise.all([
   fetch(root+"/list",{credentials:"same-origin",cache:"no-store"}),
   fetch(root+"/progress",{credentials:"same-origin",cache:"no-store"})
  ]);
  if(!a.ok||!b.ok)throw Error("Reconciliação F11D indisponível ou não autorizada.");
  const data=await a.json() as {items:Reference[];lotId:string};
  const progress=await b.json() as Status;
  if(!Array.isArray(data.items)||!Array.isArray(progress.pendingIntents)||
   data.lotId!==progress.lotId||data.items.length!==progress.total)
   throw Error("Resposta de conferência documental inconsistente.");
  setItems(data.items);setStatus(progress);
 },[active,company,root]);
 useEffect(()=>{if(active){void load().catch(e=>
  setError(e instanceof Error?e.message:"Não foi possível listar os anexos."));}
 },[active,load]);
 if(!active)return null;
 const unresolved=items.filter(r=>!r.verificado);
 const blocked=!!status?.pendingIntents.length;
 async function upload(){
  const selected=items.find(x=>x.id===refId);
  if(!selected||selected.verificado||!selected.role||!file||busy||blocked)return;
  if(file.size<5||file.size>MAX||file.type!=="application/pdf"||
   !file.name.toLowerCase().endsWith(".pdf")){
   setError("Selecione um PDF de até 8 MiB.");return;
  }
  setBusy(true);setError(null);setMessage(null);
  try{
   const digest=await sha256(await file.arrayBuffer());
   const intent=crypto.randomUUID();
   const response=await fetch(root+"/upload",{method:"POST",
    credentials:"same-origin",cache:"no-store",
    headers:{"content-type":"application/pdf","x-f11-reference-id":refId,
     "x-doc-intent":intent,"x-doc-name":file.name,"x-doc-size":String(file.size),
     "x-content-sha256":digest},
    body:file});
   const outcome=await response.json() as ApiError&{verified?:boolean};
   if(!response.ok||!outcome.verified)
    throw Error("A cópia não foi confirmada ("+(outcome.error||response.status)+
     "). Consulte o progresso; não reenvie automaticamente.");
   setMessage("Documento copiado, conferido e vinculado ao registro correto.");
   setFile(null);setRefId("");
  }catch(e){setError(e instanceof Error?e.message:"Upload não confirmado.");}
  finally{
   try{await load();}catch{setError("Progresso indisponível. Não repita o upload antes de conferir.");}
   setBusy(false);
  }
 }
 async function recover(intentId:string){
  if(busy||!blocked)return;
  setBusy(true);setError(null);setMessage(null);
  try{
   const response=await fetch(root+"/recover",{
    method:"POST",credentials:"same-origin",cache:"no-store",
    headers:{"content-type":"application/json",accept:"application/json"},
    body:JSON.stringify({intentId})});
   const result=await response.json() as ApiError&{verified?:boolean};
   if(!response.ok||!result.verified)throw Error(
    "Recuperação sem comprovação ("+(result.error||response.status)+
    "). A cópia pode não existir, estar em processamento ou exigir revisão.");
   setMessage("Cópia existente localizada no Drive, bytes conferidos e vínculo recuperado.");
  }catch(e){setError(e instanceof Error?e.message:"Recuperação não confirmada.");}
  finally{
   try{await load();}catch{
    setError("Não foi possível reler o progresso. Não reenvie o documento.");
   }
   setBusy(false);
  }
 }
 return <Card className="f9-card">
  <SectionHeading eyebrow="F11D · Documentos" title="Conferência dos PDFs da migração">
   <Badge tone="warning">Empresa bloqueada</Badge>
  </SectionHeading>
  <Notice title="Transferência controlada para o Google Drive">
   Selecione manualmente o PDF correspondente ao boleto ou à licitação indicada.
   Cada arquivo é verificado antes de ser vinculado ao registro histórico.
   Se ocorrer erro de rede, consulte o progresso antes de qualquer nova tentativa.
  </Notice>
  {status&&<div role="status" className="f9-preview">
   <strong>{status.verified} de {status.total} comprovados</strong>
   <p>Faltam {status.remaining} documentos. A empresa só poderá ser liberada
    depois da conferência completa.</p>
   <progress max={status.total||1} value={status.verified}
    aria-label="Anexos conciliados">{status.verified} de {status.total}</progress>
  </div>}
  {blocked&&<p className="f9-error" role="alert"><ShieldAlert size={16}/>
   Existe uma intenção de envio sem confirmação final no D1.
   O sistema pode procurar e verificar a cópia existente no Google Drive sem reenviar o PDF.
   A recuperação só fica elegível após cinco minutos; se falhar, mantenha o bloqueio
   e solicite conferência técnica. Nenhum arquivo é apagado automaticamente.</p>}
  {blocked&&status?.pendingIntents.map((id)=><Button key={id}
   type="button" variant="secondary" disabled={busy}
   onClick={()=>void recover(id)}><FileCheck2 size={16}/>
   Recuperar envio pendente sem reenviar PDF</Button>)}
  <div className="f9-fields">
   <label className="f9-field"><span>Documento histórico a reconciliar</span>
    <select aria-label="Referência de anexo legado" value={refId}
     disabled={busy||blocked} onChange={e=>{setRefId(e.target.value);setFile(null);}}>
     <option value="">Escolha uma referência</option>
     {unresolved.map(r=><option key={r.id} value={r.id} disabled={!r.role}>
      {r.aba} · {r.rotulo||"Registro"} ({r.idOrigem}) · {r.campo}
     </option>)}
    </select></label>
   <label className="f9-field"><span>Selecionar o arquivo PDF correspondente</span>
    <input type="file" accept="application/pdf,.pdf"
     aria-label="PDF da referência selecionada" disabled={!refId||busy||blocked}
     onChange={(e:ChangeEvent<HTMLInputElement>)=>setFile(e.target.files?.[0]||null)}/>
   </label>
   <Button type="button" disabled={!refId||!file||busy||blocked}
    onClick={()=>void upload()}><UploadCloud size={16}/> Verificar e vincular PDF</Button>
  </div>
  <Button type="button" disabled={busy} onClick={()=>{
   setError(null);void load().catch(()=>setError("Não foi possível consultar o progresso."));
  }}><FileCheck2 size={16}/> Consultar progresso dos anexos</Button>
  {message&&<p className="f9-success" role="status">{message}</p>}
  {error&&<p className="f9-error" role="alert"><ShieldAlert size={16}/>{error}</p>}
  {items.length>0&&<div className="f9-list" aria-label="Documentos do lote">
   {items.map(r=><div key={r.id} className="f9-list-line">
    <div><strong>{r.aba}: {r.rotulo||"Registro"} ({r.idOrigem})</strong>
     <small>{r.campo} · {r.role||"Tipo não reconhecido"}</small></div>
    <Badge tone={r.verificado?"success":"warning"}>
     {r.verificado?"Conferido":"Pendente"}</Badge>
   </div>)}
  </div>}
 </Card>;
}
