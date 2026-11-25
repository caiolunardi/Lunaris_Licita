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
import {findSqlite} from "./lib/local-d1.mjs";
import {EMPTY_TABLES,validatePromotion,confirmationText,sha256,buildPackage,
 readWrangler,rehearsal} from "./lib/promotion.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const PY=process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3");
const COMPANY="f11e-sintetico";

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
  assert.deepEqual(validatePromotion({pkg,bookBytes:book,opts:good,wrangler,env,networkAvailable:true}),[]);
  assert.deepEqual(validatePromotion({pkg,bookBytes:book,opts:{...good,backupSha256:"0".repeat(64)},
   wrangler,env,networkAvailable:true}),["backup_sha256_nao_confere"]);
  assert.deepEqual(validatePromotion({pkg:fakePackage(book,{auditoria:{resultado:"BLOQUEADO"}}),
   bookBytes:book,opts:good,wrangler,env,networkAvailable:true}),["auditoria_nao_aprovada"]);
  assert.deepEqual(validatePromotion({pkg,bookBytes:book,opts:{...good,d1Id:"00000000-0000-4000-8000-000000000000"},
   wrangler,env,networkAvailable:true}),["identidade_d1_nao_confere"]);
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
