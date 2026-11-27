// R159C / L5 — conferência INDIVIDUAL de regra recorrente migrada (LEGADO_PENDENTE).
// A regra passa a operar pelos comandos oficiais (gerar mês, reajustar valor futuro,
// definir último mês) sem perder a procedência LEGADO nem a evidência original:
//  - no legado (Apps Script 0.7.0) `ultima_competencia` era o MÊS FINAL da regra; no
//    domínio atual é a última competência MATERIALIZADA. A conferência traduz isso de
//    forma auditada: o mês final legado vira uma revisão ENCERRAR (append-only) e
//    `ultima_competencia` passa a ser a maior competência já existente em títulos;
//  - o valor anterior, o mês final legado e a competência materializada ficam no diário
//    (plano_json) e no evento de auditoria;
//  - nenhum título é criado, alterado, pago ou cancelado. Os títulos já migrados da regra
//    continuam com a própria conferência individual.
// Bloqueia (sem escrita) regra inválida, inconsistente, já conferida ou com títulos
// depois do mês final declarado pelo legado.
import {requireCompanyRole} from "./security.mjs";
import {DomainError,strictlyObject,identifier,positiveInt,money,dateCivil,
 dueDateForCompetence,hashIntent,replayOrConflict,requireBatch} from "./domain.mjs";
const FIELDS=new Set(["intentId","recorrenciaId","expectedVersion","motivo"]);
const MONTH=/^\d{4}-(0[1-9]|1[0-2])$/;
/** Diagnóstico de elegibilidade, também usado pela ficha da regra. */
export function legacyRecurrenceBlocker(rule,{maxCompetence=null,validTitles=true}={}){
 if(!rule)return "regra_inexistente";
 if(rule.origem_dado!=="LEGADO")return "regra_nao_migrada";
 if(rule.conferencia!=="PENDENTE"||rule.estado!=="LEGADO_PENDENTE")return "regra_ja_conferida_ou_inconsistente";
 if(!money(rule.valor_atual_cent)||!positiveInt(rule.valor_atual_cent))return "valor_ausente";
 if(!Number.isInteger(rule.dia_vencimento)||rule.dia_vencimento<1||rule.dia_vencimento>31)return "dia_invalido";
 if(!dateCivil(rule.primeiro_vencimento))return "primeiro_vencimento_invalido";
 if(!String(rule.beneficiario||"").trim()||!String(rule.categoria_despesa||"").trim())return "classificacao_incompleta";
 if(rule.ultima_competencia!==null&&rule.ultima_competencia!==undefined&&!MONTH.test(rule.ultima_competencia))
  return "mes_final_legado_invalido";
 if(rule.ultima_competencia&&rule.ultima_competencia<rule.primeiro_vencimento.slice(0,7))
  return "mes_final_antes_do_inicio";
 if(!validTitles)return "titulos_da_regra_inconsistentes";
 if(maxCompetence!==null&&!MONTH.test(maxCompetence))return "titulos_da_regra_inconsistentes";
 if(maxCompetence&&rule.ultima_competencia&&maxCompetence>rule.ultima_competencia)
  return "titulos_depois_do_mes_final_legado";
 return null;
}
export async function reviewLegacyRecurrence(db,principal,companyId,body){
 requireBatch(db);
 const actor=await requireCompanyRole(db,principal,companyId,"write");
 strictlyObject(body,FIELDS);
 const intent=identifier(body.intentId),rec=identifier(body.recorrenciaId);
 if(!positiveInt(body.expectedVersion))throw new DomainError("invalid_version");
 const reason=typeof body.motivo==="string"?body.motivo.trim():"";
 if(reason.length<5||reason.length>1000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(reason))
  throw new DomainError("revision_reason_required");
 const hash=await hashIntent("CONFERIR_RECORRENCIA_LEGADA",[rec,body.expectedVersion,reason]);
 const prior=await replayOrConflict(db,companyId,intent,hash,"CONFERIR_RECORRENCIA_LEGADA");
 if(prior)return prior;
 const rule=await db.prepare("SELECT id,beneficiario,categoria_despesa,valor_atual_cent,dia_vencimento,"+
  "primeiro_vencimento,ultima_competencia,estado,origem_dado,conferencia,versao "+
  "FROM recorrencias WHERE id=? AND empresa_id=?").bind(rec,companyId).first();
 if(!rule)throw new DomainError("entity_unavailable",404);
 if(rule.versao!==body.expectedVersion)throw new DomainError("version_conflict",409);
 const titles=await db.prepare("SELECT max(competencia) AS max_comp,"+
  "sum(CASE WHEN competencia IS NULL OR competencia NOT GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]' THEN 1 ELSE 0 END) AS invalid "+
  "FROM titulos_pagar WHERE empresa_id=? AND recorrencia_id=?").bind(companyId,rec).first();
 const maxCompetence=titles?.max_comp??null;
 const blocker=legacyRecurrenceBlocker(rule,{maxCompetence,validTitles:!(titles?.invalid>0)});
 if(blocker){const e=new DomainError("legacy_recurrence_review_not_allowed",409);e.detail=blocker;throw e;}
 dueDateForCompetence(rule.primeiro_vencimento.slice(0,7),rule.dia_vencimento);
 const legacyEnd=rule.ultima_competencia||null;
 const plan={motivo:reason,estadoAnterior:rule.estado,conferenciaAnterior:"PENDENTE",
  mesFinalLegado:legacyEnd,ultimaCompetenciaMaterializada:maxCompetence,
  valorAtualCent:rule.valor_atual_cent};
 const update=db.prepare("UPDATE recorrencias SET estado='ATIVA',conferencia='VALIDADO',"+
  "ultima_competencia=?,versao=versao+1,operacao_id=?,atualizado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') "+
  "WHERE id=? AND empresa_id=? AND versao=? AND origem_dado='LEGADO' AND conferencia='PENDENTE' "+
  "AND estado='LEGADO_PENDENTE' AND ultima_competencia IS ? "+
  "AND (SELECT max(t.competencia) FROM titulos_pagar t WHERE t.empresa_id=recorrencias.empresa_id "+
  "AND t.recorrencia_id=recorrencias.id) IS ? "+
  "AND NOT EXISTS(SELECT 1 FROM recorrencia_revisoes v WHERE v.empresa_id=recorrencias.empresa_id "+
  "AND v.recorrencia_id=recorrencias.id AND v.tipo='ENCERRAR') "+
  "AND NOT EXISTS(SELECT 1 FROM operacoes o WHERE o.id=?)")
  .bind(maxCompetence,intent,rec,companyId,body.expectedVersion,legacyEnd,maxCompetence,intent);
 const stmts=[update];
 if(legacyEnd)stmts.push(db.prepare("INSERT INTO recorrencia_revisoes(id,empresa_id,recorrencia_id,tipo,"+
  "fim_antes,fim_depois,ator_id,operacao_id,conferencia,origem_dado) "+
  "SELECT ?,r.empresa_id,r.id,'ENCERRAR',NULL,?,?,?,'VALIDADO','NATIVO' FROM recorrencias r "+
  "WHERE r.id=? AND r.empresa_id=? AND r.versao=? AND r.operacao_id=?")
  .bind(crypto.randomUUID(),legacyEnd,actor.userId,intent,rec,companyId,body.expectedVersion+1,intent));
 stmts.push(db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,"+
  "plano_json,origem_dado,conferencia) SELECT ?,?,'CONFERIR_RECORRENCIA_LEGADA',?,?,'CONCLUIDA',?,"+
  "'NATIVO','VALIDADO' FROM recorrencias r WHERE r.id=? AND r.empresa_id=? AND r.versao=? "+
  "AND r.operacao_id=? AND r.conferencia='VALIDADO'")
  .bind(intent,companyId,hash,actor.userId,JSON.stringify(plan),rec,companyId,body.expectedVersion+1,intent));
 stmts.push(db.prepare("INSERT INTO eventos_auditoria(id,empresa_id,tipo_entidade,entidade_id_texto,"+
  "acao,ator_id,resumo,operacao_id,origem_dado,conferencia) SELECT ?,?,'RECORRENCIA',?,"+
  "'CONFERIR_RECORRENCIA_LEGADA',?,?,?,'NATIVO','VALIDADO' FROM operacoes WHERE id=? AND empresa_id=? "+
  "AND tipo='CONFERIR_RECORRENCIA_LEGADA'")
  .bind(crypto.randomUUID(),companyId,rec,actor.userId,
   ("Conferência individual de regra mensal migrada: "+reason).slice(0,500),intent,intent,companyId));
 let res;
 try{res=await db.batch(stmts);}
 catch{throw new DomainError("legacy_recurrence_review_conflict",409);}
 if(!Array.isArray(res)||res.length!==stmts.length||res.some(x=>x?.meta?.changes!==1)){
  const raced=await replayOrConflict(db,companyId,intent,hash,"CONFERIR_RECORRENCIA_LEGADA");
  if(raced)return raced;
  throw new DomainError("legacy_recurrence_review_conflict",409);
 }
 return {replayed:false,intentId:intent,recorrenciaId:rec,newVersion:body.expectedVersion+1,
  conferencia:"VALIDADO",estado:"ATIVA",ultimaCompetencia:maxCompetence,mesFinal:legacyEnd};
}
