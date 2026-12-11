// R164B.2 isolated local service; commercial R162 creation remains separate.
import {SecurityError} from "../../src/r7/security.mjs";
import {requireEntityPermission,requireDocumentPermission} from "../../src/r7/iam.mjs";
import {hashIntent} from "../../src/r7/domain.mjs";
import {parsePncpId,previewPncp} from "../../src/extension/pncp.mjs";
import {identityKey} from "../../src/pncp/endpoints.mjs";
import {prepareSelectedDocuments,readSelectedPdf} from "../../src/extension/document-preflight.mjs";
import {getConnection,accessToken,googleGet,driveUpload,driveDownload,driveAccountIdentity} from "./f8-drive-service.mjs";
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
async function destination(db,env,a,lid,fetcher,authorize){
 const company=a.companyId,connection=await getConnection(db,company);
 if(!connection?.pasta_id)throw bad("drive_folder_required",503);
 const base={root:connection.pasta_id,account:connection.drive_user_permission_id,connectionVersion:connection.versao,licitacaoId:lid};
 let row=await db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id=? AND licitacao_id=?").bind(company,lid).first();
 if(!row){
  const reserve=await db.prepare("INSERT INTO pncp_document_folders(empresa_id,licitacao_id,root_id,account_id,connection_version,estado) VALUES(?,?,?,?,?,'RESERVADA') ON CONFLICT DO NOTHING RETURNING licitacao_id").bind(company,lid,base.root,base.account,base.connectionVersion).first();
  if(!reserve)throw bad("drive_folder_creation_uncertain");
  await authorize();
  const fresh=await accessToken(db,env,company,fetcher);
  if(fresh.connection.pasta_id!==base.root||fresh.connection.versao!==base.connectionVersion||fresh.connection.drive_user_permission_id!==base.account||await driveAccountIdentity(fresh.token,fetcher)!==base.account)throw bad("drive_connection_conflict");
  const r=await fetcher("https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,parents,trashed,appProperties,capabilities(canAddChildren)",{method:"POST",redirect:"manual",headers:{authorization:"Bearer "+fresh.token,"content-type":"application/json"},body:JSON.stringify({name:"Licitacao "+lid,mimeType:"application/vnd.google-apps.folder",parents:[base.root],appProperties:{licita_company:company,licita_licitacao:lid}})});
  if(!r.ok||r.redirected)throw bad("drive_folder_creation_uncertain");
  const made=await r.json();
  const folder=await(await googleGet(fresh.token,made.id,"id,mimeType,trashed,parents,capabilities(canAddChildren),appProperties",fetcher)).json();
  if(folder.id!==made.id||folder.mimeType!=="application/vnd.google-apps.folder"||folder.trashed!==false||folder.capabilities?.canAddChildren!==true||!Array.isArray(folder.parents)||folder.parents.length!==1||folder.parents[0]!==base.root||folder.appProperties?.licita_company!==company||folder.appProperties?.licita_licitacao!==lid)throw bad("drive_folder_creation_uncertain");
  await authorize();
  const updated=await db.prepare("UPDATE pncp_document_folders SET folder_id=?,estado='VERIFICADA' WHERE empresa_id=? AND licitacao_id=? AND estado='RESERVADA' AND EXISTS(SELECT 1 FROM f8_drive_conexoes c WHERE c.empresa_id=? AND c.pasta_id=? AND c.versao=? AND c.drive_user_permission_id=?) RETURNING folder_id").bind(folder.id,company,lid,company,base.root,base.connectionVersion,base.account).first();
  if(updated?.folder_id!==folder.id)throw bad("drive_folder_creation_uncertain");
  row=await db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id=? AND licitacao_id=?").bind(company,lid).first();
 }
 if(row.root_id!==base.root||row.account_id!==base.account)throw bad("drive_folder_reconciliation_required");
 if(row.connection_version!==base.connectionVersion){
  // A refresh of the same account/root is not a migration. Verify the object
  // positively before advancing the folder connection version via CAS.
  const fresh=await accessToken(db,env,company,fetcher),props={licita_company:company,licita_licitacao:lid};
  if(fresh.connection.pasta_id!==base.root||fresh.connection.versao!==base.connectionVersion||fresh.connection.drive_user_permission_id!==base.account||await driveAccountIdentity(fresh.token,fetcher)!==base.account)throw bad("drive_connection_conflict");
  const folder=row.estado==="VERIFICADA"?await(await googleGet(fresh.token,row.folder_id,"id,mimeType,trashed,parents,appProperties,capabilities(canAddChildren)",fetcher)).json():await uniqueDriveObject(fresh.token,base.root,props,fetcher);
  if(!validParent(folder,row.folder_id||folder?.id,base.root,props,"application/vnd.google-apps.folder")||folder.capabilities?.canAddChildren!==true)throw bad("drive_folder_reconciliation_required");
  await authorize();
  const refreshed=await db.prepare("UPDATE pncp_document_folders SET folder_id=?,estado='VERIFICADA',connection_version=? WHERE empresa_id=? AND licitacao_id=? AND root_id=? AND account_id=? AND connection_version=? AND EXISTS(SELECT 1 FROM f8_drive_conexoes c WHERE c.empresa_id=? AND c.pasta_id=? AND c.versao=? AND c.drive_user_permission_id=?) RETURNING folder_id").bind(folder.id,base.connectionVersion,company,lid,base.root,base.account,row.connection_version,company,base.root,base.connectionVersion,base.account).first();
  if(refreshed?.folder_id!==folder.id)throw bad("drive_folder_reconciliation_required");
  row=await db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id=? AND licitacao_id=?").bind(company,lid).first();
 }
 if(row.estado==="RESERVADA"){
  // Positive evidence only. No second folder POST after a lost response.
  await authorize();
  const fresh=await accessToken(db,env,company,fetcher),props={licita_company:company,licita_licitacao:lid};
  if(fresh.connection.pasta_id!==base.root||fresh.connection.versao!==base.connectionVersion||fresh.connection.drive_user_permission_id!==base.account||await driveAccountIdentity(fresh.token,fetcher)!==base.account)throw bad("drive_connection_conflict");
  const folder=await uniqueDriveObject(fresh.token,base.root,props,fetcher);
  if(!validParent(folder,folder?.id,base.root,props,"application/vnd.google-apps.folder")||folder.capabilities?.canAddChildren!==true)throw bad("drive_folder_reconciliation_required");
  await authorize();
  await db.prepare("UPDATE pncp_document_folders SET folder_id=?,estado='VERIFICADA' WHERE empresa_id=? AND licitacao_id=? AND estado='RESERVADA' AND EXISTS(SELECT 1 FROM f8_drive_conexoes c WHERE c.empresa_id=? AND c.pasta_id=? AND c.versao=? AND c.drive_user_permission_id=?)").bind(folder.id,company,lid,company,base.root,base.connectionVersion,base.account).run();
  row=await db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id=? AND licitacao_id=?").bind(company,lid).first();
  if(row?.folder_id!==folder.id)throw bad("drive_folder_reconciliation_required");
 }
 if(row.estado!=="VERIFICADA")throw bad("drive_folder_reconciliation_required");
 return {...base,folderId:row.folder_id};
}
async function documentRights(db,a,doc,version){
 for(const action of ["READ","WRITE"]){
  await requireDocumentPermission(db,principal(a),a.companyId,doc,action);
  await requireEntityPermission(db,principal(a),a.companyId,"DOCUMENTO_VERSAO",version,action);
 }
}
export async function importOneDocument(db,env,input,{authorize,pncpFetch,driveFetch,reconcile=false}){
 if(!input||Object.keys(input).sort().join(",")!=="pncpId,sequencial"||!Number.isSafeInteger(input.sequencial)||input.sequencial<1)throw bad("invalid_document_selection",400);
 const a=await authorize(),company=a.companyId,id=key(input.pncpId),lid=await owner(db,a,input.pncpId),n=input.sequencial;
 const assertLive=async()=>{const fresh=await authorize();if(fresh.credentialId!==a.credentialId||fresh.companyId!==company||fresh.userId!==a.userId||await owner(db,fresh,input.pncpId)!==lid)throw bad("document_owner_unavailable",404);return fresh;};
 const mapping=await db.prepare("SELECT i.documento_id,i.licitacao_id,d.versao,d.versao_corrente_id,v.numero_versao FROM pncp_document_identities i JOIN documentos d ON d.id=i.documento_id AND d.empresa_id=i.empresa_id JOIN documento_versoes v ON v.id=d.versao_corrente_id AND v.documento_id=d.id AND v.empresa_id=d.empresa_id WHERE i.empresa_id=? AND i.identidade=? AND i.sequencial=?").bind(company,id,n).first();
 if(mapping){if(mapping.licitacao_id!==lid)throw bad();await documentRights(db,a,mapping.documento_id,mapping.versao_corrente_id);}
 // Recover the original intent by identity, not today's PNCP bytes.
 const pending=await db.prepare("SELECT * FROM pncp_document_jobs WHERE empresa_id=? AND identidade=? AND sequencial=? AND estado IN ('PREPARACAO','INCERTA')").bind(company,id,n).first();
 if(pending){
  if(!reconcile)throw bad("document_upload_uncertain");
  if(pending.licitacao_id!==lid||(pending.ator_id!==a.userId&&a.role!=="ADMIN"))throw bad("document_reconciliation_required");
  if(pending.estado==="PREPARACAO"){
   if(pending.ator_id!==a.userId)throw bad("document_reconciliation_required");
   await assertLive();
   const cancelled=await db.prepare("UPDATE pncp_document_jobs SET estado='CANCELADA_SEM_ENVIO' WHERE id=? AND estado='PREPARACAO' RETURNING id").bind(pending.id).first();
   if(cancelled?.id!==pending.id)throw bad("document_reconciliation_required");
   return {sequencial:n,estado:"SEM_ENVIO_CONFIRMADO"};
  }
  const file={sha256:pending.sha256,size:pending.source_size,name:pending.source_name,mime:"application/pdf"};
  return recoverDocument(db,env,{a,company,id,lid,n,mapping,file,job:pending,assertLive,driveFetch});
 }
 if(reconcile)throw bad("document_reconciliation_required");
 const envelope=await previewPncp({pncpId:input.pncpId},{pncpFetch});
 const [entry]=prepareSelectedDocuments(envelope,{pncpId:input.pncpId,sequenciais:[n]});
 const file=await readSelectedPdf(entry,{fetchFn:pncpFetch});
 await assertLive();
 // Replay only if the verified current version contains the selected bytes.
 // A historical hash reappearing is a new observation/version (A→B→A).
 if(mapping){
  const prior=await db.prepare("SELECT j.id FROM pncp_document_jobs j JOIN documento_versoes v ON v.id=j.versao_id AND v.empresa_id=j.empresa_id JOIN documento_localizacoes l ON l.empresa_id=v.empresa_id AND l.versao_id=v.id JOIN documento_vinculos k ON k.empresa_id=v.empresa_id AND k.documento_id=v.documento_id JOIN documentos d ON d.id=v.documento_id AND d.empresa_id=v.empresa_id WHERE j.empresa_id=? AND j.identidade=? AND j.sequencial=? AND j.estado='VERIFICADA' AND j.sha256=? AND j.documento_id=? AND j.versao_id=? AND d.versao_corrente_id=v.id AND d.versao=? AND v.sha256=j.sha256 AND v.estado_integridade='VERIFICADO' AND l.provedor='DRIVE' AND l.status='VERIFICADO' AND l.hash_verificado=v.sha256 AND l.tamanho_verificado=v.tamanho_bytes AND k.ativo=1 AND k.licitacao_id=? AND k.papel='ANEXO_PNCP' LIMIT 1").bind(company,id,n,file.sha256,mapping.documento_id,mapping.versao_corrente_id,mapping.versao,lid).first();
  if(prior)return {sequencial:n,estado:"JA_IMPORTADO"};
 }
 // Reserve before any external side effect. A concurrent or uncertain operation cannot be retried blindly.
 const job=now(),doc=mapping?.documento_id||now(),version=now();
 const initial=await getConnection(db,company);if(!initial?.pasta_id)throw bad("drive_folder_required",503);
 const parsed=parsePncpId(input.pncpId),canonical=parsed.cnpj+"-1-"+String(parsed.sequencial).padStart(6,"0")+"/"+parsed.ano;
 const reservation=await db.prepare("INSERT INTO pncp_document_jobs(id,empresa_id,identidade,sequencial,licitacao_id,sha256,documento_id,versao_id,ator_id,credencial_id,root_id,account_id,connection_version,expected_doc_version,previous_version_id,referencia_raw,referencia_canonica,source_size,source_name,estado) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'PREPARACAO' WHERE (? IS NULL OR EXISTS(SELECT 1 FROM documentos d WHERE d.id=? AND d.empresa_id=? AND d.versao=? AND d.versao_corrente_id=?)) AND (? IS NOT NULL OR NOT EXISTS(SELECT 1 FROM pncp_document_identities WHERE empresa_id=? AND identidade=? AND sequencial=?)) ON CONFLICT DO NOTHING RETURNING id").bind(job,company,id,n,lid,file.sha256,doc,version,a.userId,a.credentialId,initial.pasta_id,initial.drive_user_permission_id,initial.versao,mapping?.versao??null,mapping?.versao_corrente_id??null,parsed.numeroControlePncp,canonical,file.size,file.name,mapping?.versao??null,doc,company,mapping?.versao??null,mapping?.versao_corrente_id??null,mapping?.versao??null,company,id,n).first();
 if(reservation?.id!==job)throw bad("document_upload_uncertain");
 try{
  const dest=await destination(db,env,a,lid,driveFetch,assertLive);
  if(dest.root!==initial.pasta_id||dest.account!==initial.drive_user_permission_id||dest.connectionVersion!==initial.versao)throw bad();
  await assertLive();if(mapping)await documentRights(db,a,doc,mapping.versao_corrente_id);
  const req=new Request("https://licita.local.test/internal",{method:"POST",body:file.bytes});
  // Durable fence BEFORE requesting a resumable upload session. No Drive file request before this CAS.
  const fenced=await db.prepare("UPDATE pncp_document_jobs SET estado='INCERTA' WHERE id=? AND estado='PREPARACAO' RETURNING id").bind(job).first();
  if(fenced?.id!==job)throw bad("document_reconciliation_required");
  const driveId=await driveUpload(db,env,company,req,file.name,file.mime,file.size,doc,version,file.sha256,driveFetch,dest);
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

// Positive-evidence-only recovery. Never creates a Drive object and never interprets an empty search as proof of absence.
function queryValue(s){if(typeof s!=="string"||!/^[A-Za-z0-9_-]{1,200}$/.test(s))throw bad("document_reconciliation_required");return "'"+s+"'";}
async function uniqueDriveObject(token,parent,properties,fetcher){
 const clauses=["trashed = false",queryValue(parent)+" in parents",...Object.entries(properties).map(([k,v])=>"appProperties has { key="+queryValue(k)+" and value="+queryValue(v)+" }")];
 const u=new URL("https://www.googleapis.com/drive/v3/files");
 u.search=new URLSearchParams({q:clauses.join(" and "),fields:"nextPageToken,incompleteSearch,files(id)",pageSize:"2",supportsAllDrives:"true",includeItemsFromAllDrives:"true"});
 const r=await fetcher(u.href,{method:"GET",redirect:"manual",headers:{authorization:"Bearer "+token}});
 if(!r.ok||r.redirected)throw bad("document_reconciliation_required");
 const v=await r.json();
 if(v?.nextPageToken||v?.incompleteSearch!==false||!Array.isArray(v.files)||v.files.length!==1)throw bad("document_reconciliation_required");
 const id=v.files[0]?.id;queryValue(id);
 const meta=await(await googleGet(token,id,"id,name,mimeType,size,trashed,parents,appProperties,capabilities(canAddChildren)",fetcher)).json();
 if(meta?.id!==id)throw bad("document_reconciliation_required");
 return meta;
}
function validParent(meta,id,parent,properties,mime){
 return meta?.id===id&&meta.trashed===false&&meta.mimeType===mime&&Array.isArray(meta.parents)&&meta.parents.length===1&&meta.parents[0]===parent&&Object.entries(properties).every(([k,v])=>meta.appProperties?.[k]===v);
}
async function recoverDocument(db,env,{a,company,id,lid,n,mapping,file,job,assertLive,driveFetch}){
 if(!job||(job.ator_id!==a.userId&&a.role!=="ADMIN")||job.licitacao_id!==lid||job.expected_doc_version!==(mapping?.versao??null)||job.previous_version_id!==(mapping?.versao_corrente_id??null)||(mapping&&mapping.documento_id!==job.documento_id))throw bad("document_reconciliation_required");
 await assertLive();
 const fresh=await accessToken(db,env,company,driveFetch),c=fresh.connection;
 if(c.pasta_id!==job.root_id||c.drive_user_permission_id!==job.account_id||await driveAccountIdentity(fresh.token,driveFetch)!==job.account_id)throw bad("drive_connection_conflict");
 const props={licita_company:company,licita_licitacao:lid};
 let folder=await db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id=? AND licitacao_id=?").bind(company,lid).first();
 if(!folder||folder.root_id!==job.root_id||folder.account_id!==job.account_id||folder.connection_version>c.versao)throw bad("document_reconciliation_required");
 let meta;
 if(folder.estado==="RESERVADA")meta=await uniqueDriveObject(fresh.token,job.root_id,props,driveFetch);
 else meta=await(await googleGet(fresh.token,folder.folder_id,"id,mimeType,trashed,parents,appProperties,capabilities(canAddChildren)",driveFetch)).json();
 if(!validParent(meta,folder.folder_id||meta?.id,job.root_id,props,"application/vnd.google-apps.folder")||meta.capabilities?.canAddChildren!==true)throw bad("document_reconciliation_required");
 if(folder.estado==="RESERVADA"||folder.connection_version!==c.versao){
  await assertLive();
  await db.prepare("UPDATE pncp_document_folders SET folder_id=?,estado='VERIFICADA',connection_version=? WHERE empresa_id=? AND licitacao_id=? AND connection_version=? AND EXISTS(SELECT 1 FROM f8_drive_conexoes c WHERE c.empresa_id=? AND c.pasta_id=? AND c.versao=? AND c.drive_user_permission_id=?)").bind(meta.id,c.versao,company,lid,folder.connection_version,company,job.root_id,c.versao,job.account_id).run();
  folder=await db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id=? AND licitacao_id=?").bind(company,lid).first();
  if(folder?.folder_id!==meta.id||folder.estado!=="VERIFICADA"||folder.connection_version!==c.versao)throw bad("document_reconciliation_required");
 }
 const fileProps={licita_company:company,licita_document:job.documento_id,licita_version:job.versao_id};
 const found=await uniqueDriveObject(fresh.token,folder.folder_id,fileProps,driveFetch);
 if(!validParent(found,found?.id,folder.folder_id,fileProps,file.mime)||found.name!==file.name||Number(found.size)!==file.size)throw bad("document_reconciliation_required");
 await driveDownload(db,env,company,found.id,file.size,file.sha256,driveFetch);
 const actor=await assertLive();
 if(mapping)await documentRights(db,actor,mapping.documento_id,mapping.versao_corrente_id);
 const current=await getConnection(db,company);
 if(current?.pasta_id!==job.root_id||current?.versao!==c.versao||current?.drive_user_permission_id!==job.account_id)throw bad("drive_connection_conflict");
 try{return await commitDocument(db,{company,id,lid,n,file,mapping,job:job.id,doc:job.documento_id,version:job.versao_id,driveId:found.id,fresh:actor,recoveryCredential:actor.credentialId});}
 catch{throw bad("document_reconciliation_required");}
}
