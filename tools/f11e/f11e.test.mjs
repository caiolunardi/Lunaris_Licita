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
import {EMPTY_TABLES,validatePromotion,confirmationText,sha256,buildPackage,
 readWrangler,rehearsal,backupCountTables,backupCountsSQL,backupMetadataTemplate} from "./lib/promotion.mjs";
import {ORIGIN,openLocal,applyMigrations,seedOperator,createIdentity,companyState} from "./lib/local-d1.mjs";
import {createApi,releaseConfirmation} from "./lib/protocol.mjs";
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
  /F11_PRODUCTION_ROUTES_LOCKED=true/,"trava F11 de producao deve permanecer ligada");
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
  const laudo={formato:"f11e-verificacao-backup-1",aprovado:true,arquivoSha256:good.backupSha256,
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
  const a=await remotePromotion({...common});
  assert.equal(a.estado,"AGUARDANDO_CONFIRMACAO_RELEASE",ids(a));
  const b=await remotePromotion({...common,releaseConfirm:releaseConfirmation(pkg.importacao.registros)});
  assert.equal(b.estado,"LIBERADO",ids(b));
  const lines=readFileSync(journal,"utf8").trim().split("\n").map(l=>JSON.parse(l));
  assert.equal(lines.filter(l=>l.k==="INICIO").length,2);
  assert.deepEqual(lines.filter(l=>l.k==="RESULTADO").map(l=>l.estado),["AGUARDANDO_CONFIRMACAO_RELEASE","LIBERADO"]);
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
  for(const id of ["E1","E2","E3","E4","E6","E7"])assert.equal(st2[id],"PASS",id+" "+JSON.stringify(com));
 }finally{rmSync(tmp,{recursive:true,force:true});}
});

// ------------------------------------------------- prova de backup (BK1-BK9)
function syntheticProdBackup(dir,{company="empresa_prod",migracoes=15,extra=""}={}){
 const db=join(dir,"prod-like.sql");
 const script=join(dir,"mk.py");
 writeFileSync(script,["import sqlite3,sys,os,json",
  "mig=sys.argv[1];out=sys.argv[2];n=int(sys.argv[3]);company=sys.argv[4];extra=sys.argv[5]",
  "names=sorted(x for x in os.listdir(mig) if x[:4].isdigit() and x.endswith('.sql'))[:n]",
  "c=sqlite3.connect(':memory:')",
  "for x in names: c.executescript(open(os.path.join(mig,x),encoding='utf-8').read())",
  "c.execute('CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)')",
  "for x in names: c.execute('INSERT INTO d1_migrations(name) VALUES(?)',(x,))",
  "if company: c.execute('INSERT INTO empresas(id,nome) VALUES(?,?)',(company,'Empresa sintetica'))",
  "c.execute(\"INSERT INTO empresas(id,nome) VALUES('outra','Outra')\")",
  "if extra: c.executescript(extra)",
  "c.commit()",
  "open(out,'w',encoding='utf-8').write('\\n'.join(c.iterdump())+'\\n')",
  "counts={}",
  "for (t,) in c.execute(\"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'\").fetchall():",
  "  counts[t]=c.execute('SELECT COUNT(*) FROM \"%s\"'%t).fetchone()[0]",
  "print(json.dumps(counts))"].join("\n"));
 const r=spawnSync(PY,[script,"migrations",db,String(migracoes),company||"",extra],{encoding:"utf8"});
 assert.equal(r.status,0,r.stderr);
 return {db,counts:JSON.parse(r.stdout)};
}
function backupCheck(dir,{backup,sha,meta,empresa="empresa_prod",d1Id}){
 const m=join(dir,"meta-"+Math.random().toString(36).slice(2)+".json");writeFileSync(m,JSON.stringify(meta));
 const out=m+".laudo.json";
 const r=spawnSync(PY,["tools/f11e/backup_check.py","--backup",backup,"--sha256",sha,"--metadados",m,
  "--migrations","migrations","--empresa",empresa,"--d1-id",d1Id,"--tabelas-vazias",EMPTY_TABLES.join(","),
  "--saida",out],{encoding:"utf8"});
 assert.ok(existsSync(out),r.stderr);
 const l=JSON.parse(readFileSync(out,"utf8"));
 return {laudo:l,st:Object.fromEntries(l.checks.map(c=>[c.id,c.status]))};
}
test("verificar-backup: restauracao local BK1-BK9 aprova so um export integro e coerente do D1 PROD",
 {timeout:300000},()=>{
 const w=readWrangler(".");
 const dir=mkdtempSync(join(tmpdir(),"f11e-bk-"));
 try{
  const {db,counts}=syntheticProdBackup(dir);
  const sha=fileSha(db);
  const meta={formato:"f11e-backup-d1-1",d1Nome:"lunaris-licita-prod",d1Id:w.d1Id,
   exportadoEm:new Date(Date.now()-3600e3).toISOString(),
   comando:"wrangler d1 export lunaris-licita-prod --remote --output prod.sql",arquivoSha256:sha,
   contagens:{empresas:counts.empresas,usuarios:counts.usuarios,d1_migrations:counts.d1_migrations}};
  const ok=backupCheck(dir,{backup:db,sha,meta,d1Id:w.d1Id});
  assert.equal(ok.laudo.aprovado,true,JSON.stringify(ok.laudo.checks.filter(c=>c.status!=="PASS")));
  assert.equal(ok.laudo.checks.length,9);assert.equal(ok.laudo.estadoMigrations,"M001-M015");
  // Negativos: cada um precisa reprovar o laudo.
  assert.equal(backupCheck(dir,{backup:db,sha:"0".repeat(64),meta,d1Id:w.d1Id}).st.BK1,"FAIL");
  const trunc=join(dir,"truncado.sql");writeFileSync(trunc,readFileSync(db,"utf8").slice(0,4000));
  const t=backupCheck(dir,{backup:trunc,sha:fileSha(trunc),meta:{...meta,arquivoSha256:fileSha(trunc)},d1Id:w.d1Id});
  assert.equal(t.laudo.aprovado,false);
  const bin=join(dir,"nao-sql.sql");writeFileSync(bin,Buffer.from([0xff,0xfe,0,1,2,3]));
  const nb=backupCheck(dir,{backup:bin,sha:fileSha(bin),meta:{...meta,arquivoSha256:fileSha(bin)},d1Id:w.d1Id});
  assert.equal(nb.st.BK2,"FAIL");assert.equal(nb.laudo.aprovado,false);
  const att=join(dir,"attach.sql");writeFileSync(att,readFileSync(db,"utf8")+"ATTACH DATABASE 'x' AS y;\n");
  assert.equal(backupCheck(dir,{backup:att,sha:fileSha(att),meta:{...meta,arquivoSha256:fileSha(att)},d1Id:w.d1Id}).st.BK2,"FAIL");
  const d16=join(dir,"m16");execFileSync("mkdir",["-p",d16]);
  const m16=syntheticProdBackup(d16,{migracoes:16});
  const s16=fileSha(m16.db);
  assert.equal(backupCheck(dir,{backup:m16.db,sha:s16,meta:{...meta,arquivoSha256:s16},d1Id:w.d1Id}).st.BK5,"FAIL");
  const other="00000000-0000-4000-8000-000000000000";
  assert.equal(backupCheck(dir,{backup:db,sha,meta:{...meta,d1Id:other},d1Id:w.d1Id}).st.BK7,"FAIL");
  assert.equal(backupCheck(dir,{backup:db,sha,meta:{...meta,exportadoEm:"2026-01-01T00:00:00Z"},d1Id:w.d1Id}).st.BK7,"FAIL");
  assert.equal(backupCheck(dir,{backup:db,sha,meta:{...meta,comando:"wrangler d1 export lunaris-licita-hml --remote"},d1Id:w.d1Id}).st.BK7,"FAIL");
  assert.equal(backupCheck(dir,{backup:db,sha,meta:{...meta,contagens:{...meta.contagens,empresas:99}},d1Id:w.d1Id}).st.BK8,"FAIL");
  assert.equal(backupCheck(dir,{backup:db,sha,meta,empresa:"empresa_inexistente",d1Id:w.d1Id}).st.BK9,"FAIL");
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test("modelo de metadados e contagens do backup cobrem as tabelas de M001-M015",()=>{
 const t=backupCountTables("migrations",15);
 assert.ok(t.includes("empresas")&&t.length>=3);
 assert.ok(!t.includes("f11_migracao_jobs"),"tabelas F11 (M016+) nao existem em PROD");
 assert.match(backupCountsSQL(t),/SELECT 'empresas' AS tabela, COUNT\(\*\) AS n FROM empresas/);
 const w=readWrangler(".");
 const m=backupMetadataTemplate({destino:{d1Nome:w.d1Name,d1Id:w.d1Id}},t);
 assert.equal(m.formato,"f11e-backup-d1-1");assert.equal(Object.keys(m.contagens).length,t.length);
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
