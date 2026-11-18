import {useState,type ChangeEvent} from "react";
import {Database,FileCheck2,ShieldAlert,UploadCloud} from "lucide-react";
import {Badge,Button,Card,Notice,SectionHeading} from "../components/UI";
import type {ToolsProps} from "./types";

type Problem={tab:string;line:number;code:string};
type Summary={tabs:number;fields:number;records:number;attachmentsPending:number;
 sourceCounts:Record<string,number>;domain:Record<string,number>;
 financial:{titles:number;paymentsRecognized:number;paymentsReview:number};
 issues:Problem[];warnings:Problem[];blocked:boolean;sendEmail:false;
 migrationExecuted:false};
type Preview={fingerprint:string;lotId:string;summary:Summary};
type ApplyResponse={imported?:boolean;fingerprint?:string;error?:string};
type ImportError={error?:string;detail?:string};

const SOURCE_MAX_BYTES=1_500_000;
export default function LegacyMigrationPanel({identity}:Pick<ToolsProps,"identity">){
 const admin=identity.stage==="verified"&&identity.source==="server"&&
  !!identity.active?.permissions.canApprove;
 const company=identity.active?.id||"";
 const isProd=window.location.origin==="https://licita.lunaris.dev.br";
 const [book,setBook]=useState<unknown>(null),[fileLabel,setFileLabel]=useState("");
 const [preview,setPreview]=useState<Preview|null>(null);
 const [confirm,setConfirm]=useState(""),[busy,setBusy]=useState(false);
 const [error,setError]=useState<string|null>(null),[done,setDone]=useState(false);
 const root="/api/v1/companies/"+encodeURIComponent(company)+"/legacy-import";
 async function readFile(e:ChangeEvent<HTMLInputElement>){
  setBook(null);setPreview(null);setConfirm("");setError(null);setDone(false);
  const file=e.target.files?.[0];if(!file)return;
  if(file.size>SOURCE_MAX_BYTES||file.size<20){setError("Arquivo JSON fora do limite permitido.");return;}
  try{
   const data=JSON.parse(await file.text()) as unknown;
   if(!data||typeof data!=="object"||Array.isArray(data))
    throw Error("Formato incorreto");
   setBook(data);setFileLabel(file.name);
  }catch{setError("Selecione o arquivo snapshot/rows.json extraído do pacote privado.");}
  finally{e.target.value="";}
 }
 async function post<T>(path:string,data:unknown):Promise<T>{
  const response=await fetch(root+"/"+path,{method:"POST",cache:"no-store",
   credentials:"same-origin",headers:{"content-type":"application/json",
    "accept":"application/json"},body:JSON.stringify(data)});
  const result=await response.json() as T&ImportError;
  if(!response.ok)throw Error(response.status===503?
   "Importador ainda desabilitado no servidor. Nenhum dado foi gravado.":
   response.status===409?"Conferência pendente ou snapshot já importado; nada foi repetido.":
   "Prévia/importação recusada: "+(result?.error||"erro de validação"));
  return result;
 }
 async function requestPreview(){
  if(!book||!admin||busy)return;setBusy(true);setError(null);setDone(false);
  try{
   const result=await post<Preview>("preview",{book});
   if(typeof result.fingerprint!=="string"||result.fingerprint.length!==64||
    !result.summary||typeof result.summary.records!=="number")
    throw Error("O Worker não confirmou a conferência.");
   setPreview(result);setConfirm("");
  }catch(e){setError(e instanceof Error?e.message:"Prévia indisponível.");setPreview(null);}
  finally{setBusy(false);}
 }
 async function apply(){
  if(!book||!preview||!admin||busy||preview.summary.blocked||
    confirm!=="IMPORTAR "+preview.summary.records+" REGISTROS")return;
  setBusy(true);setError(null);
  try{
   const result=await post<ApplyResponse>("apply",{book,
    fingerprint:preview.fingerprint,confirm});
   if(result.imported!==true||result.fingerprint!==preview.fingerprint)
    throw Error("Importação não confirmada; consulte a conferência.");
   setDone(true);setBook(null);setConfirm("");
  }catch(e){setError(e instanceof Error?e.message:"Importação não confirmada.");}
  finally{setBusy(false);}
 }
 if(!isProd)return null;
 return <Card className="f9-card">
  <SectionHeading eyebrow="F11 · Legado" title="Migração das planilhas para o D1">
   <Badge tone={done?"success":"warning"}>{done?"Importação confirmada":"Aguardando aprovação"}</Badge>
  </SectionHeading>
  <Notice title="Dados sensíveis e migração controlada">
   Use somente o arquivo <strong>snapshot/rows.json</strong> do pacote privado.
   Ele é lido no navegador e enviado ao Worker autenticado para conferência.
   O botão de importar só funcionará depois dos testes, backup e autorização
   temporária no Cloudflare. Não coloque este JSON no GitHub.
  </Notice>
  {!admin?<p className="f9-muted">Somente o administrador autenticado da empresa pode
    conferir e iniciar uma migração.</p>:<>
   <label className="f9-field">
    <span><UploadCloud size={16} aria-hidden="true"/> Selecionar snapshot privado (.json)</span>
    <input aria-label="Selecionar snapshot privado JSON" type="file"
      accept=".json,application/json" disabled={busy||done} onChange={e=>void readFile(e)}/>
   </label>
   {fileLabel&&<p className="f9-muted">Arquivo selecionado: {fileLabel}</p>}
   <Button type="button" disabled={!book||busy||done} onClick={()=>void requestPreview()}>
    <FileCheck2 size={16} aria-hidden="true"/> Conferir sem gravar dados
   </Button>
   {preview&&<section aria-label="Resultado da conferência" className="f9-preview">
    <p><strong>Abas:</strong> {preview.summary.tabs} ·
     <strong> Campos:</strong> {preview.summary.fields} ·
     <strong> Registros:</strong> {preview.summary.records}</p>
    <p><strong>Contas a pagar:</strong> {preview.summary.financial.titles} ·
     <strong> Pagamentos completos:</strong> {preview.summary.financial.paymentsRecognized} ·
     <strong> Pagamentos para revisão:</strong> {preview.summary.financial.paymentsReview} ·
     <strong> Anexos pendentes:</strong> {preview.summary.attachmentsPending}</p>
    <p><strong>Identificador SHA-256:</strong> <code>{preview.fingerprint}</code></p>
    <p className="f9-muted">O histórico de notificações não é reenviado;
     nenhum pagamento é executado. Registros financeiros importados começam
     pendentes de conferência.</p>
    {preview.summary.warnings.length>0&&<div role="status"><strong>
      {preview.summary.warnings.length} pendência(s) de revisão:</strong>
      <ul>{preview.summary.warnings.slice(0,20).map((x,i)=>
       <li key={i}>{x.tab}, linha {x.line}: {x.code}</li>)}</ul>
    </div>}
    {preview.summary.issues.length>0&&<div role="alert"><strong>
      {preview.summary.issues.length} inconsistência(s) bloqueante(s):</strong>
      <ul>{preview.summary.issues.slice(0,20).map((x,i)=>
       <li key={i}>{x.tab}, linha {x.line}: {x.code}</li>)}</ul>
    </div>}
    {!preview.summary.blocked&&!done&&<div className="f9-fields">
      <p>Somente após backup e liberação do servidor, digite
       <strong> IMPORTAR {preview.summary.records} REGISTROS</strong> para confirmar.</p>
      <label className="f9-field"><span>Confirmação de importação</span>
        <input aria-label="Confirmação de importação" autoComplete="off"
          value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
      <Button type="button" disabled={busy||confirm!=="IMPORTAR "+
        preview.summary.records+" REGISTROS"} onClick={()=>void apply()}>
        <Database size={16} aria-hidden="true"/> Importar na empresa autenticada
      </Button>
    </div>}
   </section>}
   {error&&<p className="f9-error" role="alert"><ShieldAlert size={16}/>{error}</p>}
   {done&&<p className="f9-success" role="status">
    Importação confirmada pelo banco. Confira saldos, anexos e histórico
    antes de desativar a planilha original.</p>}
  </>}
 </Card>;
}
