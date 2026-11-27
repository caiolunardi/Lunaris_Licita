// R159C / L4 — conferência INDIVIDUAL de cadastros e licitações migrados (LEGADO).
// Passa somente conferencia PENDENTE → VALIDADO, com motivo, ator, operação e evento de
// auditoria. Não altera nenhum campo histórico, não muda a origem (LEGADO) e nunca
// consolida cadastros: se o registro colidir com outro já ativo (mesmo nome normalizado,
// mesma licitação natural ou mesmo número de item), a conferência é recusada com motivo.
// Itens de licitação são conferidos um a um, depois da licitação; licitação depois do órgão.
// Depois da conferência os comandos oficiais (F2/F4/F5) aceitam o registro como aceitam
// os nativos; pendente e inconsistente continuam protegidos.
import {requireCompanyRole} from "./security.mjs";
import {DomainError,strictlyObject,identifier,positiveInt,hashIntent,
 replayOrConflict,requireBatch} from "./domain.mjs";
const FIELDS=new Set(["intentId","recordId","expectedVersion","motivo"]);
const OK=(alias)=>"("+alias+".origem_dado='NATIVO' OR "+alias+".conferencia='VALIDADO')";
export const LEGACY_KINDS=Object.freeze({
 ORGAO:{table:"orgaos",op:"CONFERIR_ORGAO_LEGADO",
  select:"r.id,r.nome,r.nome_normalizado,r.cnpj,r.ativo",
  duplicate:"SELECT 1 FROM orgaos x WHERE x.empresa_id=? AND x.id<>? AND x.nome_normalizado=? AND "+OK("x"),
  dupArgs:r=>[r.nome_normalizado]},
 FORNECEDOR:{table:"fornecedores",op:"CONFERIR_FORNECEDOR_LEGADO",
  select:"r.id,r.nome,r.nome_normalizado,r.cnpj,r.ativo",
  duplicate:"SELECT 1 FROM fornecedores x WHERE x.empresa_id=? AND x.id<>? AND x.nome_normalizado=? AND "+OK("x"),
  dupArgs:r=>[r.nome_normalizado]},
 LICITACAO:{table:"licitacoes",op:"CONFERIR_LICITACAO_LEGADA",
  select:"r.id,r.orgao_id,r.numero,r.numero_normalizado,r.ano,"+
   "(SELECT "+OK("o")+" FROM orgaos o WHERE o.id=r.orgao_id AND o.empresa_id=r.empresa_id) AS pai_ok",
  duplicate:"SELECT 1 FROM licitacoes x WHERE x.empresa_id=? AND x.id<>? AND x.orgao_id=? "+
   "AND x.numero_normalizado=? AND x.ano=? AND "+OK("x"),
  dupArgs:r=>[r.orgao_id,r.numero_normalizado,r.ano]},
 LICITACAO_ITEM:{table:"licitacao_itens",op:"CONFERIR_ITEM_LEGADO",
  select:"r.id,r.licitacao_id,r.numero_item,r.numero_item_normalizado,r.lote_normalizado,r.resultado,"+
   "r.quantidade_prevista_mil,r.quantidade_ganha_mil,r.valor_final_unit_cent,"+
   "(SELECT "+OK("l")+" FROM licitacoes l WHERE l.id=r.licitacao_id AND l.empresa_id=r.empresa_id) AS pai_ok",
  duplicate:"SELECT 1 FROM licitacao_itens x WHERE x.empresa_id=? AND x.id<>? AND x.licitacao_id=? "+
   "AND coalesce(x.lote_normalizado,'')=coalesce(?,'') AND x.numero_item_normalizado=? AND "+OK("x"),
  dupArgs:r=>[r.licitacao_id,r.lote_normalizado,r.numero_item_normalizado]}
});
const blank=v=>!String(v??"").trim();
/** Diagnóstico de elegibilidade (sem escrita). */
export function legacyRecordBlocker(kind,r,{duplicate=false}={}){
 if(!r)return "registro_inexistente";
 if(r.origem_dado!=="LEGADO")return "registro_nao_migrado";
 if(r.conferencia!=="PENDENTE")return "registro_ja_conferido_ou_inconsistente";
 if((kind==="ORGAO"||kind==="FORNECEDOR")&&blank(r.nome))return "nome_ausente";
 if(kind==="LICITACAO"){
  if(blank(r.numero))return "numero_ausente";
  if(r.pai_ok!==1)return "orgao_nao_conferido";
 }
 if(kind==="LICITACAO_ITEM"){
  if(r.pai_ok!==1)return "licitacao_nao_conferida";
  if(blank(r.numero_item))return "numero_item_ausente";
  if(r.resultado==="GANHO"&&!(Number.isSafeInteger(r.quantidade_ganha_mil)&&r.quantidade_ganha_mil>0&&
   Number.isSafeInteger(r.valor_final_unit_cent)&&r.valor_final_unit_cent>0&&
   Number.isSafeInteger(r.quantidade_prevista_mil)&&r.quantidade_ganha_mil<=r.quantidade_prevista_mil))
   return "resultado_historico_incompleto";
 }
 if(duplicate)return "duplicado_de_registro_ativo";
 return null;
}
export async function reviewLegacyRecord(db,principal,companyId,kind,body){
 requireBatch(db);
 const cfg=LEGACY_KINDS[kind];
 if(!cfg)throw new DomainError("invalid_fields");
 const actor=await requireCompanyRole(db,principal,companyId,"write");
 strictlyObject(body,FIELDS);
 const intent=identifier(body.intentId),id=identifier(body.recordId);
 if(!positiveInt(body.expectedVersion))throw new DomainError("invalid_version");
 const reason=typeof body.motivo==="string"?body.motivo.trim():"";
 if(reason.length<5||reason.length>1000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(reason))
  throw new DomainError("legacy_reason_required");
 const hash=await hashIntent(cfg.op,[id,body.expectedVersion,reason]);
 const prior=await replayOrConflict(db,companyId,intent,hash,cfg.op);
 if(prior)return prior;
 const r=await db.prepare("SELECT "+cfg.select+",r.origem_dado,r.conferencia,r.versao FROM "+cfg.table+
  " r WHERE r.id=? AND r.empresa_id=?").bind(id,companyId).first();
 if(!r)throw new DomainError("entity_unavailable",404);
 if(r.versao!==body.expectedVersion)throw new DomainError("version_conflict",409);
 const args=cfg.dupArgs(r);
 const dup=args.some(v=>v===null||v===undefined)?null:
  await db.prepare(cfg.duplicate+" LIMIT 1").bind(companyId,id,...args).first();
 const blocker=legacyRecordBlocker(kind,r,{duplicate:!!dup});
 if(blocker){const e=new DomainError("legacy_record_review_not_allowed",409);e.detail=blocker;throw e;}
 const parentGuard=kind==="LICITACAO"?" AND EXISTS(SELECT 1 FROM orgaos o WHERE o.id="+cfg.table+
  ".orgao_id AND o.empresa_id="+cfg.table+".empresa_id AND "+OK("o")+")":
  kind==="LICITACAO_ITEM"?" AND EXISTS(SELECT 1 FROM licitacoes l WHERE l.id="+cfg.table+
  ".licitacao_id AND l.empresa_id="+cfg.table+".empresa_id AND "+OK("l")+")":"";
 const update=db.prepare("UPDATE "+cfg.table+" SET conferencia='VALIDADO',versao=versao+1,operacao_id=?,"+
  "atualizado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND empresa_id=? AND versao=? "+
  "AND origem_dado='LEGADO' AND conferencia='PENDENTE'"+parentGuard+
  " AND NOT EXISTS(SELECT 1 FROM operacoes o WHERE o.id=?)").bind(intent,id,companyId,body.expectedVersion,intent);
 const journal=db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,plano_json,"+
  "origem_dado,conferencia) SELECT ?,?,?,?,?,'CONCLUIDA',?,'NATIVO','VALIDADO' FROM "+cfg.table+
  " t WHERE t.id=? AND t.empresa_id=? AND t.versao=? AND t.operacao_id=? AND t.conferencia='VALIDADO'")
  .bind(intent,companyId,cfg.op,hash,actor.userId,JSON.stringify({motivo:reason,conferenciaAnterior:"PENDENTE"}),
   id,companyId,body.expectedVersion+1,intent);
 const audit=db.prepare("INSERT INTO eventos_auditoria(id,empresa_id,tipo_entidade,entidade_id_texto,acao,"+
  "ator_id,resumo,operacao_id,origem_dado,conferencia) SELECT ?,?,?,?,?,?,?,?,'NATIVO','VALIDADO' "+
  "FROM operacoes WHERE id=? AND empresa_id=? AND tipo=?")
  .bind(crypto.randomUUID(),companyId,kind,id,cfg.op,actor.userId,
   ("Conferência individual de registro migrado: "+reason).slice(0,500),intent,intent,companyId,cfg.op);
 let res;
 try{res=await db.batch([update,journal,audit]);}
 catch{throw new DomainError("legacy_record_review_conflict",409);}
 if(!Array.isArray(res)||res.length!==3||res.some(x=>x?.meta?.changes!==1)){
  const raced=await replayOrConflict(db,companyId,intent,hash,cfg.op);
  if(raced)return raced;
  throw new DomainError("legacy_record_review_conflict",409);
 }
 return {replayed:false,intentId:intent,id,newVersion:body.expectedVersion+1,conferencia:"VALIDADO"};
}
