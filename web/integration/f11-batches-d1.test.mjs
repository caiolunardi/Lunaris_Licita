// F11B M017: migracao em blocos pequenos contra D1/Miniflare LOCAL.
// Sem Cloudflare remoto, dados reais, Google Drive, alteracao de flags ou e-mails.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {reviewedMigrations} from "./helpers/reviewed-migrations.mjs";
import {execFileSync} from "node:child_process";
import {webcrypto} from "node:crypto";
import {Miniflare} from "miniflare";
import {buildLegacyImportPlan} from "../src/r7/legacy-import-plan.mjs";
import {batchStep} from "../src/r7/legacy-import-chunks.mjs";
import {verifyImport} from "../ui/worker/f11-legacy-import.mjs";
import {countUnverifiedLegacyAttachments} from "../src/r7/legacy-import-release.mjs";
import {requireCompanyRole} from "../src/r7/security.mjs";
import {ensureSingleOperatorAccess} from "../ui/worker/f11-single-operator.mjs";
import {completeBook} from "../tests/fixtures/f11-book.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const issuer="https://f11-batch-local.cloudflareaccess.com";
const principal={issuer,subject:"operator-migration",email:"operator@example.test"};
let mf,db,plan;
const company="company-batch";
function splitSQL(sql){
 const py=["import sqlite3,json,sys","s='';a=[]",
  "for line in sys.stdin:",
  "  if line.lstrip().startswith('--'):continue",
  "  s+=line",
  "  if sqlite3.complete_statement(s.strip()):a.append(s.strip());s=''",
  "if s.strip():raise RuntimeError('SQL incompleto')",
  "print(json.dumps(a))"].join("\n");
 const bin=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
 return JSON.parse(execFileSync(bin,["-c",py],
  {input:sql,encoding:"utf8",maxBuffer:12*1024*1024}));
}
before(async()=>{
 mf=new Miniflare({scriptPath:"web/ui/worker/test-local-entry.mjs",modules:true,
  modulesRules:[{type:"ESModule",include:["**/*.mjs"]}],
  compatibilityDate:"2026-08-06",cf:false,
  d1Databases:{DB:"10000000-0000-4000-8000-000000000117"}});
 db=await mf.getD1Database("DB");
 const names=reviewedMigrations();
 assert.equal(names[22],"0023_extensao_documental.sql","M023 no D1 local");assert.ok(names.includes("0020_busca_sessoes.sql"),"R161 M020");assert.ok(names.includes("0019_pncp_cache.sql"),"R160 M019");
 assert.ok(names.includes("0016_f11_legado_staging.sql"));
 assert.ok(names.includes("0017_f11_lotes_retomaveis.sql"));
 assert.ok(names.includes("0018_f11d_intencoes_pendentes.sql"));
 for(const name of names){
  let index=0;
  for(const statement of splitSQL(readFileSync("migrations/"+name,"utf8"))){
   try{await db.prepare(statement).run();}
   catch(e){throw Error(name+" #"+index+" "+String(e));}
   index++;
  }
 }
 await db.prepare("INSERT INTO empresas(id,nome) VALUES(?,?)").bind(company,"Empresa fictícia").run();
 await db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) "+
  "VALUES('admin1',?,?,?)").bind(issuer,principal.subject,principal.email).run();
 await db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) "+
  "VALUES('admin1',?,'ADMIN',1)").bind(company).run();
 plan=await buildLegacyImportPlan(completeBook(),{companyId:company});
 assert.equal(plan.summary.blocked,false);
});
after(async()=>{await mf?.dispose();});
test("BEGIN atomicamente registra job e bloqueia companhia aos modulos F1-F9",async()=>{
 assert.equal((await requireCompanyRole(db,principal,company,"approve")).role,"ADMIN");
 const result=await db.batch([
  db.prepare("INSERT INTO f11_migracao_jobs(id,empresa_id,fingerprint,estado,"+
   "cursor,total_statements,total_registros,resumo_json,versao_plano) "+
   "VALUES(?,?,?,'EM_ANDAMENTO',0,?,?,?,'f11-legacy-v2-tenant-ids')")
   .bind(plan.lotId,company,plan.fingerprint,plan.statements.length,
    plan.summary.records,JSON.stringify(plan.summary)),
  db.prepare("UPDATE empresas SET ativo=0 WHERE id=? AND ativo=1").bind(company)
 ]);
 assert.ok(result.every(r=>r.success===true&&r.meta?.changes===1));
 await assert.rejects(()=>requireCompanyRole(db,principal,company,"read"),
  e=>e.code==="forbidden");
 const locked=await db.prepare("SELECT ativo FROM empresas WHERE id=?").bind(company).first();
 assert.equal(locked.ativo,0);
 await assert.rejects(()=>db.prepare("UPDATE empresas SET ativo=1 WHERE id=?")
  .bind(company).run(),/f11_company_not_reconciled/);
});
test("operadora Access vinculada pode recuperar empresa INATIVA sem criar nova conta",async()=>{
 const env={APP_ORIGIN:"https://licita.lunaris.dev.br",
  LICITA_SINGLE_OPERATOR_ACCESS_ENABLED:"single_google_operator_only",
  LICITA_SINGLE_OPERATOR_EMAIL:principal.email,
  LICITA_SINGLE_OPERATOR_COMPANY_ID:company,
  LICITA_PROD_F11_BATCHED_ENABLED:"f11_batches_v1"};
 const access={...principal,expiresAt:Math.floor(Date.now()/1000)+3600};
 const linked=await ensureSingleOperatorAccess(db,access,env);
 assert.deepEqual(linked,{provisioned:false,reason:"already_linked",role:"ADMIN"});
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM usuarios WHERE "+
  "access_issuer=? AND access_subject=?").bind(issuer,principal.subject).first()).n,1);
 const inactive=await db.prepare("SELECT ativo FROM empresas WHERE id=?")
  .bind(company).first();
 assert.equal(inactive.ativo,0,"recuperacao nao pode reativar empresa");
 await assert.rejects(()=>ensureSingleOperatorAccess(db,access,{
  ...env,LICITA_PROD_F11_BATCHED_ENABLED:undefined}),e=>e.code==="forbidden");
});
test("passos de 16 statements: checkpoint atomico, replay falha e integridade fica intacta",async()=>{
 let cursor=0,steps=0;
 while(cursor<plan.statements.length){
  const step=batchStep(plan,cursor);
  const statements=[
   db.prepare("INSERT INTO f11_migracao_passos "+
    "(id,empresa_id,job_id,numero,inicio,fim) VALUES(?,?,?,?,?,?)")
    .bind(plan.lotId+":"+step.start,company,plan.lotId,
     step.number,step.start,step.end),
   ...step.statements.map(x=>db.prepare(x.sql).bind(...x.args)),
   db.prepare("UPDATE f11_migracao_jobs SET cursor=? "+
    "WHERE id=? AND empresa_id=? AND cursor=? AND estado='EM_ANDAMENTO'")
    .bind(step.end,plan.lotId,company,cursor)
  ];
  const result=await db.batch(statements);
  assert.equal(result.length,statements.length);
  assert.ok(result.every(x=>x.success===true&&x.meta?.changes===1));
  if(cursor===0){
   await assert.rejects(()=>db.batch(statements),/constraint|checkpoint|UNIQUE/i);
   const afterReplay=await db.prepare("SELECT cursor FROM f11_migracao_jobs "+
    "WHERE id=?").bind(plan.lotId).first();
   assert.equal(afterReplay.cursor,step.end);
  }
  cursor=step.end;steps++;
 }
 assert.equal(cursor,plan.statements.length);
 assert.ok(steps>=4);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM f11_migracao_passos "+
  "WHERE empresa_id=?").bind(company).first()).n,steps);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM legado_linhas "+
  "WHERE empresa_id=?").bind(company).first()).n,21);
 const fk=await db.prepare("PRAGMA foreign_key_check").all();
 assert.equal(fk.results.length,0);
});
test("FINISH confere totais e mantem empresa trancada ate reconciliar anexos",async()=>{
 assert.equal(await verifyImport(db,company,plan),true);
 const finished=await db.prepare("UPDATE f11_migracao_jobs SET estado='CONFERENCIA' "+
  "WHERE id=? AND estado='EM_ANDAMENTO' AND cursor=total_statements")
 .bind(plan.lotId).run();
 assert.equal(finished.meta.changes,1);
 const pending=await db.prepare("SELECT COUNT(*) AS n FROM legado_anexos_pendentes "+
  "WHERE empresa_id=? AND lote_id=? AND "+
  "(estado<>'VERIFICADO' OR documento_versao_id IS NULL)")
 .bind(company,plan.lotId).first();
 assert.equal(pending.n,1);
 await assert.rejects(()=>db.prepare("UPDATE empresas SET ativo=1 WHERE id=?")
  .bind(company).run(),/f11_company_not_reconciled/);
 assert.equal((await db.prepare("SELECT ativo FROM empresas WHERE id=?")
  .bind(company).first()).ativo,0);
});

test("M018 bloqueia duas reservas F11D simultâneas na mesma empresa",async()=>{
 const insert=(id)=>db.prepare("INSERT INTO operacoes "+
  "(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) "+
  "VALUES(?,?,'F11_RECONCILIAR_DOCUMENTO',?,'admin1','PENDENTE','NATIVO','VALIDADO')")
  .bind(id,company,"a".repeat(64)).run();
 await insert("f11d-local-first");
 await assert.rejects(()=>insert("f11d-local-second"),/UNIQUE|constraint/i);
 const first=await db.prepare("SELECT COUNT(*) AS n FROM operacoes WHERE "+
  "empresa_id=? AND tipo='F11_RECONCILIAR_DOCUMENTO' AND estado='PENDENTE'")
  .bind(company).first();
 assert.equal(first.n,1);
 await db.prepare("UPDATE operacoes SET estado='RECUSADA' "+
  "WHERE id='f11d-local-first' AND empresa_id=?").bind(company).run();
 await insert("f11d-local-second");
 await db.prepare("UPDATE operacoes SET estado='RECUSADA' "+
  "WHERE id='f11d-local-second' AND empresa_id=?").bind(company).run();
 const noPending=await db.prepare("SELECT COUNT(*) AS n FROM operacoes WHERE "+
  "empresa_id=? AND tipo='F11_RECONCILIAR_DOCUMENTO' AND estado='PENDENTE'")
  .bind(company).first();
 assert.equal(noPending.n,0);
});
test("RELEASE: o anexo verificado preserva total, exige hash/localizacao R2 e permite reativar",async()=>{
 // Os testes anteriores deixam o mesmo tenant em CONFERENCIA, intencionalmente.
 assert.equal(plan.summary.attachmentsPending,1);
 assert.equal(plan.summary.financial.paymentsReview,0);
 assert.equal(await verifyImport(db,company,plan),true);
 assert.equal(await countUnverifiedLegacyAttachments(db,company,plan.lotId),1);
 const attachment=await db.prepare(
  "SELECT id,aba,campo,id_origem FROM legado_anexos_pendentes "+
  "WHERE empresa_id=? AND lote_id=? LIMIT 1"
 ).bind(company,plan.lotId).first();
 assert.ok(attachment?.id);
 const sha="a".repeat(64);
 await db.prepare("INSERT INTO documentos(id,empresa_id,tipo,titulo,origem_dado) "+
  "VALUES(?,?,'ANEXO_LEGADO','Comprovante ficticio','LEGADO')")
 .bind("doc-f11-test",company).run();
 // R5: a verificacao da versao exige uma operacao real com ator vinculado,
 // como no contrato do document-service/F8. A empresa ficticia ja possui
 // o ADMIN 'admin1'. Testar com operacao NATIVA, sem forjar atestacao legada.
 await db.prepare("INSERT INTO operacoes "+
  "(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) "+
  "VALUES(?,?,'VERIFICAR_DOCUMENTO_LEGADO',?,'admin1','CONCLUIDA','NATIVO','VALIDADO')")
 .bind("op-f11-docverify",company,"f11-doc-check-"+sha).run();
 const actor=await db.prepare(
  "SELECT o.ator_id,u.ativo AS usuario_ativo,ue.papel,ue.ativo AS vinculo_ativo "+
  "FROM operacoes o JOIN usuarios u ON u.id=o.ator_id "+
  "JOIN usuarios_empresas ue ON ue.usuario_id=u.id AND ue.empresa_id=o.empresa_id "+
  "WHERE o.id=? AND o.empresa_id=?")
 .bind("op-f11-docverify",company).first();
 assert.deepEqual(actor,{ator_id:"admin1",usuario_ativo:1,papel:"ADMIN",vinculo_ativo:1});
 // A03: uma nova versao LEGADO nao pode nascer VERIFICADA.
 await assert.rejects(()=>db.prepare("INSERT INTO documento_versoes "+
  "(id,empresa_id,documento_id,numero_versao,estado_integridade,sha256,tamanho_bytes,origem_dado) "+
  "VALUES(?,?,?,1,'VERIFICADO',?,123,'LEGADO')")
  .bind("ver-f11-test",company,"doc-f11-test",sha).run(),
  /nova versao deve iniciar pendente/);
 await db.prepare("INSERT INTO documento_versoes "+
  "(id,empresa_id,documento_id,numero_versao,estado_integridade,sha256,tamanho_bytes,origem_dado,operacao_id) "+
  "VALUES(?,?,?,1,'PENDENTE',?,123,'LEGADO',?)")
 .bind("ver-f11-test",company,"doc-f11-test",sha,"op-f11-docverify").run();
 await db.prepare("UPDATE legado_anexos_pendentes SET estado='VERIFICADO', "+
  "documento_versao_id=? WHERE id=? AND empresa_id=?")
 .bind("ver-f11-test",attachment.id,company).run();
 // Conferir os registros independe do estado da referencia, mas RELEASE nao.
 assert.equal(await verifyImport(db,company,plan),true,
  "contagem importada permanece valida mesmo apos revisao da referencia");
 assert.equal(await countUnverifiedLegacyAttachments(db,company,plan.lotId),1,
  "marcar apenas a referencia VERIFICADO nao comprova bytes");
 await assert.rejects(()=>db.prepare("UPDATE documento_versoes "+
  "SET estado_integridade='VERIFICADO',versao=versao+1 "+
  "WHERE id=? AND empresa_id=?").bind("ver-f11-test",company).run(),
  /versao sem copia R2\/Drive verificada por hash e tamanho/);
 // R4/N07: a chave R2 exige prefixo do TENANT; uma chave livre nao
 // pode ser usada sequer para simular um anexo legado PENDENTE.
 await assert.rejects(()=>db.prepare("INSERT INTO documento_localizacoes "+
  "(id,empresa_id,versao_id,provedor,chave_r2,status,origem_dado) "+
  "VALUES(?,?,?,'R2',?,'PENDENTE','LEGADO')")
 .bind("loc-f11-test",company,"ver-f11-test","teste/f11-anexo-ficticio").run(),
 /R4: localizador invalido ou fora do namespace/);
 const r2FakeKey=company+"/f11/arquivo-ficticio";
 // A03: com namespace R4 valido, localizacao LEGADO nao nasce VERIFICADA.
 await assert.rejects(()=>db.prepare("INSERT INTO documento_localizacoes "+
  "(id,empresa_id,versao_id,provedor,chave_r2,status,tamanho_verificado,"+
  "hash_verificado,verificado_em,origem_dado) "+
  "VALUES(?,?,?,'R2',?,'VERIFICADO',123,?,"+
  "'2026-11-18T00:00:00Z','LEGADO')")
 .bind("loc-f11-test",company,"ver-f11-test",r2FakeKey,"b".repeat(64)).run(),
 /localizacao legado entra pendente/);
 await db.prepare("INSERT INTO documento_localizacoes "+
  "(id,empresa_id,versao_id,provedor,chave_r2,status,origem_dado) "+
  "VALUES(?,?,?,'R2',?,'PENDENTE','LEGADO')")
 .bind("loc-f11-test",company,"ver-f11-test",r2FakeKey).run();
 await db.prepare("UPDATE documento_localizacoes SET status='VERIFICADO',"+
  "hash_verificado=?,tamanho_verificado=123,verificado_em='2026-11-18T00:00:00Z' "+
  "WHERE id=? AND empresa_id=? AND status='PENDENTE'")
 .bind("b".repeat(64),"loc-f11-test",company).run();
 assert.equal(await countUnverifiedLegacyAttachments(db,company,plan.lotId),1,
  "hash da copia divergente deve manter o bloqueio");
 await assert.rejects(()=>db.prepare("UPDATE documento_versoes "+
  "SET estado_integridade='VERIFICADO',versao=versao+1 "+
  "WHERE id=? AND empresa_id=?").bind("ver-f11-test",company).run(),
  /versao sem copia R2\/Drive verificada por hash e tamanho/);
 // A localizacao ja verificada e imutavel quanto ao hash: corrigir criando
 // outra localizacao valida, jamais reescrever a evidencia historica.
 await assert.rejects(()=>db.prepare("UPDATE documento_localizacoes "+
  "SET hash_verificado=? WHERE id=? AND empresa_id=?")
  .bind(sha,"loc-f11-test",company).run(),
  /localizacao: identidade ou estado protegido/);
 await db.prepare("INSERT INTO documento_localizacoes "+
  "(id,empresa_id,versao_id,provedor,chave_r2,status,origem_dado) "+
  "VALUES(?,?,?,'R2',?,'PENDENTE','LEGADO')")
 .bind("loc-f11-correct",company,"ver-f11-test",
  company+"/f11/arquivo-copia-correta").run();
 await db.prepare("UPDATE documento_localizacoes SET status='VERIFICADO',"+
  "hash_verificado=?,tamanho_verificado=123,verificado_em='2026-11-18T00:00:00Z' "+
  "WHERE id=? AND empresa_id=? AND status='PENDENTE'")
 .bind(sha,"loc-f11-correct",company).run();
 await db.prepare("UPDATE documento_versoes SET estado_integridade='VERIFICADO',"+
  "versao=versao+1 WHERE id=? AND empresa_id=? AND estado_integridade='PENDENTE'")
 .bind("ver-f11-test",company).run();
 // F11D: bytes e versao nao bastam. O documento precisa apontar para
 // a licitacao/boleto certo, proveniente do mesmo lote.
 assert.equal(await countUnverifiedLegacyAttachments(db,company,plan.lotId),1,
  "sem documento_vinculos tipado a empresa permanece bloqueada");
 assert.equal(attachment.aba,"Boletos");
 assert.equal(attachment.campo,"Arquivo");
 const mapped=await db.prepare("SELECT id_destino FROM migracao_referencias "+
  "WHERE empresa_id=? AND lote_id=? AND tipo_origem=? AND id_origem_estavel=?")
  .bind(company,plan.lotId,attachment.aba,attachment.id_origem).first();
 assert.ok(mapped?.id_destino);
 await db.prepare("INSERT INTO documento_vinculos "+
  "(id,empresa_id,documento_id,papel,titulo_pagar_id,ativo,operacao_id,conferencia) "+
  "VALUES(?,?,?,'BOLETO',?,1,?,'VALIDADO')")
  .bind("link-f11-test",company,"doc-f11-test",mapped.id_destino,"op-f11-docverify").run();
 assert.equal(await countUnverifiedLegacyAttachments(db,company,plan.lotId),0,
  "somente copia verificada E owner tipado correto permitem RELEASE");
 assert.equal(await verifyImport(db,company,plan),true);
 const released=await db.batch([
  db.prepare("UPDATE f11_migracao_jobs SET estado='LIBERADO' "+
   "WHERE id=? AND empresa_id=? AND estado='CONFERENCIA'")
   .bind(plan.lotId,company),
  db.prepare("UPDATE lotes_migracao SET estado='APROVADO',conferencia='VALIDADO' "+
   "WHERE id=? AND empresa_id=? AND estado='CONFERENCIA'")
   .bind(plan.lotId,company),
  db.prepare("UPDATE empresas SET ativo=1 WHERE id=? AND ativo=0").bind(company)
 ]);
 assert.ok(released.every(x=>x.success===true&&x.meta?.changes===1));
 const row=await db.prepare("SELECT ativo FROM empresas WHERE id=?").bind(company).first();
 assert.equal(row.ativo,1,"liberacao reabre somente depois das provas");
 assert.equal((await requireCompanyRole(db,principal,company,"read")).role,"ADMIN");
 const violations=await db.prepare("PRAGMA foreign_key_check").all();
 assert.equal(violations.results.length,0);
 // IMPORTANTE: o teste usa uma localizacao sintética no D1; ele NAO prova
 // transferencia real dos bytes R2/Drive, que tera sua propria homologacao.
});
