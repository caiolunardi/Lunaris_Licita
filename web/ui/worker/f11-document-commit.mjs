// F11D: commit documental identico para upload novo e recuperacao de copia Drive.
// NUNCA executa upload nem exclui arquivos externos. O D1.batch e atomico.
import {DomainError,identifier} from "../../src/r7/domain.mjs";

const HASH=/^[a-f0-9]{64}$/;
const add=(out,db,sql,...args)=>out.push(db.prepare(sql).bind(...args));
export async function finalizeF11DriveAttachment(db,company,jobId,actor,intent,hash,plan,fileId,spec){
 for(const x of [company,jobId,actor,intent,plan?.referenceId,
  plan?.documentId,plan?.versionId,plan?.linkId,plan?.locationId,
  plan?.ownerId])identifier(x);
 if(!HASH.test(hash||"")||!HASH.test(plan.sha256||"")||
  typeof plan.name!=="string"||!plan.name||plan.name.length>255||
  !Number.isSafeInteger(plan.size)||plan.size<5||plan.size>8*1024*1024||
  typeof fileId!=="string"||!/^[A-Za-z0-9_-]{5,200}$/.test(fileId)||
  !["BOLETO","COMPROVANTE_PAGAMENTO","PROPOSTA"].includes(spec?.role)||
  !["titulo_pagar_id","licitacao_id"].includes(spec?.column))
  throw new DomainError("f11_invalid_commit_plan",409);
 // Readback excepcional: D1 pode informar meta.changes diferente de 1 em
 // statements com triggers. NUNCA considerar changes=0/2 como prova de
 // sucesso; exigir o grafo documental COMPLETO, vinculacao e bloqueio do job.
 async function confirmedByReadback(){
  const ownerCol=spec.column; // whitelist validada antes de montar SQL
  const row=await db.prepare(
   "SELECT 1 AS verified FROM operacoes o "+
   "JOIN documentos d ON d.empresa_id=o.empresa_id AND d.operacao_id=o.id "+
   "JOIN documento_versoes v ON v.empresa_id=d.empresa_id AND v.documento_id=d.id "+
   "JOIN documento_localizacoes l ON l.empresa_id=v.empresa_id AND l.versao_id=v.id "+
   "JOIN documento_vinculos k ON k.empresa_id=d.empresa_id AND k.documento_id=d.id "+
   "JOIN legado_anexos_pendentes a ON a.empresa_id=d.empresa_id AND "+
   "a.documento_versao_id=v.id "+
   "JOIN migracao_referencias m ON m.empresa_id=a.empresa_id AND "+
   "m.lote_id=a.lote_id AND m.tipo_origem=a.aba AND "+
   "m.id_origem_estavel=a.id_origem "+
   "JOIN f11_migracao_jobs j ON j.id=a.lote_id AND j.empresa_id=a.empresa_id "+
   "JOIN empresas e ON e.id=j.empresa_id "+
   "WHERE o.empresa_id=? AND o.id=? AND o.tipo='F11_RECONCILIAR_DOCUMENTO' "+
   "AND o.estado='CONCLUIDA' AND o.hash_pedido=? AND o.ator_id=? "+
   "AND d.id=? AND d.tipo=? AND d.titulo=? AND d.versao_corrente_id=? "+
   "AND v.id=? AND v.operacao_id=o.id AND v.estado_integridade='VERIFICADO' "+
   "AND v.sha256=? AND v.tamanho_bytes=? AND v.enviado_por=? "+
   "AND l.id=? AND l.operacao_id=o.id AND l.provedor='DRIVE' "+
   "AND l.drive_file_id=? AND l.status='VERIFICADO' "+
   "AND l.hash_verificado=? AND l.tamanho_verificado=? "+
   "AND l.verificado_em IS NOT NULL "+
   "AND k.id=? AND k.operacao_id=o.id AND k.papel=? AND k.ativo=1 "+
   "AND k."+ownerCol+"=? "+
   "AND a.id=? AND a.lote_id=? AND a.estado='VERIFICADO' "+
   "AND m.id_destino=? AND j.estado='CONFERENCIA' "+
   "AND j.cursor=j.total_statements AND e.ativo=0 LIMIT 1")
   .bind(company,intent,hash,actor,plan.documentId,spec.kind,plan.name,
    plan.versionId,plan.versionId,plan.sha256,plan.size,actor,
    plan.locationId,fileId,plan.sha256,plan.size,plan.linkId,spec.role,
    plan.ownerId,plan.referenceId,jobId,plan.ownerId).first();
  return row?.verified===1;
 }
 const statements=[];
 add(statements,db,"UPDATE operacoes SET estado='CONCLUIDA' WHERE id=? AND empresa_id=? "+
  "AND tipo='F11_RECONCILIAR_DOCUMENTO' AND estado='PENDENTE' "+
  "AND hash_pedido=? AND ator_id=?",intent,company,hash,actor);
 add(statements,db,"INSERT INTO documentos(id,empresa_id,tipo,titulo,operacao_id,conferencia) "+
  "VALUES(?,?,?,?,?,'VALIDADO')",plan.documentId,company,spec.kind,plan.name,intent);
 add(statements,db,"INSERT INTO documento_versoes(id,empresa_id,documento_id,numero_versao,"+
  "nome_original,mime_type,tamanho_bytes,sha256,enviado_por,estado_integridade,"+
  "operacao_id,conferencia) VALUES(?,?,?,1,?,?,?,?,?,'PENDENTE',?,'VALIDADO')",
  plan.versionId,company,plan.documentId,plan.name,"application/pdf",
  plan.size,plan.sha256,actor,intent);
 add(statements,db,"INSERT INTO documento_localizacoes(id,empresa_id,versao_id,provedor,"+
  "drive_file_id,status,operacao_id,conferencia) "+
  "VALUES(?,?,?,'DRIVE',?,'PENDENTE',?,'VALIDADO')",
  plan.locationId,company,plan.versionId,fileId,intent);
 add(statements,db,"UPDATE documento_localizacoes SET status='VERIFICADO',"+
  "hash_verificado=?,tamanho_verificado=?,"+
  "verificado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') "+
  "WHERE id=? AND empresa_id=? AND status='PENDENTE'",
  plan.sha256,plan.size,plan.locationId,company);
 add(statements,db,"UPDATE documento_versoes SET estado_integridade='VERIFICADO',"+
  "versao=versao+1 WHERE id=? AND empresa_id=? AND estado_integridade='PENDENTE'",
  plan.versionId,company);
 add(statements,db,"UPDATE documentos SET versao_corrente_id=?,versao=versao+1 "+
  "WHERE id=? AND empresa_id=? AND versao_corrente_id IS NULL",
  plan.versionId,plan.documentId,company);
 add(statements,db,"INSERT INTO documento_vinculos(id,empresa_id,documento_id,papel,"+
  spec.column+",ativo,operacao_id,conferencia) VALUES(?,?,?,?,?,1,?,'VALIDADO')",
  plan.linkId,company,plan.documentId,spec.role,plan.ownerId,intent);
 add(statements,db,"UPDATE legado_anexos_pendentes SET estado='VERIFICADO',documento_versao_id=? "+
  "WHERE id=? AND empresa_id=? AND lote_id=? AND estado='PENDENTE' "+
  "AND documento_versao_id IS NULL AND EXISTS(SELECT 1 FROM f11_migracao_jobs j "+
  "JOIN empresas e ON e.id=j.empresa_id WHERE j.id=? AND j.empresa_id=? "+
  "AND j.estado='CONFERENCIA' AND j.cursor=j.total_statements AND e.ativo=0)",
  plan.versionId,plan.referenceId,company,jobId,jobId,company);
 let result;
 try{result=await db.batch(statements);}
 catch{throw new DomainError("f11_db_uncertain_check_progress",409);}
 // Se houver resposta de batch inconsistente, nunca reenviar. O commit pode
 // ter ocorrido e precisa ser confirmado por leitura do D1.
 if(result?.length!==statements.length||result.some(r=>r?.success!==true))
  throw new DomainError("f11_db_uncertain_check_progress",409);
 // Quando todas as 9 instrucoes foram aceitas, mas a contagem de changes
 // divergiu, uma leitura transacional forte confirma (ou rejeita) o commit.
 // Sem readback integral, continuar retornando 409; jamais reenviar Drive.
 if(result.some(r=>r?.meta?.changes!==1)){
  let complete=false;
  try{complete=await confirmedByReadback();}catch{/* outcome uncertain */}
  if(!complete)throw new DomainError("f11_db_uncertain_check_progress",409);
 }
 return {referenceId:plan.referenceId,intentId:intent,verified:true};
}
