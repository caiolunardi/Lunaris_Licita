// F8: documentos diretamente no Google Drive da empresa, sem R2 intermediário.
// O D1 mantém a localização Drive e o SHA. Falha após upload externo NÃO apaga bytes.
import {DomainError,identifier,hashIntent,replayOrConflict,requireBatch} from "../../src/r7/domain.mjs";
import {OWNER_ROLES} from "../../src/r7/document-service.mjs";
import {requireCompanyRole} from "../../src/r7/security.mjs";
import {requireDocumentPermission,requireEntityPermission,assertEntityNotBlocked} from "../../src/r7/iam.mjs";
import {drainPreflightedUpload} from "../../src/r7/stream-drain.mjs";
import {driveUpload,driveDownload} from "./f8-drive-service.mjs";

const LIMIT=8*1024*1024;
const MIME=new Set(["application/pdf","application/xml","image/png","image/jpeg","text/plain"]);
const TYPES={licitacao:"LICITACAO",empenho:"EMPENHO",compra:"COMPRA",
 envio:"ENVIO",nota_fiscal:"NOTA_FISCAL",titulo_pagar:"TITULO_PAGAR",
 titulo_baixa:"TITULO_BAIXA",conta_receber:"CONTA_RECEBER",
 recebimento:"RECEBIMENTO"};
function headerMeta(req,version=false){
 const h=req.headers,intentId=identifier(h.get("x-doc-intent"));
 const name=h.get("x-doc-name"),mime=h.get("content-type")?.toLowerCase();
 const digest=h.get("x-content-sha256"),raw=h.get("content-length"),size=Number(raw);
 if(!name||name.length>255||name.trim()!==name||name.includes("/")||name.includes("\\")||
  !MIME.has(mime)||!/^[1-9]\d{0,7}$/.test(raw||"")||!Number.isInteger(size)||
  size<1||size>LIMIT||!/^[0-9a-f]{64}$/.test(digest||"")||!req.body)
  throw new DomainError("drive_upload_invalid",400);
 if(version){
  const expectedVersion=Number(h.get("x-doc-expected-version"));
  if(!Number.isSafeInteger(expectedVersion)||expectedVersion<1)
   throw new DomainError("drive_upload_invalid",400);
  return {intentId,name,mime,digest,size,expectedVersion};
 }
 const ownerType=h.get("x-doc-owner-type"),ownerId=identifier(h.get("x-doc-owner-id"));
 const role=h.get("x-doc-role"),kind=h.get("x-doc-type");
 const spec=OWNER_ROLES[ownerType];
 if(!spec||!spec.roles.includes(role)||!Object.hasOwn(TYPES,ownerType)||
   !/^[A-Z][A-Z_]{2,63}$/.test(kind||"")||
   (kind==="COMPROVANTE_RETENCAO"&&
    !(ownerType==="conta_receber"&&role==="COMPROVANTE_CREDITO")))
  throw new DomainError("drive_upload_invalid",400);
 return {intentId,name,mime,digest,size,ownerType,ownerId,role,kind,spec};
}
const add=(statements,db,sql,...args)=>statements.push(db.prepare(sql).bind(...args));
// A zero-row UPDATE is not an SQL error. The final SELECT must raise INSIDE
// the atomic D1 batch if the complete intended graph was not materialized.
// SQLite CASE is lazy; malformed JSON is evaluated only on the failure branch.
// Do not use meta.changes of the SELECT (D1 may report the previous DML count).
function commitGuard(db,company,doc,version,intent,digest,size,expectedVersion){
 return db.prepare("SELECT CASE WHEN EXISTS(SELECT 1 FROM documentos d "+
  "JOIN documento_versoes v ON v.id=d.versao_corrente_id AND v.documento_id=d.id AND v.empresa_id=d.empresa_id "+
  "JOIN documento_localizacoes l ON l.versao_id=v.id AND l.empresa_id=v.empresa_id "+
  "JOIN operacoes o ON o.id=v.operacao_id AND o.empresa_id=v.empresa_id "+
  "WHERE d.id=? AND d.empresa_id=? AND d.versao=? AND v.id=? AND v.operacao_id=? "+
  "AND o.estado='CONCLUIDA' AND v.estado_integridade='VERIFICADO' AND v.sha256=? AND v.tamanho_bytes=? "+
  "AND l.provedor='DRIVE' AND l.status='VERIFICADO' AND l.operacao_id=o.id "+
  "AND l.hash_verificado=v.sha256 AND l.tamanho_verificado=v.tamanho_bytes "+
  "AND EXISTS(SELECT 1 FROM documento_vinculos k WHERE k.documento_id=d.id AND k.empresa_id=d.empresa_id AND k.ativo=1)) "+
  "THEN 1 ELSE json('F8_ATOMIC_COMMIT_GUARD') END AS confirmed")
  .bind(doc,company,expectedVersion,version,intent,digest,size);
}
async function batchVerified(db,statements,guard){
 let result;try{result=await db.batch([...statements,guard]);}catch{
  throw new DomainError("drive_db_conflict_requires_reconciliation",409);
 }
 if(!Array.isArray(result)||result.length!==statements.length+1||
  result.slice(0,-1).some(r=>!Number.isInteger(r?.meta?.changes)||r.meta.changes<1)||
  result.at(-1)?.results?.[0]?.confirmed!==1)
  throw new DomainError("drive_db_conflict_requires_reconciliation",409);
}
// A legacy CONCLUIDA journal alone is not evidence of a committed version.
// Historical successful versions remain replayable; a future/orphan version
// beyond the current pointer, missing graph or inconsistent metadata is not.
async function verifyDriveReplay(db,company,m,doc=null){
 const row=await db.prepare("SELECT v.id FROM documento_versoes v "+
  "JOIN documentos d ON d.id=v.documento_id AND d.empresa_id=v.empresa_id "+
  "JOIN documento_versoes c ON c.id=d.versao_corrente_id AND c.documento_id=d.id AND c.empresa_id=d.empresa_id "+
  "JOIN documento_localizacoes l ON l.versao_id=v.id AND l.empresa_id=v.empresa_id "+
  "WHERE v.empresa_id=? AND v.operacao_id=? AND (? IS NULL OR d.id=?) "+
  "AND v.numero_versao<=c.numero_versao AND v.estado_integridade='VERIFICADO' "+
  "AND v.nome_original=? AND v.mime_type=? AND v.sha256=? AND v.tamanho_bytes=? "+
  "AND l.provedor='DRIVE' AND l.status='VERIFICADO' AND l.operacao_id=v.operacao_id "+
  "AND l.hash_verificado=v.sha256 AND l.tamanho_verificado=v.tamanho_bytes "+
  "AND EXISTS(SELECT 1 FROM documento_vinculos k WHERE k.documento_id=d.id AND k.empresa_id=d.empresa_id AND k.ativo=1"+
  (doc===null?" AND k."+m.spec.column+"=? AND k.papel=?":"")+") LIMIT 1")
  .bind(company,m.intentId,doc,doc,m.name,m.mime,m.digest,m.size,...(doc===null?[m.ownerId,m.role]:[])).first();
 if(!row)throw new DomainError("drive_db_conflict_requires_reconciliation",409);
}
function location(statements,db,company,version,fileId,intent,digest,size){
 const id=crypto.randomUUID();
 add(statements,db,"INSERT INTO documento_localizacoes"+
  "(id,empresa_id,versao_id,provedor,drive_file_id,status,operacao_id,conferencia) "+
  "VALUES(?,?,?,'DRIVE',?,'PENDENTE',?,'VALIDADO')",
  id,company,version,fileId,intent);
 add(statements,db,"UPDATE documento_localizacoes SET status='VERIFICADO',"+
  "hash_verificado=?,tamanho_verificado=?,"+
  "verificado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') "+
  "WHERE id=? AND empresa_id=? AND versao_id=? AND status='PENDENTE'",
  digest,size,id,company,version);
}
export async function uploadDriveDocument(db,env,principal,company,request){
 requireBatch(db);
 const actor=await requireCompanyRole(db,principal,company,"write"),m=headerMeta(request);
 await assertEntityNotBlocked(db,principal,company,TYPES[m.ownerType],m.ownerId,"WRITE");
 const h=await hashIntent("ANEXAR_DOCUMENTO_STREAM",[
  m.ownerType,m.ownerId,m.role,m.kind,m.name,m.mime,m.digest,m.size]);
 const old=await replayOrConflict(db,company,m.intentId,h,"ANEXAR_DOCUMENTO_STREAM");
 if(old){await verifyDriveReplay(db,company,m);await drainPreflightedUpload(request,m.size,"drive_upload_invalid");return old;}
 const owner=await db.prepare("SELECT id FROM "+m.spec.table+" WHERE id=? AND empresa_id=?")
  .bind(m.ownerId,company).first();
 if(!owner)throw new DomainError("document_owner_not_found",409);
 const duplicate=await db.prepare("SELECT id FROM documento_vinculos WHERE empresa_id=? AND "+
   m.spec.column+"=? AND papel=? AND ativo=1 LIMIT 1")
  .bind(company,m.ownerId,m.role).first();
 if(duplicate)throw new DomainError("document_role_already_active",409);
 const doc=crypto.randomUUID(),version=crypto.randomUUID(),link=crypto.randomUUID();
 const driveId=await driveUpload(db,env,company,request,m.name,m.mime,m.size,doc,version,m.digest);
 // Verifica novamente o papel antes de gravar D1: Access/ACL podem mudar durante o upload.
 const fresh=await requireCompanyRole(db,principal,company,"write");
 if(fresh.userId!==actor.userId)throw new DomainError("drive_actor_changed",409);
 await assertEntityNotBlocked(db,principal,company,TYPES[m.ownerType],m.ownerId,"WRITE");
 const cmds=buildDriveAttachment(db,company,actor,m,h,doc,version,link,driveId);
 await batchVerified(db,cmds,commitGuard(db,company,doc,version,m.intentId,m.digest,m.size,2));
 return {replayed:false,intentId:m.intentId,documentoId:doc,versaoId:version,
  tamanhoBytes:m.size,sha256:m.digest,r2DeletionAuthorized:false};
}
export async function appendDriveVersion(db,env,principal,company,documentId,request){
 requireBatch(db);
 const actor=await requireCompanyRole(db,principal,company,"write");
 const doc=identifier(documentId),m=headerMeta(request,true);
 await requireDocumentPermission(db,principal,company,doc,"WRITE");
 const h=await hashIntent("NOVA_VERSAO_DOCUMENTO",[
  doc,m.expectedVersion,m.name,m.mime,m.size,m.digest]);
 const old=await replayOrConflict(db,company,m.intentId,h,"NOVA_VERSAO_DOCUMENTO");
 if(old){await verifyDriveReplay(db,company,m,doc);await drainPreflightedUpload(request,m.size,"drive_upload_invalid");return old;}
 const row=await db.prepare("SELECT d.versao,d.versao_corrente_id,v.numero_versao FROM documentos d "+
  "JOIN documento_versoes v ON v.id=d.versao_corrente_id AND v.documento_id=d.id "+
  "AND v.empresa_id=d.empresa_id WHERE d.empresa_id=? AND d.id=? AND d.versao=? "+
  "AND d.origem_dado='NATIVO' AND v.estado_integridade='VERIFICADO' "+
  "AND EXISTS(SELECT 1 FROM documento_vinculos dv WHERE dv.documento_id=d.id "+
  "AND dv.empresa_id=d.empresa_id AND dv.ativo=1)")
  .bind(company,doc,m.expectedVersion).first();
 if(!row)throw new DomainError("document_version_conflict",409);
 await requireEntityPermission(db,principal,company,"DOCUMENTO_VERSAO",row.versao_corrente_id,"WRITE");
 const no=row.numero_versao+1,version=crypto.randomUUID();
 const driveId=await driveUpload(db,env,company,request,m.name,m.mime,m.size,doc,version,m.digest);
 const fresh=await requireCompanyRole(db,principal,company,"write");
 if(fresh.userId!==actor.userId)throw new DomainError("drive_actor_changed",409);
 await requireDocumentPermission(db,principal,company,doc,"WRITE");
 await requireEntityPermission(db,principal,company,"DOCUMENTO_VERSAO",row.versao_corrente_id,"WRITE");
 const cmds=buildDriveVersion(db,company,actor,m,h,doc,version,no,row,driveId);
 await batchVerified(db,cmds,commitGuard(db,company,doc,version,m.intentId,m.digest,m.size,m.expectedVersion+1));
 return {replayed:false,intentId:m.intentId,documentoId:doc,versaoId:version,
  numeroVersao:no,tamanhoBytes:m.size,sha256:m.digest,r2DeletionAuthorized:false};
}
export async function readDriveVersion(db,env,principal,company,docId,versionId){
 await requireCompanyRole(db,principal,company,"read");
 const doc=identifier(docId),version=identifier(versionId);
 const row=await db.prepare("SELECT v.sha256,v.tamanho_bytes,v.mime_type,l.drive_file_id "+
  "FROM documentos d JOIN documento_versoes v ON v.documento_id=d.id "+
  "AND v.empresa_id=d.empresa_id JOIN documento_localizacoes l ON l.versao_id=v.id "+
  "AND l.empresa_id=v.empresa_id WHERE d.id=? AND v.id=? AND d.empresa_id=? "+
  "AND v.estado_integridade='VERIFICADO' AND l.provedor='DRIVE' "+
  "AND l.status='VERIFICADO' AND l.hash_verificado=v.sha256 "+
  "AND l.tamanho_verificado=v.tamanho_bytes "+
  "AND EXISTS(SELECT 1 FROM documento_vinculos dv WHERE dv.documento_id=d.id "+
  "AND dv.empresa_id=d.empresa_id AND dv.ativo=1) ORDER BY l.id LIMIT 1")
  .bind(doc,version,company).first();
 if(!row||!row.drive_file_id)throw new DomainError("document_not_available",404);
 const bytes=await driveDownload(db,env,company,row.drive_file_id,
  row.tamanho_bytes,row.sha256);
 return {bytes,mime:row.mime_type,sha256:row.sha256};
}

// Shared graph construction: callers perform authorization, storage and transactional guards.
export function buildDriveAttachment(db,company,actor,m,h,doc,version,link,driveId){
 const cmds=[];
 add(cmds,db,"INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,"+
  "origem_dado,conferencia) VALUES(?,?,'ANEXAR_DOCUMENTO_STREAM',?,?,"+
  "'CONCLUIDA','NATIVO','VALIDADO')",m.intentId,company,h,actor.userId);
 add(cmds,db,"INSERT INTO documentos(id,empresa_id,tipo,titulo,operacao_id,conferencia) "+
  "VALUES(?,?,?,?,?,'VALIDADO')",doc,company,m.kind,m.name,m.intentId);
 add(cmds,db,"INSERT INTO documento_versoes(id,empresa_id,documento_id,numero_versao,"+
  "nome_original,mime_type,tamanho_bytes,sha256,enviado_por,estado_integridade,"+
  "operacao_id,conferencia) VALUES(?,?,?,1,?,?,?,?,?,'PENDENTE',?,'VALIDADO')",
  version,company,doc,m.name,m.mime,m.size,m.digest,actor.userId,m.intentId);
 location(cmds,db,company,version,driveId,m.intentId,m.digest,m.size);
 add(cmds,db,"UPDATE documento_versoes SET estado_integridade='VERIFICADO',versao=versao+1 "+
  "WHERE id=? AND empresa_id=? AND documento_id=? AND estado_integridade='PENDENTE'",
  version,company,doc);
 add(cmds,db,"UPDATE documentos SET versao_corrente_id=?,versao=versao+1 "+
  "WHERE id=? AND empresa_id=? AND versao_corrente_id IS NULL",version,doc,company);
 add(cmds,db,"INSERT INTO documento_vinculos(id,empresa_id,documento_id,papel,"+
  m.spec.column+",ativo,operacao_id,conferencia) VALUES(?,?,?,?,?,1,?,'VALIDADO')",
  link,company,doc,m.role,m.ownerId,m.intentId);
 return cmds;
}
export function buildDriveVersion(db,company,actor,m,h,doc,version,no,row,driveId){
 const cmds=[];
 add(cmds,db,"INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,"+
  "origem_dado,conferencia) VALUES(?,?,'NOVA_VERSAO_DOCUMENTO',?,?,"+
  "'CONCLUIDA','NATIVO','VALIDADO')",m.intentId,company,h,actor.userId);
 add(cmds,db,"INSERT INTO documento_versoes(id,empresa_id,documento_id,numero_versao,"+
  "nome_original,mime_type,tamanho_bytes,sha256,enviado_por,estado_integridade,"+
  "operacao_id,conferencia) VALUES(?,?,?,?,?,?,?,?,?,'PENDENTE',?,'VALIDADO')",
  version,company,doc,no,m.name,m.mime,m.size,m.digest,actor.userId,m.intentId);
 location(cmds,db,company,version,driveId,m.intentId,m.digest,m.size);
 add(cmds,db,"UPDATE documento_versoes SET estado_integridade='VERIFICADO',versao=versao+1 "+
  "WHERE id=? AND documento_id=? AND empresa_id=? AND estado_integridade='PENDENTE'",
  version,doc,company);
 add(cmds,db,"UPDATE documentos SET versao_corrente_id=?,versao=versao+1 "+
  "WHERE id=? AND empresa_id=? AND versao=? AND versao_corrente_id=? "+
  "AND EXISTS(SELECT 1 FROM documento_versoes v WHERE v.id=? "+
  "AND v.documento_id=documentos.id AND v.empresa_id=documentos.empresa_id "+
  "AND v.estado_integridade='VERIFICADO')",
  version,doc,company,m.expectedVersion,row.versao_corrente_id,version);
 return cmds;
}
