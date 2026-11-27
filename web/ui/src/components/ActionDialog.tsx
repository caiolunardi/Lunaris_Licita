import {useEffect,useRef,type ReactNode} from "react";
import {X} from "lucide-react";

// R159C: janela de ação sempre visível junto ao comando (não renderizada no fim da página).
// Foco inicial no primeiro campo, Tab preso dentro da janela, Esc fecha (exceto gravando)
// e o foco volta ao botão que abriu a ação.
export default function ActionDialog({title,eyebrow,onClose,busy=false,children}:{
 title:string;eyebrow?:string;onClose:()=>void;busy?:boolean;children:ReactNode}){
 const box=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const opener=document.activeElement as HTMLElement|null;
  const first=box.current?.querySelector<HTMLElement>("input,select,textarea,button:not(.action-dialog-close)");
  (first||box.current)?.focus();
  const overflow=document.body.style.overflow;document.body.style.overflow="hidden";
  return ()=>{document.body.style.overflow=overflow;opener?.focus?.();};
 },[]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.key==="Escape"&&!busy){e.preventDefault();onClose();return;}
   if(e.key!=="Tab"||!box.current)return;
   const items=[...box.current.querySelectorAll<HTMLElement>(
    "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])")];
   if(!items.length)return;
   const firstItem=items[0],last=items[items.length-1];
   if(e.shiftKey&&document.activeElement===firstItem){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();firstItem.focus();}
  };
  window.addEventListener("keydown",key);
  return ()=>window.removeEventListener("keydown",key);
 },[busy,onClose]);
 return <div className="action-dialog-backdrop" role="presentation" onClick={()=>{if(!busy)onClose();}}>
  <div ref={box} className="action-dialog" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
   onClick={e=>e.stopPropagation()}>
   <div className="action-dialog-head">
    <div>{eyebrow&&<small>{eyebrow}</small>}<h2>{title}</h2></div>
    <button type="button" className="action-dialog-close" aria-label="Fechar" disabled={busy} onClick={onClose}>
     <X size={18}/></button>
   </div>
   <div className="action-dialog-body">{children}</div>
  </div>
 </div>;
}
