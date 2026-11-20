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
 if(result?.length!==statements.length||result.some(r=>
  r?.success!==true||r.meta?.changes!==1))
  throw new DomainError("f11_db_uncertain_check_progress",409);
 return {referenceId:plan.referenceId,intentId:intent,verified:true};
}
