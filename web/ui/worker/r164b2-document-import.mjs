// R164B.2 isolated local service; commercial R162 creation remains separate.
import {SecurityError} from "../../src/r7/security.mjs";
import {requireEntityPermission,requireDocumentPermission} from "../../src/r7/iam.mjs";
import {hashIntent} from "../../src/r7/domain.mjs";
import {parsePncpId,previewPncp} from "../../src/extension/pncp.mjs";
import {identityKey} from "../../src/pncp/endpoints.mjs";
import {prepareSelectedDocuments,readSelectedPdf} from "../../src/extension/document-preflight.mjs";
import {getConnection,accessToken,googleGet,driveUpload} from "./f8-drive-service.mjs";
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
  if(fresh.connection.pasta_id!==base.root||fresh.connection.versao!==base.connectionVersion||fresh.connection.drive_user_permission_id!==base.account)throw bad("drive_connection_conflict");
  const r=await fetcher("https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,parents,trashed,appProperties,capabilities(canAddChildren)",{method:"POST",redirect:"error",headers:{authorization:"Bearer "+fresh.token,"content-type":"application/json"},body:JSON.stringify({name:"Licitacao "+lid,mimeType:"application/vnd.google-apps.folder",parents:[base.root],appProperties:{licita_company:company,licita_licitacao:lid}})});
  if(!r.ok)throw bad("drive_folder_creation_uncertain");
  const made=await r.json();
  const folder=await(await googleGet(fresh.token,made.id,"id,mimeType,trashed,parents,capabilities(canAddChildren),appProperties",fetcher)).json();
  if(folder.id!==made.id||folder.mimeType!=="application/vnd.google-apps.folder"||folder.trashed!==false||folder.capabilities?.canAddChildren!==true||!folder.parents?.includes(base.root)||folder.appProperties?.licita_company!==company||folder.appProperties?.licita_licitacao!==lid)throw bad("drive_folder_creation_uncertain");
  await authorize();
  const updated=await db.prepare("UPDATE pncp_document_folders SET folder_id=?,estado='VERIFICADA' WHERE empresa_id=? AND licitacao_id=? AND estado='RESERVADA' AND EXISTS(SELECT 1 FROM f8_drive_conexoes c WHERE c.empresa_id=? AND c.pasta_id=? AND c.versao=? AND c.drive_user_permission_id=?) RETURNING folder_id").bind(folder.id,company,lid,company,base.root,base.connectionVersion,base.account).first();
  if(updated?.folder_id!==folder.id)throw bad("drive_folder_creation_uncertain");
  row=await db.prepare("SELECT * FROM pncp_document_folders WHERE empresa_id=? AND licitacao_id=?").bind(company,lid).first();
 }
 if(row.estado!=="VERIFICADA"||row.root_id!==base.root||row.account_id!==base.account||row.connection_version!==base.connectionVersion)throw bad("drive_folder_reconciliation_required");
 return {...base,folderId:row.folder_id};
}
async function documentRights(db,a,doc,version){
 for(const action of ["READ","WRITE"]){
  await requireDocumentPermission(db,principal(a),a.companyId,doc,action);
  await requireEntityPermission(db,principal(a),a.companyId,"DOCUMENTO_VERSAO",version,action);
 }
}
export async function importOneDocument(db,env,input,{authorize,pncpFetch,driveFetch}){
 if(!input||Object.keys(input).sort().join(",")!=="pncpId,sequencial"||!Number.isSafeInteger(input.sequencial)||input.sequencial<1)throw bad("invalid_document_selection",400);
 const a=await authorize(),company=a.companyId,id=key(input.pncpId),lid=await owner(db,a,input.pncpId),n=input.sequencial;
 const assertLive=async()=>{const fresh=await authorize();if(fresh.credentialId!==a.credentialId||fresh.companyId!==company||fresh.userId!==a.userId||await owner(db,fresh,input.pncpId)!==lid)throw bad("document_owner_unavailable",404);return fresh;};
 const envelope=await previewPncp({pncpId:input.pncpId},{pncpFetch});
 const [entry]=prepareSelectedDocuments(envelope,{pncpId:input.pncpId,sequenciais:[n]});
 const file=await readSelectedPdf(entry,{fetchFn:pncpFetch});
 await assertLive();
 const mapping=await db.prepare("SELECT i.documento_id,i.licitacao_id,d.versao,d.versao_corrente_id,v.numero_versao FROM pncp_document_identities i JOIN documentos d ON d.id=i.documento_id AND d.empresa_id=i.empresa_id JOIN documento_versoes v ON v.id=d.versao_corrente_id AND v.documento_id=d.id AND v.empresa_id=d.empresa_id WHERE i.empresa_id=? AND i.identidade=? AND i.sequencial=?").bind(company,id,n).first();
 if(mapping){if(mapping.licitacao_id!==lid)throw bad();await documentRights(db,a,mapping.documento_id,mapping.versao_corrente_id);}
 const prior=await db.prepare("SELECT j.estado,j.documento_id,j.versao_id FROM pncp_document_jobs j WHERE j.empresa_id=? AND j.identidade=? AND j.sequencial=? AND j.sha256=?").bind(company,id,n,file.sha256).first();
 if(prior){
  if(prior.estado!=="VERIFICADA"||!mapping||mapping.documento_id!==prior.documento_id)throw bad("document_upload_uncertain");
  await documentRights(db,a,prior.documento_id,prior.versao_id);
  const valid=await db.prepare("SELECT 1 AS ok FROM documento_versoes v JOIN documento_localizacoes l ON l.empresa_id=v.empresa_id AND l.versao_id=v.id JOIN documento_vinculos k ON k.empresa_id=v.empresa_id AND k.documento_id=v.documento_id WHERE v.empresa_id=? AND v.id=? AND v.documento_id=? AND v.sha256=? AND v.estado_integridade='VERIFICADO' AND l.provedor='DRIVE' AND l.status='VERIFICADO' AND l.hash_verificado=v.sha256 AND l.tamanho_verificado=v.tamanho_bytes AND k.ativo=1 AND k.licitacao_id=? AND k.papel='ANEXO_PNCP'").bind(company,prior.versao_id,prior.documento_id,file.sha256,lid).first();
  if(!valid)throw bad("document_reconciliation_required");
  return {sequencial:n,estado:"JA_IMPORTADO"};
 }
 // Reserve before any external side effect. A concurrent or uncertain operation cannot be retried blindly.
 const job=now(),doc=mapping?.documento_id||now(),version=now();
 const reservation=await db.prepare("INSERT INTO pncp_document_jobs(id,empresa_id,identidade,sequencial,licitacao_id,sha256,documento_id,versao_id,ator_id,credencial_id,estado) VALUES(?,?,?,?,?,?,?,?,?,?,'INCERTA') ON CONFLICT DO NOTHING RETURNING id").bind(job,company,id,n,lid,file.sha256,doc,version,a.userId,a.credentialId).first();
 if(reservation?.id!==job)throw bad("document_upload_uncertain");
 try{
  const dest=await destination(db,env,a,lid,driveFetch,assertLive);
  await assertLive();if(mapping)await documentRights(db,a,doc,mapping.versao_corrente_id);
  const req=new Request("https://licita.local.test/internal",{method:"POST",body:file.bytes});
  const driveId=await driveUpload(db,env,company,req,file.name,file.mime,file.size,doc,version,file.sha256,driveFetch,dest);
  const fresh=await assertLive();if(mapping)await documentRights(db,fresh,doc,mapping.versao_corrente_id);
  const conn=await getConnection(db,company);if(conn?.pasta_id!==dest.root||conn?.versao!==dest.connectionVersion||conn?.drive_user_permission_id!==dest.account)throw bad();
  const m={intentId:job,name:file.name,mime:file.mime,digest:file.sha256,size:file.size,ownerType:"licitacao",ownerId:lid,role:"ANEXO_PNCP",kind:"ANEXO_PNCP",spec:{column:"licitacao_id"},expectedVersion:mapping?.versao};
  const h=await hashIntent(mapping?"NOVA_VERSAO_DOCUMENTO":"ANEXAR_DOCUMENTO_STREAM",[id,n,doc,file.sha256,file.size]);
  const cmds=mapping?buildDriveVersion(db,company,fresh,m,h,doc,version,mapping.numero_versao+1,mapping,driveId):buildDriveAttachment(db,company,fresh,m,h,doc,version,now(),driveId);
  if(!mapping)cmds.push(db.prepare("INSERT INTO pncp_document_identities(empresa_id,identidade,sequencial,licitacao_id,documento_id) VALUES(?,?,?,?,?)").bind(company,id,n,lid,doc));
  cmds.push(db.prepare("UPDATE pncp_document_jobs SET estado='VERIFICADA' WHERE id=? AND estado='INCERTA'").bind(job));
  const results=await db.batch(cmds);
  if(results.length!==cmds.length||results.some(r=>r.success!==true))throw bad();
  const confirmed=await db.prepare("SELECT estado FROM pncp_document_jobs WHERE id=?").bind(job).first();if(confirmed?.estado!=="VERIFICADA")throw bad();
  return {sequencial:n,estado:mapping?"NOVA_VERSAO":"IMPORTADO"};
 }catch{throw bad("document_upload_uncertain");}
}
