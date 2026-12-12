import test from "node:test";
import assert from "node:assert/strict";
import {Miniflare} from "miniflare";
import {execFileSync} from "node:child_process";
import {applyMigrations,migrationFiles} from "../../tools/f11e/lib/local-d1.mjs";
import {buildDriveAttachment} from "../ui/worker/f8-drive-documents.mjs";
const quote=s=>'"'+s.replaceAll('"','""')+'"';
const rows=async(db,sql)=>(await db.prepare(sql).all()).results;
const inventory=async db=>{
 const tables=await rows(db,"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name"),out={};
 for(const {name} of tables){const values=await rows(db,"SELECT * FROM "+quote(name));out[name]=values.map(v=>JSON.stringify(v)).sort();}
 return out;
};
test("M023: upgrade populated M022 in atomic D1 batch; preserve graph, guards and all old rows",async()=>{
 const mf=new Miniflare({modules:true,script:"export default {fetch(){return new Response('ok')}}",compatibilityDate:"2026-08-06",d1Databases:{DB:"16400000-0000-4000-8000-0000000000d3"}});
 try{
  const db=await mf.getD1Database("DB");const migration="0023_extensao_documental.sql";
  const base=await applyMigrations(db,"migrations",{filter:name=>name!==migration});
  assert.equal(base.applied.length,22);
  for(const sql of ["INSERT INTO empresas(id,nome) VALUES('e1','Empresa A'),('e2','Empresa B')","INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado) VALUES('u1','https://local.invalid','sub','test@invalid.test')","INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel) VALUES('u1','e1','ADMIN')","INSERT INTO orgaos(id,empresa_id,nome,nome_normalizado) VALUES('o1','e1','Orgao','orgao'),('o2','e2','Outro','outro')","INSERT INTO licitacoes(id,empresa_id,orgao_id,numero,numero_normalizado,ano,decisao_participacao,situacao_participacao) VALUES('l1','e1','o1','001','001',2026,'PARTICIPAR','EM_ANALISE'),('l2','e2','o2','002','002',2026,'PARTICIPAR','EM_ANALISE')","INSERT INTO cotacoes_precos(id,empresa_id,descricao,conferencia) VALUES('q1','e1','Cotacao preservada','VALIDADO')"])await db.prepare(sql).run();
  const actor={userId:"u1"},make=(n,role)=>buildDriveAttachment(db,"e1",actor,{intentId:"op-"+n,name:"Teste "+n+".pdf",mime:"application/pdf",digest:"a".repeat(64),size:12,ownerId:"l1",role,kind:role,spec:{column:"licitacao_id"}},"b".repeat(64),"doc-"+n,"ver-"+n,"link-"+n,"file-"+n);
  await db.batch(make("edital","EDITAL"));await db.batch(make("proposta","PROPOSTA"));
  const before=await inventory(db);
  const p=JSON.parse(execFileSync(process.env.LICITA_PYTHON||(process.platform==="win32"?"python":"python3"),["tools/extension/plan-r164d3-upgrade.py"],{encoding:"utf8",maxBuffer:8*1024*1024}));
  assert.equal(p.scope,"M023_LOCAL_ONLY");
  assert.equal(p.migration,migration);
  assert.equal(p.sha256,migrationFiles().at(-1).sha256);
  assert.equal(Object.keys(before).length,65);
  const old=await rows(db,"SELECT type,name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name<>'d1_migrations' ORDER BY type,name");
  const normalize=s=>s.trim().replace(/;$/,"").trim();
  const schema=xs=>xs.map(x=>[x.type,x.name,normalize(x.sql)]);
  const byName=new Map(p.preflight.map(x=>[x.type+":"+x.name,x.sql]));
  assert.deepEqual(old.map(x=>x.type+":"+x.name),p.preflight.map(x=>x.type+":"+x.name));
  for(const x of old)assert.equal(normalize(x.sql),normalize(byName.get(x.type+":"+x.name)),x.type+":"+x.name);
  // Failed batch must restore the entire schema and rows.
  await assert.rejects(()=>db.batch([...p.commands.map(s=>db.prepare(s)),db.prepare("INSERT INTO d1_migrations(name) VALUES(?)").bind(migration),db.prepare("INSERT INTO empresas(id,nome) VALUES('e1','duplicate')")]));
  assert.deepEqual(await inventory(db),before);
  const query="SELECT type,name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name<>'d1_migrations' ORDER BY type,name";
  assert.deepEqual(schema(await rows(db,query)),schema(old),"schema rollback");
  const upgrade=await applyMigrations(db);
  assert.deepEqual(upgrade.applied,[migration]);
  assert.deepEqual((await applyMigrations(db)).applied,[]);
  const after=await inventory(db);
  const added=Object.keys(after).filter(name=>!Object.hasOwn(before,name));
  assert.equal(added.length,9);
  for(const name of added) assert.deepEqual(after[name],[],name);
  for(const [name,values] of Object.entries(before)){
   if(name==="d1_migrations"){
    assert.equal(after[name].length,values.length+1);
    assert.deepEqual(after[name].filter(v=>JSON.parse(v).name!==migration),values);
   }else assert.deepEqual(after[name],values,name);
  }
  // D1 denies integrity_check with SQLITE_AUTH. The companion SQLite run
  // verifies it on the same M023 file. Keep FK and graph checks on D1.
  assert.equal(p.sqliteIntegrity,"ok");
  assert.deepEqual(await rows(db,"PRAGMA foreign_key_check"),[]);
  const post=await rows(db,query),postMap=new Map(post.map(x=>[x.type+":"+x.name,x.sql]));
  for(const obj of old){
   const sql=postMap.get(obj.type+":"+obj.name);
   assert.equal(typeof sql,"string",obj.name);
   if(obj.name!=="documento_vinculos"&&!p.modified.includes(obj.name)){
    assert.equal(normalize(sql),normalize(obj.sql),"unmodified schema: "+obj.name);
   }
  }
  assert.equal((await db.prepare("SELECT count(*) AS n FROM v_documento_vinculos_tipados WHERE tipo_dono='LICITACAO' AND dono_id='l1'").first()).n,2);
  await db.batch(make("a1","ANEXO_PNCP"));await db.batch(make("a2","ANEXO_PNCP"));
  assert.equal((await db.prepare("SELECT count(*) AS n FROM documento_vinculos WHERE papel='ANEXO_PNCP'").first()).n,2);
  await assert.rejects(()=>db.batch(make("duplicate","EDITAL")));
  await assert.rejects(()=>db.prepare("INSERT OR REPLACE INTO documento_vinculos SELECT * FROM documento_vinculos WHERE id='link-edital'").run());
  await assert.rejects(()=>db.prepare("DELETE FROM documento_vinculos WHERE id='link-edital'").run());
  await assert.rejects(()=>db.prepare("UPDATE documento_vinculos SET licitacao_id='l2' WHERE id='link-a1'").run());
  console.log(JSON.stringify({result:"M023_POPULATED_D1_PASS",originalTables:Object.keys(before).length,added,allRowsPreserved:true,rollback:true,related:p.related,modified:p.modified}));
 }finally{await mf.dispose();}
});
