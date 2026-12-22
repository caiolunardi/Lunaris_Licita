// R164B.2 isolated local service; commercial R162 creation remains separate.
import {SecurityError} from "../../src/r7/security.mjs";
import {requireEntityPermission,requireDocumentPermission,assertEntityNotBlocked} from "../../src/r7/iam.mjs";
import {hashIntent} from "../../src/r7/domain.mjs";
import {parsePncpId,previewPncp,previewCatalog} from "../../src/extension/pncp.mjs";
import {identityKey} from "../../src/pncp/endpoints.mjs";
import {prepareSelectedDocuments,readSelectedPdf,attachmentMime} from "../../src/extension/document-preflight.mjs";
import {getConnection,accessToken,googleGet,driveUpload,driveDownload,driveAccountIdentity,driveGenerateId} from "./f8-drive-service.mjs";
import {buildDriveAttachment,buildDriveVersion} from "./f8-drive-documents.mjs";
const bad=(code="document_import_unavailable",status=409)=>new SecurityError(code,status);
const now=()=>crypto.randomUUID();
const principal=a=>({issuer:a.issuer,subject:a.subject});
const key=(id)=>identityKey(parsePncpId(id));
async function owner(db,a,pncpId){
 const p=parsePncpId(pncpId),canonical=p.cnpj+"-1-"+String(p.sequencial).padStart(6,"0")+"/"+p.ano;
 const r=await db.prepare("SELECT DISTINCT licitacao_id FROM licitacao_referencias_externas WHERE empresa_id=? AND provedor='PNCP' AND referencia_externa IN (?,?,?) AND licitacao_id IS NOT NULL LIMIT 2").bind(a.companyId,key(pncpId),p.numeroControlePncp,canonical).all();
 if(r.results.length!==1)throw bad("document_owner_unavailable",404);
 const lid=r.results[0].licitacao_id;
 for(const action of ["READ","WRITE"])await requireEntityPermission(db,principal(a),a.companyId,"LICITACAO",lid,action);
 return lid;
}
export async function canImportDocuments(db,a,id){
 if(!["ADMIN","OPERADOR"].includes(a.role))return false;
 try{await owner(db,a,id);return !!(await getConnection(db,a.companyId))?.pasta_id;}catch{return false;}
}
const folderFields="id,name,mimeType,trashed,parents,capabilities(canAddChildren),appProperties";
const fileFields="id,name,mimeType,size,trashed,parents,appProperties";
const validId=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{5,200}$/.test(id);
async function checkedConnection(db,env,company,fetcher,expected){
 const fresh=await accessToken(db,env,company,fetcher);
 if(fresh.connection.versao!==expected.versao||fresh.connection.pasta_id!==expected.pasta_id||fresh.connection.drive_user_permission_id!==expected.drive_user_permission_id||await driveAccountIdentity(fresh.token,fetcher)!==expected.drive_user_permission_id)throw bad("drive_connection_conflict");
 return fresh;
}
async function exactMeta(token,id,fields,fetcher){
 try{return await(await googleGet(token,id,fields,fetcher)).json();}
 catch(e){if(e.status===404)return null;throw e;}
}
async function destination(db,env,a,lid,fetcher,authorize){
 const company=a.companyId,connection=await getConnection(db,company);
 if(!connection?.pasta_id)throw bad("drive_folder_required",503);
 const base={root:connection.pasta_id,account:connection.drive_user_permission_id,connectionVersion:connection.versao,licitacaoId:lid};
 const props={licita_company:company,licita_licitacao:lid};
 const get=()=>db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id=? AND licitacao_id=? AND root_id=? AND account_id=?").bind(company,lid,base.root,base.account).first();
 let row=await get(),createdReservation=false;
 const fresh=await checkedConnection(db,env,company,fetcher,connection);
 if(!row){
  const id=await driveGenerateId(fresh.token,fetcher);
  await authorize();
  const reserved=await db.prepare("INSERT INTO pncp_document_folders(empresa_id,licitacao_id,root_id,account_id,connection_version,folder_id,estado) SELECT ?,?,?,?,?,?,'RESERVADA' WHERE EXISTS(SELECT 1 FROM f8_drive_conexoes WHERE empresa_id=? AND pasta_id=? AND drive_user_permission_id=? AND versao=?) ON CONFLICT DO NOTHING RETURNING folder_id").bind(company,lid,base.root,base.account,base.connectionVersion,id,company,base.root,base.account,base.connectionVersion).first();
  createdReservation=reserved?.folder_id===id;
  row=await get();
  if(!row)throw bad("drive_folder_creation_uncertain");
 }
 if(!validId(row.folder_id)||row.connection_version>base.connectionVersion)throw bad("drive_folder_reconciliation_required");
 let folder=createdReservation?null:await exactMeta(fresh.token,row.folder_id,folderFields,fetcher);
 if(!folder){
  // 404 is NOT proof of absence. Only a retry with the same reserved ID is
  // permitted, and only for a reservation never positively verified.
  if(row.estado!=="RESERVADA")throw bad("drive_folder_reconciliation_required");
  await authorize();await checkedConnection(db,env,company,fetcher,connection);
  const response=await fetcher("https://www.googleapis.com/drive/v3/files?fields="+encodeURIComponent(folderFields)+"&supportsAllDrives=true",{method:"POST",redirect:"manual",headers:{authorization:"Bearer "+fresh.token,"content-type":"application/json"},body:JSON.stringify({id:row.folder_id,name:"Licitacao "+lid,mimeType:"application/vnd.google-apps.folder",parents:[base.root],appProperties:props})});
  if(response.redirected||(!response.ok&&response.status!==409))throw bad("drive_folder_creation_uncertain");
  if(response.ok&&(await response.json())?.id!==row.folder_id)throw bad("drive_folder_creation_uncertain");
  folder=await exactMeta(fresh.token,row.folder_id,folderFields,fetcher);
 }
 if(!validParent(folder,row.folder_id,base.root,props,"application/vnd.google-apps.folder")||folder.capabilities?.canAddChildren!==true)throw bad("drive_folder_reconciliation_required");
 await authorize();
 const updated=await db.prepare("UPDATE pncp_document_folders SET estado='VERIFICADA',connection_version=? WHERE empresa_id=? AND licitacao_id=? AND root_id=? AND account_id=? AND folder_id=? AND connection_version<=? AND EXISTS(SELECT 1 FROM f8_drive_conexoes c WHERE c.empresa_id=? AND c.pasta_id=? AND c.versao=? AND c.drive_user_permission_id=?) RETURNING folder_id").bind(base.connectionVersion,company,lid,base.root,base.account,row.folder_id,base.connectionVersion,company,base.root,base.connectionVersion,base.account).first();
 if(updated?.folder_id!==row.folder_id)throw bad("drive_folder_reconciliation_required");
 return {...base,folderId:row.folder_id};
}
async function documentRights(db,a,doc,version){
 for(const action of ["READ","WRITE"]){
  await requireDocumentPermission(db,principal(a),a.companyId,doc,action);
  await requireEntityPermission(db,principal(a),a.companyId,"DOCUMENTO_VERSAO",version,action);
 }
}
// The private page creates the correlation ID before dispatch. Older laboratory
// clients may still import without one, but cannot query an uncorrelated result.
const validAttempt=id=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
function validateSelection(input,requireAttempt){
 const fields=input&&Object.keys(input).sort().join(",");
 const tracked=fields==="attemptId,pncpId,sequencial"&&validAttempt(input.attemptId);
 if((!tracked&&(requireAttempt||fields!=="pncpId,sequencial"))||!Number.isSafeInteger(input.sequencial)||input.sequencial<1)
  throw bad("invalid_document_selection",400);
}
function receipt(db,a,input,job){
 return db.prepare("INSERT INTO pncp_document_attempts(empresa_id,usuario_id,tentativa_id,job_id) VALUES(?,?,?,?)")
  .bind(a.companyId,a.userId,input.attemptId,job);
}
async function recordExisting(db,a,input,job){
 if(input.attemptId){
  try{await receipt(db,a,input,job).run();}
  catch{throw bad("document_reconciliation_required");}
 }
}

// No PNCP/Drive I/O, automatic recovery or fallback to the last successful version.
export async function documentAttemptStatus(db,input,{authorize}){
 validateSelection(input,true);
 const a=await authorize(),company=a.companyId,lid=await owner(db,a,input.pncpId);
 const job=await db.prepare(`SELECT j.estado,j.documento_id,j.versao_id,j.previous_version_id
  FROM pncp_document_attempts t JOIN pncp_document_jobs j ON j.id=t.job_id AND j.empresa_id=t.empresa_id
  WHERE t.empresa_id=? AND t.usuario_id=? AND t.tentativa_id=?
  AND j.licitacao_id=? AND j.identidade=? AND j.sequencial=?`)
  .bind(company,a.userId,input.attemptId,lid,key(input.pncpId),input.sequencial).first();
 if(job){
  // Before a first commit the document/version may only be reserved.
  if(job.estado==="VERIFICADA")await documentRights(db,a,job.documento_id,job.versao_id);
  else{
   if(job.previous_version_id)await documentRights(db,a,job.documento_id,job.previous_version_id);
   for(const action of ["READ","WRITE"]){
    await assertEntityNotBlocked(db,principal(a),company,"DOCUMENTO",job.documento_id,action);
    await assertEntityNotBlocked(db,principal(a),company,"DOCUMENTO_VERSAO",job.versao_id,action);
   }
  }
 }
 const live=await authorize();
 if(live.userId!==a.userId||live.companyId!==company||live.credentialId!==a.credentialId)throw bad("forbidden",403);
 return {sequencial:input.sequencial,attemptId:input.attemptId,estado:job?.estado??"NAO_LOCALIZADA"};
}

export async function importOneDocument(db,env,input,{authorize,pncpFetch,driveFetch,reconcile=false,verifyCatalog,pdfReadOptions,catalogOnly=false}){
 const readEnvelope=catalogOnly?previewCatalog:previewPncp;
 validateSelection(input,false);
 const a=await authorize(),company=a.companyId,id=key(input.pncpId),lid=await owner(db,a,input.pncpId),n=input.sequencial;
 const assertLive=async()=>{const fresh=await authorize();if(fresh.credentialId!==a.credentialId||fresh.companyId!==company||fresh.userId!==a.userId||await owner(db,fresh,input.pncpId)!==lid)throw bad("document_owner_unavailable",404);return fresh;};
 const mapping=await db.prepare("SELECT i.documento_id,i.licitacao_id,d.versao,d.versao_corrente_id,v.numero_versao FROM pncp_document_identities i JOIN documentos d ON d.id=i.documento_id AND d.empresa_id=i.empresa_id JOIN documento_versoes v ON v.id=d.versao_corrente_id AND v.documento_id=d.id AND v.empresa_id=d.empresa_id WHERE i.empresa_id=? AND i.identidade=? AND i.sequencial=?").bind(company,id,n).first();
 if(mapping){if(mapping.licitacao_id!==lid)throw bad();await documentRights(db,a,mapping.documento_id,mapping.versao_corrente_id);}
 if(input.attemptId&&await db.prepare("SELECT 1 FROM pncp_document_attempts WHERE empresa_id=? AND usuario_id=? AND tentativa_id=?")
  .bind(company,a.userId,input.attemptId).first())throw bad("document_reconciliation_required");
 // Recover the original intent by identity, not today's PNCP bytes.
 const pending=await db.prepare("SELECT * FROM pncp_document_jobs WHERE empresa_id=? AND identidade=? AND sequencial=? AND estado IN ('PREPARACAO','INCERTA')").bind(company,id,n).first();
 if(pending){
  if(!reconcile)throw bad("document_upload_uncertain");
  if(pending.licitacao_id!==lid||(pending.ator_id!==a.userId&&a.role!=="ADMIN"))throw bad("document_reconciliation_required");
  if(pending.estado==="PREPARACAO"&&pending.ator_id!==a.userId)throw bad("document_reconciliation_required");
  await recordExisting(db,a,input,pending.id);
  if(pending.estado==="PREPARACAO"){
   await assertLive();
   const cancelled=await db.prepare("UPDATE pncp_document_jobs SET estado='CANCELADA_SEM_ENVIO' WHERE id=? AND estado='PREPARACAO' RETURNING id").bind(pending.id).first();
   if(cancelled?.id!==pending.id)throw bad("document_reconciliation_required");
   return {sequencial:n,estado:"SEM_ENVIO_CONFIRMADO"};
  }
  const file={sha256:pending.sha256,size:pending.source_size,name:pending.source_name,mime:attachmentMime(pending.source_name)??"application/pdf"};
  return recoverDocument(db,env,{readEnvelope,a,company,id,lid,n,mapping,file,job:pending,assertLive,driveFetch,pncpFetch,input,verifyCatalog,pdfReadOptions});
 }
 if(reconcile){
  // The browser may lose the response after the commit (Chrome ends an extension
  // fetch at 30 s). Answer only from the terminal job of this same authorization
  // and only while its version is still the current one.
  const last=await db.prepare(`SELECT id,estado,versao_id FROM pncp_document_jobs WHERE empresa_id=? AND identidade=? AND sequencial=?
   AND licitacao_id=? AND ator_id=? AND (credencial_id=? OR recovery_credential_id=?) ORDER BY rowid DESC LIMIT 1`)
   .bind(company,id,n,lid,a.userId,a.credentialId,a.credentialId).first();
  const verified=last?.estado==="VERIFICADA"&&last.versao_id===mapping?.versao_corrente_id;
  if(!verified&&last?.estado!=="CANCELADA_SEM_ENVIO")throw bad("document_reconciliation_required");
  await assertLive();
  await recordExisting(db,a,input,last.id);
  return {sequencial:n,estado:verified?"RECUPERADO":"SEM_ENVIO_CONFIRMADO"};
 }
 const envelope=await readEnvelope({pncpId:input.pncpId},{pncpFetch});
 if(verifyCatalog)await verifyCatalog(envelope);
 const [entry]=prepareSelectedDocuments(envelope,{pncpId:input.pncpId,sequenciais:[n]});
 const file=await readSelectedPdf(entry,{...pdfReadOptions,fetchFn:pncpFetch});
 await assertLive();
 // Replay only if the verified current version contains the selected bytes.
 // A historical hash reappearing is a new observation/version (A→B→A).
 if(mapping){
  const prior=await db.prepare("SELECT j.id FROM pncp_document_jobs j JOIN documento_versoes v ON v.id=j.versao_id AND v.empresa_id=j.empresa_id JOIN documento_localizacoes l ON l.empresa_id=v.empresa_id AND l.versao_id=v.id JOIN documento_vinculos k ON k.empresa_id=v.empresa_id AND k.documento_id=v.documento_id JOIN documentos d ON d.id=v.documento_id AND d.empresa_id=v.empresa_id WHERE j.empresa_id=? AND j.identidade=? AND j.sequencial=? AND j.estado='VERIFICADA' AND j.sha256=? AND j.documento_id=? AND j.versao_id=? AND d.versao_corrente_id=v.id AND d.versao=? AND v.sha256=j.sha256 AND v.estado_integridade='VERIFICADO' AND l.provedor='DRIVE' AND l.status='VERIFICADO' AND l.hash_verificado=v.sha256 AND l.tamanho_verificado=v.tamanho_bytes AND k.ativo=1 AND k.licitacao_id=? AND k.papel='ANEXO_PNCP' LIMIT 1").bind(company,id,n,file.sha256,mapping.documento_id,mapping.versao_corrente_id,mapping.versao,lid).first();
  if(prior){
   await recordExisting(db,a,input,prior.id);
   return {sequencial:n,estado:"JA_IMPORTADO"};
  }
 }
 // Reserve before any external side effect. A concurrent or uncertain operation cannot be retried blindly.
 const job=now(),doc=mapping?.documento_id||now(),version=now();
 const initial=await getConnection(db,company);if(!initial?.pasta_id)throw bad("drive_folder_required",503);
 const initialToken=await checkedConnection(db,env,company,driveFetch,initial);
 const reservedDriveId=await driveGenerateId(initialToken.token,driveFetch);await assertLive();
 const parsed=parsePncpId(input.pncpId),canonical=parsed.cnpj+"-1-"+String(parsed.sequencial).padStart(6,"0")+"/"+parsed.ano;
 const insertJob=db.prepare("INSERT INTO pncp_document_jobs(id,empresa_id,identidade,sequencial,licitacao_id,sha256,documento_id,versao_id,ator_id,credencial_id,root_id,account_id,connection_version,expected_doc_version,previous_version_id,referencia_raw,referencia_canonica,source_size,source_name,drive_file_id,estado) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'PREPARACAO' WHERE (? IS NULL OR EXISTS(SELECT 1 FROM documentos d WHERE d.id=? AND d.empresa_id=? AND d.versao=? AND d.versao_corrente_id=?)) AND (? IS NOT NULL OR NOT EXISTS(SELECT 1 FROM pncp_document_identities WHERE empresa_id=? AND identidade=? AND sequencial=?)) ON CONFLICT DO NOTHING RETURNING id").bind(job,company,id,n,lid,file.sha256,doc,version,a.userId,a.credentialId,initial.pasta_id,initial.drive_user_permission_id,initial.versao,mapping?.versao??null,mapping?.versao_corrente_id??null,parsed.numeroControlePncp,canonical,file.size,file.name,reservedDriveId,mapping?.versao??null,doc,company,mapping?.versao??null,mapping?.versao_corrente_id??null,mapping?.versao??null,company,id,n);
 // The reservation and its receipt must commit or fail together before any upload.
 let reservation;
 if(input.attemptId){
  try{
   const [inserted]=await db.batch([insertJob,receipt(db,a,input,job)]);
   reservation=inserted.results[0];
  }catch{throw bad("document_upload_uncertain");}
 }else reservation=await insertJob.first();
 if(reservation?.id!==job)throw bad("document_upload_uncertain");
 try{
  const dest=await destination(db,env,a,lid,driveFetch,assertLive);
  if(dest.root!==initial.pasta_id||dest.account!==initial.drive_user_permission_id||dest.connectionVersion!==initial.versao)throw bad();
  await assertLive();if(mapping)await documentRights(db,a,doc,mapping.versao_corrente_id);
  const req=new Request("https://licita.local.test/internal",{method:"POST",body:file.bytes});
  // Durable fence BEFORE requesting a resumable upload session. No Drive file request before this CAS.
  const fenced=await db.prepare("UPDATE pncp_document_jobs SET estado='INCERTA' WHERE id=? AND estado='PREPARACAO' RETURNING id").bind(job).first();
  if(fenced?.id!==job)throw bad("document_reconciliation_required");
  const driveId=await driveUpload(db,env,company,req,file.name,file.mime,file.size,doc,version,file.sha256,driveFetch,{...dest,fileId:reservedDriveId});
  const fresh=await assertLive();if(mapping)await documentRights(db,fresh,doc,mapping.versao_corrente_id);
  const conn=await getConnection(db,company);if(conn?.pasta_id!==dest.root||conn?.versao!==dest.connectionVersion||conn?.drive_user_permission_id!==dest.account)throw bad();
  return await commitDocument(db,{company,id,lid,n,file,mapping,job,doc,version,driveId,fresh});
 }catch{
  // Only a persisted PREPARACAO state proves that no upload session was requested.
  // An ambiguous DB response leaves INCERTA untouched, never allows blind retry.
  try{const cancelled=await db.prepare("UPDATE pncp_document_jobs SET estado='CANCELADA_SEM_ENVIO' WHERE id=? AND estado='PREPARACAO' RETURNING id").bind(job).first();
   if(cancelled?.id===job)return {sequencial:n,estado:"SEM_ENVIO_CONFIRMADO"};
  }catch{}
  throw bad("document_upload_uncertain");
 }
}

async function commitDocument(db,{company,id,lid,n,file,mapping,job,doc,version,driveId,fresh,recoveryCredential=null}){
  const m={intentId:job,name:file.name,mime:file.mime,digest:file.sha256,size:file.size,ownerType:"licitacao",ownerId:lid,role:"ANEXO_PNCP",kind:"ANEXO_PNCP",spec:{column:"licitacao_id"},expectedVersion:mapping?.versao};
  const h=await hashIntent(mapping?"NOVA_VERSAO_DOCUMENTO":"ANEXAR_DOCUMENTO_STREAM",[id,n,doc,file.sha256,file.size]);
  const cmds=mapping?buildDriveVersion(db,company,fresh,m,h,doc,version,mapping.numero_versao+1,mapping,driveId):buildDriveAttachment(db,company,fresh,m,h,doc,version,now(),driveId);
  if(!mapping)cmds.push(db.prepare("INSERT INTO pncp_document_identities(empresa_id,identidade,sequencial,licitacao_id,documento_id) VALUES(?,?,?,?,?)").bind(company,id,n,lid,doc));
  cmds.push(db.prepare("UPDATE pncp_document_jobs SET estado='VERIFICADA',recovery_credential_id=? WHERE id=? AND estado='INCERTA'").bind(recoveryCredential,job));
  // A zero-row final CAS must abort within the batch, not leave a partial graph.
  cmds.push(db.prepare("SELECT CASE WHEN EXISTS(SELECT 1 FROM pncp_document_jobs WHERE id=? AND estado='VERIFICADA' AND versao_id=?) THEN 1 ELSE json('PNCP_COMMIT_GUARD') END AS confirmed").bind(job,version));
  const results=await db.batch(cmds);
  if(results.length!==cmds.length||results.some(r=>r.success!==true))throw bad();
  const confirmed=await db.prepare("SELECT estado FROM pncp_document_jobs WHERE id=?").bind(job).first();if(confirmed?.estado!=="VERIFICADA")throw bad();
  return {sequencial:n,estado:recoveryCredential?"RECUPERADO":mapping?"NOVA_VERSAO":"IMPORTADO"};
}

function validParent(meta,id,parent,properties,mime){
 return validId(id)&&meta?.id===id&&meta.trashed===false&&meta.mimeType===mime&&Array.isArray(meta.parents)&&meta.parents.length===1&&meta.parents[0]===parent&&Object.entries(properties).every(([k,v])=>meta.appProperties?.[k]===v);
}
async function recoverDocument(db,env,{readEnvelope,a,company,id,lid,n,mapping,file,job,assertLive,driveFetch,pncpFetch,input,verifyCatalog,pdfReadOptions}){
 if(!job||(job.ator_id!==a.userId&&a.role!=="ADMIN")||job.licitacao_id!==lid||job.expected_doc_version!==(mapping?.versao??null)||job.previous_version_id!==(mapping?.versao_corrente_id??null)||(mapping&&mapping.documento_id!==job.documento_id))throw bad("document_reconciliation_required");
 await assertLive();
 const c=await getConnection(db,company);
 if(!c||c.drive_user_permission_id!==job.account_id||c.versao<job.connection_version)throw bad("drive_connection_conflict");
 const fresh=await checkedConnection(db,env,company,driveFetch,c);
 const props={licita_company:company,licita_licitacao:lid};
 const folder=await db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id=? AND licitacao_id=? AND root_id=? AND account_id=?").bind(company,lid,job.root_id,job.account_id).first();
 if(!folder||folder.estado!=="VERIFICADA")throw bad("document_reconciliation_required");
 const meta=await exactMeta(fresh.token,folder.folder_id,folderFields,driveFetch);
 if(!validParent(meta,folder.folder_id,job.root_id,props,"application/vnd.google-apps.folder"))throw bad("document_reconciliation_required");
 const fileProps={licita_company:company,licita_document:job.documento_id,licita_version:job.versao_id};
 let found=await exactMeta(fresh.token,job.drive_file_id,fileFields,driveFetch);
 if(!found){
  // No observable object. Reconcile may retry ONLY with original ID, original
  // exact source bytes and still-current original destination. Never create a
  // new ID or overwrite an existing object. No retry after different root.
  if(c.pasta_id!==job.root_id||meta.capabilities?.canAddChildren!==true)throw bad("document_reconciliation_required");
  const envelope=await readEnvelope({pncpId:input.pncpId},{pncpFetch});
  if(verifyCatalog)await verifyCatalog(envelope);
  const [entry]=prepareSelectedDocuments(envelope,{pncpId:input.pncpId,sequenciais:[n]});
  const original=await readSelectedPdf(entry,{...pdfReadOptions,fetchFn:pncpFetch});
  if(original.sha256!==file.sha256||original.size!==file.size||original.name!==file.name)throw bad("document_source_changed");
  await assertLive();if(mapping)await documentRights(db,a,mapping.documento_id,mapping.versao_corrente_id);
  const active=await db.prepare("SELECT 1 AS ok FROM pncp_document_jobs WHERE id=? AND estado='INCERTA'").bind(job.id).first();
  if(!active)throw bad("document_reconciliation_required");
  const req=new Request("https://licita.local.test/internal",{method:"POST",body:original.bytes});
  try{await driveUpload(db,env,company,req,file.name,file.mime,file.size,job.documento_id,job.versao_id,file.sha256,driveFetch,{root:job.root_id,account:job.account_id,connectionVersion:c.versao,licitacaoId:lid,folderId:folder.folder_id,fileId:job.drive_file_id});}catch{/* only positive exact-ID readback can confirm */}
  found=await exactMeta(fresh.token,job.drive_file_id,fileFields,driveFetch);
 }
 if(!validParent(found,job.drive_file_id,folder.folder_id,fileProps,file.mime)||found.name!==file.name||Number(found.size)!==file.size)throw bad("document_reconciliation_required");
 await driveDownload(db,env,company,found.id,file.size,file.sha256,driveFetch,fresh);
 const actor=await assertLive();
 if(mapping)await documentRights(db,actor,mapping.documento_id,mapping.versao_corrente_id);
 const current=await getConnection(db,company);
 if(current?.pasta_id!==c.pasta_id||current?.versao!==c.versao||current?.drive_user_permission_id!==job.account_id)throw bad("drive_connection_conflict");
 const updated=await db.prepare("UPDATE pncp_document_folders SET connection_version=? WHERE empresa_id=? AND licitacao_id=? AND root_id=? AND account_id=? AND folder_id=? AND connection_version<=? AND EXISTS(SELECT 1 FROM f8_drive_conexoes WHERE empresa_id=? AND versao=? AND pasta_id=? AND drive_user_permission_id=?) RETURNING folder_id").bind(c.versao,company,lid,job.root_id,job.account_id,folder.folder_id,c.versao,company,c.versao,c.pasta_id,job.account_id).first();
 if(updated?.folder_id!==folder.folder_id)throw bad("drive_connection_conflict");
 try{return await commitDocument(db,{company,id,lid,n,file,mapping,job:job.id,doc:job.documento_id,version:job.versao_id,driveId:found.id,fresh:actor,recoveryCredential:actor.credentialId});}
 catch{throw bad("document_reconciliation_required");}
}

// Separate ADMIN action, not a fallback from a failed upload. Requires explicit
// confirmation of the exact active job. Does not delete or move any Drive file.
export async function adminPendingDocument(db,input,{authorize,abandon=false}){
 const keys=abandon?"acknowledge,jobId,pncpId,sequencial":"pncpId,sequencial";
 if(!input||Object.keys(input).sort().join(",")!==keys||!Number.isSafeInteger(input.sequencial)||input.sequencial<1||
 (abandon&&(input.acknowledge!=="PRESERVAR_EFEITO_INCERTO"||typeof input.jobId!=="string"||!/^[0-9a-f-]{36}$/.test(input.jobId))))throw bad("invalid_document_selection",400);
 const a=await authorize();if(a.role!=="ADMIN")throw bad("forbidden",403);
 const id=key(input.pncpId),lid=await owner(db,a,input.pncpId),company=a.companyId,n=input.sequencial;
 const job=await db.prepare("SELECT * FROM pncp_document_jobs WHERE empresa_id=? AND identidade=? AND sequencial=? AND licitacao_id=? AND estado IN ('PREPARACAO','INCERTA')").bind(company,id,n,lid).first();
 if(!job)throw bad("document_reconciliation_required");
 const mapping=await db.prepare("SELECT d.id,d.versao_corrente_id FROM pncp_document_identities i JOIN documentos d ON d.id=i.documento_id AND d.empresa_id=i.empresa_id WHERE i.empresa_id=? AND i.identidade=? AND i.sequencial=?").bind(company,id,n).first();
 if(mapping)await documentRights(db,a,mapping.id,mapping.versao_corrente_id);
 if(!abandon)return {sequencial:n,jobId:job.id,estado:job.estado};
 if(job.id!==input.jobId)throw bad("document_reconciliation_required");
 const live=await authorize();if(live.credentialId!==a.credentialId||live.userId!==a.userId||live.companyId!==company||live.role!=="ADMIN"||await owner(db,live,input.pncpId)!==lid)throw bad("forbidden",403);
 if(mapping)await documentRights(db,live,mapping.id,mapping.versao_corrente_id);
 // The original request might still be in flight. Its known Drive ID stays
 // recorded; terminal state prevents any subsequent D1 commit by that job.
 const result=await db.prepare("UPDATE pncp_document_jobs SET estado='ABANDONADA_ADMIN',recovery_credential_id=? WHERE id=? AND empresa_id=? AND estado IN ('PREPARACAO','INCERTA') RETURNING id").bind(live.credentialId,job.id,company).first();
 if(result?.id!==job.id)throw bad("document_reconciliation_required");
 return {sequencial:n,estado:"ABANDONADA_ADMIN"};
}
