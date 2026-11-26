// F11E — testes SINTETICOS do migrador Docker (nenhum dado real, nenhuma rede).
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync,copyFileSync,readdirSync,existsSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {execFileSync,spawnSync} from "node:child_process";
import {createHash,webcrypto} from "node:crypto";
import {buildLegacyImportPlan} from "../../web/src/r7/legacy-import-plan.mjs";
import {completeBook} from "../../web/tests/fixtures/f11-book.mjs";
import {resilienceScenario,persistentImport,persistentReplay} from "./lib/scenarios.mjs";
import {findSqlite,migrationFiles} from "./lib/local-d1.mjs";
import {EMPTY_TABLES,validatePromotion,comparePreview,confirmationText,sha256,buildPackage,
 readWrangler,rehearsal,prodMigrationState,ledgerReconciliationSQL,preReleaseSQL} from "./lib/promotion.mjs";
import {rowsSQL,rowExpr,fingerprintRows,isAppTable} from "./lib/fingerprint.mjs";
import {assertReadOnly} from "./prod-readonly.mjs";
import {ORIGIN,openLocal,applyMigrations,seedOperator,createIdentity,companyState} from "./lib/local-d1.mjs";
import {createApi,releaseConfirmation,previewAndBegin,runNext,finish} from "./lib/protocol.mjs";
import {runFullSequence,SETTLEMENT_MS,refKey,intentFor} from "./lib/sequence.mjs";
import {remotePromotion} from "./lib/remote.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const PY=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
const COMPANY="f11e-sintetico";
const fileSha=p=>createHash("sha256").update(readFileSync(p)).digest("hex");

test("entrypoint local F11E nunca e referenciado pelo Worker/wrangler de producao",()=>{
 for(const f of ["web/ui/worker/index.mjs","wrangler.jsonc","wrangler.hml.jsonc"])
  assert.doesNotMatch(readFileSync(f,"utf8"),/f11e-local-migrador-entry/,f);
 const entry=readFileSync("web/ui/worker/f11e-local-migrador-entry.mjs","utf8");
 assert.match(entry,/F11E_LOCAL_ONLY!==LOCAL_MARKER/);
 assert.doesNotMatch(entry.split("\n").filter(l=>!l.trim().startsWith("//")).join("\n"),/\bfetch\s*\(\s*["'`]http/);
 assert.match(readFileSync("web/ui/worker/f11-prod-release-gate.mjs","utf8"),
  /const F11_GATE_MODE="(?:R156_VERIFICACAO|R156_RELEASE|ENCERRADO)";/,"trava F11 de producao deve estar num modo R156 fechado");
});
test("lista de ocupacao do pacote = destinationEmpty() do Worker",()=>{
 const src=readFileSync("web/ui/worker/f11-batched-import.mjs","utf8");
 const block=/const EMPTY_TABLES=Object\.freeze\(\[([\s\S]*?)\]\)/.exec(src)[1];
 const names=[...block.matchAll(/"([a-z_]+)"/g)].map(m=>m[1]);
 assert.deepEqual([...EMPTY_TABLES],names);
});
function fakePackage(bookBytes,overrides={}){
 return {formato:"f11e-pacote-promocao-1",pacoteFingerprint:"p".repeat(64),
  origem:{rowsJsonSha256:sha256(bookBytes)},
  importacao:{fingerprint:"a".repeat(64),registros:486},
  auditoria:{resultado:"APROVADO"},
  destino:{d1Id:"8f844480-af15-4917-9d48-1a0b40e9f7ec"},...overrides};
}
test("promocao real recusada sem cada trava (confirmacao, D1, fingerprint, backup, auditoria, rede)",()=>{
 const book=Buffer.from('{"x":1}');
 const wrangler=readWrangler(".");
 const pkg=fakePackage(book);
 const none=validatePromotion({pkg,bookBytes:book,opts:{alvo:"cloudflare"},wrangler,env:{}});
 for(const e of ["fingerprint_nao_confere","pacote_fingerprint_nao_confere","identidade_d1_nao_confere",
  "confirmacao_explicita_ausente","backup_ausente","autorizacao_expressa_ausente",
  "empresa_producao_ausente","sessao_access_da_operadora_ausente","sem_rede_use_servico_promotor"])
  assert.ok(none.includes(e),e);
 const dir=mkdtempSync(join(tmpdir(),"f11e-bkp-"));
 try{
  const bkp=join(dir,"backup.sql");writeFileSync(bkp,"-- backup sintetico\n");
  const good={alvo:"cloudflare",fingerprint:pkg.importacao.fingerprint,pacote:pkg.pacoteFingerprint,
   d1Id:wrangler.d1Id,confirmar:confirmationText(pkg),backup:bkp,
   backupSha256:sha256(readFileSync(bkp)),empresa:"empresa_prod"};
  const env={F11E_PROMOCAO_AUTORIZADA:pkg.pacoteFingerprint,F11E_ACCESS_COOKIE:"x"};
  // SHA-256 correto SEM laudo de restauracao nao basta.
  assert.deepEqual(validatePromotion({pkg,bookBytes:book,opts:good,wrangler,env,networkAvailable:true}),
   ["backup_sem_prova_de_restauracao"]);
  const laudo={formato:"f11e-verificacao-backup-2",aprovado:true,arquivoSha256:good.backupSha256,
   d1Id:wrangler.d1Id,empresa:"empresa_prod",
   checks:Array.from({length:9},(_,i)=>({id:"BK"+(i+1),status:"PASS"}))};
  good.backupLaudo=laudo;
  assert.deepEqual(validatePromotion({pkg,bookBytes:book,opts:good,wrangler,env,networkAvailable:true}),[]);
  for(const bad of [{...laudo,aprovado:false},{...laudo,arquivoSha256:"0".repeat(64)},{...laudo,empresa:"outra"},
   {...laudo,d1Id:"00000000-0000-4000-8000-000000000000"},{...laudo,checks:laudo.checks.slice(1)},
   {...laudo,checks:laudo.checks.map((c,i)=>i===4?{...c,status:"FAIL"}:c)}])
   assert.deepEqual(validatePromotion({pkg,bookBytes:book,opts:{...good,backupLaudo:bad},wrangler,env,
    networkAvailable:true}),["backup_sem_prova_de_restauracao"]);
  assert.deepEqual(validatePromotion({pkg,bookBytes:book,opts:{...good,backupSha256:"0".repeat(64)},
   wrangler,env,networkAvailable:true}),["backup_sha256_nao_confere","backup_sem_prova_de_restauracao"]);
  assert.deepEqual(validatePromotion({pkg:fakePackage(book,{auditoria:{resultado:"BLOQUEADO"}}),
   bookBytes:book,opts:good,wrangler,env,networkAvailable:true}),["auditoria_nao_aprovada"]);
  assert.deepEqual(validatePromotion({pkg,bookBytes:book,opts:{...good,d1Id:"00000000-0000-4000-8000-000000000000"},
   wrangler,env,networkAvailable:true}),["identidade_d1_nao_confere","backup_sem_prova_de_restauracao"]);
  // Pacote da empresa de PRODUCAO com M015 fora do ledger: exige mesma empresa, laudo com a mesma
  // declaracao e reconciliacao do ledger autorizada para este pacote.
  const pp=fakePackage(book,{destino:{d1Id:wrangler.d1Id,empresaId:"empresa_prod"},
   migrations:{reconciliacaoLedger:{migrations:["0015_x.sql"]}}});
  const envL={...env,F11E_PROMOCAO_AUTORIZADA:pp.pacoteFingerprint};
  const laudoL={...laudo,migrationsForaDoLedger:["0015_x.sql"]};
  assert.deepEqual(validatePromotion({pkg:pp,bookBytes:book,opts:{...good,backupLaudo:laudoL},wrangler,env:envL,
   networkAvailable:true}),["ledger_d1_migrations_nao_reconciliado"]);
  assert.deepEqual(validatePromotion({pkg:pp,bookBytes:book,opts:{...good,backupLaudo:laudoL},wrangler,
   env:{...envL,F11E_LEDGER_RECONCILIADO:pp.pacoteFingerprint},networkAvailable:true}),[]);
  assert.ok(validatePromotion({pkg:pp,bookBytes:book,opts:{...good,backupLaudo:laudo},wrangler,
   env:{...envL,F11E_LEDGER_RECONCILIADO:pp.pacoteFingerprint},networkAvailable:true}).includes("backup_sem_prova_de_restauracao"));
  assert.ok(validatePromotion({pkg:pp,bookBytes:book,opts:{...good,empresa:"outra",backupLaudo:{...laudoL,empresa:"outra"}},wrangler,
   env:{...envL,F11E_LEDGER_RECONCILIADO:pp.pacoteFingerprint},networkAvailable:true}).includes("empresa_diferente_do_pacote"));
  assert.deepEqual(validatePromotion({pkg,bookBytes:Buffer.from("{}"),opts:{alvo:"local-teste"},wrangler}),
   ["snapshot_do_pacote_alterado"]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test("cenario de resiliencia sintetico: falhas antes/depois do commit, SQL atomico, reinicio, idempotencia",
 {timeout:600000},async()=>{
 const book=completeBook();
 const plan=await buildLegacyImportPlan(book,{companyId:COMPANY});
 assert.equal(plan.summary.blocked,false);
 const tmp=mkdtempSync(join(tmpdir(),"f11e-res-"));
 try{
  const tests=await resilienceScenario({book,plan,company:COMPANY,tmpRoot:tmp});
  const bad=tests.filter(t=>t.status!=="PASS");
  assert.equal(bad.length,0,JSON.stringify(bad));
  assert.ok(tests.length>=14);
 }finally{rmSync(tmp,{recursive:true,force:true});}
});
function writeSource(dir,book){
 const rows=join(dir,"rows.json");
 const plain=Object.fromEntries(Object.entries(book).map(([t,s])=>[t,{headers:s.headers,
  rows:s.rows.map(r=>Array.isArray(r)?r:r.values)}]));
 writeFileSync(rows,JSON.stringify(plain));
 const counts=Object.fromEntries(Object.entries(plain).map(([t,s])=>[t,s.rows.filter(r=>
  r.some(v=>v!==null&&v!==undefined&&v!=="")).length]));
 const manifest=join(dir,"manifest.json");
 writeFileSync(manifest,JSON.stringify({rows_json_sha256:sha256(readFileSync(rows)),counts,
  records_with_primary_key:Object.values(counts).reduce((a,b)=>a+b,0)}));
 return {rows,manifest,plain};
}
function audit(db,src,fp,extra=[]){
 const out=db+".audit.json";
 const r=spawnSync(PY,["tools/f11e/auditor.py","--db",db,"--fonte",src.rows,"--manifest",src.manifest,
  "--empresa",COMPANY,"--fingerprint",fp,"--migrations","migrations","--saida",out,...extra],{encoding:"utf8"});
 assert.equal(r.status,0,r.stderr);
 return JSON.parse(readFileSync(out,"utf8"));
}
test("importacao persistente + reexecucao + auditor independente detecta adulteracao",
 {timeout:600000},async()=>{
 const tmp=mkdtempSync(join(tmpdir(),"f11e-aud-"));
 try{
  const src=writeSource(tmp,completeBook());
  const book=src.plain;
  const plan=await buildLegacyImportPlan(book,{companyId:COMPANY});
  const persist=join(tmp,"d1");
  const imp=await persistentImport({persist,book,plan,company:COMPANY});
  assert.equal(imp.job.estado,"CONFERENCIA");
  assert.equal(imp.companyActive,0);
  const rep=await persistentReplay({persist,book,plan,company:COMPANY});
  assert.deepEqual(rep.tests.filter(t=>t.status!=="PASS"),[]);
  const db=findSqlite(persist).path;
  const a=audit(db,src,plan.fingerprint);
  const st=Object.fromEntries(a.checks.map(c=>[c.id,c.status]));
  for(const id of ["B1","B2","B4","C1","C2","C3","C4","C5","D1","E1","E2","E3","F1","F2","G1","H1",
   "I1","I2","I3","J1","K1","K2","K3","K4","M1","N1"])
   assert.equal(st[id],"PASS",id+" "+JSON.stringify(a.checks.find(c=>c.id===id)));
  assert.equal(st.M2,"PENDENTE");
  assert.equal(a.resumo.dados,"APROVADO");
  assert.equal(a.resumo.documentos,"BLOQUEADA_POR_FONTE");
  // Adulteracao numa COPIA: remove triggers, altera 1 centavo e apaga 1 linha preservada.
  const copy=join(tmp,"adulterado.sqlite");copyFileSync(db,copy);
  for(const x of ["-wal","-shm"])if(existsSync(db+x))copyFileSync(db+x,copy+x);
  execFileSync(PY,["-c",["import sqlite3,sys","c=sqlite3.connect(sys.argv[1])",
   "for (n,) in c.execute(\"SELECT name FROM sqlite_master WHERE type='trigger'\").fetchall(): c.execute('DROP TRIGGER \"%s\"'%n)",
   "c.execute('UPDATE titulos_pagar SET valor_nominal_cent=valor_nominal_cent+1 WHERE rowid=(SELECT MIN(rowid) FROM titulos_pagar)')",
   "c.execute(\"DELETE FROM legado_linhas WHERE rowid=(SELECT MAX(rowid) FROM legado_linhas)\")",
   "c.commit()"].join("\n"),copy]);
  const b=audit(copy,src,plan.fingerprint);
  const bs=Object.fromEntries(b.checks.map(c=>[c.id,c.status]));
  assert.equal(bs.E1,"FAIL");assert.equal(bs.C1,"FAIL");
  assert.equal(b.resumo.dados,"BLOQUEADO");
 }finally{rmSync(tmp,{recursive:true,force:true});}
});

// ---------------------------------------------------------------- R151
// PDFs SINTETICOS gerados no teste (nunca usados como documento recuperado).
const fakePdf=label=>{const b=Buffer.from("%PDF-1.4\n% f11e sintetico "+label+"\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
 return {name:label+".pdf",bytes:new Uint8Array(b),sha256:sha256(b)};};
const ID_FIELD={Licitacoes:"LicitacaoID",Boletos:"BoletoID"};
function setField(book,tab,id,field,value){
 const h=book[tab].headers,k=h.indexOf(ID_FIELD[tab]),row=book[tab].rows.find(r=>r.values[k]===id);
 assert.ok(h.includes(field),tab+"."+field);
 row.values[h.indexOf(field)]=value;
}
function bookWith3Refs(){
 const b=completeBook();
 setField(b,"Licitacoes","l1","ArquivoPropostaURL","https://drive.google.com/file/d/sintetico-proposta-l1/view");
 setField(b,"Boletos","bo1","ComprovantePagamentoURL","https://drive.google.com/file/d/sintetico-comprovante-bo1/view");
 return b;
}
async function freshLocal(dir,approvedFingerprint=null){
 const identity=createIdentity();
 const local=await openLocal({persist:dir,company:COMPANY,identity,approvedFingerprint});
 await applyMigrations(local.db,"migrations");
 await seedOperator(local.db,COMPANY);
 const api=createApi({dispatch:local.dispatch,origin:ORIGIN,company:COMPANY,
  auth:()=>({"cf-access-jwt-assertion":identity.token()})});
 return {local,api,identity};
}
const settle=api=>(_retry,intentId)=>api.recover(intentId,{clockOffsetMs:SETTLEMENT_MS+60000});
const ids=e=>e.etapas.map(x=>x.id+":"+x.status).join(",");

test("sequencia completa F11D: anexos, incerteza Drive+recover, replay, fonte ausente, reinicio, RELEASE incerto",
 {timeout:900000},async()=>{
 const book=bookWith3Refs();
 const plan=await buildLegacyImportPlan(book,{companyId:COMPANY});
 assert.equal(plan.summary.blocked,false);
 assert.equal(plan.summary.attachmentsPending,3);
 const pkg={pacoteFingerprint:"e".repeat(64),importacao:{fingerprint:plan.fingerprint,
  registros:plan.summary.records,statements:plan.statements.length,anexos:3}};
 const docs={"Boletos|bo1|Arquivo":fakePdf("boleto"),"Boletos|bo1|ComprovantePagamentoURL":fakePdf("comprovante"),
  "Licitacoes|l1|ArquivoPropostaURL":fakePdf("proposta")};
 const tmp=mkdtempSync(join(tmpdir(),"f11e-seq-"));
 let ctx;
 try{
  ctx=await freshLocal(tmp);
  // 1) Sem nenhum PDF: dados conferidos, para em BLOQUEADA_POR_FONTE, empresa inativa, RELEASE recusado.
  const r1=await runFullSequence(ctx.api,{pkg,book,documentos:new Map(),approve:fp=>ctx.local.approve(fp),
   waitSettlement:settle(ctx.api)});
  assert.equal(r1.estado,"BLOQUEADA_POR_FONTE",ids(r1));
  assert.equal(r1.semArquivo.length,3);
  assert.equal(r1.etapas.find(e=>e.id==="S5").status,"PASS");
  const rel0=await ctx.api.release(plan.fingerprint,releaseConfirmation(pkg.importacao.registros));
  assert.equal(rel0.status,409);assert.equal(rel0.data.error,"attachments_not_reconciled");
  assert.equal((await companyState(ctx.local.db,COMPANY)).ativo,0);
  const items=(await ctx.api.attachments()).data.items;
  const idOf=k=>items.find(i=>refKey(i.aba,i.idOrigem,i.campo)===k).id;
  // 2) Arquivo local adulterado (SHA do manifesto nao confere): aborta antes de enviar.
  const bad=new Map([["Boletos|bo1|Arquivo",{...docs["Boletos|bo1|Arquivo"],sha256:"0".repeat(64)}]]);
  const r2=await runFullSequence(ctx.api,{pkg,book,documentos:bad,waitSettlement:settle(ctx.api)});
  assert.equal(r2.estado,"ABORTADO_ARQUIVO_LOCAL");
  // 3) Dois PDFs; o Drive grava e a resposta se perde (drive-after) -> intencao pendente -> recover.
  const two=new Map([["Boletos|bo1|Arquivo",docs["Boletos|bo1|Arquivo"]],
   ["Boletos|bo1|ComprovantePagamentoURL",docs["Boletos|bo1|ComprovantePagamentoURL"]]]);
  const r3=await runFullSequence(ctx.api,{pkg,book,documentos:two,waitSettlement:settle(ctx.api),
   faults:{upload:new Map([[idOf("Boletos|bo1|Arquivo"),"drive-after"]])}});
  assert.equal(r3.estado,"BLOQUEADA_POR_FONTE",ids(r3));
  const s6b=r3.etapas.find(e=>e.id==="S6b").detalhe;
  assert.equal(s6b.enviados,2,JSON.stringify(s6b));
  assert.equal(s6b.viaRecover+s6b.replays>=1,true,JSON.stringify(s6b));
  assert.deepEqual(r3.semArquivo.map(x=>x.aba+"/"+x.campo),["Licitacoes/ArquivoPropostaURL"]);
  // 4) Reenvio da MESMA intencao (resposta perdida) = replay idempotente, sem nova versao.
  const c=docs["Boletos|bo1|ComprovantePagamentoURL"],ref=idOf("Boletos|bo1|ComprovantePagamentoURL");
  const rep=await ctx.api.upload({ref,intent:intentFor(pkg.pacoteFingerprint,ref,c.sha256),name:c.name,
   bytes:c.bytes,sha256:c.sha256});
  assert.equal(rep.data.replayed,true,JSON.stringify(rep.data));assert.equal(rep.data.verified,true);
  const ap=(await ctx.api.attachmentProgress()).data;
  assert.equal(ap.verified,2);assert.equal(ap.remaining,1);assert.equal((ap.pendingIntents||[]).length,0);
  // 5) Reinicio do processo (Miniflare descartado e reaberto sobre o mesmo D1/Drive local).
  await ctx.local.dispose();
  const identity=createIdentity();
  const local=await openLocal({persist:tmp,company:COMPANY,identity,approvedFingerprint:plan.fingerprint});
  ctx={local,api:createApi({dispatch:local.dispatch,origin:ORIGIN,company:COMPANY,
   auth:()=>({"cf-access-jwt-assertion":identity.token()})})};
  const all=new Map(Object.entries(docs));
  // Sem confirmacao propria de RELEASE: conferencia documental PASS e para antes de liberar.
  const r5=await runFullSequence(ctx.api,{pkg,book,documentos:all,waitSettlement:settle(ctx.api)});
  assert.equal(r5.estado,"AGUARDANDO_CONFIRMACAO_RELEASE",ids(r5));
  assert.equal(r5.etapas.find(e=>e.id==="S7").status,"PASS");
  assert.equal((await companyState(ctx.local.db,COMPANY)).ativo,0);
  // 6) RELEASE com a resposta perdida APOS o commit (503 incerto) -> PROGRESS mostra LIBERADO.
  const r6=await runFullSequence(ctx.api,{pkg,book,documentos:all,waitSettlement:settle(ctx.api),
   releaseConfirm:releaseConfirmation(pkg.importacao.registros),faults:{release:"after"}});
  assert.equal(r6.estado,"LIBERADO",ids(r6));
  assert.ok(r6.etapas.some(e=>e.id==="S8r"),ids(r6));
  assert.equal((await companyState(ctx.local.db,COMPANY)).ativo,1);
  // 7) Nova execucao apos o RELEASE: idempotente, nada reenviado.
  const r7=await runFullSequence(ctx.api,{pkg,book,documentos:all,waitSettlement:settle(ctx.api),
   releaseConfirm:releaseConfirmation(pkg.importacao.registros)});
  assert.equal(r7.estado,"LIBERADO");assert.ok(!r7.etapas.some(e=>e.id==="S6b"));
 }finally{try{await ctx?.local.dispose();}catch{} rmSync(tmp,{recursive:true,force:true});}
});

test("R156: RELEASE recusado (cursor incompleto, docs pendentes, confirmacao/fingerprint, flag, empresa, operador) e unico",
 {timeout:900000},async()=>{
 const book=bookWith3Refs();
 const plan=await buildLegacyImportPlan(book,{companyId:COMPANY});
 const fp=plan.fingerprint,n=plan.summary.records,ok=releaseConfirmation(n);
 const pkg={pacoteFingerprint:"d".repeat(64),importacao:{fingerprint:fp,registros:n,statements:plan.statements.length,anexos:3}};
 const docs=new Map([["Boletos|bo1|Arquivo",fakePdf("b")],["Boletos|bo1|ComprovantePagamentoURL",fakePdf("c")],
  ["Licitacoes|l1|ArquivoPropostaURL",fakePdf("p")]]);
 const tmp=mkdtempSync(join(tmpdir(),"f11e-r156rel-"));
 let ctx;
 const reopen=async(overrides={},approved=fp)=>{
  await ctx.local.dispose();
  const identity=createIdentity();
  const local=await openLocal({persist:tmp,company:COMPANY,identity,approvedFingerprint:approved,overrides});
  ctx={local,identity,api:createApi({dispatch:local.dispatch,origin:ORIGIN,company:COMPANY,
   auth:()=>({"cf-access-jwt-assertion":identity.token()})})};
 };
 const jobRow=()=>ctx.local.db.prepare("SELECT estado,cursor,total_statements,atualizado_em FROM f11_migracao_jobs WHERE empresa_id=?").bind(COMPANY).first();
 const expectLocked=async(r,status,error,msg)=>{
  assert.equal(r.status,status,msg+" "+JSON.stringify(r.data));
  if(error)assert.equal(r.data.error,error,msg);
  assert.equal((await companyState(ctx.local.db,COMPANY)).ativo,0,msg+": empresa deve seguir inativa");
  assert.notEqual((await jobRow()).estado,"LIBERADO",msg);
 };
 try{
  ctx=await freshLocal(tmp);
  const begun=await previewAndBegin(ctx.api,{book,fingerprint:fp,approve:f=>ctx.local.approve(f)});
  await expectLocked(await ctx.api.release(fp,ok),503,"release_not_authorized","cursor 0 (EM_ANDAMENTO)");
  const part=await runNext(ctx.api,{book,fingerprint:fp,job:begun.job,stopAfterNext:1});
  assert.equal(part.stopped,true);
  await expectLocked(await ctx.api.release(fp,ok),503,"release_not_authorized","cursor incompleto");
  const full=await runNext(ctx.api,{book,fingerprint:fp,job:part.job});
  assert.equal(full.job.cursor,full.job.totalStatements);
  await finish(ctx.api,{book,fingerprint:fp});
  await expectLocked(await ctx.api.release(fp,ok),409,"attachments_not_reconciled","documentos pendentes");
  const seq=await runFullSequence(ctx.api,{pkg,book,documentos:docs,waitSettlement:settle(ctx.api)});
  assert.equal(seq.estado,"AGUARDANDO_CONFIRMACAO_RELEASE",ids(seq));
  // B2 (local): bytes lidos pela rota de conteudo = PDFs originais, um a um; ref inexistente 404.
  const items=(await ctx.api.attachments()).data.items;
  assert.equal(items.length,3);
  for(const it of items){
   const c=await ctx.api.content(it.id);
   assert.equal(c.status,200,JSON.stringify(c.error));
   assert.equal(sha256(c.bytes),docs.get(refKey(it.aba,it.idOrigem,it.campo)).sha256);
  }
  assert.equal((await ctx.api.content("ref_inexistente")).status,404);
  for(const [f,c,msg] of [[fp,releaseConfirmation(n-1),"confirmacao errada"],[fp,"liberar "+n+" registros","caixa"],
   [fp,ok+" ","espaco"],["f".repeat(64),ok,"fingerprint divergente"],["x",ok,"fingerprint invalido"]])
   await expectLocked(await ctx.api.release(f,c),409,"release_confirmation_mismatch",msg);
  const extra=await ctx.local.dispatch(ORIGIN+"/api/v1/companies/"+COMPANY+"/legacy-import-batch/release",{method:"POST",
   headers:{"cf-access-jwt-assertion":ctx.identity?.token?.()||"",origin:ORIGIN,"content-type":"application/json"},
   body:JSON.stringify({fingerprint:fp,confirm:ok,force:true})});
  assert.ok([400,401].includes(extra.status));
  // Fingerprint aprovado (flag temporaria) diferente do job: recusado.
  await reopen({},"0".repeat(64));
  await expectLocked(await ctx.api.release(fp,ok),503,"release_not_authorized","fingerprint aprovado divergente");
  // Flag de RELEASE ausente/incorreta: recusado.
  await reopen({LICITA_PROD_F11_RELEASE_ENABLED:"off"});
  await expectLocked(await ctx.api.release(fp,ok),503,"release_not_authorized","flag RELEASE");
  await reopen();
  // Empresa nao autorizada (outra rota de empresa) e operador diferente: recusados.
  const other=createApi({dispatch:ctx.local.dispatch,origin:ORIGIN,company:"outra-empresa",
   auth:()=>({"cf-access-jwt-assertion":ctx.identity.token()})});
  const o=await other.release(fp,ok);assert.equal(o.status,503,JSON.stringify(o.data));
  const intruder=createApi({dispatch:ctx.local.dispatch,origin:ORIGIN,company:COMPANY,
   auth:()=>({"cf-access-jwt-assertion":ctx.identity.token({email:"intruso@example.com"})})});
  await expectLocked(await intruder.release(fp,ok),403,null,"operador nao autorizado");
  // Unico RELEASE valido.
  const rel=await ctx.api.release(fp,ok);
  assert.equal(rel.status,200,JSON.stringify(rel.data));assert.equal(rel.data.released,true);
  assert.equal((await companyState(ctx.local.db,COMPANY)).ativo,1);
  const j=await jobRow();assert.equal(j.estado,"LIBERADO");assert.ok(j.atualizado_em);
  const lote=await ctx.local.db.prepare("SELECT estado,conferencia FROM lotes_migracao WHERE empresa_id=?").bind(COMPANY).first();
  assert.deepEqual({...lote},{estado:"APROVADO",conferencia:"VALIDADO"});
  // Idempotencia: repetir nao tem efeito.
  const again=await ctx.api.release(fp,ok);
  assert.equal(again.status,503);assert.equal(again.data.error,"release_not_authorized");
  assert.equal((await ctx.local.db.prepare("SELECT COUNT(*) AS n FROM f11_migracao_jobs WHERE empresa_id=?").bind(COMPANY).first()).n,1);
  assert.equal((await companyState(ctx.local.db,COMPANY)).ativo,1);
 }finally{try{await ctx?.local.dispose();}catch{} rmSync(tmp,{recursive:true,force:true});}
});

test("R156: ensaio do RELEASE a partir de um export pre-RELEASE restaurado (comparacao integral antes x depois)",
 {timeout:900000},async()=>{
 const {releaseRehearsal}=await import("./lib/release-rehearsal.mjs");
 const book=bookWith3Refs();
 const plan=await buildLegacyImportPlan(book,{companyId:COMPANY});
 const pkg={pacoteFingerprint:"c".repeat(64),destino:{empresaId:COMPANY},importacao:{fingerprint:plan.fingerprint,
  registros:plan.summary.records,statements:plan.statements.length,anexos:3}};
 const docs=new Map([["Boletos|bo1|Arquivo",fakePdf("b")],["Boletos|bo1|ComprovantePagamentoURL",fakePdf("c")],
  ["Licitacoes|l1|ArquivoPropostaURL",fakePdf("p")]]);
 const tmp=mkdtempSync(join(tmpdir(),"f11e-r156-ens-"));
 let ctx;
 try{
  ctx=await freshLocal(join(tmp,"d1"));
  const seq=await runFullSequence(ctx.api,{pkg,book,documentos:docs,approve:fp=>ctx.local.approve(fp),waitSettlement:settle(ctx.api)});
  assert.equal(seq.estado,"AGUARDANDO_CONFIRMACAO_RELEASE",ids(seq));
  await ctx.local.dispose();ctx=null;
  // "export" no formato SQL (tabelas+dados, depois indices/gatilhos), sem tabelas internas _cf_*.
  const dump=join(tmp,"pre-release.sql");
  const r=spawnSync(PY,["-c",["import sqlite3,sys","c=sqlite3.connect(sys.argv[1])","out=[]",
   "for l in c.iterdump():",
   "  if '_cf_' in l or l in ('BEGIN TRANSACTION;','COMMIT;'):continue",
   "  out.append(l)","open(sys.argv[2],'w',encoding='utf-8').write('\\n'.join(out)+'\\n')"].join("\n"),
   findSqlite(join(tmp,"d1")).path,dump],{encoding:"utf8"});
  assert.equal(r.status,0,r.stderr);
  const before=fileSha(dump);
  const res=await releaseRehearsal({backupSql:dump,pkg,tmpRoot:tmp});
  assert.equal(res.aprovado,true,JSON.stringify(res.etapas.filter(e=>e.status!=="PASS")));
  assert.deepEqual(res.etapas.map(e=>e.id),["R1","R2","R3","R4","R5","R6","R7","R8"]);
  assert.equal(fileSha(dump),before,"o export nunca e alterado pelo ensaio");
  // Um export onde o RELEASE ja foi executado nao passa no ensaio (R2/R5 reprovam).
  const done=join(tmp,"liberado.sql");
  writeFileSync(done,readFileSync(dump,"utf8").replace(/'CONFERENCIA'/g,"'LIBERADO'"));
  const bad=await releaseRehearsal({backupSql:done,pkg,tmpRoot:tmp}).catch(e=>({aprovado:false,erro:String(e.message)}));
  assert.equal(bad.aprovado,false);
 }finally{try{await ctx?.local.dispose();}catch{} rmSync(tmp,{recursive:true,force:true});}
});

test("remotePromotion (cliente PROD) exercitado contra Miniflare local por dispatch injetado",
 {timeout:600000},async()=>{
 const book=bookWith3Refs();
 const plan=await buildLegacyImportPlan(book,{companyId:COMPANY});
 const pkg={pacoteFingerprint:"r".repeat(64),importacao:{fingerprint:plan.fingerprint,
  registros:plan.summary.records,statements:plan.statements.length,anexos:3}};
 const all=new Map([["Boletos|bo1|Arquivo",fakePdf("b")],["Boletos|bo1|ComprovantePagamentoURL",fakePdf("c")],
  ["Licitacoes|l1|ArquivoPropostaURL",fakePdf("p")]]);
 const tmp=mkdtempSync(join(tmpdir(),"f11e-remote-"));
 let local;
 try{
  const identity=createIdentity();
  local=await openLocal({persist:join(tmp,"d1"),company:COMPANY,identity,approvedFingerprint:plan.fingerprint});
  await applyMigrations(local.db,"migrations");await seedOperator(local.db,COMPANY);
  const journal=join(tmp,"journal.jsonl");
  const common={pkg,book,documentos:all,company:COMPANY,cookie:"nao-usado",journal,origin:ORIGIN,
   dispatch:(u,i)=>local.dispatch(u,i),auth:()=>({"cf-access-jwt-assertion":identity.token()})};
  // R155: PREVIEW divergente do pacote bloqueia o BEGIN (nenhum job criado).
  await assert.rejects(remotePromotion({...common,approve:async()=>{throw Error("F11E_PREVIEW_DIVERGE_DO_PACOTE teste");}}),
   /F11E_PREVIEW_DIVERGE_DO_PACOTE/);
  assert.equal((await local.db.prepare("SELECT COUNT(*) AS n FROM f11_migracao_jobs").first()).n,0);
  // R155: gate entre dados e documentos: para em DADOS_CONFERIDOS, sem anexos enviados.
  const previews=[];
  const d=await remotePromotion({...common,stopAfterData:true,approve:async(fp,data)=>{previews.push(data);
   assert.deepEqual(comparePreview({importacao:{fingerprint:plan.fingerprint,registros:plan.summary.records,
    anexos:plan.summary.attachmentsPending,financeiro:plan.summary.financial},
    origem:{abas:plan.summary.tabs,campos:plan.summary.fields,porAba:plan.summary.sourceCounts}},data),[]);}});
  assert.equal(d.estado,"DADOS_CONFERIDOS",ids(d));assert.equal(previews.length,1);
  assert.ok(d.etapas.some(e=>e.id==="S2b"&&e.status==="PASS"));
  assert.equal((await local.db.prepare("SELECT COUNT(*) AS n FROM legado_anexos_pendentes WHERE estado='VERIFICADO'").first()).n,0);
  const a=await remotePromotion({...common});
  assert.equal(a.estado,"AGUARDANDO_CONFIRMACAO_RELEASE",ids(a));
  const b=await remotePromotion({...common,releaseConfirm:releaseConfirmation(pkg.importacao.registros)});
  assert.equal(b.estado,"LIBERADO",ids(b));
  const lines=readFileSync(journal,"utf8").trim().split("\n").map(l=>JSON.parse(l));
  assert.equal(lines.filter(l=>l.k==="INICIO").length,4);
  assert.deepEqual(lines.filter(l=>l.k==="RESULTADO").map(l=>l.estado),["DADOS_CONFERIDOS","AGUARDANDO_CONFIRMACAO_RELEASE","LIBERADO"]);
  assert.ok(lines.some(l=>l.k==="NEXT"&&Number.isInteger(l.ms)&&l.para>l.de),"checkpoints NEXT registrados no journal");
  assert.doesNotMatch(readFileSync(journal,"utf8"),/%PDF|cf-access-jwt|nao-usado/);
  // Worker com trava de producao: o cliente aborta no primeiro PROGRESS.
  const locked=await remotePromotion({...common,journal:join(tmp,"j2.jsonl"),
   dispatch:async()=>new Response(JSON.stringify({error:"f11_production_release_locked"}),{status:503})});
  assert.equal(locked.estado,"ABORTADO_TRAVA_F11");
  const access=await remotePromotion({...common,journal:join(tmp,"j3.jsonl"),
   dispatch:async()=>new Response("",{status:302,headers:{location:"https://x.cloudflareaccess.com/"}})});
  assert.equal(access.estado,"ABORTADO_SESSAO_ACCESS");
 }finally{try{await local?.dispose();}catch{} rmSync(tmp,{recursive:true,force:true});}
});

test("ensaio de promocao com todos os PDFs chega a LIBERADO; sem PDFs para em BLOQUEADA_POR_FONTE",
 {timeout:900000},async()=>{
 const tmp=mkdtempSync(join(tmpdir(),"f11e-ens-"));
 try{
  const book=bookWith3Refs();
  const plan=await buildLegacyImportPlan(book,{companyId:"f11e-ensaio-producao"});
  const files=migrationFiles("migrations");
  const pkg={pacoteFingerprint:"s".repeat(64),importacao:{fingerprint:plan.fingerprint,registros:plan.summary.records,
   statements:plan.statements.length,nextEstimados:Math.ceil(plan.statements.length/16),anexos:3,
   financeiro:plan.summary.financial},
   migrations:{pendentesEmProducao:["0016","0017","0018"].map(p=>files.find(f=>f.name.startsWith(p)))}};
  const sem=await rehearsal({pkg,book,tmpRoot:tmp});
  const st=Object.fromEntries(sem.map(x=>[x.id,x.status]));
  for(const id of ["E1","E2","E3","E4","E6"])assert.equal(st[id],"PASS",id+" "+JSON.stringify(sem));
  const docs=new Map([["Boletos|bo1|Arquivo",fakePdf("b")],["Boletos|bo1|ComprovantePagamentoURL",fakePdf("c")],
   ["Licitacoes|l1|ArquivoPropostaURL",fakePdf("p")]]);
  const com=await rehearsal({pkg,book,documentos:docs,tmpRoot:tmp});
  const st2=Object.fromEntries(com.map(x=>[x.id,x.status]));
  for(const id of ["E1","E2","E3","E4","E6","E6b","E7"])assert.equal(st2[id],"PASS",id+" "+JSON.stringify(com));
  // Estado REAL de PROD (R153): ledger M001-M014, esquema M015 fora do ledger, empresa de producao.
  const prodCo="empresa_prod_sintetica";
  const planP=await buildLegacyImportPlan(book,{companyId:prodCo});
  // Fingerprint F11 = conteudo (igual entre tenants); IDs deterministicos mudam com a empresa.
  assert.equal(planP.fingerprint,plan.fingerprint);
  assert.notEqual(planP.lotId,plan.lotId);
  assert.ok(!JSON.stringify(planP.statements).includes("f11e-ensaio-producao"));
  const names=files.map(f=>f.name);
  const pkgP={...pkg,importacao:{...pkg.importacao,fingerprint:planP.fingerprint},
   migrations:{pendentesEmProducao:files.slice(15),ledgerProducao:{registradas:14},
    reconciliacaoLedger:{migrations:[names[14]]}}};
  const prod=await rehearsal({pkg:pkgP,book,documentos:docs,tmpRoot:tmp,company:prodCo});
  const st3=Object.fromEntries(prod.map(x=>[x.id,x.status]));
  for(const id of ["E1","E2","E3","E4","E5","E6","E6b","E7"])assert.equal(st3[id],"PASS",id+" "+JSON.stringify(prod));
  assert.equal(prod.find(x=>x.id==="E2").detalhe.applySemReconciliar,"falha_ja_existe");
  assert.match(preReleaseSQL(pkgP),/estado='VERIFICADO'; -- 3/);
  // Estado REAL de PROD (R155): ledger completo M001-M018, sem pendentes.
  const pkgC={...pkgP,migrations:{pendentesEmProducao:[],ledgerProducao:{registradas:files.length}}};
  const comp=await rehearsal({pkg:pkgC,book,tmpRoot:tmp,company:prodCo});
  const st4=Object.fromEntries(comp.map(x=>[x.id,x.status]));
  for(const id of ["E1","E2","E3","E4","E5","E6"])assert.equal(st4[id],"PASS",id+" "+JSON.stringify(comp));
  assert.equal(comp.find(x=>x.id==="E2").detalhe.prefixoExato,true);
  // Ledger declarado incompleto com pendentes vazias nao passa.
  const pkgX={...pkgC,migrations:{pendentesEmProducao:[],ledgerProducao:{registradas:files.length-1}}};
  const bad=await rehearsal({pkg:pkgX,book,tmpRoot:tmp,company:prodCo});
  assert.equal(bad.find(x=>x.id==="E1").status,"FAIL");
 }finally{rmSync(tmp,{recursive:true,force:true});}
});

// ------------------------------------------------- prova de backup (BK1-BK9)
// Gera um "export" sintetico no formato do wrangler e o inventario que prod-readonly.mjs
// coletaria (mesma definicao de fingerprint), para montar metadados f11e-backup-d1-2.
function syntheticProdBackup(dir,{company="empresa_prod",migracoes=14,fora=0,extra=""}={}){
 const db=join(dir,"prod-like-"+Math.random().toString(36).slice(2)+".sql");
 const script=join(dir,"mk.py");
 writeFileSync(script,["import sqlite3,sys,os,json",
  "sys.path.insert(0,os.path.join('tools','f11e'))",
  "import backup_check as bc",
  "mig=sys.argv[1];out=sys.argv[2];n=int(sys.argv[3]);company=sys.argv[4];extra=sys.argv[5];fora=int(sys.argv[6])",
  "allnames=sorted(x for x in os.listdir(mig) if x[:4].isdigit() and x.endswith('.sql'))",
  "names=allnames[:n];extras=allnames[n:n+fora]",
  "c=sqlite3.connect(':memory:')",
  "for x in names+extras: c.executescript(open(os.path.join(mig,x),encoding='utf-8').read())",
  "c.execute('CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)')",
  "for x in names: c.execute('INSERT INTO d1_migrations(name,applied_at) VALUES(?,?)',(x,'2026-11-18 01:58:41'))",
  "if company: c.execute('INSERT INTO empresas(id,nome) VALUES(?,?)',(company,'Empresa sintetica'))",
  "c.execute(\"INSERT INTO empresas(id,nome) VALUES('outra','Outra')\")",
  "if extra: c.executescript(extra)",
  "c.commit()",
  "open(out,'w',encoding='utf-8').write('\\n'.join(c.iterdump())+'\\n')",
  "print(json.dumps({'tabelas':bc.inventory(c),'esquema':bc.schema_hashes(c),'migrations':names}))"].join("\n"));
 const r=spawnSync(PY,[script,"migrations",db,String(migracoes),company||"",extra,String(fora)],{encoding:"utf8"});
 assert.equal(r.status,0,r.stderr);
 const inv=JSON.parse(r.stdout);
 return {db,...inv};
}
function metaV2({db,tabelas,esquema,migrations},w,company="empresa_prod"){
 const fim=new Date(Date.now()-3600e3);
 return {formato:"f11e-backup-d1-2",
  origem:"consultas remotas SOMENTE LEITURA (wrangler d1 execute --remote, SELECT) antes e depois do export",
  d1Nome:"lunaris-licita-prod",d1Id:w.d1Id,
  comando:"wrangler d1 export lunaris-licita-prod --remote --output prod.sql",wranglerVersao:"4.135.0",codigoSaida:0,
  exportadoEm:new Date(fim.getTime()-3000).toISOString(),exportFim:fim.toISOString(),duracaoMs:3000,
  bytes:readFileSync(db).length,arquivoSha256:fileSha(db),copiaShaConfere:true,
  migrations,migrationsPre:migrations,empresa:company,
  tabelasExcluidas:[{padrao:"_cf_*",motivo:"interna"},{padrao:"sqlite_*",motivo:"catalogo"}],
  esquemaRemoto:esquema,esquemaRemotoPre:esquema,
  inventario:{pre:{tabelas},pos:{tabelas:JSON.parse(JSON.stringify(tabelas))}},
  contagens:Object.fromEntries(Object.entries(tabelas).map(([t,v])=>[t,v.linhas])),
  consistenciaRemota:{preIgualPos:true,tabelasAlteradasDurantejanela:[]}};
}
function backupCheck(dir,{backup,sha,meta,empresa="empresa_prod",d1Id,fora="",extraArgs=[]}){
 const m=join(dir,"meta-"+Math.random().toString(36).slice(2)+".json");writeFileSync(m,JSON.stringify(meta));
 const out=m+".laudo.json";
 const r=spawnSync(PY,["tools/f11e/backup_check.py","--backup",backup,"--sha256",sha,"--metadados",m,
  "--migrations","migrations","--empresa",empresa,"--d1-id",d1Id,"--tabelas-vazias",EMPTY_TABLES.join(","),
  "--migrations-fora-do-ledger",fora,...extraArgs,"--saida",out],{encoding:"utf8"});
 assert.ok(existsSync(out),r.stderr);
 const l=JSON.parse(readFileSync(out,"utf8"));
 return {laudo:l,st:Object.fromEntries(l.checks.map(c=>[c.id,c.status]))};
}
test("fingerprint de conteudo: definicao JS (consulta D1) = Python (backup_check) com valores dificeis",()=>{
 const dir=mkdtempSync(join(tmpdir(),"f11e-fp-"));
 try{
  const cols=["id","txt","num","bin","nulo"];
  const sql=rowsSQL("t",cols);
  const script=join(dir,"fp.py");
  writeFileSync(script,["import sqlite3,sys,os,json","sys.path.insert(0,os.path.join('tools','f11e'))",
   "import backup_check as bc","c=sqlite3.connect(':memory:')",
   "c.execute('CREATE TABLE t(id INTEGER PRIMARY KEY, txt TEXT, num REAL, bin BLOB, nulo TEXT)')",
   "rows=[(1,\"O'Brien \\u00e7\\u00e3o \\U0001F600\",1.5,b'\\x00\\xff',None),(2,'',-0.0,b'',None),(3,'a\\x1fb',1e300,None,'x'),(4,'Z',3,b'z',''),(5,'\\u00e9',0.1,None,None)]",
   "c.executemany('INSERT INTO t VALUES(?,?,?,?,?)',rows)",
   "raw=[r[0] for r in c.execute(sys.argv[1])]",
   "print(json.dumps({'py':bc.table_fingerprint(c,'t'),'raw':raw}))"].join("\n"));
  const r=spawnSync(PY,[script,sql],{encoding:"utf8"});
  assert.equal(r.status,0,r.stderr);
  const {py,raw}=JSON.parse(r.stdout);
  assert.deepEqual(fingerprintRows(raw),py);
  assert.equal(py.linhas,5);
  // Mudanca de valor sem mudar contagem altera a impressao digital.
  assert.notEqual(fingerprintRows(raw.map((x,i)=>i===0?x.replace("O'","0'"):x)).fingerprint,py.fingerprint);
  assert.ok(isAppTable("empresas")&&isAppTable("d1_migrations")&&!isAppTable("_cf_KV")&&!isAppTable("sqlite_sequence"));
  assert.throws(()=>rowsSQL("t;DROP",cols));assert.throws(()=>rowExpr([]));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test("prod-readonly: assertReadOnly so aceita um SELECT/WITH sem escrita",()=>{
 for(const ok of ["SELECT 1","WITH x AS (SELECT 1) SELECT * FROM x;","SELECT 'DROP TABLE x; INSERT' AS s",
  "SELECT name FROM sqlite_master WHERE type='table'","SELECT * FROM pragma_table_info('empresas')"])
  assert.doesNotThrow(()=>assertReadOnly(ok),ok);
 for(const bad of ["INSERT INTO t VALUES(1)","CREATE TEMP TABLE x(a)","SELECT 1; DELETE FROM t","PRAGMA table_info(t)",
  "DROP TABLE t","UPDATE t SET a=1","BEGIN","WITH x AS (SELECT 1) DELETE FROM t","SELECT 1;SELECT 2",
  "REPLACE INTO t VALUES(1)","ATTACH 'x' AS y","SELECT * FROM t WHERE a=1 -- ok\n;VACUUM","  savepoint s",
  "SELECT 1 UNION SELECT 2; CREATE TABLE z(a)","ALTER TABLE t ADD c","SELECT \"x\"; DROP TABLE t"])
  assert.throws(()=>assertReadOnly(bad),bad);
});
test("verificar-backup v2: BK1-BK9 com cobertura integral e consistencia pre x backup x pos",
 {timeout:600000},()=>{
 const w=readWrangler(".");
 const dir=mkdtempSync(join(tmpdir(),"f11e-bk-"));
 try{
  const base=syntheticProdBackup(dir);
  const {db}=base,sha=fileSha(db),meta=metaV2(base,w);
  const ok=backupCheck(dir,{backup:db,sha,meta,d1Id:w.d1Id});
  assert.equal(ok.laudo.aprovado,true,JSON.stringify(ok.laudo.checks.filter(c=>c.status!=="PASS")));
  assert.equal(ok.laudo.checks.length,9);assert.equal(ok.laudo.estadoMigrations,"M001-M014");
  const n=Object.keys(base.tabelas).length;
  assert.ok(n>=40,"todas as tabelas de aplicacao: "+n);
  assert.deepEqual(ok.laudo.cobertura,{restauradas:n,inventarioRemoto:n,conferidas:n});
  const bad=(m,id,extra={})=>{const r=backupCheck(dir,{backup:db,sha,meta:m,d1Id:w.d1Id,...extra});
   assert.equal(r.st[id],"FAIL",id+" "+JSON.stringify(r.laudo.checks.find(c=>c.id===id)));
   assert.equal(r.laudo.aprovado,false);return r;};
  const clone=()=>JSON.parse(JSON.stringify(meta));
  // BK1/BK2/BK3: arquivo
  bad(meta,"BK1",{sha:"0".repeat(64)});
  bad({...meta,copiaShaConfere:false},"BK1");
  const trunc=join(dir,"truncado.sql");writeFileSync(trunc,readFileSync(db,"utf8").slice(0,4000));
  assert.equal(backupCheck(dir,{backup:trunc,sha:fileSha(trunc),meta:{...meta,arquivoSha256:fileSha(trunc)},d1Id:w.d1Id}).laudo.aprovado,false);
  const bin=join(dir,"nao-sql.sql");writeFileSync(bin,Buffer.from([0xff,0xfe,0,1,2,3]));
  assert.equal(backupCheck(dir,{backup:bin,sha:fileSha(bin),meta:{...meta,arquivoSha256:fileSha(bin)},d1Id:w.d1Id}).st.BK2,"FAIL");
  const att=join(dir,"attach.sql");writeFileSync(att,readFileSync(db,"utf8")+"ATTACH DATABASE 'x' AS y;\n");
  assert.equal(backupCheck(dir,{backup:att,sha:fileSha(att),meta:{...meta,arquivoSha256:fileSha(att)},d1Id:w.d1Id}).st.BK2,"FAIL");
  // BK5: historico remoto diferente do restaurado / estado nao admitido
  bad({...meta,migrations:meta.migrations.slice(0,-1)},"BK5");
  bad({...meta,migrationsPre:meta.migrations.slice(0,-1)},"BK5");
  const m16=syntheticProdBackup(dir,{migracoes:16});
  const r16=backupCheck(dir,{backup:m16.db,sha:fileSha(m16.db),meta:metaV2(m16,w),d1Id:w.d1Id});
  assert.equal(r16.st.BK5,"FAIL");
  // R155: estado pos-R154 M001-M018 (ledger completo, sem pendentes) aprovado; M017 reprova;
  // M018 com migration "fora do ledger" declarada continua reprovando.
  const m18=syntheticProdBackup(dir,{migracoes:18});
  const r18=backupCheck(dir,{backup:m18.db,sha:fileSha(m18.db),meta:metaV2(m18,w),d1Id:w.d1Id});
  assert.equal(r18.laudo.aprovado,true,JSON.stringify(r18.laudo.checks.filter(c=>c.status!=="PASS")));
  assert.equal(r18.laudo.estadoMigrations,"M001-M018");assert.equal(r18.laudo.ledgerCompleto,true);
  const m17s=syntheticProdBackup(dir,{migracoes:17});
  assert.equal(backupCheck(dir,{backup:m17s.db,sha:fileSha(m17s.db),meta:metaV2(m17s,w),d1Id:w.d1Id}).st.BK5,"FAIL");
  // BK6: esquema remoto divergente
  const e1=clone();e1.esquemaRemoto=e1.esquemaRemoto.slice(1);bad(e1,"BK6");
  const e2=clone();e2.esquemaRemoto[0]={...e2.esquemaRemoto[0],sqlSha256:"0".repeat(64)};bad(e2,"BK6");
  const e3=clone();e3.esquemaRemotoPre=e3.esquemaRemotoPre.slice(1);bad(e3,"BK6");
  // BK7: identidade, comando, Wrangler, codigo de saida, janela, tamanho, formato v1
  bad({...meta,d1Id:"00000000-0000-4000-8000-000000000000"},"BK7");
  bad({...meta,exportFim:"2026-01-01T00:00:00Z",exportadoEm:"2026-01-01T00:00:00Z"},"BK7");
  bad({...meta,comando:"wrangler d1 export lunaris-licita-hml --remote"},"BK7");
  bad({...meta,codigoSaida:1},"BK7");
  bad({...meta,wranglerVersao:""},"BK7");
  bad({...meta,bytes:meta.bytes-1},"BK7");
  bad({...meta,exportadoEm:new Date(Date.parse(meta.exportFim)+60000).toISOString()},"BK7");
  bad({...meta,origem:"preenchido manualmente"},"BK7");
  // v1 com 3 contagens (cobertura parcial aceita antes da R153) agora reprova.
  const v1={formato:"f11e-backup-d1-1",d1Nome:meta.d1Nome,d1Id:meta.d1Id,exportadoEm:meta.exportFim,comando:meta.comando,
   arquivoSha256:sha,contagens:{empresas:2,usuarios:base.tabelas.usuarios.linhas,d1_migrations:14}};
  assert.equal(backupCheck(dir,{backup:db,sha,meta:v1,d1Id:w.d1Id}).laudo.aprovado,false);
  const rv1=backupCheck(dir,{backup:db,sha,meta:{...v1,copiaShaConfere:true},d1Id:w.d1Id});
  assert.equal(rv1.laudo.aprovado,false);assert.equal(rv1.st.BK7,"FAIL");assert.equal(rv1.st.BK8,"FAIL");
  // BK8: tabela ausente no inventario, tabela extra, contagem, conteudo, pre != pos, sem fingerprint, exclusoes
  const t0=Object.keys(meta.inventario.pre.tabelas).find(t=>t!=="empresas");
  const b1=clone();delete b1.inventario.pre.tabelas[t0];delete b1.inventario.pos.tabelas[t0];
  assert.ok(bad(b1,"BK8").laudo.checks.find(c=>c.id==="BK8").detalhe.extrasNoBackup.includes(t0));
  const b2=clone();for(const k of ["pre","pos"])b2.inventario[k].tabelas.tabela_fantasma={linhas:0,fingerprint:"e".repeat(64)};
  assert.ok(bad(b2,"BK8").laudo.checks.find(c=>c.id==="BK8").detalhe.ausentesNoBackup.includes("tabela_fantasma"));
  const b3=clone();for(const k of ["pre","pos"])b3.inventario[k].tabelas.empresas.linhas=99;b3.contagens.empresas=99;bad(b3,"BK8");
  const b4=clone();for(const k of ["pre","pos"])b4.inventario[k].tabelas.empresas.fingerprint="f".repeat(64);
  assert.deepEqual(bad(b4,"BK8").laudo.checks.find(c=>c.id==="BK8").detalhe.conteudoDivergente,["empresas"]);
  const b5=clone();b5.inventario.pos.tabelas.empresas={linhas:3,fingerprint:"1".repeat(64)};
  assert.deepEqual(bad(b5,"BK8").laudo.checks.find(c=>c.id==="BK8").detalhe.alteradasDuranteExport,["empresas"]);
  const b6=clone();for(const k of ["pre","pos"])delete b6.inventario[k].tabelas.empresas.fingerprint;bad(b6,"BK8");
  const b7=clone();b7.contagens.empresas=7;bad(b7,"BK8");
  const b8=clone();b8.tabelasExcluidas=[{padrao:"_cf_*",motivo:"x"},{padrao:"sqlite_*",motivo:"y"},{padrao:"usuarios",motivo:"z"}];bad(b8,"BK8");
  const b9=clone();for(const k of ["pre","pos"])b9.inventario[k].tabelas._cf_KV={linhas:0,fingerprint:"e".repeat(64)};bad(b9,"BK8");
  // Mudanca de CONTEUDO com mesma contagem no arquivo (export adulterado) e detectada.
  const sameCount=syntheticProdBackup(dir,{extra:"UPDATE empresas SET nome='Adulterada' WHERE id='outra';"});
  const rSame=backupCheck(dir,{backup:sameCount.db,sha:fileSha(sameCount.db),
   meta:{...metaV2(sameCount,w),inventario:meta.inventario,contagens:meta.contagens},d1Id:w.d1Id});
  assert.equal(rSame.st.BK8,"FAIL");
  assert.deepEqual(rSame.laudo.checks.find(c=>c.id==="BK8").detalhe.conteudoDivergente,["empresas"]);
  // BK9: empresa ausente / diferente da identificada nos metadados
  bad(meta,"BK9",{empresa:"empresa_inexistente"});
  bad({...meta,empresa:"outra"},"BK9");
  // Migration aplicada FORA do ledger (caso R114/M015): reprova sem declaracao; aprova so declarada e contigua.
  const drift=syntheticProdBackup(dir,{migracoes:14,fora:1});
  const md=metaV2(drift,w),m15=readdirSync("migrations").filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort()[14];
  const sem=backupCheck(dir,{backup:drift.db,sha:fileSha(drift.db),meta:md,d1Id:w.d1Id});
  assert.equal(sem.st.BK6,"FAIL");assert.equal(sem.laudo.aprovado,false);
  const com=backupCheck(dir,{backup:drift.db,sha:fileSha(drift.db),meta:md,d1Id:w.d1Id,fora:m15});
  assert.equal(com.laudo.aprovado,true,JSON.stringify(com.laudo.checks.filter(c=>c.status!=="PASS")));
  assert.deepEqual(com.laudo.migrationsForaDoLedger,[m15]);
  const m17=readdirSync("migrations").filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort()[16];
  assert.equal(backupCheck(dir,{backup:drift.db,sha:fileSha(drift.db),meta:md,d1Id:w.d1Id,fora:m17}).st.BK5,"FAIL");
  // M015 fora do ledger declarada para um banco que NAO a tem: esquema diverge.
  assert.equal(backupCheck(dir,{backup:db,sha,meta,d1Id:w.d1Id,fora:m15}).st.BK6,"FAIL");
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test("R156: reconciliacao do excedente e comparador do RELEASE (python unittest, testes negativos)",()=>{
 for(const f of ["tools/f11e/r156_reconciliacao_test.py","tools/f11e/r156_comparar_release_test.py","tools/f11e/r156_pdfs_verificar_test.py"]){
  const r=spawnSync(PY,["-B",f],{encoding:"utf8"});
  assert.equal(r.status,0,f+" "+r.stderr+r.stdout);
  assert.match(r.stderr,/Ran [1-9][0-9]* tests?/);
  assert.match(r.stderr,/\nOK\s*$/);
 }
 // O auditor independente NAO e alterado para ignorar o excedente.
 assert.doesNotMatch(readFileSync("tools/f11e/auditor.py","utf8"),/F11_RECONCILIAR_DOCUMENTO|verif_|PREEXISTENTE/);
});
test("R156: BK9 em modo PRE-RELEASE explicito (dados migrados) sem enfraquecer o modo pre-importacao",
 {timeout:300000},()=>{
 const dir=mkdtempSync(join(tmpdir(),"f11e-bk9pr-"));
 try{
  const w=readWrangler(".");
  const FP="a".repeat(64);
  const estado=({ativo=0,estadoJob="CONFERENCIA",cursor=10,anexo2="VERIFICADO",lote="CONFERENCIA",outroJob=false}={})=>[
   "UPDATE empresas SET ativo="+ativo+" WHERE id='empresa_prod';",
   "INSERT INTO lotes_migracao(id,empresa_id,origem_snapshot,hash_origem,versao_mapeamento,estado) VALUES('lote1','empresa_prod','s','h','v','"+lote+"');",
   "INSERT INTO f11_migracao_jobs(id,empresa_id,fingerprint,estado,cursor,total_statements,total_registros,resumo_json,versao_plano) "+
    "VALUES('lote1','empresa_prod','"+FP+"','"+estadoJob+"',"+cursor+",10,5,'{}','f11-legacy-v2-tenant-ids');",
   "INSERT INTO legado_anexos_pendentes(id,empresa_id,lote_id,aba,id_origem,campo,localizador_original,estado) VALUES"+
    "('ax1','empresa_prod','lote1','Boletos','b1','Arquivo','drive://x','VERIFICADO'),"+
    "('ax2','empresa_prod','lote1','Boletos','b2','Arquivo','drive://y','"+anexo2+"');",
   outroJob?"INSERT INTO empresas(id,nome) VALUES('terceira','T');":""].join("\n");
  const pr=["--modo-bk9","pre-release","--statements-esperados","10","--registros-esperados","5",
   "--anexos-esperados","2","--fingerprint-esperado",FP];
  const run=(opts,args=pr)=>{const b=syntheticProdBackup(dir,{migracoes:18,extra:estado(opts)});
   return backupCheck(dir,{backup:b.db,sha:fileSha(b.db),meta:metaV2(b,w),d1Id:w.d1Id,extraArgs:args});};
  const ok=run({});
  assert.equal(ok.laudo.aprovado,true,JSON.stringify(ok.laudo.checks.filter(c=>c.status!=="PASS")));
  assert.equal(ok.laudo.modoBk9,"pre-release");
  // O mesmo banco no modo PADRAO (pre-importacao) continua reprovado: empresa inativa e ocupada.
  assert.equal(run({},[]).st.BK9,"FAIL");
  // Cada condicao do estado pre-RELEASE e exigida.
  for(const [nome,o,args] of [["empresa ativa",{ativo:1}],["cursor incompleto",{cursor:9}],
   ["job EM_ANDAMENTO",{estadoJob:"EM_ANDAMENTO"}],["job LIBERADO (RELEASE executado)",{estadoJob:"LIBERADO",ativo:1}],
   ["anexo pendente",{anexo2:"PENDENTE"}],["lote fora de CONFERENCIA",{lote:"APROVADO"}],
   ["registros diferentes do pacote",{},pr.map(x=>x==="5"?"6":x)],
   ["anexos diferentes do pacote",{},pr.map(x=>x==="2"?"17":x)],
   ["fingerprint diferente do pacote",{},pr.map(x=>x===FP?"b".repeat(64):x)]])
   assert.equal(run(o,args).st.BK9,"FAIL",nome);
  // Ledger incompleto (M017) nunca aprova o modo pre-release.
  const b17=syntheticProdBackup(dir,{migracoes:17});
  assert.equal(backupCheck(dir,{backup:b17.db,sha:fileSha(b17.db),meta:metaV2(b17,w),d1Id:w.d1Id,extraArgs:pr}).laudo.aprovado,false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test("estado de migrations de PROD: pendentes, fora do ledger e SQL de reconciliacao",()=>{
 const files=migrationFiles("migrations");const names=files.map(f=>f.name);
 const st=prodMigrationState(files,names.slice(0,14),[names[14]]);
 assert.equal(st.prefixo,true);
 assert.deepEqual(st.pendentes.map(m=>m.name),names.slice(15));
 assert.deepEqual(st.ingenuas.map(m=>m.name),names.slice(14));
 assert.equal(prodMigrationState(files,names.slice(0,14),[names[15]]).prefixo,false);
 const sql=ledgerReconciliationSQL([names[14]]);
 assert.match(sql,/EXIGE AUTORIZACAO/);
 assert.equal((sql.match(/INSERT INTO d1_migrations/g)||[]).length,1);
 assert.doesNotMatch(sql,/CREATE|DROP|DELETE|UPDATE/);
});
// ---------------------------------------- inventario documental + mapa automatico
// PDF minimo SINTETICO estruturalmente valido (xref com offsets corretos), so para testes.
function minimalPdf(label){
 const objs=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 10 10] /Info ("+label+") >>"];
 let body="%PDF-1.4\n";const offs=[];
 objs.forEach((o,i)=>{offs.push(body.length);body+=(i+1)+" 0 obj\n"+o+"\nendobj\n";});
 const x=body.length;
 body+="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n"+offs.map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("")+
  "trailer\n<< /Size "+(objs.length+1)+" /Root 1 0 R >>\nstartxref\n"+x+"\n%%EOF\n";
 return Buffer.from(body,"latin1");
}
test("inventario documental: so PDFs reais com associacao unica entram no mapa gerado",()=>{
 const dir=mkdtempSync(join(tmpdir(),"f11e-inv-"));
 try{
  const db=join(dir,"d1.sqlite"),anexos=join(dir,"anexos"),saida=join(dir,"saida");
  execFileSync(PY,["-c",["import sqlite3,sys,json","c=sqlite3.connect(sys.argv[1])",
   "c.execute('CREATE TABLE legado_anexos_pendentes(id TEXT,empresa_id TEXT,lote_id TEXT,aba TEXT,id_origem TEXT,campo TEXT,localizador_original TEXT,estado TEXT,documento_versao_id TEXT)')",
   "c.execute('CREATE TABLE legado_linhas(empresa_id TEXT,lote_id TEXT,aba TEXT,id_origem TEXT,linha_planilha INTEGER,dados_json TEXT)')",
   "refs=[('a1','Boletos','b1','Arquivo','https://drive.google.com/file/d/IDDRIVEaaaa01/view?usp=sharing'),"+
   "('a2','Boletos','b2','Arquivo','https://drive.google.com/file/d/IDDRIVEbbbb02/view'),"+
   "('a3','Boletos','b3','ComprovantePagamentoURL','https://drive.google.com/file/d/IDDRIVEcccc03/view'),"+
   "('a4','Licitacoes','l4','ArquivoPropostaURL','https://drive.google.com/open?id=IDDRIVEdddd04'),"+
   "('a5','Boletos','b5','Arquivo','https://drive.google.com/file/d/IDDRIVEeeee05/view'),"+
   "('a6','Boletos','b6','Arquivo','https://exemplo.invalid/boleto.pdf'),"+
   "('a7','Boletos','b7','Arquivo','https://drive.google.com/file/d/IDDRIVEgggg07/view'),"+
   "('a8','Boletos','b8','Arquivo','https://drive.google.com/file/d/IDDRIVEhhhh08/view')]",
   "for i,(rid,aba,io,campo,loc) in enumerate(refs):",
   "  c.execute('INSERT INTO legado_anexos_pendentes VALUES(?,?,?,?,?,?,?,?,?)',(rid,'emp','lote',aba,io,campo,loc,'PENDENTE',None))",
   "  c.execute('INSERT INTO legado_linhas VALUES(?,?,?,?,?,?)',('emp','lote',aba,io,i+2,'{}'))",
   "c.execute('INSERT INTO legado_linhas VALUES(?,?,?,?,?,?)',('emp','lote','Configuracoes','cfg1',2,json.dumps({'headers':['Chave','Valor'],'values':['PastaBoletosID','PASTA1'],'sourceRowSha256':None})))",
   "c.commit()"].join("\n"),db]);
  execFileSync("mkdir",["-p",anexos]);
  const pdf=s=>minimalPdf(s);
  writeFileSync(join(anexos,"boleto IDDRIVEaaaa01.pdf"),pdf("a"));          // R1
  writeFileSync(join(anexos,"Boletos__b2__Arquivo.pdf"),pdf("b"));          // R2
  writeFileSync(join(anexos,"IDDRIVEcccc03.pdf"),Buffer.from("nao e pdf")); // invalido
  writeFileSync(join(anexos,"IDDRIVEdddd04 v1.pdf"),pdf("d1"));             // ambiguo
  writeFileSync(join(anexos,"IDDRIVEdddd04 v2.pdf"),pdf("d2"));
  // b5: comeca com %PDF- mas truncado (sem xref/%%EOF) -> estrutura invalida.
  writeFileSync(join(anexos,"IDDRIVEeeee05.pdf"),pdf("e").subarray(0,60));
  // b7/b8: o MESMO arquivo copiado para duas referencias -> duplicidade, fora do mapa.
  writeFileSync(join(anexos,"IDDRIVEgggg07.pdf"),pdf("g"));writeFileSync(join(anexos,"IDDRIVEhhhh08.pdf"),pdf("g"));
  writeFileSync(join(anexos,"sobra-sem-referencia.pdf"),pdf("z"));
  const r=spawnSync(PY,["tools/f11e/documentos.py","--db",db,"--empresa","emp","--anexos",anexos,"--saida",saida],
   {encoding:"utf8"});
  assert.equal(r.status,0,r.stderr);
  const inv=JSON.parse(readFileSync(join(saida,"inventario-documental.json"),"utf8"));
  const by=Object.fromEntries(inv.itens.map(i=>[i.referenciaId,i]));
  assert.equal(by.a1.estadoRecuperacao,"ARQUIVO_LOCAL_VALIDADO");assert.equal(by.a1.idArquivoDrive,"IDDRIVEaaaa01");
  assert.equal(by.a2.estadoRecuperacao,"ARQUIVO_LOCAL_VALIDADO");
  assert.equal(by.a3.estadoRecuperacao,"ARQUIVO_INVALIDO_NAO_PDF_OU_TAMANHO");
  assert.equal(by.a4.estadoRecuperacao,"AMBIGUO_MULTIPLOS_ARQUIVOS");assert.equal(by.a4.idArquivoDrive,"IDDRIVEdddd04");
  assert.equal(by.a5.estadoRecuperacao,"ARQUIVO_INVALIDO_ESTRUTURA_PDF");
  assert.equal(by.a7.estadoRecuperacao,"DUPLICIDADE_MESMO_ARQUIVO_EM_REFERENCIAS");
  assert.equal(by.a8.estadoRecuperacao,"DUPLICIDADE_MESMO_ARQUIVO_EM_REFERENCIAS");
  assert.equal(by.a1.estruturaPdf.ok,true);assert.equal(by.a1.estruturaPdf.paginas,1);
  assert.equal(inv.resumo.arquivosSemReferencia,1);
  assert.equal(by.a6.tipoLocalizador,"URL_EXTERNA");assert.equal(by.a6.estadoRecuperacao,"NAO_RECUPERADO_SOMENTE_LINK");
  assert.equal(by.a1.linhaPlanilha,2);
  assert.equal(inv.resumo.configuracoesDrivePresentes.PastaBoletosID,true);
  const mapa=JSON.parse(readFileSync(join(saida,"mapa.gerado.json"),"utf8"));
  assert.deepEqual(mapa.map(m=>m.aba+"/"+m.idOrigem+"/"+m.campo).sort(),["Boletos/b1/Arquivo","Boletos/b2/Arquivo"]);
  for(const m of mapa)assert.equal(m.sha256,sha256(readFileSync(join(anexos,m.arquivo))));
  assert.ok(existsSync(join(saida,"inventario-documental.csv")));
  // A saida padrao (stdout) e so o resumo agregado: nenhum localizador/ID.
  assert.doesNotMatch(r.stdout,/IDDRIVE|drive\.google|exemplo\.invalid/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test("R155: comparePreview recusa qualquer divergencia do PREVIEW remoto",async()=>{
 const plan=await buildLegacyImportPlan(completeBook(),{companyId:"empresa-r155"});
 const pkg={importacao:{fingerprint:plan.fingerprint,registros:plan.summary.records,
  anexos:plan.summary.attachmentsPending,financeiro:plan.summary.financial},
  origem:{abas:plan.summary.tabs,campos:plan.summary.fields,porAba:plan.summary.sourceCounts}};
 const data={fingerprint:plan.fingerprint,summary:plan.summary};
 assert.deepEqual(comparePreview(pkg,data),[]);
 const bad=(f,k)=>{const d=JSON.parse(JSON.stringify(data));f(d);assert.ok(comparePreview(pkg,d).includes(k),k);};
 bad(d=>{d.fingerprint="0".repeat(64);},"fingerprint");
 bad(d=>{d.summary.records++;},"registros");
 bad(d=>{d.summary.attachmentsPending++;},"anexos");
 bad(d=>{d.summary.financial={...d.summary.financial,extra:1};},"financeiro");
 bad(d=>{d.summary.blocked=true;},"bloqueado");
 bad(d=>{d.summary.sendEmail=true;},"envio_de_email");
 assert.ok(comparePreview(pkg,null).length>0);
});
