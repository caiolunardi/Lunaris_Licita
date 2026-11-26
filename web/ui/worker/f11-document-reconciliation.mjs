// F11D: canal excepcional de documentos, somente para job F11B em CONFERENCIA.
// A empresa permanece INATIVA. F1-F9 e F8 normal continuam fail-closed.
// Sem fetch de URLs legadas, sem exclusao de bytes externos e sem ativacao automatica.
import {authenticateAccess,SecurityError} from "../../src/r7/security.mjs";
import {assertSessionActive} from "../../src/r7/iam.mjs";
import {DomainError,identifier,hashIntent,requireBatch} from "../../src/r7/domain.mjs";
import {batchRuntimeAllowed} from "./f11-batched-import.mjs";
import {countUnverifiedLegacyAttachments} from "../../src/r7/legacy-import-release.mjs";
import {driveFileRuntime,driveConnectionMode,sha256} from "./f8-drive-service.mjs";
import {driveUpload,driveDownload} from "./f8-drive-service.mjs";
import {findF11DriveCopy} from "./f11-drive-recovery.mjs";
import {finalizeF11DriveAttachment} from "./f11-document-commit.mjs";

const PROD="https://licita.lunaris.dev.br";
// R156: content/<ref> = leitura (somente GET) dos bytes do PDF migrado direto do armazenamento de destino
// (Drive da empresa, conexao oficial do Worker), para verificacao INDEPENDENTE pre-RELEASE.
const ROUTE=/^\/api\/v1\/companies\/([A-Za-z0-9_-]{1,128})\/legacy-attachments\/(list|upload|progress|recover|content\/([A-Za-z0-9_-]{1,128}))$/;
const H={"cache-control":"private, no-store, max-age=0",
 "content-type":"application/json; charset=utf-8","vary":"cf-access-jwt-assertion",
 "x-content-type-options":"nosniff","x-frame-options":"DENY",
 "referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; frame-ancestors 'none'"};
const respond=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:H});
const LIMIT=8*1024*1024;
const HEX=/^[a-f0-9]{64}$/;
const OWNERS=Object.freeze({
 "Boletos:Arquivo":{table:"titulos_pagar",column:"titulo_pagar_id",role:"BOLETO",kind:"BOLETO"},
 "Boletos:ComprovantePagamentoURL":{table:"titulos_pagar",column:"titulo_pagar_id",
  role:"COMPROVANTE_PAGAMENTO",kind:"COMPROVANTE_PAGAMENTO"},
 "Licitacoes:ArquivoPropostaURL":{table:"licitacoes",column:"licitacao_id",
  role:"PROPOSTA",kind:"PROPOSTA"}
});
export function f11AttachmentSpec(tab,field){return OWNERS[tab+":"+field]||null;}
// R155: F11D pode usar a conexao Drive ja autorizada da empresa (drive.file) SEM ativar o fluxo
// documental F8 geral (LICITA_PROD_F8_DRIVE_ENABLED), por flag exclusiva lida somente aqui.
// Continua exigindo a conexao PROD (F1/F7 prod, client/secret/chave de selagem), sem R2/F8 legado.
export const F11D_DRIVE_SCOPE="f11d_drive_only";
export function f11DriveRuntimeAllowed(request,env){
 if(driveFileRuntime(request,env)==="prod_drive")return true;
 return env?.LICITA_PROD_F11_DRIVE_SCOPE===F11D_DRIVE_SCOPE&&
  env.LICITA_PROD_F8_DRIVE_ENABLED===undefined&&env.LICITA_PROD_F8_ENABLED===undefined&&
  env.F8_RUNTIME_ENABLED===undefined&&env.R2===undefined&&
  driveConnectionMode(request,env)==="prod";
}
function header(request){
 const h=request.headers;
 const ref=identifier(h.get("x-f11-reference-id"));
 const intent=identifier(h.get("x-doc-intent"));
 const name=h.get("x-doc-name")||"";
 const hash=h.get("x-content-sha256")||"";
 const declared=h.get("content-length"),clientSize=h.get("x-doc-size");
 // Browser nao define Content-Length explicitamente; o tamanho do Blob pode
 // vir em x-doc-size. Ambos sao INCONFIAVEIS e serao conferidos pelo stream.
 if(declared!==null&&clientSize!==null&&declared!==clientSize)
  throw new DomainError("f11_invalid_pdf",400);
 const raw=declared??clientSize??"",size=Number(raw);
 if(h.get("content-type")!=="application/pdf"||
  !/^[1-9][0-9]{0,7}$/.test(raw)||!Number.isSafeInteger(size)||size>LIMIT||
  !HEX.test(hash)||!name||name.length>255||name!==name.trim()||
  name.includes("/")||name.includes("\\")||!request.body)
  throw new DomainError("f11_invalid_pdf",400);
 return {ref,intent,name,size,hash};
}
// NUNCA usar arrayBuffer() sem limite sobre corpo arbitrario. O Content-Length
// e x-doc-size servem apenas como teto declarado; o Worker mede todos os bytes.
async function readBoundedPdf(request,expectedSize,digest){
 const reader=request.clone().body?.getReader?.();
 if(!reader)throw new DomainError("f11_invalid_pdf",400);
 const parts=[];let total=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   if(!(value instanceof Uint8Array)||value.byteLength>LIMIT-total)
    throw new DomainError("f11_pdf_too_large",413);
   total+=value.byteLength;parts.push(value);
  }
 }catch(e){
  // request.clone() cria duas ramificacoes (tee). Aguardar somente
  // reader.cancel() pode travar indefinidamente enquanto a original
  // continuar aberta. Como o PDF foi rejeitado, cancelar AS DUAS.
  await Promise.allSettled([reader.cancel(),request.body.cancel()]);
  if(e instanceof DomainError)throw e;
  throw new DomainError("f11_pdf_unreadable",409);
 }finally{reader.releaseLock();}
 if(total!==expectedSize||total<5)
  throw new DomainError("f11_pdf_integrity_mismatch",409);
 const bytes=new Uint8Array(total);let index=0;
 for(const part of parts){bytes.set(part,index);index+=part.byteLength;}
 if(String.fromCharCode(...bytes.subarray(0,5))!=="%PDF-"||
    await sha256(bytes)!==digest)
  throw new DomainError("f11_pdf_integrity_mismatch",409);
 return total;
}
async function admin(db,principal,company,env){
 if(!env.LICITA_SINGLE_OPERATOR_EMAIL||
  principal.email?.toLowerCase()!==env.LICITA_SINGLE_OPERATOR_EMAIL)
  throw new SecurityError("forbidden",403);
 const row=await db.prepare("SELECT u.id AS actor,e.ativo "+
  "FROM usuarios u JOIN usuarios_empresas ue ON ue.usuario_id=u.id "+
  "JOIN empresas e ON e.id=ue.empresa_id "+
  "WHERE u.access_issuer=? AND u.access_subject=? AND "+
  "u.email_normalizado=? AND u.ativo=1 AND ue.empresa_id=? "+
  "AND ue.ativo=1 AND ue.papel='ADMIN' LIMIT 1")
  .bind(principal.issuer,principal.subject,env.LICITA_SINGLE_OPERATOR_EMAIL,company).first();
 if(!row||row.ativo!==0)throw new SecurityError("forbidden",403);
 return row.actor;
}
async function jobInConference(db,company){
 const job=await db.prepare("SELECT id,estado,cursor,total_statements,resumo_json "+
  "FROM f11_migracao_jobs WHERE empresa_id=?").bind(company).first();
 if(!job||job.estado!=="CONFERENCIA"||job.cursor!==job.total_statements)
  throw new DomainError("f11_conference_required",409);
 return job;
}
async function allRefs(db,company,job){
 const res=await db.prepare("SELECT a.id,a.aba,a.campo,a.id_origem,a.estado,"+
  "a.documento_versao_id,m.id_destino,"+
  "COALESCE(NULLIF(t.descricao_boleto,''),NULLIF(t.beneficiario,''),"+
  "NULLIF(t.fornecedor_nome_original,''),NULLIF(l.numero,''),a.id_origem) AS rotulo "+
  "FROM legado_anexos_pendentes a "+
  "JOIN migracao_referencias m ON m.empresa_id=a.empresa_id "+
  "AND m.lote_id=a.lote_id AND m.tipo_origem=a.aba "+
  "AND m.id_origem_estavel=a.id_origem "+
  "LEFT JOIN titulos_pagar t ON t.empresa_id=a.empresa_id AND t.id=m.id_destino "+
  "AND a.aba='Boletos' "+
  "LEFT JOIN licitacoes l ON l.empresa_id=a.empresa_id AND l.id=m.id_destino "+
  "AND a.aba='Licitacoes' "+
  "WHERE a.empresa_id=? AND a.lote_id=? ORDER BY a.aba,a.id_origem,a.campo LIMIT 751")
 .bind(company,job.id).all();
 const refs=res?.results;
 if(!Array.isArray(refs)||refs.length>750)
  throw new DomainError("f11_attachment_list_unavailable",503);
 return refs.map(r=>{
  const spec=f11AttachmentSpec(r.aba,r.campo);
  return {...r,kind:spec?.kind||null,role:spec?.role||null};
 });
}
async function progress(db,company,job){
 const refs=await allRefs(db,company,job);
 const remaining=await countUnverifiedLegacyAttachments(db,company,job.id);
 const pending=await db.prepare("SELECT id,estado FROM operacoes "+
  "WHERE empresa_id=? AND tipo='F11_RECONCILIAR_DOCUMENTO' AND estado='PENDENTE' "+
  "ORDER BY criado_em LIMIT 50").bind(company).all();
 return {lotId:job.id,total:refs.length,remaining,verified:refs.length-remaining,
  pendingIntents:(pending?.results||[]).map(r=>r.id)};
}
async function attached(db,company,job,ref,intent){
 return db.prepare("SELECT a.documento_versao_id FROM legado_anexos_pendentes a "+
  "JOIN documento_versoes v ON v.id=a.documento_versao_id AND v.empresa_id=a.empresa_id "+
  "WHERE a.empresa_id=? AND a.lote_id=? AND a.id=? "+
  "AND a.estado='VERIFICADO' AND v.estado_integridade='VERIFICADO' "+
  "AND v.operacao_id=?").bind(company,job.id,ref,intent).first();
}
async function verifiedContent(db,company,job,ref){
 return db.prepare("SELECT a.id,v.id AS versao_id,v.sha256,v.tamanho_bytes,l.drive_file_id "+
  "FROM legado_anexos_pendentes a "+
  "JOIN documento_versoes v ON v.id=a.documento_versao_id AND v.empresa_id=a.empresa_id "+
  "JOIN documento_localizacoes l ON l.versao_id=v.id AND l.empresa_id=v.empresa_id "+
  "WHERE a.empresa_id=? AND a.lote_id=? AND a.id=? AND a.estado='VERIFICADO' "+
  "AND v.estado_integridade='VERIFICADO' AND l.provedor='DRIVE' AND l.status='VERIFICADO' "+
  "AND l.hash_verificado=v.sha256 AND l.tamanho_verificado=v.tamanho_bytes "+
  "ORDER BY l.id LIMIT 1").bind(company,job.id,ref).first();
}
export function createF11AttachmentHandler({fetchKeys,uploadToDrive=driveUpload,
 findUploadedDriveFile=findF11DriveCopy,downloadFromDrive=driveDownload}={}){
 return async function(request,env){
  let url;try{url=new URL(request.url);}catch{return null;}
  const match=ROUTE.exec(url.pathname);if(!match)return null;
  const [,company,route,contentRef]=match;
  const action=contentRef?"content":route;
  const method=["upload","recover"].includes(action)?"POST":"GET";
  if(request.method!==method||url.search||url.hash)
   return respond({error:"method_not_allowed"},405);
  try{
   if(!batchRuntimeAllowed(request,env,company)||
    env.LICITA_PROD_F11_ATTACHMENT_RECONCILE_ENABLED!=="f11_documents_once"||
    !f11DriveRuntimeAllowed(request,env))
    throw new DomainError("f11_attachment_disabled",503);
   if(url.origin!==PROD||env.APP_ORIGIN!==PROD||
    (method==="POST"&&request.headers.get("origin")!==PROD))
    throw new SecurityError("invalid_origin",403);
   requireBatch(env.DB);
   const principal=await authenticateAccess(request,env,fetchKeys||fetch);
   await assertSessionActive(env.DB,principal);
   const actor=await admin(env.DB,principal,company,env);
   const job=await jobInConference(env.DB,company);
   if(action==="list"){
    const refs=await allRefs(env.DB,company,job);
    return respond({lotId:job.id,items:refs.map(r=>({id:r.id,aba:r.aba,campo:r.campo,
     idOrigem:r.id_origem,rotulo:String(r.rotulo||r.id_origem).slice(0,100),estado:r.estado,role:r.role,
     verificado:r.estado==="VERIFICADO"}))});
   }
   if(action==="progress")return respond(await progress(env.DB,company,job));
   if(action==="content"){
    // Somente leitura: nenhuma escrita em D1/Drive. Os bytes vem do Drive (conexao oficial da empresa);
    // driveDownload limita o stream ao tamanho registrado e recusa SHA/tamanho divergentes (409).
    const row=await verifiedContent(env.DB,company,job,identifier(contentRef));
    if(!row||!row.drive_file_id)throw new DomainError("f11_attachment_not_verified",404);
    let bytes;
    try{bytes=await downloadFromDrive(env.DB,env,company,row.drive_file_id,row.tamanho_bytes,row.sha256);}
    catch(e){if(e instanceof DomainError&&e.code==="drive_integrity_conflict")throw e;
     throw new DomainError("f11_attachment_content_unavailable",503);}
    return new Response(bytes,{status:200,headers:{...H,"content-type":"application/octet-stream",
     "content-length":String(bytes.byteLength),"content-disposition":"attachment; filename=\"f11-documento.pdf\"",
     "x-f11-reference-id":row.id}});
   }
   const db=env.DB;
   if(action==="recover"){
    const contentType=request.headers.get("content-type")||"";
    if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(contentType))
     throw new DomainError("f11_recovery_invalid_request",415);
    const raw=await request.text();
    if(new TextEncoder().encode(raw).byteLength>1024)
     throw new DomainError("f11_recovery_invalid_request",413);
    let body;try{body=JSON.parse(raw);}catch{
     throw new DomainError("f11_recovery_invalid_request",400);
    }
    if(!body||typeof body!=="object"||Array.isArray(body)||
     Object.keys(body).length!==1||!Object.hasOwn(body,"intentId"))
     throw new DomainError("f11_recovery_invalid_request",400);
    const intentId=identifier(body.intentId);
    const op=await db.prepare("SELECT tipo,hash_pedido,estado,ator_id,plano_json,criado_em "+
     "FROM operacoes WHERE empresa_id=? AND id=?").bind(company,intentId).first();
    if(!op||op.tipo!=="F11_RECONCILIAR_DOCUMENTO"||op.ator_id!==actor)
     throw new DomainError("f11_recovery_intent_not_found",404);
    if(op.estado==="CONCLUIDA"){
     const p=JSON.parse(op.plano_json||"null");
     if(p?.schema==="f11d-v1"&&p.lotId===job.id&&
      await attached(db,company,job,p.referenceId,intentId))
      return respond({referenceId:p.referenceId,intentId,verified:true,replayed:true});
     throw new DomainError("f11_recovery_inconsistent",409);
    }
    if(op.estado!=="PENDENTE")throw new DomainError("f11_recovery_inconsistent",409);
    // Aguarda a janela de assentamento da requisicao original, para nao
    // concorrer com um envio externo ainda em andamento.
    const reservedAt=Date.parse(op.criado_em||"");
    if(!Number.isFinite(reservedAt)||Date.now()-reservedAt<5*60*1000)
     throw new DomainError("f11_recovery_settlement_pending",409);
    let plan;try{plan=JSON.parse(op.plano_json);}catch{
     throw new DomainError("f11_recovery_plan_missing",409);
    }
    if(!plan||plan.schema!=="f11d-v1"||plan.lotId!==job.id||
     !plan.referenceId||!plan.sourceTab||!plan.sourceField)
     throw new DomainError("f11_recovery_plan_missing",409);
    const ref=await db.prepare("SELECT a.id,a.aba,a.campo,a.id_origem,a.estado,"+
     "a.documento_versao_id,m.id_destino FROM legado_anexos_pendentes a "+
     "JOIN migracao_referencias m ON m.empresa_id=a.empresa_id "+
     "AND m.lote_id=a.lote_id AND m.tipo_origem=a.aba "+
     "AND m.id_origem_estavel=a.id_origem "+
     "WHERE a.empresa_id=? AND a.lote_id=? AND a.id=?")
     .bind(company,job.id,plan.referenceId).first();
    const spec=ref&&f11AttachmentSpec(ref.aba,ref.campo);
    if(!ref||!spec||ref.estado!=="PENDENTE"||
     ref.documento_versao_id!==null||
     ref.aba!==plan.sourceTab||ref.campo!==plan.sourceField||
     ref.id_origem!==plan.sourceId||ref.id_destino!==plan.ownerId||
     spec.role!==plan.role||spec.kind!==plan.kind||spec.column!==plan.ownerColumn)
     throw new DomainError("f11_recovery_reference_changed",409);
    const expected=await hashIntent("F11_RECONCILIAR_DOCUMENTO",[
     job.id,ref.id,ref.aba,ref.campo,ref.id_destino,
     spec.role,plan.name,plan.sha256,plan.size]);
    if(expected!==op.hash_pedido)throw new DomainError("f11_recovery_plan_mismatch",409);
    const owner=await db.prepare("SELECT id FROM "+spec.table+
     " WHERE empresa_id=? AND id=?").bind(company,plan.ownerId).first();
    if(!owner)throw new DomainError("f11_recovery_owner_missing",409);
    const duplicate=await db.prepare("SELECT id FROM documento_vinculos "+
     "WHERE empresa_id=? AND "+spec.column+"=? AND papel=? AND ativo=1 LIMIT 1")
     .bind(company,plan.ownerId,spec.role).first();
    if(duplicate)throw new DomainError("f11_recovery_owner_conflict",409);
    const driveId=await findUploadedDriveFile(db,env,company,plan);
    if(await admin(db,principal,company,env)!==actor||
     (await jobInConference(db,company)).id!==job.id)
     throw new DomainError("f11_recovery_context_changed",409);
    const completed=await finalizeF11DriveAttachment(db,company,job.id,actor,
     intentId,op.hash_pedido,plan,driveId,spec);
    return respond({...completed,recovered:true});
   }
   const m=header(request);
   const row=await db.prepare("SELECT a.id,a.aba,a.campo,a.id_origem,a.estado,"+
    "a.documento_versao_id,m.id_destino FROM legado_anexos_pendentes a "+
    "JOIN migracao_referencias m ON m.empresa_id=a.empresa_id "+
    "AND m.lote_id=a.lote_id AND m.tipo_origem=a.aba AND m.id_origem_estavel=a.id_origem "+
    "WHERE a.empresa_id=? AND a.lote_id=? AND a.id=?")
    .bind(company,job.id,m.ref).first();
   if(!row)throw new DomainError("f11_reference_not_found",404);
   const spec=f11AttachmentSpec(row.aba,row.campo);
   if(!spec)throw new DomainError("f11_reference_type_denied",409);
   identifier(row.id_destino);
   const fingerprint=await hashIntent("F11_RECONCILIAR_DOCUMENTO",[
    job.id,row.id,row.aba,row.campo,row.id_destino,spec.role,m.name,m.hash,m.size]);
   const old=await db.prepare("SELECT tipo,hash_pedido,estado FROM operacoes "+
    "WHERE empresa_id=? AND id=?").bind(company,m.intent).first();
   if(old){
    if(old.tipo==="F11_RECONCILIAR_DOCUMENTO"&&old.hash_pedido===fingerprint&&
     old.estado==="CONCLUIDA"&&await attached(db,company,job,m.ref,m.intent))
     return respond({replayed:true,verified:true,referenceId:m.ref,intentId:m.intent});
    throw new DomainError("f11_intent_requires_review",409);
   }
   if(row.estado!=="PENDENTE"||row.documento_versao_id!==null)
    throw new DomainError("f11_reference_already_resolved",409);
   const owner=await db.prepare("SELECT id FROM "+spec.table+
    " WHERE empresa_id=? AND id=?").bind(company,row.id_destino).first();
   if(!owner)throw new DomainError("f11_owner_missing",409);
   const duplicate=await db.prepare("SELECT id FROM documento_vinculos WHERE empresa_id=? "+
    "AND "+spec.column+"=? AND papel=? AND ativo=1 LIMIT 1")
    .bind(company,row.id_destino,spec.role).first();
   if(duplicate)throw new DomainError("f11_owner_role_conflict",409);
   // Contagem real limitada de bytes e digest antes de criar reserva ou
   // usar Drive. Nunca carregar corpo ilimitado em arrayBuffer().
   await readBoundedPdf(request,m.size,m.hash);
   // Serializar apenas uma operacao pendente por empresa.
   // Esta checagem reduz conflitos; ainda falta UNIQUE parcial no D1 (gate de concorrencia).
   const other=await db.prepare("SELECT id FROM operacoes WHERE empresa_id=? "+
    "AND tipo='F11_RECONCILIAR_DOCUMENTO' AND estado='PENDENTE' LIMIT 1")
    .bind(company).first();
   if(other)throw new DomainError("f11_pending_intent_requires_recovery",409);
   const doc=crypto.randomUUID(),version=crypto.randomUUID(),link=crypto.randomUUID(),
    location=crypto.randomUUID();
   const plan={schema:"f11d-v1",lotId:job.id,referenceId:row.id,
    sourceTab:row.aba,sourceField:row.campo,sourceId:row.id_origem,
    ownerId:row.id_destino,ownerColumn:spec.column,role:spec.role,kind:spec.kind,
    name:m.name,size:m.size,sha256:m.hash,documentId:doc,versionId:version,
    linkId:link,locationId:location};
   // Plano imutavel da reserva contem IDs da copia, para buscar no Drive
   // depois de falha. Nunca inclui localizador_original nem refresh token.
   const reserved=await db.prepare("INSERT INTO operacoes "+
    "(id,empresa_id,tipo,hash_pedido,ator_id,estado,plano_json,criado_em,"+
    "origem_dado,conferencia) "+
    "VALUES(?,?,'F11_RECONCILIAR_DOCUMENTO',?,?,'PENDENTE',?,"+
    "strftime('%Y-%m-%dT%H:%M:%fZ','now'),'NATIVO','VALIDADO')")
    .bind(m.intent,company,fingerprint,actor,JSON.stringify(plan)).run();
   if(reserved?.meta?.changes!==1)
    throw new DomainError("f11_intent_requires_review",409);
   // driveUpload faz refresh OAuth da empresa e releitura SHA/tamanho
   // do arquivo gravado na pasta F8, nao apenas do metadata do Google.
   let driveId;
   try{driveId=await uploadToDrive(db,env,company,request,m.name,
     "application/pdf",m.size,doc,version,m.hash);}
   catch{throw new DomainError("f11_upload_uncertain_check_progress",409);}
   const freshActor=await admin(db,principal,company,env);
   const freshJob=await jobInConference(db,company);
   if(freshActor!==actor||freshJob.id!==job.id)
    throw new DomainError("f11_upload_uncertain_check_progress",409);
   const result=await finalizeF11DriveAttachment(db,company,job.id,actor,
    m.intent,fingerprint,plan,driveId,spec);
   return respond({...result,replayed:false},201);
  }catch(e){
   if(e instanceof SecurityError)return respond({error:"access_denied"},e.status===401?401:403);
   if(e instanceof DomainError)return respond({error:e.code},
    e.status>=400&&e.status<=503?e.status:400);
   return respond({error:"f11_attachment_unavailable"},503);
  }
 };
}
