import {safeFilename,shaHex} from "../documents/types";

export const DRIVE_RECONNECT_MESSAGE="A autorização do Google Drive expirou. Um administrador precisa reconectar o Drive em Configurações → Google Drive (mesma conta); depois os arquivos voltam a abrir.";
// Lê um arquivo da empresa pelo próprio Licita e só entrega os bytes que conferem com o SHA-256
// do cabeçalho e com o do histórico. Usado para visualizar e para baixar, em qualquer tela.
export async function readVerified(url:string,expected:string|null|undefined):Promise<ArrayBuffer>{
 const res=await fetch(url,{cache:"no-store",credentials:"same-origin"});
 if(!res.ok){let code="";try{code=String((await res.json() as {error?:unknown}).error||"");}catch{/* sem JSON */}
  if(code==="drive_reconnect_required")throw Error(DRIVE_RECONNECT_MESSAGE);
  throw Object.assign(new Error("document_unavailable"),{status:res.status});}
 const bytes=await res.arrayBuffer(),remote=res.headers.get("x-content-sha256"),actual=await shaHex(bytes);
 if(!remote||actual!==remote||actual!==expected)
  throw Error("Os bytes não conferem com o histórico; arquivo bloqueado.");
 return bytes;
}
export function saveFile(name:string,mime:string,bytes:ArrayBuffer){
 const url=URL.createObjectURL(new Blob([bytes],{type:mime})),link=document.createElement("a");
 link.href=url;link.download=safeFilename(name);
 document.body.appendChild(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),0);
}
