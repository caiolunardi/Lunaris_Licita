// R158 — motor do resumo de boletos (equivalência funcional ao Apps Script 0.7.0).
// Somente LEITURA do D1: nunca materializa títulos, nunca altera conferência,
// nunca grava preferências. O mesmo motor serve à prévia e ao agendador.
//
// Grupos: (1) todos os vencidos, (2) todos os que vencem hoje, (3) os próximos N
// futuros independentemente da distância. Só o grupo 3 é limitado (1..50).
// Ordenação determinística: vencimento, beneficiário (pt-BR), identificador.
// Inconsistências bloqueiam o resumo com diagnóstico; nunca viram "resumo vazio".
import {dueDateForCompetence} from "../../src/r7/domain.mjs";

export const ENGINE_VERSION="r158-notificacoes-v1";
export const DEFAULT_UPCOMING=5,MAX_UPCOMING=50;
// Limites operacionais explícitos: ultrapassá-los BLOQUEIA (nunca recorta em silêncio).
export const MAX_TITLE_ROWS=20000,MAX_RULES=500,MAX_PAST_PROJECTED_PER_RULE=24;
const DATE=/^\d{4}-\d{2}-\d{2}$/,MONTH=/^\d{4}-(0[1-9]|1[0-2])$/;
const FINANCE_OPS=["QUITACAO_TITULO","DESFAZER_QUITACAO","F3_CRIAR_TITULO",
 "F3_CRIAR_RECORRENCIA","GERAR_COMPETENCIA","REVISAR_VALOR_RECORRENCIA",
 "ENCERRAR_RECORRENCIA_APOS","REVISAR_TITULO","CANCELAR_TITULO"];
const OPEN_OP_STATES=["REGISTRADA","EM_ANDAMENTO","PENDENTE"];

export const BLOCKER_TEXT=Object.freeze({
 titulo_inconsistente:"Há título marcado como INCONSISTENTE. Corrija-o no financeiro antes do resumo.",
 quitacao_legada_divergente:"Há título migrado com baixa legada, mas sem indicação de pago no legado.",
 situacao_legada_desconhecida:"Há título migrado cuja situação de pagamento no legado é desconhecida.",
 titulo_nativo_nao_conferido:"Há título criado no aplicativo sem conferência VALIDADO.",
 valor_ou_vencimento_invalido:"Há título em aberto sem valor ou vencimento válido.",
 pagamento_legado_ambiguo:"Há título migrado não pago cujo valor pago registrado é igual ou maior que o nominal.",
 operacao_financeira_pendente:"Há operação financeira em andamento. Conclua-a antes do resumo.",
 recorrencia_invalida:"Há regra mensal ativa com valor, dia ou primeiro vencimento inválido.",
 recorrencia_com_muitas_competencias_pendentes:"Há regra mensal com mais de 24 competências vencidas ainda não geradas.",
 limite_operacional_titulos:"O volume de títulos excede o limite operacional do resumo.",
 limite_operacional_recorrencias:"O volume de regras mensais excede o limite operacional do resumo.",
 total_fora_do_limite:"O total do resumo excede o limite numérico seguro.",
 resumo_excede_tamanho:"O resumo excede o tamanho seguro de mensagem.",
 leitura_indisponivel:"Não foi possível ler os dados financeiros com segurança."
});
export const NOTICE_TEXT=Object.freeze({
 titulos_legados_incluidos:"Inclui títulos migrados do sistema anterior declarados em aberto no legado (conferência individual ainda pendente).",
 pagamento_parcial_legado:"Inclui título com pagamento parcial registrado no legado; mostrado pelo saldo pendente.",
 recorrencias_previstas:"Inclui competências mensais previstas pelas regras ativas e ainda não geradas na plataforma.",
 pagos_legado_sem_baixa:"Títulos marcados como pagos no legado sem data ou valor completos foram tratados como pagos.",
 recorrencia_legada_sem_projecao:"Há regra mensal migrada pendente de conferência: competências além das já migradas não são previstas.",
 futuros_possivelmente_incompletos:"A lista de próximos vencimentos pode não incluir competências futuras de regras migradas pendentes de conferência."
});

const nextMonth=m=>{let [y,mm]=m.split("-").map(Number);mm++;if(mm>12){mm=1;y++;}
 return String(y).padStart(4,"0")+"-"+String(mm).padStart(2,"0");};
export function dayOrdinal(iso){const [y,m,d]=iso.split("-").map(Number);return Date.UTC(y,m-1,d)/86400000;}
const safeCents=v=>Number.isSafeInteger(v)&&v>0;
const validDate=v=>{if(typeof v!=="string"||!DATE.test(v))return false;
 const [y,m,d]=v.split("-").map(Number);const t=new Date(Date.UTC(y,m-1,d));
 return t.getUTCFullYear()===y&&t.getUTCMonth()===m-1&&t.getUTCDate()===d;};

export function quantityUpcoming(value){
 const n=value===undefined||value===null?DEFAULT_UPCOMING:value;
 if(!Number.isInteger(n)||n<1||n>MAX_UPCOMING)return null;
 return n;
}
function displayName(r){
 const name=r.tipo==="DIVERSO"?r.beneficiario:(r.fornecedor_nome_original||r.fornecedor_nome||r.beneficiario);
 const s=typeof name==="string"?name.trim():"";
 return s||"Sem identificação";
}
/**
 * Classifica um título de titulos_pagar (linha já com contagem de quitações ativas).
 * Política de elegibilidade dos registros legados (R158, documentada):
 * a migração F11 preservou Pago/Cancelado/Valor/Vencimento do legado com auditoria
 * financeira de divergência zero; o Apps Script usava exatamente esses campos.
 * Assim, LEGADO com pago_legado_status='NAO' e sem baixa ativa é obrigação em aberto
 * DECLARADA pelo legado: participa do resumo, sinalizada como migrada, sem promover
 * conferência. Qualquer estado sem interpretação inequívoca BLOQUEIA.
 */
export function classifyTitle(r){
 if(r.cancelado===1)return {kind:"skip",reason:"cancelado"};
 if(r.conferencia==="INCONSISTENTE")return {kind:"block",code:"titulo_inconsistente",id:r.id};
 const active=Number(r.quitacoes_ativas)||0,activeNative=Number(r.quitacoes_ativas_nativas)||0;
 if(active>0){
  if(activeNative>0)return {kind:"skip",reason:"pago"};
  // Somente baixa LEGADO ativa: o legado registrou pagamento com data e valor.
  if(r.origem_dado==="LEGADO"&&r.pago_legado_status==="SIM")return {kind:"skip",reason:"pago_legado"};
  return {kind:"block",code:"quitacao_legada_divergente",id:r.id};
 }
 const legacy=r.origem_dado==="LEGADO";
 if(legacy){
  if(r.pago_legado_status==="SIM")return {kind:"skip",reason:"pago_legado_sem_baixa"};
  if(r.pago_legado_status!=="NAO")return {kind:"block",code:"situacao_legada_desconhecida",id:r.id};
 }else if(r.conferencia!=="VALIDADO"){
  return {kind:"block",code:"titulo_nativo_nao_conferido",id:r.id};
 }
 if(!validDate(r.vencimento)||!safeCents(r.valor_nominal_cent))
  return {kind:"block",code:"valor_ou_vencimento_invalido",id:r.id};
 let pending=r.valor_nominal_cent,partial=false;
 const paid=r.valor_pago_legado_cent;
 if(legacy&&paid!==null&&paid!==undefined&&paid!==0){
  if(!Number.isSafeInteger(paid)||paid<0||paid>=r.valor_nominal_cent)
   return {kind:"block",code:"pagamento_legado_ambiguo",id:r.id};
  pending=r.valor_nominal_cent-paid;partial=true;
 }
 return {kind:"item",item:{id:String(r.id),beneficiario:displayName(r),
  descricao:typeof r.descricao_boleto==="string"&&r.descricao_boleto.trim()?r.descricao_boleto.trim():null,
  categoria:r.tipo==="DIVERSO"?(r.categoria_despesa||"Outra conta"):"Fornecedor",
  vencimento:r.vencimento,nominalCent:r.valor_nominal_cent,pendenteCent:pending,
  parcial:partial,origem:legacy?"LEGADO":"NATIVO",prevista:false,
  competencia:r.competencia||null}};
}
/** Valor de uma competência considerando revisões VALOR (append-only). */
export function valueForCompetence(rule,revisions,competence){
 const later=revisions.filter(v=>v.tipo==="VALOR"&&typeof v.vigente_a_partir==="string"&&
  v.vigente_a_partir>competence).sort((a,b)=>a.vigente_a_partir.localeCompare(b.vigente_a_partir));
 return later.length?later[0].valor_antes_cent:rule.valor_atual_cent;
}
/**
 * Projeção SEM ESCRITA das competências de regras mensais ainda não materializadas.
 * Equivalência ao Apps Script, que gerava os títulos antes do resumo: aqui a regra
 * oficial (materializeRecurrence) continua sendo a única forma de criar títulos; a
 * projeção usa o mesmo calendário (dueDateForCompetence), o mesmo valor vigente,
 * o encerramento (ENCERRAR.fim_depois inclusivo) e nunca duplica competência já
 * existente (qualquer estado, inclusive paga ou cancelada).
 */
export function projectRecurrences({rules,revisions,materialized,refDate,quantity}){
 const items=[],blockers=[],notices=new Set();const legacyCutoffs=[];
 for(const rule of rules){
  const own=revisions.filter(v=>v.recorrencia_id===rule.id&&
   (v.origem_dado==="NATIVO"||v.conferencia==="VALIDADO"));
  const done=materialized.get(rule.id)||{months:new Set(),lastDue:null};
  if(rule.estado!=="ATIVA"){
   if(rule.estado==="LEGADO_PENDENTE"){
    const end=own.filter(v=>v.tipo==="ENCERRAR").map(v=>v.fim_depois).sort()[0]||null;
    // No legado, UltimaCompetencia era o mês final da regra (Apps Script 0.7.0).
    const ended=!!end||(!!rule.ultima_competencia&&!!done.lastDue&&
     done.lastDue.slice(0,7)>=rule.ultima_competencia);
    if(!ended)notices.add("recorrencia_legada_sem_projecao");
    legacyCutoffs.push({id:rule.id,lastDue:done.lastDue,ended});
   }
   continue;
  }
  if(!(rule.origem_dado==="NATIVO"||rule.conferencia==="VALIDADO")){
   notices.add("recorrencia_legada_sem_projecao");
   legacyCutoffs.push({id:rule.id,lastDue:done.lastDue,ended:false});continue;
  }
  if(!safeCents(rule.valor_atual_cent)||!Number.isInteger(rule.dia_vencimento)||
   rule.dia_vencimento<1||rule.dia_vencimento>31||!validDate(rule.primeiro_vencimento)){
   blockers.push({code:"recorrencia_invalida",id:rule.id});continue;
  }
  const start=rule.primeiro_vencimento.slice(0,7);
  const end=own.filter(v=>v.tipo==="ENCERRAR"&&typeof v.fim_depois==="string"&&MONTH.test(v.fim_depois))
   .map(v=>v.fim_depois).sort()[0]||null;
  // materializeRecurrence exige competência > ultima_competencia: lacunas anteriores
  // não podem mais ser geradas pelo domínio e não são previstas aqui.
  let c=rule.ultima_competencia&&MONTH.test(rule.ultima_competencia)&&rule.ultima_competencia>=start?
   nextMonth(rule.ultima_competencia):start;
  let future=0,past=0,guard=0;
  while(future<quantity&&guard++<1300){
   if(end&&c>end)break;
   if(!done.months.has(c)){
    const due=c===start?rule.primeiro_vencimento:dueDateForCompetence(c,rule.dia_vencimento);
    const value=valueForCompetence(rule,own,c);
    if(!safeCents(value)){blockers.push({code:"recorrencia_invalida",id:rule.id});break;}
    if(due>refDate)future++;
    else if(++past>MAX_PAST_PROJECTED_PER_RULE){
     blockers.push({code:"recorrencia_com_muitas_competencias_pendentes",id:rule.id});break;}
    items.push({id:"prevista:"+rule.id+":"+c,beneficiario:(rule.beneficiario||"").trim()||"Sem identificação",
     descricao:typeof rule.descricao_boleto==="string"&&rule.descricao_boleto.trim()?rule.descricao_boleto.trim():null,
     categoria:rule.categoria_despesa||"Conta mensal",vencimento:due,nominalCent:value,
     pendenteCent:value,parcial:false,origem:"RECORRENCIA",prevista:true,competencia:c});
    notices.add("recorrencias_previstas");
   }
   c=nextMonth(c);
  }
 }
 return {items,blockers,notices:[...notices],legacyCutoffs};
}
const cmp=(a,b)=>a.vencimento.localeCompare(b.vencimento)||
 a.beneficiario.localeCompare(b.beneficiario,"pt-BR")||(a.id<b.id?-1:a.id>b.id?1:0);
/** Agrupa, ordena, recorta somente os futuros e soma em BigInt (centavos inteiros). */
export function buildSummary({refDate,quantity,items,blockers=[],notices=[],legacyCutoffs=[]}){
 const groups={vencidos:[],hoje:[],proximos:[]};
 const ref=dayOrdinal(refDate);
 for(const it of items){
  const days=dayOrdinal(it.vencimento)-ref;
  const row={...it,dias:days};
  (days<0?groups.vencidos:days===0?groups.hoje:groups.proximos).push(row);
 }
 for(const g of Object.values(groups))g.sort(cmp);
 const futureTotal=groups.proximos.length;
 groups.proximos=groups.proximos.slice(0,quantity);
 const sum=list=>list.reduce((s,x)=>s+BigInt(x.pendenteCent),0n);
 const sub={vencidos:sum(groups.vencidos),hoje:sum(groups.hoje),proximos:sum(groups.proximos)};
 const total=sub.vencidos+sub.hoje+sub.proximos;
 const allBlockers=[...blockers];
 if(total>BigInt(Number.MAX_SAFE_INTEGER))allBlockers.push({code:"total_fora_do_limite"});
 const noticeSet=new Set(notices);
 if(items.some(x=>x.origem==="LEGADO"))noticeSet.add("titulos_legados_incluidos");
 if([...groups.vencidos,...groups.hoje,...groups.proximos].some(x=>x.parcial))noticeSet.add("pagamento_parcial_legado");
 // Regra migrada sem projeção ainda em curso: se o último futuro exibido vem depois
 // da última competência migrada dela, a lista pode estar incompleta.
 const lastShown=groups.proximos.length?groups.proximos[groups.proximos.length-1].vencimento:null;
 if(legacyCutoffs.some(c=>!c.ended&&(groups.proximos.length<quantity||!c.lastDue||c.lastDue<lastShown)))
  noticeSet.add("futuros_possivelmente_incompletos");
 const codes=[...new Set(allBlockers.map(b=>b.code))];
 const count=groups.vencidos.length+groups.hoje.length+groups.proximos.length;
 const state=codes.length?"BLOQUEADO":count===0?"VAZIO":"COMPLETO";
 const n=v=>v<=BigInt(Number.MAX_SAFE_INTEGER)?Number(v):null;
 // R159C: COMPLETO descreve o processamento; integral=false avisa que a lista de próximos pode
 // não ter tudo (regra migrada pendente). O e-mail destaca isso; nunca vira "sem boletos".
 const integral=state!=="BLOQUEADO"&&!noticeSet.has("futuros_possivelmente_incompletos");
 return {engine:ENGINE_VERSION,refDate,quantity,state,integral,groups,
  subtotals:{vencidos:n(sub.vencidos),hoje:n(sub.hoje),proximos:n(sub.proximos)},
  totalShownCent:n(total),count,futureTotal,futureShown:groups.proximos.length,
  blockers:codes.map(code=>({code,message:BLOCKER_TEXT[code]||code,
   affected:allBlockers.filter(b=>b.code===code&&b.id).length})),
  notices:[...noticeSet].sort().map(code=>({code,message:NOTICE_TEXT[code]||code}))};
}
/** Diagnóstico seguro: nunca devolve IDs de outra empresa ou dados sensíveis. */
export async function loadNotificationSummary(db,company,{refDate,quantity}){
 const q=quantityUpcoming(quantity);
 if(!q||!validDate(refDate))throw new TypeError("invalid_summary_request");
 let titles,rules,revisions,mat,ops;
 try{
  titles=(await db.prepare("SELECT t.id,t.tipo,t.beneficiario,t.categoria_despesa,"+
   "t.fornecedor_nome_original,f.nome AS fornecedor_nome,t.descricao_boleto,"+
   "t.valor_nominal_cent,t.vencimento,t.cancelado,t.pago_legado_status,"+
   "t.valor_pago_legado_cent,t.origem_dado,t.conferencia,t.recorrencia_id,t.competencia,"+
   "(SELECT count(*) FROM titulo_baixas b WHERE b.titulo_id=t.id AND b.empresa_id=t.empresa_id "+
   " AND b.tipo='QUITACAO' AND NOT EXISTS(SELECT 1 FROM titulo_baixas d WHERE "+
   " d.baixa_original_id=b.id AND d.empresa_id=b.empresa_id AND d.tipo='DESFAZIMENTO')) AS quitacoes_ativas,"+
   "(SELECT count(*) FROM titulo_baixas b WHERE b.titulo_id=t.id AND b.empresa_id=t.empresa_id "+
   " AND b.tipo='QUITACAO' AND b.origem_dado='NATIVO' AND NOT EXISTS(SELECT 1 FROM titulo_baixas d WHERE "+
   " d.baixa_original_id=b.id AND d.empresa_id=b.empresa_id AND d.tipo='DESFAZIMENTO')) AS quitacoes_ativas_nativas "+
   "FROM titulos_pagar t LEFT JOIN fornecedores f ON f.id=t.fornecedor_id AND f.empresa_id=t.empresa_id "+
   "WHERE t.empresa_id=? AND t.cancelado=0 ORDER BY t.id LIMIT ?").bind(company,MAX_TITLE_ROWS+1).all())?.results;
  rules=(await db.prepare("SELECT id,beneficiario,categoria_despesa,descricao_boleto,"+
   "valor_atual_cent,dia_vencimento,primeiro_vencimento,ultima_competencia,estado,"+
   "origem_dado,conferencia FROM recorrencias WHERE empresa_id=? ORDER BY id LIMIT ?")
   .bind(company,MAX_RULES+1).all())?.results;
  revisions=(await db.prepare("SELECT recorrencia_id,tipo,valor_antes_cent,valor_depois_cent,"+
   "fim_depois,vigente_a_partir,origem_dado,conferencia FROM recorrencia_revisoes "+
   "WHERE empresa_id=? ORDER BY id LIMIT 5001").bind(company).all())?.results;
  mat=(await db.prepare("SELECT recorrencia_id,competencia,max(vencimento) AS ultimo_vencimento "+
   "FROM titulos_pagar WHERE empresa_id=? AND recorrencia_id IS NOT NULL "+
   "GROUP BY recorrencia_id,competencia ORDER BY recorrencia_id,competencia LIMIT 50001")
   .bind(company).all())?.results;
  ops=await db.prepare("SELECT count(*) AS n FROM operacoes WHERE empresa_id=? AND origem_dado='NATIVO' "+
   "AND tipo IN ("+FINANCE_OPS.map(()=>"?").join(",")+") AND estado IN ("+
   OPEN_OP_STATES.map(()=>"?").join(",")+")").bind(company,...FINANCE_OPS,...OPEN_OP_STATES).first();
 }catch{
  return buildSummary({refDate,quantity:q,items:[],blockers:[{code:"leitura_indisponivel"}]});
 }
 if(!Array.isArray(titles)||!Array.isArray(rules)||!Array.isArray(revisions)||!Array.isArray(mat))
  return buildSummary({refDate,quantity:q,items:[],blockers:[{code:"leitura_indisponivel"}]});
 const blockers=[];
 if(titles.length>MAX_TITLE_ROWS)blockers.push({code:"limite_operacional_titulos"});
 if(rules.length>MAX_RULES)blockers.push({code:"limite_operacional_recorrencias"});
 if(revisions.length>5000||mat.length>50000)blockers.push({code:"limite_operacional_recorrencias"});
 if(Number(ops?.n)>0)blockers.push({code:"operacao_financeira_pendente"});
 if(blockers.length)return buildSummary({refDate,quantity:q,items:[],blockers});
 const items=[],notices=new Set();
 for(const row of titles){
  const c=classifyTitle(row);
  if(c.kind==="block")blockers.push(c);
  else if(c.kind==="item")items.push(c.item);
  else if(c.reason==="pago_legado_sem_baixa")notices.add("pagos_legado_sem_baixa");
 }
 const materialized=new Map();
 for(const m of mat){
  const e=materialized.get(m.recorrencia_id)||{months:new Set(),lastDue:null};
  e.months.add(m.competencia);
  if(m.ultimo_vencimento&&(!e.lastDue||m.ultimo_vencimento>e.lastDue))e.lastDue=m.ultimo_vencimento;
  materialized.set(m.recorrencia_id,e);
 }
 const proj=projectRecurrences({rules,revisions,materialized,refDate,quantity:q});
 return buildSummary({refDate,quantity:q,items:[...items,...proj.items],
  blockers:[...blockers,...proj.blockers],notices:[...notices,...proj.notices],
  legacyCutoffs:proj.legacyCutoffs});
}
