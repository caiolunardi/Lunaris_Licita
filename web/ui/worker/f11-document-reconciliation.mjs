// F11D: canal excepcional de documentos, somente para job F11B em CONFERENCIA.
// A empresa permanece INATIVA. F1-F9 e F8 normal continuam fail-closed.
// Sem fetch de URLs legadas, sem exclusao de bytes externos e sem ativacao automatica.
import {authenticateAccess,SecurityError} from "../../src/r7/security.mjs";
import {assertSessionActive} from "../../src/r7/iam.mjs";
import {DomainError,identifier,hashIntent,requireBatch} from "../../src/r7/domain.mjs";
import {batchRuntimeAllowed} from "./f11-batched-import.mjs";
import {countUnverifiedLegacyAttachments} from "../../src/r7/legacy-import-release.mjs";
import {driveFileRuntime,sha256} from "./f8-drive-service.mjs";
import {driveUpload} from "./f8-drive-service.mjs";

const PROD="https://licita.lunaris.dev.br";
const ROUTE=/^\/api\/v1\/companies\/([A-Za-z0-9_-]{1,128})\/legacy-attachments\/(list|upload|progress)$/;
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
function header(request){
 const h=request.headers;
 const ref=identifier(h.get("x-f11-reference-id"));
 const intent=identifier(h.get("x-doc-intent"));
 const name=h.get("x-doc-name")||"";
 const hash=h.get("x-content-sha256")||"";
 const raw=h.get("content-length")||"",size=Number(raw);
 if(h.get("content-type")!=="application/pdf"||
  !/^[1-9][0-9]{0,7}$/.test(raw)||!Number.isInteger(size)||size>LIMIT||
  !HEX.test(hash)||!name||name.length>255||name!==name.trim()||
  name.includes("/")||name.includes("\\")||!request.body)
  throw new DomainError("f11_invalid_pdf",400);
 return {ref,intent,name,size,hash};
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
function add(cmd,db,sql,...args){cmd.push(db.prepare(sql).bind(...args));}
export function createF11AttachmentHandler({fetchKeys,uploadToDrive=driveUpload}={}){
 return async function(request,env){
  let url;try{url=new URL(request.url);}catch{return null;}
  const match=ROUTE.exec(url.pathname);if(!match)return null;
  const [,company,action]=match;
  const method=action==="upload"?"POST":"GET";
  if(request.method!==method||url.search||url.hash)
   return respond({error:"method_not_allowed"},405);
  try{
   if(!batchRuntimeAllowed(request,env,company)||
    env.LICITA_PROD_F11_ATTACHMENT_RECONCILE_ENABLED!=="f11_documents_once"||
    driveFileRuntime(request,env)!=="prod_drive")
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
   const m=header(request),db=env.DB;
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
   // Rejeita corpo que nao corresponda a um PDF com digest informado.
   // Limite ja validado antes da leitura; nenhuma URL historica e buscada.
   const bytes=new Uint8Array(await request.clone().arrayBuffer());
   if(bytes.length!==m.size||bytes.length<5||
    String.fromCharCode(...bytes.subarray(0,5))!=="%PDF-"||
    await sha256(bytes)!==m.hash)
    throw new DomainError("f11_pdf_integrity_mismatch",409);
   // Reserva uma intencao ANTES do efeito externo. Em falha, nao reenviar
   // automaticamente: Drive pode ter recebido bytes sem confirmacao D1.
   const reserved=await db.prepare("INSERT INTO operacoes "+
    "(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) "+
    "VALUES(?,?,'F11_RECONCILIAR_DOCUMENTO',?,?,'PENDENTE','NATIVO','VALIDADO')")
    .bind(m.intent,company,fingerprint,actor).run();
   if(reserved?.meta?.changes!==1)
    throw new DomainError("f11_intent_requires_review",409);
   const doc=crypto.randomUUID(),version=crypto.randomUUID(),link=crypto.randomUUID(),
    location=crypto.randomUUID();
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
   const cmds=[];
   add(cmds,db,"UPDATE operacoes SET estado='CONCLUIDA' WHERE id=? AND empresa_id=? "+
    "AND tipo='F11_RECONCILIAR_DOCUMENTO' AND estado='PENDENTE' "+
    "AND hash_pedido=? AND ator_id=?",m.intent,company,fingerprint,actor);
   add(cmds,db,"INSERT INTO documentos(id,empresa_id,tipo,titulo,operacao_id,conferencia) "+
    "VALUES(?,?,?,?,?,'VALIDADO')",doc,company,spec.kind,m.name,m.intent);
   add(cmds,db,"INSERT INTO documento_versoes(id,empresa_id,documento_id,numero_versao,"+
    "nome_original,mime_type,tamanho_bytes,sha256,enviado_por,estado_integridade,"+
    "operacao_id,conferencia) VALUES(?,?,?,1,?,?,?,?,?,'PENDENTE',?,'VALIDADO')",
    version,company,doc,m.name,"application/pdf",m.size,m.hash,actor,m.intent);
   add(cmds,db,"INSERT INTO documento_localizacoes(id,empresa_id,versao_id,provedor,"+
    "drive_file_id,status,operacao_id,conferencia) "+
    "VALUES(?,?,?,'DRIVE',?,'PENDENTE',?,'VALIDADO')",
    location,company,version,driveId,m.intent);
   add(cmds,db,"UPDATE documento_localizacoes SET status='VERIFICADO',"+
    "hash_verificado=?,tamanho_verificado=?,"+
    "verificado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') "+
    "WHERE id=? AND empresa_id=? AND status='PENDENTE'",
    m.hash,m.size,location,company);
   add(cmds,db,"UPDATE documento_versoes SET estado_integridade='VERIFICADO',"+
    "versao=versao+1 WHERE id=? AND empresa_id=? AND estado_integridade='PENDENTE'",
    version,company);
   add(cmds,db,"UPDATE documentos SET versao_corrente_id=?,versao=versao+1 "+
    "WHERE id=? AND empresa_id=? AND versao_corrente_id IS NULL",
    version,doc,company);
   add(cmds,db,"INSERT INTO documento_vinculos(id,empresa_id,documento_id,papel,"+
    spec.column+",ativo,operacao_id,conferencia) VALUES(?,?,?,?,?,1,?,'VALIDADO')",
    link,company,doc,spec.role,row.id_destino,m.intent);
   // A referencia so pode ser resolvida pelo MESMO job em CONFERENCIA,
   // quando a empresa ainda estiver inativa e houver um owner tipado.
   add(cmds,db,"UPDATE legado_anexos_pendentes SET estado='VERIFICADO',documento_versao_id=? "+
    "WHERE id=? AND empresa_id=? AND lote_id=? AND estado='PENDENTE' "+
    "AND documento_versao_id IS NULL AND EXISTS(SELECT 1 FROM f11_migracao_jobs j "+
    "JOIN empresas e ON e.id=j.empresa_id WHERE j.id=? AND j.empresa_id=? "+
    "AND j.estado='CONFERENCIA' AND e.ativo=0)",
    version,row.id,company,job.id,job.id,company);
   let result;
   try{result=await db.batch(cmds);}
   catch{throw new DomainError("f11_db_uncertain_check_progress",409);}
   if(result?.length!==cmds.length||
    result.some(r=>r?.success!==true||r.meta?.changes!==1))
    throw new DomainError("f11_db_uncertain_check_progress",409);
   return respond({referenceId:m.ref,intentId:m.intent,verified:true,replayed:false},201);
  }catch(e){
   if(e instanceof SecurityError)return respond({error:"access_denied"},e.status===401?401:403);
   if(e instanceof DomainError)return respond({error:e.code},
    e.status>=400&&e.status<=503?e.status:400);
   return respond({error:"f11_attachment_unavailable"},503);
  }
 };
}
