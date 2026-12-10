// R161D — vínculo comercial independente da raiz e cálculo de compra pelo motor oficial.
import {requireEntityPermission} from "./iam.mjs";
import {requireCompanyRole,SecurityError} from "./security.mjs";
import {DomainError,identifier,strictlyObject,hashIntent,replayOrConflict,requireBatch} from "./domain.mjs";
import {priceQuote} from "../../ui/worker/f9-price-math.mjs";
export const QUOTE_COLS="id,descricao,fornecedor_texto,referencia_texto,quantidade_mil,custo_unit_cent,custo_efetivo_total_cent,preco_minimo_unit_cent,preco_venda_unit_cent,receita_total_cent,custos_venda_total_cent,lucro_total_cent,margem_percentual_escala,lucro_sobre_custo_escala,entrada_json,resultado_json,versao_calculo,origem_dado,conferencia,criado_em,licitacao_id,item_licitacao_id,cotacao_origem_id";
const EDITABLE="q.origem_dado='NATIVO' AND q.conferencia='VALIDADO' AND ((q.licitacao_id IS NULL AND q.item_licitacao_id IS NULL) OR (q.objetivo='PRECIFICACAO_ITEM_F4' AND q.licitacao_id IS NOT NULL AND q.item_licitacao_id IS NOT NULL)) AND q.cotacao_origem_id IS NULL "+
 "AND NOT EXISTS(SELECT 1 FROM cotacoes_precos d WHERE d.empresa_id=q.empresa_id AND d.cotacao_origem_id=q.id) "+
 "AND NOT EXISTS(SELECT 1 FROM documento_vinculos d WHERE d.empresa_id=q.empresa_id AND d.cotacao_id=q.id) "+
 "AND NOT EXISTS(SELECT 1 FROM documento_vinculos_extensao d WHERE d.empresa_id=q.empresa_id AND d.cotacao_id=q.id)";
export const SNAPSHOT_KEYS=QUOTE_COLS.split(",").filter(k=>!["id","origem_dado","conferencia","criado_em","licitacao_id","item_licitacao_id","cotacao_origem_id"].includes(k));
export const snapshotOf=q=>Object.fromEntries(SNAPSHOT_KEYS.map(k=>[k,q[k]]));
export const QUOTE_SELECT="SELECT "+QUOTE_COLS.split(",").map(k=>["licitacao_id","item_licitacao_id"].includes(k)?"COALESCE(v."+k+",q."+k+") AS "+k:"q."+k).join(",")+
 ",q.operacao_id AS original_op,COALESCE(r.revisao,1) AS revision,COALESCE(r.acao='EXCLUIR',0) AS archived,("+EDITABLE+") AS editable,"+
 "NOT EXISTS(SELECT 1 FROM compra_cotacao_origens x WHERE x.empresa_id=q.empresa_id AND x.cotacao_id=q.id) AS deletable,r.snapshot_json "+
 "FROM cotacoes_precos q LEFT JOIN cotacao_licitacao_vinculos v ON v.empresa_id=q.empresa_id AND v.cotacao_id=q.id "+
 "LEFT JOIN cotacao_revisoes r ON r.empresa_id=q.empresa_id AND r.cotacao_id=q.id "+
 "AND r.revisao=(SELECT max(x.revisao) FROM cotacao_revisoes x WHERE x.empresa_id=q.empresa_id AND x.cotacao_id=q.id)";
export function publicQuote(row){
 const {snapshot_json,original_op,...q}=row;
 const snap=snapshot_json?JSON.parse(snapshot_json):null;
 return {...q,...(snap?Object.fromEntries(SNAPSHOT_KEYS.map(k=>[k,snap[k]])):{}),archived:!!q.archived,editable:!!q.editable,deletable:!!q.editable&&!!q.deletable};
}
export async function quoteAncestors(db,p,company,row,action="READ"){
 for(const [type,id] of [["COTACAO",row.id],["LICITACAO",row.licitacao_id],["LICITACAO_ITEM",row.item_licitacao_id]]){
  if(!id)continue;
  await requireEntityPermission(db,p,company,type,id,"READ");
  if(action==="WRITE")await requireEntityPermission(db,p,company,type,id,"WRITE");
 }
}
export async function loadQuote(db,p,company,id,action="READ"){
 const row=await db.prepare(QUOTE_SELECT+" WHERE q.id=? AND q.empresa_id=?").bind(identifier(id),company).first();
 if(!row)throw new DomainError("quote_not_found",404);
 await quoteAncestors(db,p,company,row,action);return row;
}
export async function validateQuoteTarget(db,p,company,tenderId,itemId){
 identifier(tenderId);identifier(itemId);
 for(const [type,id] of [["LICITACAO",tenderId],["LICITACAO_ITEM",itemId]]){
  await requireEntityPermission(db,p,company,type,id,"READ");
  await requireEntityPermission(db,p,company,type,id,"WRITE");
 }
 const row=await db.prepare("SELECT i.id FROM licitacao_itens i JOIN licitacoes l ON l.id=i.licitacao_id AND l.empresa_id=i.empresa_id "+
 "WHERE i.empresa_id=? AND i.licitacao_id=? AND i.id=? AND l.encerrada_em IS NULL AND coalesce(l.situacao_participacao,'')<>'CANCELADA' AND (i.origem_dado='NATIVO' OR i.conferencia='VALIDADO')").bind(company,tenderId,itemId).first();
 if(!row)throw new DomainError("quote_link_conflict",409);
}
export function linkStatement(db,company,id,tenderId,itemId,revision,intent,actor,now){
 return db.prepare("INSERT INTO cotacao_licitacao_vinculos(empresa_id,cotacao_id,licitacao_id,item_licitacao_id,revisao_vinculo,operacao_id,ator_id,criado_em) VALUES(?,?,?,?,?,?,?,?)")
 .bind(company,id,tenderId,itemId,revision,intent,actor,now);
}
export async function linkQuote(db,p,company,id,data){
 requireBatch(db);strictlyObject(data,new Set(["intentId","expectedRevision","tenderId","itemId"]));
 const intent=identifier(data.intentId),rev=data.expectedRevision,tender=identifier(data.tenderId),item=identifier(data.itemId);
 if(!Number.isSafeInteger(rev)||rev<1)throw new DomainError("invalid_fields");
 const actor=await requireCompanyRole(db,p,company,"write");
 const row=await loadQuote(db,p,company,id,"WRITE");
 await validateQuoteTarget(db,p,company,tender,item);
 const type="F9_COTACAO_VINCULAR",hash=await hashIntent(type,[id,rev,tender,item]);
 const replay=await replayOrConflict(db,company,intent,hash,type);if(replay)return {...replay,cotacaoId:id};
 if(!row.editable||row.licitacao_id||row.archived||row.revision!==rev)throw new DomainError("quote_link_conflict",409);
 const now=new Date().toISOString();
 const op=db.prepare("INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia,criado_em) VALUES(?,?,?,?,?,'CONCLUIDA','NATIVO','VALIDADO',?)").bind(intent,company,type,hash,actor.userId,now);
 const audit=db.prepare("INSERT INTO eventos_auditoria(id,empresa_id,tipo_entidade,entidade_id_texto,acao,ator_id,resumo,operacao_id,origem_dado,conferencia,data_hora) VALUES(?,?,'COTACAO',?,'VINCULAR_LICITACAO',?,'Vínculo comercial de cotação',?,'NATIVO','VALIDADO',?)").bind(crypto.randomUUID(),company,id,actor.userId,intent,now);
 try{await db.batch([op,linkStatement(db,company,id,tender,item,rev,intent,actor.userId,now),audit]);}
 catch{const raced=await replayOrConflict(db,company,intent,hash,type);if(raced)return {...raced,cotacaoId:id};throw new DomainError("quote_link_conflict",409);}
 return {replayed:false,intentId:intent,cotacaoId:id};
}
export function decodeQuoteImport(raw){
 strictlyObject(raw,new Set(["quoteId","expectedRevision","extraCostCent","confirmLoss"]));
 const quoteId=identifier(raw.quoteId);
 if(!Number.isSafeInteger(raw.expectedRevision)||raw.expectedRevision<1||!Number.isSafeInteger(raw.extraCostCent)||raw.extraCostCent<0||typeof raw.confirmLoss!=="boolean")throw new DomainError("invalid_fields");
 return {quoteId,expectedRevision:raw.expectedRevision,extraCostCent:raw.extraCostCent,confirmLoss:raw.confirmLoss};
}
export async function prepareQuotePurchase(db,p,company,parentId,lines,source){
 if(lines.length!==1)throw new DomainError("quote_purchase_single_item",409);
 const row=await loadQuote(db,p,company,source.quoteId,"READ"),q=publicQuote(row),line=lines[0];
 if(q.archived||q.revision!==source.expectedRevision||q.origem_dado!=="NATIVO"||q.conferencia!=="VALIDADO"||q.versao_calculo!==3||!q.licitacao_id||!q.item_licitacao_id)
  throw new DomainError("quote_purchase_conflict",409);
 const e=await db.prepare("SELECT e.licitacao_id,ei.licitacao_item_id,ei.valor_unit_cent FROM empenho_itens ei JOIN empenhos e ON e.id=ei.empenho_id AND e.empresa_id=ei.empresa_id WHERE ei.empresa_id=? AND ei.id=? AND e.id=? AND e.situacao='CONFIRMADO'").bind(company,line.id,parentId).first();
 if(!e||e.licitacao_id!==q.licitacao_id||e.licitacao_item_id!==q.item_licitacao_id||!Number.isSafeInteger(e.valor_unit_cent)||e.valor_unit_cent<=0)
  throw new DomainError("quote_purchase_conflict",409);
 const entry=JSON.parse(q.entrada_json);
 const calc=priceQuote({quantityMil:line.q,costUnitCent:line.price,extraCostCent:source.extraCostCent,
  purchaseTaxPpm:entry.purchaseTaxPpm,taxBps:entry.taxBps,otherFeeBps:entry.otherFeeBps,targetMarginBps:entry.targetMarginBps,saleUnitCent:e.valor_unit_cent});
 if(calc.formulaVersion!==3||!Number.isSafeInteger(calc.extraCostCent+calc.purchaseTaxCent))throw new DomainError("invalid_pricing");
 if(calc.profitCent<0&&!source.confirmLoss)throw new DomainError("quote_loss_confirmation_required",409);
 return {q,calc,extra:calc.extraCostCent+calc.purchaseTaxCent,source};
}
export function purchaseSourceStatement(db,company,itemId,prepared,intent,actor){
 const {q,calc,source}=prepared;
 return db.prepare("INSERT INTO compra_cotacao_origens(empresa_id,compra_item_id,cotacao_id,revisao,operacao_id,ator_id,entrada_cotacao_json,calculo_compra_json,prejuizo_confirmado,criado_em) VALUES(?,?,?,?,?,?,?,?,?,?)")
 .bind(company,itemId,q.id,q.revision,intent,actor,q.entrada_json,JSON.stringify(calc),source.confirmLoss?1:0,new Date().toISOString());
}

export async function quotePurchaseContext(db,p,company,id){
 const q=publicQuote(await loadQuote(db,p,company,id));
 if(!q.licitacao_id||!q.item_licitacao_id||q.archived||q.versao_calculo!==3||q.origem_dado!=="NATIVO"||q.conferencia!=="VALIDADO")
  return {quote:q,commitments:[],purchases:[]};
 const rows=(await db.prepare("SELECT e.id,e.numero,e.versao,e.origem_dado,e.conferencia,ei.id AS empenho_item_id,ei.quantidade_mil,ei.valor_unit_cent,"+
 "coalesce((SELECT SUM(ci.quantidade_mil) FROM compra_itens ci JOIN compras c ON c.id=ci.compra_id AND c.empresa_id=ci.empresa_id WHERE ci.empresa_id=ei.empresa_id AND ci.empenho_item_id=ei.id AND c.situacao='CONFIRMADA'),0) AS allocated_mil "+
 "FROM empenho_itens ei JOIN empenhos e ON e.id=ei.empenho_id AND e.empresa_id=ei.empresa_id "+
 "WHERE ei.empresa_id=? AND e.licitacao_id=? AND ei.licitacao_item_id=? AND e.situacao='CONFIRMADO' AND (e.origem_dado='NATIVO' OR e.conferencia='VALIDADO') ORDER BY e.numero,e.id,ei.id LIMIT 101").bind(company,q.licitacao_id,q.item_licitacao_id).all()).results||[];
 if(rows.length>100)throw new DomainError("invalid_list",409);
 const commitments=[];
 for(const r of rows){
  try{await requireEntityPermission(db,p,company,"EMPENHO",r.id,"READ");await requireEntityPermission(db,p,company,"EMPENHO_ITEM",r.empenho_item_id,"READ");}
  catch(e){if(e instanceof SecurityError&&e.status===404)continue;throw e;}
  if(!Number.isSafeInteger(r.allocated_mil)||r.allocated_mil>r.quantidade_mil)throw new DomainError("quote_purchase_conflict",409);
  commitments.push({...r,remaining_mil:r.quantidade_mil-r.allocated_mil});
 }
 const sourceRows=(await db.prepare("SELECT c.id,c.numero_pedido,c.situacao,ci.id AS item_id,ci.quantidade_mil,ci.empenho_item_id,c.empenho_id,x.revisao FROM compra_cotacao_origens x JOIN compra_itens ci ON ci.id=x.compra_item_id AND ci.empresa_id=x.empresa_id JOIN compras c ON c.id=ci.compra_id AND c.empresa_id=ci.empresa_id WHERE x.empresa_id=? AND x.cotacao_id=? ORDER BY c.id,ci.id LIMIT 101").bind(company,q.id).all()).results||[];
 if(sourceRows.length>100)throw new DomainError("invalid_list",409);
 const purchases=[];
 for(const r of sourceRows){
  try{for(const [type,id] of [["COMPRA",r.id],["COMPRA_ITEM",r.item_id],["EMPENHO",r.empenho_id],["EMPENHO_ITEM",r.empenho_item_id]])await requireEntityPermission(db,p,company,type,id,"READ");}
  catch(e){if(e instanceof SecurityError&&e.status===404)continue;throw e;}
  purchases.push({id:r.id,numero:r.numero_pedido,situacao:r.situacao,quantidade_mil:r.quantidade_mil,revisao:r.revisao});
 }
 return {quote:q,commitments,purchases};
}
