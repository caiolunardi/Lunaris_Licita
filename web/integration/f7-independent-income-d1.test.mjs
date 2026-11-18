// Financeiro M015: teste de dados e isolamento com D1 Miniflare LOCAL.
// Nenhuma migration remota; nao grava dados pessoais reais.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {webcrypto} from "node:crypto";
import {Miniflare} from "miniflare";
import {createIncomeRule,createOneTimeIncome,materializeIncome,changeIncomeState,
 endIncomeRule,listIncome} from "../ui/worker/f7-independent-income.mjs";
import {summarizeCashflow} from "../ui/worker/f7-cashflow-math.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const dbID="10000000-0000-4000-8000-000000000079";
const issuer="https://local.cloudflareaccess.com";
let mf,db;
const today=()=>{
 const f=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",
  year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const x=k=>f.find(p=>p.type===k)?.value;
 return x("year")+"-"+x("month")+"-"+x("day");
};
const month=today().slice(0,7);
function splitSQL(sql){
 const prog=["import sqlite3,json,sys","s='';a=[]",
  "for line in sys.stdin:",
  "  if line.lstrip().startswith('--'):continue",
  "  s+=line",
  "  if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''",
  "if s.strip():raise RuntimeError('SQL incompleto')",
  "print(json.dumps(a))"].join("\n");
 const py=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
 return JSON.parse(execFileSync(py,["-c",prog],{
  input:sql,encoding:"utf8",maxBuffer:8*1024*1024}));
}
before(async()=>{
 mf=new Miniflare({scriptPath:"web/ui/worker/test-local-entry.mjs",modules:true,
  modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],cf:false,
  compatibilityDate:"2026-08-06",d1Databases:{DB:dbID}});
 db=await mf.getD1Database("DB");
 const migrations=readdirSync("migrations").filter(x=>/^00\d\d_.*\.sql$/.test(x)).sort();
 assert.ok(migrations.some(x=>x.startsWith("0015_")),"M015 nao encontrada");
 for(const m of migrations)for(const sql of splitSQL(readFileSync("migrations/"+m,"utf8")))
  await db.prepare(sql).run();
 for(const [id,name] of [["dev","Lunaris DEV"],["real","Empresa Real"]])
  await db.prepare("INSERT INTO empresas(id,nome) VALUES(?,?)").bind(id,name).run();
 for(const [id,subject,email,company] of [
  ["u-dev","dev-sub","developer@example.test","dev"],
  ["u-real","real-sub","operator@example.test","real"]
 ]){
  await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado,nome) "+
   "VALUES(?,?,?,?,?)").bind(id,issuer,subject,email,id).run();
  await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES (?,?,?)")
   .bind(id,company,"ADMIN").run();
 }
});
after(async()=>{await mf?.dispose();});
test("M015: salário mensal, aluguel avulso, mês materializado, crédito/estorno e auditoria",async()=>{
 const rule=await createIncomeRule(db,"dev","u-dev",{
  descricao:"Salário",fonte:"Empregador",categoria:"Rendimentos",valorCent:350000,
  diaCredito:31,primeiraCompetencia:month,intentId:"rule-income-1"
 });
 assert.ok(rule.id);
 const entry=await materializeIncome(db,"dev","u-dev",rule.id,{month,intentId:"mat-income-1"});
 assert.ok(entry.id);
 const duplicate=await materializeIncome(db,"dev","u-dev",rule.id,{month,intentId:"mat-income-2"});
 assert.equal(duplicate.id,entry.id);
 const list=await listIncome(db,"dev",month);
 assert.equal(list.rules.length,1);
 assert.equal(list.entries.length,1);
 assert.equal(list.projected.length,0);
 const avulsa=await createOneTimeIncome(db,"dev","u-dev",{
  descricao:"Aluguel eventual",fonte:"Inquilino",categoria:"Aluguel",
  valorCent:125000,previstaEm:today(),intentId:"oneoff-income-1"
 });
 assert.ok(avulsa.id);
 const credit=await changeIncomeState(db,"dev","u-dev",entry.id,"confirm",{
  dataCredito:today(),expectedVersion:1,intentId:"credit-income-1"
 });
 assert.equal(credit.estado,"RECEBIDO");
 const paid=await db.prepare("SELECT estado,recebido_em,versao FROM fluxo_receita_lancamentos "+
  "WHERE id=? AND empresa_id=?").bind(entry.id,"dev").first();
 assert.equal(paid.estado,"RECEBIDO");
 assert.equal(paid.versao,2);
 const undo=await changeIncomeState(db,"dev","u-dev",entry.id,"reverse",{
  motivo:"Duplicidade de teste",expectedVersion:2,intentId:"reverse-income-1"
 });
 assert.equal(undo.estado,"PENDENTE");
 const events=(await db.prepare("SELECT tipo FROM fluxo_receita_eventos "+
  "WHERE empresa_id=? AND lancamento_id=? ORDER BY criado_em,id")
  .bind("dev",entry.id).all()).results;
 assert.equal(events.length,2);
 assert.deepEqual(events.map(x=>x.tipo).sort(),["ESTORNAR","RECEBER"]);
 const operations=(await db.prepare("SELECT tipo FROM operacoes WHERE empresa_id=? "+
  "AND tipo LIKE 'F7_RECEITA_%' ORDER BY id").bind("dev").all()).results;
 assert.equal(operations.length,5);
 const audits=await db.prepare("SELECT COUNT(*) AS n FROM eventos_auditoria "+
  "WHERE empresa_id=? AND acao LIKE 'F7_RECEITA_%'").bind("dev").first();
 assert.equal(audits.n,5);
 await assert.rejects(()=>db.prepare("DELETE FROM fluxo_receita_eventos WHERE lancamento_id=?")
  .bind(entry.id).run(),/append-only/);
 const stop=await endIncomeRule(db,"dev","u-dev",rule.id,{
  ultimaCompetencia:month,expectedVersion:1,intentId:"end-income-1"
 });
 assert.equal(stop.ultimaCompetencia,month);
 await assert.rejects(()=>changeIncomeState(db,"dev","u-dev",entry.id,"confirm",{
  dataCredito:today(),expectedVersion:1,intentId:"credit-stale"
 }),e=>e.code==="income_conflict");
});
test("M015: isolamento físico de empresa e comprovante FK por proprietário",async()=>{
 const list=await listIncome(db,"real",month);
 assert.equal(list.rules.length,0);
 assert.equal(list.entries.length,0);
 const dev=(await db.prepare("SELECT id FROM fluxo_receita_lancamentos WHERE empresa_id='dev' "+
  "ORDER BY id LIMIT 1").first()).id;
 await assert.rejects(()=>db.prepare("INSERT INTO financeiro_anexos"+
  "(id,empresa_id,receita_lancamento_id,nome_original,mime_type,tamanho_bytes,sha256,"+
  "drive_file_id,enviado_por,operacao_id) VALUES(?,?,?,?,?,?,?,?,?,?)")
  .bind("wrong-proof","real",dev,"holerite.pdf","application/pdf",100,"a".repeat(64),
   "drive-fk-wrong","u-real","proof-intent-wrong").run());
 const good=await db.prepare("INSERT INTO financeiro_anexos"+
  "(id,empresa_id,receita_lancamento_id,nome_original,mime_type,tamanho_bytes,sha256,"+
  "drive_file_id,enviado_por,operacao_id) VALUES(?,?,?,?,?,?,?,?,?,?)")
  .bind("proof-good","dev",dev,"holerite.pdf","application/pdf",100,"a".repeat(64),
   "drive-fk-good","u-dev","proof-intent-good").run();
 assert.equal(good.meta.changes,1);
 await assert.rejects(()=>db.prepare("UPDATE financeiro_anexos SET nome_original='outro.pdf' "+
  "WHERE id='proof-good'").run(),/append-only/);
 await assert.rejects(()=>db.prepare("INSERT INTO financeiro_anexos"+
  "(id,empresa_id,receita_lancamento_id,receita_regra_id,nome_original,mime_type,"+
  "tamanho_bytes,sha256,drive_file_id,enviado_por,operacao_id) "+
  "SELECT 'bad-double','dev',?,r.id,'documento.pdf','application/pdf',100,?,"+
  "'drive-bad-double','u-dev','double-intent' FROM fluxo_receita_regras r "+
  "WHERE r.empresa_id='dev' LIMIT 1").bind(dev,"b".repeat(64)).run());
});
test("F7: saldos não somam previsão como caixa; mês clampa dia 31; recebeu só com confirmação",()=>{
 const known={id:"r",ativa:1,valor_cent:350000,dia_credito:31,
  primeira_competencia:"2026-01",ultima_competencia:null,descricao:"Salário"};
 const summary=summarizeCashflow({month:"2026-02",today:"2026-02-10",
  personalRules:[known]});
 assert.equal(summary.receivable.expectedDueInMonthCent,350000);
 assert.equal(summary.receivable.creditedInMonthCent,0);
 assert.equal(summary.receivable.upcoming[0].due,"2026-02-28");
 const received=summarizeCashflow({month:"2026-02",today:"2026-02-20",
  personalRules:[known],personalEntries:[{id:"e",regra_id:"r",competencia:"2026-02",
   descricao:"Salário",fonte:"Empregador",valor_cent:350000,prevista_em:"2026-02-28",
   estado:"RECEBIDO",recebido_em:"2026-02-19"}]});
 assert.equal(received.receivable.expectedDueInMonthCent,0);
 assert.equal(received.receivable.creditedInMonthCent,350000);
 assert.equal(received.receivable.upcoming.length,0);
});
