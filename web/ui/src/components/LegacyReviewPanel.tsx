import {useRef,useState} from "react";
import {ShieldCheck} from "lucide-react";
import {Button} from "./UI";

// R159C / L4: conferência individual de um registro migrado (órgão, fornecedor, licitação, item).
// A conferência não altera dados: só libera o registro para os comandos normais, com o nome
// de quem conferiu, data e motivo. Mensagens funcionais, sem jargão técnico.
const DETAIL:Record<string,string>={
 orgao_nao_conferido:"Confira primeiro o órgão desta licitação (em Cadastros → Órgãos).",
 licitacao_nao_conferida:"Confira primeiro a licitação deste item.",
 duplicado_de_registro_ativo:"Já existe um cadastro ativo igual a este. Ele não será unido automaticamente; revise os dois antes de continuar.",
 resultado_historico_incompleto:"O resultado vindo do sistema anterior está incompleto (quantidade ou valor ganho). Este item precisa de correção.",
 nome_ausente:"O registro migrado está sem nome.",numero_ausente:"A licitação migrada está sem número.",
 numero_item_ausente:"O item migrado está sem número.",
 registro_ja_conferido_ou_inconsistente:"Este registro já foi conferido ou está marcado como inconsistente."};
export async function postLegacyReview(url:string,expectedVersion:number,motivo:string,intentId:string):
 Promise<{ok:true;replayed:boolean}|{ok:false;message:string}>{
 try{
  const res=await fetch(url,{method:"POST",credentials:"same-origin",cache:"no-store",
   headers:{"content-type":"application/json","accept":"application/json"},
   body:JSON.stringify({intentId,expectedVersion,motivo})});
  if(res.ok){const j=await res.json() as {replayed?:boolean};return {ok:true,replayed:!!j.replayed};}
  let code="",detail="";
  try{const j=await res.json() as {error?:string;detail?:string};code=j.error||"";detail=j.detail||"";}catch{/* sem JSON */}
  if(detail&&DETAIL[detail])return {ok:false,message:DETAIL[detail]};
  if(code==="version_conflict"||res.status===409)return {ok:false,message:"O registro foi atualizado. Feche a ficha, abra de novo e confira."};
  if(res.status===403)return {ok:false,message:"Você não tem permissão para conferir este registro."};
  return {ok:false,message:"Não foi possível concluir a conferência agora. Abra a ficha de novo antes de tentar."};
 }catch{return {ok:false,message:"Sem conexão com o servidor."};}
}
export default function LegacyReviewPanel({what,url,version,onDone,demo=false,fem=false}:{
 what:string;url:string;version:number;onDone:(message:string)=>void;demo?:boolean;fem?:boolean}){
 const m=fem?"migrada":"migrado",c=fem?"conferida":"conferido";
 const [open,setOpen]=useState(false),[reason,setReason]=useState(""),[busy,setBusy]=useState(false);
 const [error,setError]=useState<string|null>(null);const intent=useRef<string|null>(null);
 async function submit(){
  if(reason.trim().length<5){setError("Escreva como conferiu (mínimo de 5 caracteres).");return;}
  if(demo){onDone("Conferência simulada. Nada foi gravado.");return;}
  setBusy(true);setError(null);
  const id=intent.current||crypto.randomUUID();intent.current=id;
  const out=await postLegacyReview(url,version,reason.trim(),id);
  setBusy(false);
  if(out.ok){intent.current=null;onDone(out.replayed?"Este registro já havia sido conferido.":
   "Registro conferido. Agora ele pode ser editado e usado normalmente.");}
  else setError(out.message);
 }
 return <div className="legacy-review-panel">
  <p><ShieldCheck size={16} aria-hidden="true"/> <strong>{what} {m} do sistema anterior, ainda não {c}.</strong> Confira os
   dados com os documentos originais. A conferência não altera nada; ela libera o registro para edição e para os
   próximos passos, e fica registrada com seu nome e motivo.</p>
  {!open?<Button onClick={()=>setOpen(true)}>Conferir {what.toLowerCase()} {m}</Button>:
   <div className="legacy-review-form">
    <label><span>Como você conferiu? *</span>
     <textarea rows={2} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)} autoFocus/></label>
    {error&&<p role="alert" className="legacy-review-error">{error}</p>}
    <div className="legacy-review-actions">
     <Button variant="ghost" disabled={busy} onClick={()=>{setOpen(false);setError(null);}}>Cancelar</Button>
     <Button disabled={busy} onClick={()=>void submit()}>{busy?"Gravando…":"Confirmar conferência"}</Button></div>
   </div>}
 </div>;
}
