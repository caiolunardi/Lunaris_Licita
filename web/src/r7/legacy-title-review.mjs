// R158 financeiro — conferência INDIVIDUAL de título migrado (LEGADO) declarado em aberto.
// Nunca altera valores, vencimento, partes ou metadados históricos de pagamento
// (protegidos por trg_r4_*); só passa conferencia PENDENTE → VALIDADO, com motivo,
// ator, operação e evento de auditoria. Não há promoção em lote.
// Depois da conferência a view v_titulos_situacao devolve ABERTO e o título pode
// ser pago pelo comando oficial recordPayment (que exige NATIVO ou VALIDADO).
import {requireCompanyRole} from "./security.mjs";
import {DomainError,strictlyObject,identifier,positiveInt,hashIntent,
 replayOrConflict,requireBatch} from "./domain.mjs";
const FIELDS=new Set(["intentId","tituloId","expectedVersion","motivo"]);
const ACTIVE_PAYMENT="EXISTS(SELECT 1 FROM titulo_baixas b WHERE b.titulo_id=t.id "+
 "AND b.empresa_id=t.empresa_id AND b.tipo='QUITACAO' AND NOT EXISTS(SELECT 1 FROM "+
 "titulo_baixas d WHERE d.baixa_original_id=b.id AND d.empresa_id=b.empresa_id AND d.tipo='DESFAZIMENTO'))";
/** Diagnóstico de elegibilidade (também usado pela ficha do título). */
export function legacyReviewBlocker(t,{activePayment=false,purchaseConfirmed=true}={}){
 if(!t)return "titulo_inexistente";
 if(t.origem_dado!=="LEGADO")return "titulo_nao_migrado";
 if(t.conferencia!=="PENDENTE")return "titulo_ja_conferido_ou_inconsistente";
 if(t.cancelado!==0)return "titulo_cancelado";
 // Auditoria 27/11: título pago no legado também pode ser conferido (confirma os dados do
 // título; a baixa legada append-only permanece como está). Status desconhecido nunca.
 if(t.pago_legado_status!=="NAO"&&t.pago_legado_status!=="SIM")return "situacao_legada_nao_aberta";
 if(t.pago_legado_status==="NAO"&&activePayment)return "titulo_com_baixa_legada";
 if(!Number.isSafeInteger(t.valor_nominal_cent)||t.valor_nominal_cent<=0||
  typeof t.vencimento!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(t.vencimento))return "valor_ou_vencimento_ausente";
 if(t.tipo==="DIVERSO"&&(!String(t.beneficiario||"").trim()||!String(t.categoria_despesa||"").trim()||
  t.compra_id||t.fornecedor_id))return "classificacao_diversa_incompleta";
 if(t.tipo==="FORNECEDOR"&&(String(t.beneficiario||"").trim()||String(t.categoria_despesa||"").trim()))
  return "classificacao_fornecedor_mista";
 if(t.tipo==="FORNECEDOR"&&!t.fornecedor_id&&!String(t.fornecedor_nome_original||"").trim())
  return "fornecedor_nao_identificado";
 if(t.compra_id&&!purchaseConfirmed)return "compra_vinculada_nao_confirmada";
 return null;
}
export async function reviewLegacyTitle(db,principal,companyId,body){
 requireBatch(db);
 const actor=await requireCompanyRole(db,principal,companyId,"write");
 strictlyObject(body,FIELDS);
 const intent=identifier(body.intentId),title=identifier(body.tituloId);
 if(!positiveInt(body.expectedVersion))throw new DomainError("invalid_version");
 const reason=typeof body.motivo==="string"?body.motivo.trim():"";
 if(reason.length<5||reason.length>1000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(reason))
  throw new DomainError("title_reason_required");
 const hash=await hashIntent("CONFERIR_TITULO_LEGADO",[title,body.expectedVersion,reason]);
 const prior=await replayOrConflict(db,companyId,intent,hash,"CONFERIR_TITULO_LEGADO");
 if(prior)return prior;
 const t=await db.prepare("SELECT t.id,t.tipo,t.beneficiario,t.categoria_despesa,t.compra_id,"+
  "t.fornecedor_id,t.fornecedor_nome_original,t.valor_nominal_cent,t.vencimento,t.cancelado,"+
  "t.pago_legado_status,t.origem_dado,t.conferencia,t.versao,"+ACTIVE_PAYMENT+" AS baixa_ativa,"+
  "(t.compra_id IS NULL OR EXISTS(SELECT 1 FROM compras c WHERE c.id=t.compra_id AND "+
  "c.empresa_id=t.empresa_id AND c.fornecedor_id=t.fornecedor_id AND c.situacao='CONFIRMADA')) AS compra_ok "+
  "FROM titulos_pagar t WHERE t.id=? AND t.empresa_id=?").bind(title,companyId).first();
 if(!t)throw new DomainError("entity_unavailable",404);
 if(t.versao!==body.expectedVersion)throw new DomainError("version_conflict",409);
 const blocker=legacyReviewBlocker(t,{activePayment:t.baixa_ativa===1,purchaseConfirmed:t.compra_ok===1});
 if(blocker){const e=new DomainError("legacy_review_not_allowed",409);e.detail=blocker;throw e;}
 const update=db.prepare("UPDATE titulos_pagar SET conferencia='VALIDADO',versao=versao+1,"+
  "operacao_id=?,atualizado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') "+
  "WHERE id=? AND empresa_id=? AND versao=? AND origem_dado='LEGADO' AND conferencia='PENDENTE' "+
  "AND cancelado=0 AND (pago_legado_status='SIM' OR (pago_legado_status='NAO' AND NOT "+
   ACTIVE_PAYMENT.replaceAll("t.id","titulos_pagar.id").replaceAll("t.empresa_id","titulos_pagar.empresa_id")+"))"+
  " AND NOT EXISTS(SELECT 1 FROM operacoes o WHERE o.id=?)")
  .bind(intent,title,companyId,body.expectedVersion,intent);
 const journal=db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,"+
  "plano_json,origem_dado,conferencia) SELECT ?,?,'CONFERIR_TITULO_LEGADO',?,?,'CONCLUIDA',?,"+
  "'NATIVO','VALIDADO' FROM titulos_pagar t WHERE t.id=? AND t.empresa_id=? AND t.versao=? "+
  "AND t.operacao_id=? AND t.conferencia='VALIDADO'")
  .bind(intent,companyId,hash,actor.userId,JSON.stringify({motivo:reason,conferenciaAnterior:"PENDENTE"}),
   title,companyId,body.expectedVersion+1,intent);
 const audit=db.prepare("INSERT INTO eventos_auditoria(id,empresa_id,tipo_entidade,entidade_id_texto,"+
  "acao,ator_id,resumo,operacao_id,origem_dado,conferencia) SELECT ?,?,'TITULO_PAGAR',?,"+
  "'CONFERIR_TITULO_LEGADO',?,?,?,'NATIVO','VALIDADO' FROM operacoes WHERE id=? AND empresa_id=? "+
  "AND tipo='CONFERIR_TITULO_LEGADO'")
  .bind(crypto.randomUUID(),companyId,title,actor.userId,
   ("Conferência individual de título migrado: "+reason).slice(0,500),intent,intent,companyId);
 let res;
 try{res=await db.batch([update,journal,audit]);}
 catch{throw new DomainError("legacy_review_conflict",409);}
 if(!Array.isArray(res)||res.length!==3||res.some(x=>x?.meta?.changes!==1)){
  const raced=await replayOrConflict(db,companyId,intent,hash,"CONFERIR_TITULO_LEGADO");
  if(raced)return raced;
  throw new DomainError("legacy_review_conflict",409);
 }
 return {replayed:false,intentId:intent,tituloId:title,newVersion:body.expectedVersion+1,
  conferencia:"VALIDADO"};
}
