// F7X: comprovantes vinculados ao fato financeiro, com bytes no Drive F8 da empresa.
// NÃO torna comprovante um crédito bancário automaticamente; valor e conferência
// são fatos independentes. Sem URL pública, sem deletar arquivos em falha do D1.
import {authenticateAccess,requireCompanyRole,SecurityError} from "../../src/r7/security.mjs";
import {assertSessionActive,requireEntityPermission,requireDocumentPermission} from "../../src/r7/iam.mjs";
import {DomainError,identifier,hashIntent,replayOrConflict,requireBatch} from "../../src/r7/domain.mjs";
import {driveUpload,driveDownload,getConnection} from "./f8-drive-service.mjs";
import {parentGate} from "./f8-files.mjs";

const ROUTE=/^\/api\/v1\/companies\/([A-Za-z0-9_-]{1,128})\/finance-evidence\/(titulo|baixa|recorrencia|conta|credito|receita-regra|receita-lancamento|receita-evento|file)\/([A-Za-z0-9_-]{1,128})(?:\/(content))?$/;
const FIELDS={
 titulo:{table:"titulos_pagar",column:"titulo_pagar_id",parent:"titulo_pagar"},
 baixa:{table:"titulo_baixas",column:"titulo_baixa_id",parent:"titulo_baixa"},
 recorrencia:{table:"recorrencias",column:"recorrencia_id",permission:"RECORRENCIA"},
 conta:{table:"contas_receber",column:"conta_receber_id",parent:"conta_receber"},
 credito:{table:"recebimentos",column:"recebimento_id",parent:"recebimento"},
 "receita-regra":{table:"fluxo_receita_regras",column:"receita_regra_id"},
 "receita-lancamento":{table:"fluxo_receita_lancamentos",column:"receita_lancamento_id"},
 "receita-evento":{table:"fluxo_receita_eventos",column:"receita_evento_id"}
};
const MIME=new Set(["application/pdf","image/png","image/jpeg","text/plain","application/xml"]);
const H={"cache-control":"private, no-store, max-age=0","vary":"cf-access-jwt-assertion",
 "x-content-type-options":"nosniff","x-frame-options":"DENY",
 "referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; frame-ancestors 'none'"};
const CODES=new Set(["finance_evidence_unavailable","finance_evidence_invalid","finance_evidence_uncertain",
 "finance_drive_required","finance_evidence_missing","finance_evidence_limit",
 "finance_evidence_conflict","drive_folder_required","drive_integrity_conflict",
 "drive_not_connected","drive_upload_uncertain","drive_unavailable","idempotency_conflict",
 "drive_reconnect_required","drive_token_rejected","drive_object_unavailable","document_not_available",
 "invalid_origin","invalid_token","access_token_required","invalid_session",
 "session_revoked","forbidden","entity_unavailable","invalid_id"]);
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{...H,
 "content-type":"application/json; charset=utf-8"}});
const err=(e)=>{
 if(e instanceof DomainError||e instanceof SecurityError)
  return json({error:CODES.has(e.code)?e.code:"request_rejected"},
   Number.isInteger(e.status)&&e.status>=400&&e.status<=503?e.status:400);
 return json({error:"finance_evidence_unavailable"},503);
};
function enabled(req,env){
 const u=new URL(req.url);
 return !!env?.DB?.prepare&&!!env.DB.batch&&
  env?.APP_ORIGIN===u.origin&&u.origin==="https://licita.lunaris.dev.br"&&
  env.LICITA_PROD_INCOME_ENABLED==="finance_income_v1"&&
  env.LICITA_PROD_F3F7_ENABLED==="f3_f7_live"&&
  env.LICITA_DRIVE_CONNECT_ENABLED==="f8_drive_connect_v1"&&
  env.ACCESS_JWKS_PIN===undefined&&env.A2_HML_ENABLED===undefined;
}
async function allowOwner(db,principal,company,type,id,action){
 const spec=FIELDS[type];
 if(!spec)throw new DomainError("finance_evidence_invalid",400);
 identifier(id);
 if(spec.parent)await parentGate(db,principal,company,spec.parent,id,action);
 else if(spec.permission)await requireEntityPermission(db,principal,company,spec.permission,id,action);
 const row=await db.prepare("SELECT id"+(type==="titulo"?",recorrencia_id":"")+" FROM "+spec.table+
  " WHERE id=? AND empresa_id=?").bind(id,company).first();
 if(!row)throw new DomainError("finance_evidence_missing",404);
 if(type==="titulo"&&row.recorrencia_id)
  await requireEntityPermission(db,principal,company,"RECORRENCIA",row.recorrencia_id,action);
 return spec;
}
function metadata(request){
 const h=request.headers;
 const intent=identifier(h.get("x-fin-intent"));
 const name=h.get("x-fin-name"),mime=(h.get("content-type")||"").toLowerCase(),
  digest=h.get("x-fin-sha256"),length=h.get("content-length"),
  size=Number(length);
 if(!name||name.length>180||name.trim()!==name||/[\/\\\u0000-\u001f\u007f]/.test(name)||
  !MIME.has(mime)||!length||!/^[1-9][0-9]{0,7}$/.test(length)||
  !Number.isSafeInteger(size)||size>8*1024*1024||
  !/^[a-f0-9]{64}$/.test(digest||"")||!request.body)
  throw new DomainError("finance_evidence_invalid",400);
 return {intent,name,mime,digest,size};
}
async function list(db,principal,company,type,id){
 const spec=await allowOwner(db,principal,company,type,id,"READ");
 const data=(await db.prepare("SELECT id,nome_original,mime_type,tamanho_bytes,sha256,criado_em "+
  "FROM financeiro_anexos WHERE empresa_id=? AND "+spec.column+"=? "+
  "ORDER BY criado_em DESC,id DESC LIMIT 101").bind(company,id).all())?.results||[];
 if(data.length>100)throw new DomainError("finance_evidence_limit",409);
 return {items:data,documents:await linkedDocuments(db,principal,company,spec,id)};
}
// Auditoria 27/11: documentos do acervo (F8/F11, ex.: 17 PDFs migrados do legado) vinculados
// ao mesmo registro por documento_vinculos. Antes, a ficha listava só financeiro_anexos e os
// boletos/comprovantes migrados ficavam invisíveis nela. Somente leitura; cada documento passa
// pela ACL de documento e versão; os bytes continuam servidos pela rota oficial F8 (hash conferido).
const LINK_COLUMNS=new Set(["titulo_pagar_id","titulo_baixa_id","conta_receber_id","recebimento_id"]);
async function linkedDocuments(db,principal,company,spec,id){
 if(!LINK_COLUMNS.has(spec.column))return [];
 const rows=(await db.prepare("SELECT d.id AS documento_id,k.papel,d.titulo,d.versao_corrente_id AS versao_id,"+
  "v.nome_original,v.mime_type,v.tamanho_bytes,v.sha256,v.estado_integridade "+
  "FROM documento_vinculos k JOIN documentos d ON d.id=k.documento_id AND d.empresa_id=k.empresa_id "+
  "JOIN documento_versoes v ON v.id=d.versao_corrente_id AND v.empresa_id=d.empresa_id "+
  "WHERE k.empresa_id=? AND k."+spec.column+"=? AND k.ativo=1 ORDER BY k.papel,d.id LIMIT 51")
  .bind(company,id).all())?.results||[];
 if(rows.length>50)throw new DomainError("finance_evidence_limit",409);
 const out=[];
 for(const r of rows){
  try{
   await requireDocumentPermission(db,principal,company,r.documento_id,"READ");
   await requireEntityPermission(db,principal,company,"DOCUMENTO_VERSAO",r.versao_id,"READ");
   out.push({...r,href:"/api/v1/companies/"+encodeURIComponent(company)+"/files/"+
    encodeURIComponent(r.documento_id)+"/versions/"+encodeURIComponent(r.versao_id)+"/content"});
  }catch(e){
   if(!(e instanceof DomainError||e instanceof SecurityError))throw e;
   if(e.status===401)throw e;
  }
 }
 return out;
}
async function upload(db,env,principal,actor,company,type,id,request){
 requireBatch(db);
 const spec=await allowOwner(db,principal,company,type,id,"WRITE"),
  meta=metadata(request);
 const connection=await getConnection(db,company);
 if(!connection?.pasta_id)throw new DomainError("finance_drive_required",409);
 const hash=await hashIntent("F7_COMPROVANTE_FIN",
  [type,id,meta.name,meta.mime,meta.digest,meta.size]);
 const prior=await replayOrConflict(db,company,meta.intent,hash,"F7_COMPROVANTE_FIN");
 if(prior)return {replayed:true,intentId:meta.intent};
 const evidenceId=crypto.randomUUID();
 const fileId=await driveUpload(db,env,company,request,meta.name,meta.mime,meta.size,
  evidenceId,"evidence-v1",meta.digest);
 // Revalidação protege contra revogação do vínculo durante o upload externo.
 const fresh=await requireCompanyRole(db,principal,company,"write");
 if(fresh.userId!==actor.userId)
  throw new DomainError("finance_evidence_uncertain",409);
 await allowOwner(db,principal,company,type,id,"WRITE");
 const statements=[
  db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,"+
   "origem_dado,conferencia) VALUES(?,?,'F7_COMPROVANTE_FIN',?,?,'CONCLUIDA','NATIVO','VALIDADO')")
   .bind(meta.intent,company,hash,actor.userId),
  db.prepare("INSERT INTO financeiro_anexos(id,empresa_id,"+spec.column+","+
   "nome_original,mime_type,tamanho_bytes,sha256,drive_file_id,enviado_por,operacao_id) "+
   "VALUES(?,?,?,?,?,?,?,?,?,?)")
   .bind(evidenceId,company,id,meta.name,meta.mime,meta.size,meta.digest,fileId,actor.userId,meta.intent),
  db.prepare("INSERT INTO eventos_auditoria(id,empresa_id,tipo_entidade,entidade_id_texto,acao,"+
   "ator_id,resumo,operacao_id,origem_dado,conferencia) "+
   "VALUES(?,?,?,?,?,?,?,?,'NATIVO','VALIDADO')")
   .bind(crypto.randomUUID(),company,"COMPROVANTE_FINANCEIRO",evidenceId,"ANEXAR",
    actor.userId,"Comprovante financeiro armazenado no Google Drive",meta.intent)
 ];
 let out;
 try{out=await db.batch(statements);}
 catch{throw new DomainError("finance_evidence_uncertain",409);}
 if(out?.length!==3||out.some(x=>x?.meta?.changes!==1))
  throw new DomainError("finance_evidence_uncertain",409);
 return {id:evidenceId,replayed:false,intentId:meta.intent,sha256:meta.digest};
}
async function download(db,env,principal,company,id){
 const file=await db.prepare("SELECT * FROM financeiro_anexos WHERE id=? AND empresa_id=?")
  .bind(id,company).first();
 if(!file)throw new DomainError("finance_evidence_missing",404);
 const target=Object.entries(FIELDS).find(([,v])=>file[v.column]!==null&&file[v.column]!==undefined);
 if(!target)throw new DomainError("finance_evidence_missing",404);
 await allowOwner(db,principal,company,target[0],file[target[1].column],"READ");
 const data=await driveDownload(db,env,company,file.drive_file_id,
  file.tamanho_bytes,file.sha256);
 const ext=file.mime_type==="application/pdf"?".pdf":
  file.mime_type==="image/png"?".png":
  file.mime_type==="image/jpeg"?".jpg":
  file.mime_type==="application/xml"?".xml":".txt";
 return new Response(data,{status:200,headers:{...H,
  "content-type":file.mime_type,
  "content-disposition":'attachment; filename="comprovante-'+id.slice(0,8)+ext+'"',
  "content-length":String(data.byteLength)}});
}
export function createFinanceEvidenceHandler({fetchKeys}={}){
 return async(request,env)=>{
  const u=new URL(request.url),match=ROUTE.exec(u.pathname);
  if(!match)return null;
  const [,company,type,id,action]=match;
  if((type==="file"&&action!=="content")||(type!=="file"&&action)||
   !["GET","POST"].includes(request.method)||(type==="file"&&request.method!=="GET"))
   return json({error:"method_not_allowed"},405);
  try{
   if(!enabled(request,env))throw new SecurityError("finance_evidence_unavailable",503);
   if(u.search)throw new DomainError("finance_evidence_invalid",400);
   if(request.method==="POST"&&(request.headers.get("origin")!==env.APP_ORIGIN||
    u.origin!==env.APP_ORIGIN))throw new SecurityError("invalid_origin",403);
   const principal=await authenticateAccess(request,env,fetchKeys||fetch);
   await assertSessionActive(env.DB,principal);
   const actor=await requireCompanyRole(env.DB,principal,company,request.method==="POST"?"write":"read");
   if(type==="file")return await download(env.DB,env,principal,company,id);
   if(request.method==="GET")return json(await list(env.DB,principal,company,type,id));
   return json(await upload(env.DB,env,principal,actor,company,type,id,request),201);
  }catch(e){return err(e);}
 };
}
