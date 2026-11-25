// F11E — sequencia COMPLETA de promocao pelos mecanismos oficiais F11B/F11D:
// PROGRESS -> PREVIEW/BEGIN -> NEXT* -> FINISH -> conferencia dos dados ->
// anexos F11D (upload, replay, recover) -> conferencia documental -> RELEASE -> pos-RELEASE.
// O estado do SERVIDOR e a fonte da verdade: toda retomada rele PROGRESS e nunca
// reenvia cegamente. Usada pelo ensaio local (Miniflare) e pelo cliente remoto.
import {createHash} from "node:crypto";
import {previewAndBegin,runNext,finish,releaseConfirmation} from "./protocol.mjs";

const sha=b=>createHash("sha256").update(b).digest("hex");
export const SETTLEMENT_MS=5*60*1000;
export const refKey=(aba,idOrigem,campo)=>aba+"|"+idOrigem+"|"+campo;
// Intencao deterministica: repetir o mesmo envio (resposta perdida) vira replay idempotente.
export function intentFor(pkgFingerprint,refId,digest){
 return "f11e-"+sha(["f11e-intent-v1",pkgFingerprint,refId,digest].join("|")).slice(0,56);
}
const UNCERTAIN=/_check_progress$|^f11_attachment_unavailable$/;

export async function runFullSequence(api,{pkg,book,documentos=new Map(),releaseConfirm=null,
 waitSettlement,faults={},approve,stopAfterData=false,log=()=>{}}){
 const fp=pkg.importacao.fingerprint,n=pkg.importacao.registros;
 const etapas=[];
 const etapa=(id,nome,ok,detalhe={})=>{etapas.push({id,nome,status:ok?"PASS":"FAIL",detalhe});log(id,{ok,...detalhe});return ok;};
 const parar=(estado,motivo)=>({estado,motivo,etapas});

 // S1 — PROGRESS: trava de producao, sessao e estado inicial.
 const p=await api.progress();
 if(p.status===503&&p.data.error==="f11_production_release_locked")
  return parar("ABORTADO_TRAVA_F11","Worker responde 503 f11_production_release_locked");
 if(p.status>=300&&p.status<400)return parar("ABORTADO_SESSAO_ACCESS","redirecionamento Access "+p.status);
 if(p.status!==200)return parar("ABORTADO_PROGRESS","PROGRESS "+p.status+" "+(p.data.error||""));
 etapa("S1","PROGRESS inicial",true,{job:p.data.job?{estado:p.data.job.estado,cursor:p.data.job.cursor}:null});

 // S2-S4 — dados (retomaveis pelo checkpoint do servidor).
 let job=p.data.job;
 if(!job||job.estado==="EM_ANDAMENTO"){
  const b=await previewAndBegin(api,{book,fingerprint:fp,approve,log});
  etapa("S2","PREVIEW/BEGIN ou retomada do mesmo fingerprint",true,{retomada:b.resumed,cursor:b.job.cursor,
   estado:b.job.estado,total:b.job.totalStatements,registros:b.job.totalRecords});
  // R155: statements/registros do job criado pelo servidor = pacote, ANTES de qualquer NEXT.
  if(!etapa("S2b","Job do servidor = pacote (statements e registros) antes do NEXT",
   b.job.totalStatements===pkg.importacao.statements&&b.job.totalRecords===n&&b.job.fingerprint===fp,
   {total:b.job.totalStatements,registros:b.job.totalRecords,esperado:{statements:pkg.importacao.statements,registros:n}}))
   return parar("ABORTADO_JOB_DIVERGENTE","job do servidor diverge do pacote");
  const run=await runNext(api,{book,fingerprint:fp,job:b.job,faults:faults.next||new Map(),log});
  etapa("S3","NEXT ate o fim pelo checkpoint",run.job.cursor===run.job.totalStatements,
   {chamadas:run.nextOk,retomadas:run.retries,cursor:run.job.cursor,total:run.job.totalStatements});
  job=run.job;
 }else{
  if(job.fingerprint&&job.fingerprint!==fp)return parar("ABORTADO_FINGERPRINT","job existente de outro snapshot");
  etapa("S2","Job existente retomado",true,{estado:job.estado,cursor:job.cursor});
 }
 if(job.estado!=="LIBERADO"){
  const f=await finish(api,{book,fingerprint:fp});
  etapa("S4","FINISH (verifyImport) idempotente",true,{reconciled:!!f.reconciled,alreadyChecked:!!f.alreadyChecked});
 }
 const q=(await api.progress()).data.job;
 if(q.estado==="LIBERADO"){
  etapa("S9","Lote ja LIBERADO anteriormente (retomada apos RELEASE)",true,{estado:q.estado});
  return {estado:"LIBERADO",motivo:null,etapas};
 }
 const dadosOk=q.estado==="CONFERENCIA"&&q.cursor===q.totalStatements&&
  q.totalStatements===pkg.importacao.statements&&q.totalRecords===n;
 if(!etapa("S5","Conferencia dos dados: CONFERENCIA, cursor=total e contagens do pacote",dadosOk,
  {estado:q.estado,cursor:q.cursor,total:q.totalStatements,registros:q.totalRecords,
   esperado:{statements:pkg.importacao.statements,registros:n}}))
  return parar("ABORTADO_CONFERENCIA_DADOS","contagens divergentes do pacote");
 // R155: gate entre dados (Fase E) e documentos (Fase F).
 if(stopAfterData)return parar("DADOS_CONFERIDOS","parada solicitada apos a conferencia dos dados (antes dos anexos)");

 // S6 — anexos F11D.
 const recoverPending=async(intentId)=>{
  let r=await api.recover(intentId);
  if(r.status===409&&r.data.error==="f11_recovery_settlement_pending"){
   if(typeof waitSettlement!=="function")return {ok:false,error:"f11_recovery_settlement_pending"};
   r=await waitSettlement(()=>api.recover(intentId,{}),intentId);
  }
  return {ok:(r.status===200||r.status===201)&&r.data.verified===true,status:r.status,
   error:r.data.error,recovered:!!r.data.recovered,replayed:!!r.data.replayed};
 };
 const ap0=await api.attachmentProgress();
 if(ap0.status!==200)return parar("ABORTADO_ANEXOS","progress F11D "+ap0.status+" "+(ap0.data.error||""));
 const recuperadas=[];
 for(const intentId of ap0.data.pendingIntents||[]){
  const r=await recoverPending(intentId);recuperadas.push({intentId,...r});
  if(!r.ok)return parar("PAUSADO_INTENCAO_PENDENTE","intencao F11D pendente sem recuperacao: "+(r.error||r.status));
 }
 const list=await api.attachments();
 if(list.status!==200)return parar("ABORTADO_ANEXOS","list F11D "+list.status);
 const items=list.data.items||[];
 etapa("S6a","Lista F11D = referencias do pacote",items.length===pkg.importacao.anexos,
  {itens:items.length,esperado:pkg.importacao.anexos,intencoesRecuperadas:recuperadas.length});
 const envios=[],semArquivo=[];
 for(const it of items){
  if(it.verificado){envios.push({ref:it.id,resultado:"JA_VERIFICADO"});continue;}
  const doc=documentos.get(refKey(it.aba,it.idOrigem,it.campo));
  if(!doc){semArquivo.push({aba:it.aba,campo:it.campo,idOrigem:it.idOrigem});continue;}
  const bytes=doc.bytes;
  if(!(bytes instanceof Uint8Array)||bytes.byteLength<5||bytes.byteLength>8*1024*1024||
   Buffer.from(bytes.subarray(0,5)).toString("latin1")!=="%PDF-"||sha(bytes)!==doc.sha256)
   return parar("ABORTADO_ARQUIVO_LOCAL","arquivo local nao confere com o manifesto: "+it.aba+"/"+it.campo);
  const intent=intentFor(pkg.pacoteFingerprint,it.id,doc.sha256);
  const fault=faults.upload?.get(it.id);if(fault)faults.upload.delete(it.id);
  let r=await api.upload({ref:it.id,intent,name:doc.name,bytes,sha256:doc.sha256,fault});
  let via="upload";
  if(r.status===409&&r.data.error==="f11_pending_intent_requires_recovery"){
   const pend=(await api.attachmentProgress()).data.pendingIntents||[];
   for(const i of pend){const x=await recoverPending(i);if(!x.ok)return parar("PAUSADO_INTENCAO_PENDENTE",x.error||String(x.status));}
   r=await api.upload({ref:it.id,intent,name:doc.name,bytes,sha256:doc.sha256});via="upload-apos-recover";
  }
  if(r.status===409&&UNCERTAIN.test(r.data.error||"")||r.status===503&&UNCERTAIN.test(r.data.error||"")){
   const pend=(await api.attachmentProgress()).data.pendingIntents||[];
   if(pend.includes(intent)){
    const x=await recoverPending(intent);
    if(!x.ok)return parar("PAUSADO_INTENCAO_PENDENTE","recover "+(x.error||x.status));
    r={status:200,data:{verified:true,recovered:true}};via="recover";
   }else{
    // Sem intencao pendente: ou nada foi reservado (reenviar) ou ja concluiu (replay).
    r=await api.upload({ref:it.id,intent,name:doc.name,bytes,sha256:doc.sha256});via="reenvio";
   }
  }
  const ok=(r.status===201||r.status===200)&&r.data.verified===true;
  envios.push({ref:it.id,resultado:ok?"VERIFICADO":"FALHOU",via,status:r.status,error:r.data.error||null,
   replay:!!r.data.replayed});
  if(!ok)return parar("ABORTADO_ANEXOS","upload "+it.aba+"/"+it.campo+" "+r.status+" "+(r.data.error||""));
 }
 etapa("S6b","Envio F11D dos PDFs disponiveis (SHA-256 remedido pelo Worker)",true,
  {enviados:envios.filter(e=>e.resultado==="VERIFICADO").length,
   jaVerificados:envios.filter(e=>e.resultado==="JA_VERIFICADO").length,
   viaRecover:envios.filter(e=>e.via==="recover").length,replays:envios.filter(e=>e.replay).length,
   semArquivo:semArquivo.length});
 const ap=await api.attachmentProgress();
 const docsOk=ap.status===200&&ap.data.remaining===0&&ap.data.verified===ap.data.total&&
  ap.data.total===pkg.importacao.anexos&&(ap.data.pendingIntents||[]).length===0;
 etapa("S7","Conferencia documental: 0 pendentes, 0 intencoes abertas",docsOk,
  {total:ap.data.total,verificados:ap.data.verified,restantes:ap.data.remaining,
   intencoes:(ap.data.pendingIntents||[]).length});
 if(!docsOk)return {...parar(semArquivo.length?"BLOQUEADA_POR_FONTE":"ABORTADO_CONFERENCIA_DOCUMENTAL",
  semArquivo.length+" PDF(s) sem arquivo real"),semArquivo};

 // S8 — RELEASE: somente com confirmacao explicita propria.
 if(releaseConfirm!==releaseConfirmation(n))
  return parar("AGUARDANDO_CONFIRMACAO_RELEASE","RELEASE exige confirmacao explicita '"+releaseConfirmation(n)+"'");
 let rel=await api.release(fp,releaseConfirm,faults.release);
 if(rel.status===503&&/_check_progress$/.test(rel.data.error||"")){
  const after=(await api.progress()).data.job;
  etapa("S8r","RELEASE incerto: estado relido pelo PROGRESS",true,{estado:after?.estado});
  rel={status:after?.estado==="LIBERADO"?200:rel.status,data:{released:after?.estado==="LIBERADO",error:rel.data.error}};
 }
 if(!etapa("S8","RELEASE",rel.status===200&&rel.data.released===true,{status:rel.status,error:rel.data.error||null}))
  return parar("ABORTADO_RELEASE",rel.data.error||String(rel.status));
 const fin=(await api.progress()).data.job;
 etapa("S9","Pos-RELEASE: job LIBERADO",fin?.estado==="LIBERADO",{estado:fin?.estado});
 return {estado:fin?.estado==="LIBERADO"?"LIBERADO":"ABORTADO_POS_RELEASE",motivo:null,etapas};
}
