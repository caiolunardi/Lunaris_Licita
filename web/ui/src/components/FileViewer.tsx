import {useEffect,useRef} from "react";
import {Download,X} from "lucide-react";
import {Button} from "./UI";

// Visualização dentro do app, sem baixar: os bytes já foram conferidos (SHA-256) por quem
// abriu o visualizador; aqui só viram um Blob local exibido numa janela com rolagem.
// Nada é enviado a terceiros e a URL temporária é revogada ao fechar.
export const VIEWABLE=new Set(["application/pdf","image/png","image/jpeg","text/plain"]);
export type ViewerFile={name:string;mime:string;bytes:ArrayBuffer};
export function viewerUrl(file:ViewerFile){
 return URL.createObjectURL(new Blob([file.bytes],{type:file.mime}));
}
export default function FileViewer({file,url,onClose,onDownload}:{
 file:ViewerFile;url:string;onClose:()=>void;onDownload:()=>void}){
 const closeRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  closeRef.current?.focus();
  const key=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};
  window.addEventListener("keydown",key);
  const overflow=document.body.style.overflow;document.body.style.overflow="hidden";
  return ()=>{window.removeEventListener("keydown",key);document.body.style.overflow=overflow;};
 },[onClose]);
 const image=file.mime.startsWith("image/");
 return <div className="file-viewer-backdrop" role="presentation" onClick={onClose}>
  <div className="file-viewer" role="dialog" aria-modal="true" aria-label={"Visualizar "+file.name}
   onClick={e=>e.stopPropagation()}>
   <div className="file-viewer-head">
    <strong title={file.name}>{file.name}</strong>
    <div className="file-viewer-actions">
     <Button type="button" variant="ghost" onClick={onDownload}><Download size={15}/> Baixar</Button>
     <button ref={closeRef} type="button" className="file-viewer-close" aria-label="Fechar visualização"
      onClick={onClose}><X size={18}/></button>
    </div>
   </div>
   <div className="file-viewer-body">
    {image?<img src={url} alt={file.name}/>:
     <iframe title={"Conteúdo de "+file.name} src={url}/>}
   </div>
  </div>
 </div>;
}
