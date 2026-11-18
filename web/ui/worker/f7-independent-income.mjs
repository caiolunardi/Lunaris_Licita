// F7R: recebimentos avulsos e recorrentes que NAO exigem NF/empenho.
// Regras projetam competencias por GET sem fazer writes; comprovacao e credito
// sao eventos auditados e isolados por empresa. HML/prod sem migration = bloqueado.
import {authenticateAccess,requireCompanyRole,SecurityError} from "../../src/r7/security.mjs";
import {assertSessionActive} from "../../src/r7/iam.mjs";
import {DomainError,identifier,strictlyObject,money,dateCivil,hashIntent,
 replayOrConflict,requireBatch} from "../../src/r7/domain.mjs";
import {dueDateForCompetence} from "../../src/r7/recurrence.mjs";

const ROUTE=/^\/api\/v1\/companies\/([A-Za-z0-9_-]{1,128})\/income(?:\/(rules|entries))?(?:\/([A-Za-z0-9_-]{1,128}))?(?:\/(materialize|confirm|reverse|cancel|end))?$/;
const H={"cache-control":"private, no-store, max-age=0",
 "content-type":"application/json; charset=utf-8","x-content-type-options":"nosniff",
 "x-frame-options":"DENY","referrer-policy":"no-referrer",
 "content-security-policy":"default-src 'none'; frame-ancestors 'none'",
 "vary":"cf-access-jwt-assertion"};
const CODES=new Set(["income_unavailable","income_invalid","income_conflict","income_not_found",
 "income_not_allowed","income_limit","income_date_invalid","income_value_invalid",
 "income_replay_conflict","idempotency_conflict","invalid_fields","invalid_id",
 "invalid_origin","invalid_token","access_token_required","invalid_session",
 "session_revoked","forbidden","aggregate_with_restricted_rows"]);
const nowSP=()=>{
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",
  year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const get=k=>parts.find(v=>v.type===k)?.value;
 return get("year")+"-"+get("month")+"-"+get("day");
};
function okMonth(value){
 return typeof value==="string"&&/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(value)&&
  Number(value.slice(0,4))>=2000&&Number(value.slice(0,4))<=9999;
}
function textField(v,min,max){
 return typeof v==="string"&&v.length>=min&&v.length<=max&&
  v===v.trim()&&!/[\u0000-\u001f\u007f]/.test(v);
}
function cents(v){return money(v)&&v>0;}
function json(value,status=200,head=false){return new Response(head?null:JSON.stringify(value),{status,headers:H});}
function failure(e){
 if(e instanceof DomainError||e instanceof SecurityError)
  return json({error:CODES.has(e.code)?e.code:"request_rejected"},
   Number.isInteger(e.status)&&e.status>=400&&e.status<=503?e.status:400);
 return json({error:"income_unavailable"},503);
}
function gate(request,env){
 const url=new URL(request.url),prod=url.origin==="https://licita.lunaris.dev.br"&&
  env?.APP_ORIGIN===url.origin&&env.LICITA_PROD_INCOME_ENABLED==="finance_income_v1"&&
  env.LICITA_PROD_F3F7_ENABLED==="f3_f7_live"&&
  env.ACCESS_JWKS_PIN===undefined&&env.A2_HML_ENABLED===undefined;
 const local=new Set(["http://localhost","https://licita.local.test"]);
 return !!env?.DB?.batch&&(prod||
   (local.has(url.origin)&&env.INCOME_TEST_ONLY==="test_local_only"));
}
async function body(request){
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get("content-type")||""))
  throw new DomainError("income_invalid",415);
 const raw=await request.text();
 if(new TextEncoder().encode(raw).length>4096)throw new DomainError("income_invalid",413);
 try{return JSON.parse(raw);}catch{throw new DomainError("income_invalid",400);}
}
function origin(request,env){
 if(request.headers.get("origin")!==env.APP_ORIGIN||
  new URL(request.url).origin!==env.APP_ORIGIN)throw new SecurityError("invalid_origin",403);
}
async function row(db,table,company,id){
 return db.prepare("SELECT * FROM "+table+" WHERE empresa_id=? AND id=?")
  .bind(company,id).first();
}
function stmt(db,sql,...params){return db.prepare(sql).bind(...params);}
function audit(db,company,actor,intent,hash,action,id,entity){
 return [
  stmt(db,"INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,"+
   "origem_dado,conferencia) VALUES(?,?,?,?,?,'CONCLUIDA','NATIVO','VALIDADO')",
   intent,company,action,hash,actor),
  stmt(db,"INSERT INTO eventos_auditoria(id,empresa_id,tipo_entidade,entidade_id_texto,"+
   "acao,ator_id,resumo,operacao_id,origem_dado,conferencia) "+
   "VALUES(?,?,?,?,?,?,?,?,'NATIVO','VALIDADO')",
   crypto.randomUUID(),company,entity,id,action,actor,
   "Registro financeiro auditado",intent)
 ];
}
async function batch(db,statements){
 let out;try{out=await db.batch(statements);}
 catch{throw new DomainError("income_conflict",409);}
 if(!Array.isArray(out)||out.length!==statements.length||
  out.some(x=>x?.meta?.changes!==1))throw new DomainError("income_conflict",409);
}
function exact(data,keys){strictlyObject(data,new Set(keys));}
function common(data){
 if(!textField(data.descricao,3,180)||!textField(data.fonte,2,140)||
  !textField(data.categoria,2,80)||!cents(data.valorCent))
  throw new DomainError("income_invalid",400);
 return [data.descricao,data.fonte,data.categoria,data.valorCent];
}
function idempotency(data){return identifier(data.intentId);}
function queryMonth(url){
 if([...url.searchParams.keys()].some(x=>x!=="month"||
  url.searchParams.getAll(x).length!==1))throw new DomainError("income_invalid",400);
 const month=url.searchParams.get("month");
 if(!okMonth(month))throw new DomainError("income_invalid",400);
 return month;
}
function eligible(rule,month){
 return rule.ativa===1&&month>=rule.primeira_competencia&&
  (!rule.ultima_competencia||month<=rule.ultima_competencia);
}
export function projectIncome(rules,entries,month){
 const exists=new Set(entries.filter(x=>x.regra_id).map(x=>x.regra_id));
 return rules.filter(r=>eligible(r,month)&&!exists.has(r.id)).map(r=>({
  id:"previsao:"+r.id+":"+month,regra_id:r.id,competencia:month,
  descricao:r.descricao,fonte:r.fonte,categoria:r.categoria,valor_cent:r.valor_cent,
  prevista_em:dueDateForCompetence(month,r.dia_credito),
  estado:"PREVISTO",versao:0
 }));
}
export async function listIncome(db,company,month){
 const [rulesResult,entryResult]=await Promise.all([
  db.prepare("SELECT id,descricao,fonte,categoria,valor_cent,dia_credito,"+
   "primeira_competencia,ultima_competencia,ativa,versao "+
   "FROM fluxo_receita_regras WHERE empresa_id=? ORDER BY criado_em DESC,id LIMIT 501")
   .bind(company).all(),
  db.prepare("SELECT id,regra_id,competencia,descricao,fonte,categoria,valor_cent,"+
   "prevista_em,estado,recebido_em,versao "+
   "FROM fluxo_receita_lancamentos WHERE empresa_id=? AND competencia=? "+
   "ORDER BY prevista_em,id LIMIT 501").bind(company,month).all()
 ]);
 const rules=rulesResult.results||[],entries=entryResult.results||[];
 if(rules.length>500||entries.length>500)throw new DomainError("income_limit",409);
 return {month,rules,entries,projected:projectIncome(rules,entries,month)};
}
export async function createIncomeRule(db,company,actor,data){
 requireBatch(db);exact(data,["descricao","fonte","categoria","valorCent",
  "diaCredito","primeiraCompetencia","intentId"]);
 const fields=common(data),intent=idempotency(data);
 const day=data.diaCredito,month=data.primeiraCompetencia;
 if(!Number.isInteger(day)||day<1||day>31||!okMonth(month))throw new DomainError("income_invalid");
 const hash=await hashIntent("F7_RECEITA_REGRA",[...fields,day,month]);
 const replay=await replayOrConflict(db,company,intent,hash,"F7_RECEITA_REGRA");
 if(replay)return replay;
 const id=crypto.randomUUID();
 const create=stmt(db,"INSERT INTO fluxo_receita_regras"+
  "(id,empresa_id,descricao,fonte,categoria,valor_cent,dia_credito,primeira_competencia,operacao_id) "+
  "VALUES(?,?,?,?,?,?,?,?,?)",id,company,...fields,day,month,intent);
 await batch(db,[create,...audit(db,company,actor,intent,hash,"F7_RECEITA_REGRA",id,"RECEITA_REGRA")]);
 return {id,replayed:false};
}
export async function createOneTimeIncome(db,company,actor,data){
 requireBatch(db);exact(data,["descricao","fonte","categoria","valorCent",
  "previstaEm","intentId"]);
 const fields=common(data),intent=idempotency(data),due=data.previstaEm;
 if(!dateCivil(due))throw new DomainError("income_date_invalid",400);
 const hash=await hashIntent("F7_RECEITA_AVULSA",[...fields,due]);
 const replay=await replayOrConflict(db,company,intent,hash,"F7_RECEITA_AVULSA");
 if(replay)return replay;
 const id=crypto.randomUUID(),month=due.slice(0,7);
 const create=stmt(db,"INSERT INTO fluxo_receita_lancamentos"+
  "(id,empresa_id,competencia,descricao,fonte,categoria,valor_cent,prevista_em,operacao_id) "+
  "VALUES(?,?,?,?,?,?,?,?,?)",id,company,month,...fields,due,intent);
 await batch(db,[create,...audit(db,company,actor,intent,hash,"F7_RECEITA_AVULSA",id,"RECEITA_LANCAMENTO")]);
 return {id,replayed:false};
}
export async function materializeIncome(db,company,actor,ruleId,data){
 requireBatch(db);exact(data,["month","intentId"]);
 const month=data.month,intent=idempotency(data);
 if(!okMonth(month))throw new DomainError("income_invalid");
 const rule=await row(db,"fluxo_receita_regras",company,ruleId);
 if(!rule)throw new DomainError("income_not_found",404);
 if(!eligible(rule,month))throw new DomainError("income_not_allowed",409);
 const hash=await hashIntent("F7_RECEITA_GERAR",[ruleId,month]);
 const replay=await replayOrConflict(db,company,intent,hash,"F7_RECEITA_GERAR");
 if(replay)return replay;
 const current=await db.prepare("SELECT id FROM fluxo_receita_lancamentos "+
  "WHERE empresa_id=? AND regra_id=? AND competencia=?").bind(company,ruleId,month).first();
 if(current)return {id:current.id,replayed:true};
 const id=crypto.randomUUID(),due=dueDateForCompetence(month,rule.dia_credito);
 const create=stmt(db,"INSERT INTO fluxo_receita_lancamentos"+
  "(id,empresa_id,regra_id,competencia,descricao,fonte,categoria,valor_cent,prevista_em,operacao_id) "+
  "VALUES(?,?,?,?,?,?,?,?,?,?)",
  id,company,ruleId,month,rule.descricao,rule.fonte,rule.categoria,rule.valor_cent,due,intent);
 await batch(db,[create,...audit(db,company,actor,intent,hash,"F7_RECEITA_GERAR",id,"RECEITA_LANCAMENTO")]);
 return {id,replayed:false};
}
export async function changeIncomeState(db,company,actor,id,action,data){
 requireBatch(db);
 const allowed=action==="confirm"?["dataCredito","expectedVersion","intentId"]:
  action==="reverse"||action==="cancel"?["motivo","expectedVersion","intentId"]:[];
 exact(data,allowed);
 const intent=idempotency(data),version=data.expectedVersion;
 if(!Number.isInteger(version)||version<1)throw new DomainError("income_invalid");
 const item=await row(db,"fluxo_receita_lancamentos",company,id);
 if(!item)throw new DomainError("income_not_found",404);
 let next,receiptDate=null,reason=null;
 if(action==="confirm"){
  if(!dateCivil(data.dataCredito)||data.dataCredito>nowSP())
   throw new DomainError("income_date_invalid",400);
  receiptDate=data.dataCredito;next="RECEBIDO";
 }else{
  reason=data.motivo;
  if(!textField(reason,6,500))throw new DomainError("income_invalid");
  next=action==="reverse"?"PENDENTE":"CANCELADO";
 }
 const op="F7_RECEITA_"+(action==="confirm"?"RECEBER":action==="reverse"?"ESTORNAR":"CANCELAR");
 const hash=await hashIntent(op,[id,version,receiptDate,reason]);
 const replay=await replayOrConflict(db,company,intent,hash,op);
 if(replay)return replay;
 const from=action==="reverse"?"RECEBIDO":"PENDENTE";
 if(item.estado!==from||item.versao!==version)throw new DomainError("income_conflict",409);
 const update=stmt(db,"UPDATE fluxo_receita_lancamentos "+
  "SET estado=?,recebido_em=?,motivo_cancelamento=?,versao=versao+1,"+
  "operacao_id=?,atualizado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') "+
  "WHERE id=? AND empresa_id=? AND versao=? AND estado=?",
  next,receiptDate,action==="cancel"?reason:null,intent,id,company,version,from);
 const statements=[update];
 if(action!=="cancel"){
  statements.push(stmt(db,"INSERT INTO fluxo_receita_eventos"+
   "(id,empresa_id,lancamento_id,tipo,data_credito,valor_cent,motivo,ator_id,operacao_id) "+
   "SELECT ?,?,?,?,?,?,?,?,? WHERE changes()=1",
   crypto.randomUUID(),company,id,action==="confirm"?"RECEBER":"ESTORNAR",
   receiptDate,item.valor_cent,reason,actor,intent));
 }
 // CAS condiciona o journal ao estado efetivamente gravado. Um conflito
 // não pode produzir evento de auditoria de uma operação que não ocorreu.
 const journal=stmt(db,"INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,"+
  "origem_dado,conferencia) SELECT ?,?,?,?,?,'CONCLUIDA','NATIVO','VALIDADO' "+
  "WHERE EXISTS(SELECT 1 FROM fluxo_receita_lancamentos WHERE id=? AND empresa_id=? "+
  "AND operacao_id=? AND versao=?)",intent,company,op,hash,actor,
  id,company,intent,version+1);
 const aud=stmt(db,"INSERT INTO eventos_auditoria(id,empresa_id,tipo_entidade,entidade_id_texto,"+
  "acao,ator_id,resumo,operacao_id,origem_dado,conferencia) "+
  "SELECT ?,?,'RECEITA_LANCAMENTO',?,?,?,'Registro financeiro auditado',?,"+
  "'NATIVO','VALIDADO' FROM operacoes WHERE empresa_id=? AND id=? AND tipo=?",
  crypto.randomUUID(),company,id,op,actor,intent,company,intent,op);
 statements.push(journal,aud);
 await batch(db,statements);
 return {id,estado:next,versao:version+1,replayed:false};
}
export async function endIncomeRule(db,company,actor,id,data){
 requireBatch(db);exact(data,["ultimaCompetencia","expectedVersion","intentId"]);
 const month=data.ultimaCompetencia,intent=idempotency(data);
 if(!okMonth(month)||!Number.isInteger(data.expectedVersion)||data.expectedVersion<1)
  throw new DomainError("income_invalid");
 const rule=await row(db,"fluxo_receita_regras",company,id);
 if(!rule)throw new DomainError("income_not_found",404);
 const hash=await hashIntent("F7_RECEITA_ENCERRAR",[id,month,data.expectedVersion]);
 const replay=await replayOrConflict(db,company,intent,hash,"F7_RECEITA_ENCERRAR");
 if(replay)return replay;
 if(month<rule.primeira_competencia||month<nowSP().slice(0,7)||
  rule.versao!==data.expectedVersion||rule.ultima_competencia)
  throw new DomainError("income_conflict",409);
 const update=stmt(db,"UPDATE fluxo_receita_regras SET ultima_competencia=?,versao=versao+1,"+
  "atualizado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now'),operacao_id=? "+
  "WHERE id=? AND empresa_id=? AND versao=? AND ultima_competencia IS NULL",
  month,intent,id,company,data.expectedVersion);
 const action="F7_RECEITA_ENCERRAR";
 const journal=stmt(db,"INSERT INTO operacoes(id,empresa_id,tipo,hash_pedido,ator_id,estado,"+
  "origem_dado,conferencia) SELECT ?,?,?,?,?,'CONCLUIDA','NATIVO','VALIDADO' "+
  "WHERE EXISTS(SELECT 1 FROM fluxo_receita_regras WHERE id=? AND empresa_id=? "+
  "AND operacao_id=? AND versao=?)",intent,company,action,hash,actor,
  id,company,intent,data.expectedVersion+1);
 const auditEvent=stmt(db,"INSERT INTO eventos_auditoria(id,empresa_id,tipo_entidade,"+
  "entidade_id_texto,acao,ator_id,resumo,operacao_id,origem_dado,conferencia) "+
  "SELECT ?,?,'RECEITA_REGRA',?,?,?,'Encerramento de recorrência',?,"+
  "'NATIVO','VALIDADO' FROM operacoes WHERE id=? AND empresa_id=? AND tipo=?",
  crypto.randomUUID(),company,id,action,actor,intent,intent,company,action);
 await batch(db,[update,journal,auditEvent]);
 return {id,ultimaCompetencia:month,replayed:false};
}
export function createIndependentIncomeHandler({fetchKeys}={}){
 return async(request,env)=>{
  const url=new URL(request.url),match=ROUTE.exec(url.pathname);
  if(!match)return null;
  const method=request.method;
  const [,company,collection,id,action]=match;
  const list=!collection&&method==="GET";
  const create=method==="POST"&&((collection==="rules"||collection==="entries")&&!id&&!action);
  const materialize=method==="POST"&&collection==="rules"&&!!id&&action==="materialize";
  const end=method==="POST"&&collection==="rules"&&!!id&&action==="end";
  const update=method==="POST"&&collection==="entries"&&!!id&&
   ["confirm","reverse","cancel"].includes(action);
  if(!list&&!create&&!materialize&&!end&&!update)return json({error:"method_not_allowed"},405);
  try{
   if(!gate(request,env))throw new SecurityError("income_unavailable",503);
   if(method!=="GET")origin(request,env);
   const principal=await authenticateAccess(request,env,fetchKeys||fetch);
   await assertSessionActive(env.DB,principal);
   const actor=await requireCompanyRole(env.DB,principal,company,method==="GET"?"read":"write");
   if(method!=="GET"&&url.search)throw new DomainError("income_invalid");
   if(list)return json(await listIncome(env.DB,company,queryMonth(url)));
   const data=await body(request);
   if(create&&collection==="rules")return json(await createIncomeRule(env.DB,company,actor.userId,data),201);
   if(create)return json(await createOneTimeIncome(env.DB,company,actor.userId,data),201);
   if(materialize)return json(await materializeIncome(env.DB,company,actor.userId,id,data),201);
   if(end)return json(await endIncomeRule(env.DB,company,actor.userId,id,data));
   return json(await changeIncomeState(env.DB,company,actor.userId,id,action,data));
  }catch(e){return failure(e);}
 };
}
