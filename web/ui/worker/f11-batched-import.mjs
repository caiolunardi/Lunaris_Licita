// F11B/M017 — migracao em lotes pequenos e retomaveis.
// Empresa inativa desde BEGIN ate RELEASE; não expor dominio parcial.
// Cada passo e cursor são gravados atomicamente em D1.batch.
import {authenticateAccess,SecurityError} from "../../src/r7/security.mjs";
import {assertSessionActive} from "../../src/r7/iam.mjs";
import {buildLegacyImportPlan} from "../../src/r7/legacy-import-plan.mjs";
import {checkBatchJob,batchStep,checkBatchPlan,F11_BATCH_SIZE} from "../../src/r7/legacy-import-chunks.mjs";
import {importRuntimeAllowed,verifyImport} from "./f11-legacy-import.mjs";
import {countUnverifiedLegacyAttachments} from "../../src/r7/legacy-import-release.mjs";
const PROD="https://licita.lunaris.dev.br";
const ROUTE=/^\/api\/v1\/companies\/([A-Za-z0-9_-]{1,128})\/legacy-import-batch\/(preview|begin|next|finish|release|progress)$/;
const HEAD={"cache-control":"private, no-store, max-age=0",
 "content-type":"application/json; charset=utf-8",
 "x-content-type-options":"nosniff","x-frame-options":"DENY",
 "referrer-policy":"no-referrer","vary":"cf-access-jwt-assertion"};
const answer=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:HEAD});
const FINGERPRINT=/^[0-9a-f]{64}$/;
const EMPTY_TABLES=Object.freeze([
 "orgaos","fornecedores","licitacoes","empenhos","compras",
 "envios","notas_fiscais","titulos_pagar","contas_receber","recebimentos",
 "recorrencias","cotacoes_precos","fluxo_receita_regras",
 "fluxo_receita_lancamentos","fluxo_receita_eventos","financeiro_anexos",
 "documentos","notificacoes_envios","notificacoes_preferencias",
 "notificacoes_destinatarios","lotes_migracao",
 "migracao_referencias","migracao_itens","legado_linhas","legado_anexos_pendentes"
]);
async function payload(request){
 const mime=request.headers.get("content-type")||"";
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(mime))throw Error("invalid_content_type");
 const declared=Number(request.headers.get("content-length")||0);
 if(!Number.isFinite(declared)||declared>1500000)throw Error("payload_too_large");
 const raw=await request.text();
 if(new TextEncoder().encode(raw).byteLength>1500000)throw Error("payload_too_large");
 let body;try{body=JSON.parse(raw);}catch{throw Error("invalid_json");}
 if(!body||typeof body!=="object"||Array.isArray(body))throw Error("invalid_json");
 return body;
}
const exact=(obj,keys)=>Object.keys(obj).sort().join("|")===keys.sort().join("|");
const validFingerprint=v=>typeof v==="string"&&FINGERPRINT.test(v);
async function operator(db,principal,company,email){
 if(principal.email?.toLowerCase()!==email)throw new SecurityError("forbidden",403);
 // requireCompanyRole() exclui corretamente empresas INATIVAS. Para retomar a
 // migracao, conferir o ADMIN com Access autenticado sem reativar a empresa.
 const admin=await db.prepare(
  "SELECT u.id AS user_id,e.ativo AS ativo FROM usuarios u "+
  "JOIN usuarios_empresas ue ON ue.usuario_id=u.id "+
  "JOIN empresas e ON e.id=ue.empresa_id "+
  "WHERE u.access_issuer=? AND u.access_subject=? "+
  "AND u.email_normalizado=? AND u.ativo=1 "+
  "AND ue.empresa_id=? AND ue.ativo=1 AND ue.papel='ADMIN' LIMIT 1")
 .bind(principal.issuer,principal.subject,email,company).first();
 if(!admin||![0,1].includes(admin.ativo))throw new SecurityError("forbidden",403);
 return admin;
}
async function jobFor(db,company){
 return db.prepare("SELECT id,empresa_id,fingerprint,estado,cursor,total_statements,"+
  "total_registros,resumo_json,versao_plano FROM f11_migracao_jobs WHERE empresa_id=?")
 .bind(company).first();
}
const safeJob=job=>job?{lotId:job.id,fingerprint:job.fingerprint,
 estado:job.estado,cursor:job.cursor,totalStatements:job.total_statements,
 totalRecords:job.total_registros,batchSize:F11_BATCH_SIZE,
 summary:JSON.parse(job.resumo_json)}:null;
async function destinationEmpty(db,company){
 const aliases=EMPTY_TABLES.map((t,i)=>"(SELECT COUNT(*) FROM "+t+
  " WHERE empresa_id=?) AS n"+i);
 aliases.push("(SELECT COUNT(*) FROM eventos_auditoria WHERE empresa_id=? "+
  "AND origem_dado='LEGADO') AS audit");
 aliases.push("(SELECT COUNT(*) FROM operacoes WHERE empresa_id=? "+
  "AND origem_dado='LEGADO') AS ops");
 const count=await db.prepare("SELECT "+aliases.join(",")).bind(
  ...Array(aliases.length).fill(company)).first();
 return !!count&&Object.values(count).every(v=>Number.isSafeInteger(Number(v))&&
  Number(v)===0);
}
async function checkedPlan(data,company,env){
 if(!validFingerprint(data?.fingerprint)||!data?.book||
  env.LICITA_PROD_F11_IMPORT_APPROVED_FINGERPRINT!==data.fingerprint||
  env.LICITA_PROD_F11_IMPORT_APPLY_ENABLED!=="legacy_import_once")
  throw Error("f11_not_approved");
 const plan=await buildLegacyImportPlan(data.book,{companyId:company});
 if(plan.fingerprint!==data.fingerprint)throw Error("f11_snapshot_changed");
 checkBatchPlan(plan);
 return plan;
}
export function batchRuntimeAllowed(request,env,company){
 return importRuntimeAllowed(request,env,company)&&
  env.LICITA_PROD_F11_BATCHED_ENABLED==="f11_batches_v1";
}
export function createF11BatchHandler({fetchKeys}={}){
 return async(request,env)=>{
  let url;try{url=new URL(request.url);}catch{return null}
  const match=ROUTE.exec(url.pathname);if(!match)return null;
  const [,company,action]=match;
  if(url.search||(action==="progress" ? request.method!=="GET":request.method!=="POST"))
   return answer({error:"method_not_allowed"},405);
  try{
   if(!batchRuntimeAllowed(request,env,company))
    return answer({error:"legacy_batch_disabled"},503);
   if(action!=="progress"&&request.headers.get("origin")!==PROD)
    return answer({error:"invalid_origin"},403);
   const principal=await authenticateAccess(request,env,fetchKeys||fetch);
   await assertSessionActive(env.DB,principal);
   const admin=await operator(env.DB,principal,company,env.LICITA_SINGLE_OPERATOR_EMAIL);
   const db=env.DB;
   let job=await jobFor(db,company);
   if(action==="progress")return answer({job:safeJob(job)});
   const data=await payload(request);
   if(action==="preview"){
    if(!exact(data,["book"]))return answer({error:"invalid_fields"},400);
    const plan=await buildLegacyImportPlan(data.book,{companyId:company});
    return answer({fingerprint:plan.fingerprint,lotId:plan.lotId,summary:plan.summary});
   }
   if(action==="begin"){
    if(!exact(data,["book","confirm","fingerprint"]))
     return answer({error:"invalid_fields"},400);
    const plan=await checkedPlan(data,company,env);
    if(data.confirm!=="IMPORTAR "+plan.summary.records+" REGISTROS")
     return answer({error:"legacy_confirmation_mismatch"},409);
    if(job){
     if(job.fingerprint!==plan.fingerprint)return answer({error:"snapshot_conflict"},409);
     return answer({job:safeJob(job),resumed:true});
    }
    if(admin.ativo!==1)return answer({error:"company_already_inactive"},409);
    if(env.LICITA_PROD_EMAIL_CRON_ENABLED!==undefined)
     return answer({error:"email_must_be_paused"},409);
    if(!await destinationEmpty(db,company))
     return answer({error:"destination_must_be_empty"},409);
    const statements=[
     db.prepare("INSERT INTO f11_migracao_jobs(id,empresa_id,fingerprint,estado,"+
      "cursor,total_statements,total_registros,resumo_json,versao_plano) "+
      "VALUES(?,?,?,'EM_ANDAMENTO',0,?,?,?,'f11-legacy-v2-tenant-ids')")
      .bind(plan.lotId,company,plan.fingerprint,plan.statements.length,
       plan.summary.records,JSON.stringify(plan.summary)),
     db.prepare("UPDATE empresas SET ativo=0 WHERE id=? AND ativo=1").bind(company)
    ];
    try{
     const result=await db.batch(statements);
     if(!result.every(r=>r?.success===true&&r.meta?.changes===1))
      return answer({error:"begin_needs_reconciliation"},503);
    }catch{return answer({error:"begin_status_uncertain_check_progress"},503);}
    job=await jobFor(db,company);
    return answer({job:safeJob(job),started:true},201);
   }
   if(!job)return answer({error:"job_not_started"},409);
   if(action==="next"){
    if(!exact(data,["book","fingerprint","expectedCursor"]))
     return answer({error:"invalid_fields"},400);
    if(admin.ativo!==0||job.estado!=="EM_ANDAMENTO"||
     data.expectedCursor!==job.cursor)
     return answer({error:"checkpoint_changed",job:safeJob(job)},409);
    const plan=await checkedPlan(data,company,env);
    checkBatchJob(job,plan);
    const step=batchStep(plan,job.cursor);
    if(step.complete)return answer({job:safeJob(job),complete:true});
    const steps=[
     db.prepare("INSERT INTO f11_migracao_passos "+
      "(id,empresa_id,job_id,numero,inicio,fim) VALUES(?,?,?,?,?,?)")
      .bind(job.id+":"+step.start,company,job.id,step.number,step.start,step.end),
     ...step.statements.map(s=>db.prepare(s.sql).bind(...s.args)),
     db.prepare("UPDATE f11_migracao_jobs SET cursor=?,atualizado_em="+
      "strftime('%Y-%m-%dT%H:%M:%fZ','now') "+
      "WHERE id=? AND empresa_id=? AND estado='EM_ANDAMENTO' AND cursor=?")
      .bind(step.end,job.id,company,step.start)
    ];
    try{
     const result=await db.batch(steps);
     if(result.length!==steps.length||result.some(r=>r?.success!==true||
      r?.meta?.changes!==1))
      return answer({error:"step_committed_but_unverified_check_progress"},503);
    }catch{return answer({error:"step_status_uncertain_check_progress"},503);}
    job=await jobFor(db,company);
    return answer({job:safeJob(job),advanced:step.end-step.start});
   }
   if(action==="finish"){
    if(!exact(data,["book","fingerprint"]))
     return answer({error:"invalid_fields"},400);
    if(admin.ativo!==0)return answer({error:"company_lock_required"},409);
    const plan=await checkedPlan(data,company,env);checkBatchJob(job,plan);
    if(job.estado==="CONFERENCIA"||job.estado==="LIBERADO")
     return answer({job:safeJob(job),alreadyChecked:true});
    if(job.cursor!==job.total_statements)
     return answer({error:"batch_incomplete",job:safeJob(job)},409);
    if(!await verifyImport(db,company,plan))
     return answer({error:"reconciliation_failed_company_stays_locked"},409);
    const done=await db.prepare("UPDATE f11_migracao_jobs "+
     "SET estado='CONFERENCIA',atualizado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') "+
     "WHERE id=? AND empresa_id=? AND cursor=total_statements "+
     "AND estado='EM_ANDAMENTO'").bind(job.id,company).run();
    if(done?.meta?.changes!==1)
     return answer({error:"finish_status_uncertain_check_progress"},503);
    job=await jobFor(db,company);
    return answer({job:safeJob(job),reconciled:true,
     released:false,attachmentsPending:plan.summary.attachmentsPending});
   }
   if(action==="release"){
    if(!exact(data,["fingerprint","confirm"]))
     return answer({error:"invalid_fields"},400);
    if(!validFingerprint(data.fingerprint)||data.fingerprint!==job.fingerprint||
     data.confirm!=="LIBERAR "+job.total_registros+" REGISTROS")
     return answer({error:"release_confirmation_mismatch"},409);
    // R156: o RELEASE tambem exige que o fingerprint aprovado (flag temporaria) seja o do job.
    if(job.estado!=="CONFERENCIA"||admin.ativo!==0||
     env.LICITA_PROD_F11_RELEASE_ENABLED!=="f11_release_once"||
     !validFingerprint(env.LICITA_PROD_F11_IMPORT_APPROVED_FINGERPRINT)||
     env.LICITA_PROD_F11_IMPORT_APPROVED_FINGERPRINT!==job.fingerprint)
     return answer({error:"release_not_authorized"},503);
    const summary=JSON.parse(job.resumo_json);
    if(summary.financial?.paymentsReview>0)
     return answer({error:"financial_review_pending"},409);
    const remaining=await countUnverifiedLegacyAttachments(db,company,job.id);
    if(remaining!==0)
     return answer({error:"attachments_not_reconciled",remaining},409);
    if(!await verifyImport(db,company,{lotId:job.id,summary}))
     return answer({error:"reconciliation_failed_company_stays_locked"},409);
    try{
     const result=await db.batch([
      db.prepare("UPDATE f11_migracao_jobs SET estado='LIBERADO',"+
       "atualizado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') "+
       "WHERE id=? AND empresa_id=? AND estado='CONFERENCIA'").bind(job.id,company),
      db.prepare("UPDATE lotes_migracao SET estado='APROVADO',conferencia='VALIDADO' "+
       "WHERE id=? AND empresa_id=? AND estado='CONFERENCIA'").bind(job.id,company),
      db.prepare("UPDATE empresas SET ativo=1 WHERE id=? AND ativo=0").bind(company)
     ]);
     if(result.some(r=>r?.success!==true||r.meta?.changes!==1))
      return answer({error:"release_commit_uncertain_check_progress"},503);
    }catch{return answer({error:"release_status_uncertain_check_progress"},503);}
    job=await jobFor(db,company);
    return answer({job:safeJob(job),released:true});
   }
   return answer({error:"invalid_action"},400);
  }catch(e){
   if(e instanceof SecurityError)return answer({error:e.status===401?
    "session_required":"access_denied"},e.status);
   const reason=String(e?.message||"");
   if(reason.startsWith("f11_")||reason.startsWith("legacy_"))
    return answer({error:reason.slice(0,100)},409);
   if(["payload_too_large","invalid_json","invalid_content_type"].includes(reason))
    return answer({error:reason},reason==="payload_too_large"?413:400);
   return answer({error:"batch_unavailable"},503);
  }
 };
}
