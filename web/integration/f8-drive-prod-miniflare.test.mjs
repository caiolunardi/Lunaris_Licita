// R157 — F8 Google Drive no Worker PRODUTIVO (index.mjs) com flags de producao, em Miniflare local.
// Google OAuth/Drive e JWKS Access SIMULADOS via outboundService (sem rede); dados 100% sinteticos.
// Prova: listagem, abertura com SHA-256, upload sintetico, vinculo, versao, idempotencia, formato,
// SHA divergente, documento inexistente, outra empresa, usuario sem vinculo/so leitura, token
// invalido/expirado, Drive indisponivel/adulterado, nenhuma chamada de compartilhamento publico,
// F11 ENCERRADA e F1-F7 de leitura funcionando com a flag F8 ligada.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {applyMigrations,createIdentity,ISSUER} from "../../tools/f11e/lib/local-d1.mjs";
import {openProdLocal,fakeGoogle,localKey,sealLocal,LOCAL_REFRESH,PROD_ORIGIN} from "../../tools/f11e/lib/f8-prod-local.mjs";

const id=createIdentity(),key=localKey();
const google=fakeGoogle({jwks:id.jwks});
const originalGoogleHandler=google.handler;let afterReadback=null;
google.handler=async request=>{const r=await originalGoogleHandler(request);const u=new URL(request.url);if(afterReadback&&r.ok&&u.host==="www.googleapis.com"&&u.searchParams.get("alt")==="media")await afterReadback();return r;};
let local;
const sha=b=>createHash("sha256").update(b).digest("hex");
const tok=(sub="s-admin",o={})=>id.token({email:sub+"@invalid.test",subject:sub,...o});
const path=(r="",c="e1")=>"/api/v1/companies/"+c+"/files"+(r?"/"+r:"");
const get=(p,sub="s-admin",headers={})=>local.dispatch(p,{headers:{"cf-access-jwt-assertion":sub===null?"":tok(sub),...headers}});
const pdf=(t,n=20000)=>new TextEncoder().encode("%PDF-1.7\n"+t+"\n"+"z".repeat(n)+"\n%%EOF\n");
function up(raw,{intent="r157-up-1",sub="s-admin",owner=["licitacao","l1"],mime="application/pdf",digest=sha(raw),company="e1",name="TESTE - Edital sintetico.pdf"}={}){
 return local.dispatch(path("upload",company),{method:"POST",body:raw,headers:{"cf-access-jwt-assertion":tok(sub),origin:PROD_ORIGIN,
  "content-type":mime,"content-length":String(raw.byteLength),"x-content-sha256":digest,"x-doc-intent":intent,"x-doc-name":name,
  "x-doc-owner-type":owner[0],"x-doc-owner-id":owner[1],"x-doc-role":"EDITAL","x-doc-type":"EDITAL"}});
}
function ver(raw,doc,expected,{intent="r157-ver-1"}={}){
 return local.dispatch(path(doc+"/versions/stream"),{method:"POST",body:raw,headers:{"cf-access-jwt-assertion":tok(),origin:PROD_ORIGIN,
  "content-type":"application/pdf","content-length":String(raw.byteLength),"x-content-sha256":sha(raw),"x-doc-intent":intent,
  "x-doc-name":"TESTE - Edital revisado.pdf","x-doc-expected-version":String(expected)}});
}
before(async()=>{
 local=await openProdLocal({key,google});
 const db=local.db;
 await applyMigrations(db);
 const s1=await sealLocal(key,LOCAL_REFRESH,"drive-refresh:e1"),s2=await sealLocal(key,LOCAL_REFRESH,"drive-refresh:e2");
 for(const sql of [
  "INSERT INTO empresas(id,nome) VALUES('e1','TESTE - Empresa A'),('e2','TESTE - Empresa B')",
  "INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u1','"+ISSUER+"','s-admin','s-admin@invalid.test'),"+
   "('u2','"+ISSUER+"','s-b','s-b@invalid.test'),('u3','"+ISSUER+"','s-none','s-none@invalid.test'),('u4','"+ISSUER+"','s-read','s-read@invalid.test')",
  "INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) VALUES('u1','e1','ADMIN',1),('u2','e2','ADMIN',1),('u4','e1','CONSULTA',1)",
  "INSERT INTO orgaos(id,empresa_id,nome,nome_normalizado) VALUES('o1','e1','Orgao Sintetico','orgao sintetico'),('o2','e2','Orgao B','orgao b')",
  "INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,numero_normalizado,ano,decisao_participacao,situacao_participacao) VALUES"+
   "('l1','e1','o1','TESTE 001','teste 001',2027,'PARTICIPAR','EM_ANALISE'),('l2','e2','o2','TESTE B','teste b',2027,'PARTICIPAR','EM_ANALISE')"
 ])await db.prepare(sql).run();
 await db.prepare("INSERT INTO f8_drive_conexoes(empresa_id,refresh_ciphertext,refresh_iv,drive_user_permission_id,pasta_id,pasta_nome,configurado_por) VALUES(?,?,?,?,?,?,?),(?,?,?,?,?,?,?)")
  .bind("e1",s1.ciphertext,s1.iv,"perm-local-a","pasta-local-a","TESTE A","u1","e2",s2.ciphertext,s2.iv,"perm-local-b","pasta-local-b","TESTE B","u2").run();
});
after(async()=>{await local?.dispose();});

let doc,v1,file1;const A=pdf("A sintetico"),B=pdf("B versao",31000);
test("capabilities: modo prod_drive com pasta configurada e sem backup/R2",async()=>{
 const r=await get(path("capabilities"));assert.equal(r.status,200,await r.clone().text());
 const c=await r.json();
 assert.equal(c.mode,"prod_drive");assert.equal(c.driveEnabled,true);assert.equal(c.folderConfigured,true);assert.equal(c.r2Private,false);
});
test("upload sintetico com vinculo, leitura de volta e SHA-256; repeticao idempotente",async()=>{
 const r=await up(A);assert.equal(r.status,201,await r.clone().text());
 const d=await r.json();doc=d.documentoId;v1=d.versaoId;assert.equal(d.sha256,sha(A));
 const loc=await local.db.prepare("SELECT drive_file_id,status,hash_verificado FROM documento_localizacoes WHERE versao_id=?").bind(v1).first();
 file1=loc.drive_file_id;assert.equal(loc.status,"VERIFICADO");assert.equal(loc.hash_verificado,sha(A));
 const again=await up(A);assert.equal(again.status,200);assert.equal((await again.json()).replayed,true);
 assert.equal(google.files.size,1,"repeticao nao envia de novo ao Drive");
 assert.equal((await local.db.prepare("SELECT count(*) n FROM documentos WHERE empresa_id='e1'").first()).n,1);
 const link=await local.db.prepare("SELECT licitacao_id,ativo FROM documento_vinculos WHERE documento_id=?").bind(doc).first();
 assert.equal(link.licitacao_id,"l1");assert.equal(link.ativo,1);
});
test("listagem, detalhe e abertura (conteudo = bytes enviados, SHA no cabecalho, anexo privado)",async()=>{
 const l=await get(path()+"?limit=50");assert.equal(l.status,200);
 const items=(await l.json()).items;assert.equal(items.length,1);assert.equal(items[0].id,doc);
 const d=await get(path(doc));assert.equal(d.status,200);
 const det=await d.json();assert.equal(det.versions[0].locations[0].provedor,"DRIVE");assert.equal(det.owners[0].licitacao_id,"l1");
 const c=await get(path(doc+"/content"));assert.equal(c.status,200);
 const bytes=new Uint8Array(await c.arrayBuffer());assert.equal(sha(bytes),sha(A));
 assert.equal(c.headers.get("x-content-sha256"),sha(A));assert.match(c.headers.get("content-disposition"),/^attachment;/);
 assert.match(c.headers.get("cache-control"),/private, no-store/);
});
test("nova versao, repeticao idempotente e CAS de versao obsoleta",async()=>{
 const cas=(await local.db.prepare("SELECT versao FROM documentos WHERE id=?").bind(doc).first()).versao;
 const r=await ver(B,doc,cas);assert.equal(r.status,201,await r.clone().text());
 const n=await r.json();assert.equal(n.numeroVersao,2);
 const rep=await ver(B,doc,cas);assert.equal(rep.status,200);assert.equal((await rep.json()).replayed,true);
 assert.equal((await ver(B,doc,cas,{intent:"r157-ver-2"})).status,409);
 assert.equal(google.files.size,2);
 const old=await get(path(doc+"/versions/"+v1+"/content"));assert.equal(sha(new Uint8Array(await old.arrayBuffer())),sha(A));
 const cur=await get(path(doc+"/content"));assert.equal(sha(new Uint8Array(await cur.arrayBuffer())),sha(B));
});
test("formato invalido, SHA divergente e intencao reutilizada com outro conteudo sao recusados",async()=>{
 assert.equal((await up(pdf("x"),{intent:"r157-bad-mime",mime:"application/zip"})).status,400);
 const bad=await up(pdf("y"),{intent:"r157-bad-sha",digest:"0".repeat(64)});assert.ok([409,400].includes(bad.status),String(bad.status));
 assert.equal((await up(pdf("outro"),{intent:"r157-up-1"})).status,409);
 assert.equal((await local.db.prepare("SELECT count(*) n FROM documentos WHERE empresa_id='e1'").first()).n,1);
});
test("documento inexistente, outra empresa, usuario sem vinculo e somente leitura",async()=>{
 assert.equal((await get(path("doc-inexistente-0001"))).status,404);
 assert.equal((await get(path("doc-inexistente-0001/content"))).status,404);
 const cross=await get(path(doc,"e2"),"s-b");assert.equal(cross.status,404);
 assert.equal((await get(path(doc+"/content","e2"),"s-b")).status,404);
 assert.equal((await get(path("","e1"),"s-b")).status,403);
 assert.equal((await get(path(),"s-none")).status,403);
 assert.equal((await get(path(),"s-read")).status,200);
 assert.equal((await up(pdf("r"),{intent:"r157-read",sub:"s-read"})).status,403);
 assert.equal((await up(pdf("c"),{intent:"r157-cross",owner:["licitacao","l2"]})).status,404);
});
test("token ausente, invalido ou expirado",async()=>{
 assert.equal((await get(path(),null)).status,401);
 const t=tok();assert.equal((await local.dispatch(path(),{headers:{"cf-access-jwt-assertion":t.slice(0,-4)+"AAAA"}})).status,401);
 const exp=id.token({email:"s-admin@invalid.test",subject:"s-admin"}).split(".");
 const p=JSON.parse(Buffer.from(exp[1],"base64url"));p.exp=1;
 assert.equal((await local.dispatch(path(),{headers:{"cf-access-jwt-assertion":exp[0]+"."+Buffer.from(JSON.stringify(p)).toString("base64url")+"."+exp[2]}})).status,401);
});
test("Drive indisponivel (503) e bytes adulterados (409) nunca servem conteudo",async()=>{
 google.fail.add(file1);
 const r=await get(path(doc+"/versions/"+v1+"/content"));assert.equal(r.status,503);
 google.fail.delete(file1);google.tamper.add(file1);
 const t=await get(path(doc+"/versions/"+v1+"/content"));assert.equal(t.status,409);assert.equal((await t.json()).error,"drive_integrity_conflict");
 google.tamper.delete(file1);
});
test("nenhum acesso publico: zero chamadas de permissao/compartilhamento e nenhuma URL do Drive exposta",async()=>{
 assert.equal(google.log.filter(x=>/permission/i.test(x.path)).length,0);
 const d=await (await get(path(doc))).text();assert.ok(!d.includes(file1),"drive_file_id nao aparece no detalhe");
 assert.ok(!d.includes("googleapis"));
 assert.ok(google.log.every(x=>["www.googleapis.com","oauth2.googleapis.com",new URL(ISSUER).host].includes(x.host)));
});
test("F11 ENCERRADA e F1-F7 de leitura funcionam com a flag F8 ligada",async()=>{
 for(const p of ["/api/v1/companies/e1/legacy-import-batch/progress","/api/v1/companies/e1/legacy-attachments/list"]){
  const r=await get(p);assert.equal(r.status,503);assert.equal((await r.json()).error,"f11_production_routes_locked");
 }
 assert.equal((await get("/api/v1/me")).status,200);
 assert.equal((await get("/api/v1/companies/e1/licitacoes")).status,200);
 assert.equal((await get("/api/v1/companies/e1/orgaos")).status,200);
 assert.equal((await get("/api/v1/companies/e1/finance/titles")).status,200);
});

async function graph(){
 const out={};for(const name of ["operacoes","documentos","documento_versoes","documento_localizacoes","documento_vinculos"]){
  out[name]=(await local.db.prepare("SELECT * FROM "+name+" ORDER BY id").all()).results;
 }return out;
}
test("HF01: CAS invalidado durante readback real no workerd; lote inteiro reverte, replay não mente",async()=>{
 const initial=await graph(),d=initial.documentos.find(x=>x.id===doc),raw=pdf("HF01 stale");
 const filesBefore=google.files.size;let fired=false;
 afterReadback=async()=>{if(fired)return;fired=true;await local.db.prepare("UPDATE documentos SET versao=versao+1 WHERE id=? AND empresa_id='e1'").bind(doc).run();};
 let r;try{r=await ver(raw,doc,d.versao,{intent:"hf01-stale"});}finally{afterReadback=null;}
 assert.equal(fired,true);assert.equal(r.status,409,await r.clone().text());
 assert.equal((await r.json()).error,"drive_db_conflict_requires_reconciliation");
 const after=await graph();initial.documentos.find(x=>x.id===doc).versao++;
 assert.deepEqual(after,initial,"nenhum journal, versão ou localização do perdedor deve sobreviver");
 assert.equal(google.files.size,filesBefore+1,"objeto externo preservado para reconciliação, não apagado");
 const replay=await ver(raw,doc,d.versao-1,{intent:"hf01-stale"});assert.equal(replay.status,409,await replay.clone().text());
 assert.deepEqual(await graph(),after);assert.equal(google.files.size,filesBefore+1);
});
test("HF01: concorrência entre duas novas versões no Worker, vencedor único e replay correto",async()=>{
 const before=await graph(),d=before.documentos.find(x=>x.id===doc),raws=[pdf("HF01 race A"),pdf("HF01 race B")],intents=["hf01-race-a","hf01-race-b"];
 let arrived=0,release;const barrier=new Promise(r=>{release=r;});
 const timeout=setTimeout(()=>release(),10000);
 afterReadback=async()=>{if(++arrived===2)release();await barrier;};
 let pair;try{pair=await Promise.all(raws.map((b,i)=>ver(b,doc,d.versao,{intent:intents[i]})));}finally{clearTimeout(timeout);afterReadback=null;}
 assert.equal(arrived,2,"ambas chegaram ao readback antes do commit");
 assert.deepEqual(pair.map(r=>r.status).sort(),[201,409]);
 const winner=pair.findIndex(r=>r.status===201),loser=1-winner,after=await graph();
 for(const k of ["operacoes","documento_versoes","documento_localizacoes"])assert.equal(after[k].length,before[k].length+1,k);
 assert.equal(after.documentos.find(x=>x.id===doc).versao,d.versao+1);
 assert.ok(!after.operacoes.some(x=>x.id===intents[loser]));
 assert.equal((await ver(raws[loser],doc,d.versao,{intent:intents[loser]})).status,409);
 const again=await ver(raws[winner],doc,d.versao,{intent:intents[winner]});assert.equal(again.status,200);assert.equal((await again.json()).replayed,true);
 assert.deepEqual(await graph(),after);
 const current=await get(path(doc+"/content"));assert.equal(sha(new Uint8Array(await current.arrayBuffer())),sha(raws[winner]));
});
test("HF01: journal CONCLUIDA legado com versão além da corrente não pode retornar replay falso",async()=>{
 const initial=await graph(),d=initial.documentos.find(x=>x.id===doc),raw=pdf("HF01 legacy orphan");
 const r=await ver(raw,doc,d.versao,{intent:"hf01-legacy-orphan"});assert.equal(r.status,201,await r.clone().text());
 // Reconstruct only the legacy observable defect state in this disposable DB.
 // Preserve every row; move the pointer back to the previous valid version.
 await local.db.prepare("UPDATE documentos SET versao_corrente_id=?,versao=versao+1 WHERE id=? AND empresa_id='e1'").bind(d.versao_corrente_id,doc).run();
 const before=await graph(),n=google.files.size;
 const replay=await ver(raw,doc,d.versao,{intent:"hf01-legacy-orphan"});
 assert.equal(replay.status,409,await replay.clone().text());
 assert.equal((await replay.json()).error,"drive_db_conflict_requires_reconciliation");
 assert.deepEqual(await graph(),before);assert.equal(google.files.size,n);
 // A genuine historical replay (version 1) is still allowed.
 const valid=await up(A);assert.equal(valid.status,200);assert.equal((await valid.json()).replayed,true);
});
