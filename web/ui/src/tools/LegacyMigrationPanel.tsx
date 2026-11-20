import {useState,type ChangeEvent} from "react";
import {Database,FileCheck2,ShieldAlert,UploadCloud} from "lucide-react";
import {Badge,Button,Card,Notice,SectionHeading} from "../components/UI";
import type {ToolsProps} from "./types";
import F11AttachmentPanel from "./F11AttachmentPanel";

type Problem={tab:string;line:number;code:string};
type Summary={tabs:number;fields:number;records:number;attachmentsPending:number;
 sourceCounts:Record<string,number>;domain:Record<string,number>;
 financial:{titles:number;paymentsRecognized:number;paymentsReview:number};
 issues:Problem[];warnings:Problem[];blocked:boolean;sendEmail:false;
 migrationExecuted:false};
type Preview={fingerprint:string;lotId:string;summary:Summary};
type Job={lotId:string;fingerprint:string;estado:"EM_ANDAMENTO"|"CONFERENCIA"|"LIBERADO";
 cursor:number;totalStatements:number;totalRecords:number;batchSize:number;summary:Summary};
type JobResponse={job:Job|null;started?:boolean;resumed?:boolean;advanced?:number;
 complete?:boolean;reconciled?:boolean;released?:boolean;attachmentsPending?:number};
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
 const [job,setJob]=useState<Job|null>(null);
 const root="/api/v1/companies/"+encodeURIComponent(company)+"/legacy-import-batch";
 async function readFile(e:ChangeEvent<HTMLInputElement>){
  setBook(null);setPreview(null);setConfirm("");setError(null);setDone(false);
  setJob(null);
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
   "Operação indisponível ou sem autorização do servidor; consulte o progresso antes de repetir.":
   response.status===409?"Conflito/checkpoint de migração: "+(result?.error||"consulte o progresso"):
   "Migração recusada: "+(result?.error||"erro de validação"));
  return result;
 }
 async function readProgress(){
  if(!admin||busy)return;setError(null);setBusy(true);
  try{
   const r=await fetch(root+"/progress",{credentials:"same-origin",cache:"no-store",
    headers:{accept:"application/json"}});
   const data=await r.json() as JobResponse&ImportError;
   if(!r.ok)throw Error("Progresso indisponível: "+(data.error||r.status));
   setJob(data.job);
   if(data.job?.estado==="CONFERENCIA")setDone(true);
  }catch(e){setError(e instanceof Error?e.message:"Não foi possível consultar o progresso.");}
  finally{setBusy(false);}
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
  setBusy(true);setError(null);setDone(false);
  try{
   // BEGIN pode devolver job existente do mesmo fingerprint, sem duplicar nada.
   const first=await post<JobResponse>("begin",{book,
    fingerprint:preview.fingerprint,confirm});
   const initialJob=first.job;
   if(!initialJob||initialJob.fingerprint!==preview.fingerprint||
    !Number.isSafeInteger(initialJob.totalStatements)||initialJob.totalStatements<1)
    throw Error("O Worker não confirmou a identidade do lote.");
   // Depois da validacao, current nunca pode ser null. O estado local recebe
   // somente checkpoints retornados pelo D1, nao valores calculados no browser.
   let current:Job=initialJob;
   setJob(current);
   if(current.estado==="LIBERADO"){setDone(true);return;}
   while(current.estado==="EM_ANDAMENTO"&&current.cursor<current.totalStatements){
    const response:JobResponse=await post<JobResponse>("next",{
     book,fingerprint:preview.fingerprint,expectedCursor:current.cursor});
    const confirmed=response.job;
    if(!confirmed||confirmed.cursor<=current.cursor||
     confirmed.cursor>confirmed.totalStatements||
     confirmed.fingerprint!==preview.fingerprint)
     throw Error("Checkpoint não avançou. Consulte o progresso antes de retomar.");
    current=confirmed;
    setJob(current);
   }
   if(current.estado==="EM_ANDAMENTO"){
    const response:JobResponse=await post<JobResponse>("finish",{
     book,fingerprint:preview.fingerprint});
    const confirmed=response.job;
    if(!confirmed||confirmed.estado!=="CONFERENCIA"||
     confirmed.fingerprint!==preview.fingerprint)
     throw Error("Conferência final não confirmada. Consulte o progresso.");
    current=confirmed;
    setJob(current);
   }
   setDone(current.estado==="CONFERENCIA"||current.estado==="LIBERADO");
   setConfirm("");
  }catch(e){
   // A resposta de rede pode se perder DEPOIS de o batch gravar. Nunca
   // repetir à força: a próxima consulta de progresso revela o cursor D1.
   setError((e instanceof Error?e.message:"Importação interrompida.")+
    " Os passos já confirmados foram preservados. Consulte o progresso e "+
    "retome com o MESMO arquivo e fingerprint.");
  }finally{setBusy(false);}
 }
 if(!isProd)return null;
 return <Card className="f9-card">
  <SectionHeading eyebrow="F11 · Legado" title="Migração das planilhas para o D1">
   <Badge tone="warning">{done?"Aguardando liberação":"Aguardando aprovação"}</Badge>
  </SectionHeading>
  <Notice title="Dados sensíveis e migração controlada">
   Use somente o arquivo <strong>snapshot/rows.json</strong> do pacote privado.
   A F11B processa grupos de até 16 operações; cada grupo confirma seu checkpoint
   no D1. A empresa ficará temporariamente bloqueada até a conferência final
   dos dados e anexos. Se a conexão cair, selecione novamente o mesmo arquivo
   e retome pelo checkpoint. É necessário backup e autorização Cloudflare.
   Não coloque o JSON no GitHub.
  </Notice>
  {!admin?<p className="f9-muted">Somente o administrador autenticado da empresa pode
    conferir e iniciar uma migração.</p>:<>
   <label className="f9-field">
    <span><UploadCloud size={16} aria-hidden="true"/> Selecionar snapshot privado (.json)</span>
    <input aria-label="Selecionar snapshot privado JSON" type="file"
      accept=".json,application/json" disabled={busy||done} onChange={e=>void readFile(e)}/>
   </label>
   {fileLabel&&<p className="f9-muted">Arquivo selecionado: {fileLabel}</p>}
   <Button type="button" disabled={busy} onClick={()=>void readProgress()}>
    <FileCheck2 size={16} aria-hidden="true"/> Consultar progresso / retomada
   </Button>
   {job&&<div role="status" className="f9-preview">
    <p><strong>Lote:</strong> {job.lotId}</p>
    <p><strong>Estado:</strong> {job.estado==="EM_ANDAMENTO"?"Importando, empresa bloqueada":
     job.estado==="CONFERENCIA"?"Conferência, empresa bloqueada":"Liberado"}</p>
    <p><strong>Operações confirmadas:</strong> {job.cursor} de {job.totalStatements}</p>
    <progress max={job.totalStatements} value={job.cursor}
     aria-label="Progresso da migração">{job.cursor} de {job.totalStatements}</progress>
   </div>}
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
        <Database size={16} aria-hidden="true"/> Iniciar ou retomar lotes na empresa
      </Button>
    </div>}
   </section>}
   {error&&<p className="f9-error" role="alert"><ShieldAlert size={16}/>{error}</p>}
   {job?.estado==="CONFERENCIA"&&<F11AttachmentPanel company={company} active={admin}/>}
   {done&&<p className="f9-success" role="status">
    Passos importados e conferidos no D1. A empresa permanece bloqueada até a
    reconciliação dos anexos e eventual revisão financeira, seguida de liberação
    administrativa separada. Não desative a planilha original.</p>}
  </>}
 </Card>;
}
