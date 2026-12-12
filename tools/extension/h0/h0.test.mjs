import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {mkdtempSync,rmSync,writeFileSync,readFileSync,readdirSync,cpSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {account,setup} from "./d1.mjs";
import {inventory,production,legacy,plan,root,target} from "./plan.mjs";

const id="1".repeat(32),accounts=[{id}];
const prod={name:production,uuid:"8f844480-af15-4917-9d48-1a0b40e9f7ec"};
const hml={name:legacy,uuid:"16400000-0000-4000-8000-0000000000a1"};
const fresh={name:target,uuid:"16400000-0000-4000-8000-0000000000a2"};
const p=plan();
function scratch(t){
 const dir=mkdtempSync(join(tmpdir(),"licita-h0-test-"));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 return dir;
}
test("H0 valida conta, bloqueia homônimos e IDs inválidos, ausentes ou repetidos",()=>{
 assert.equal(account({accounts}),id);
 assert.throws(()=>account({accounts}, "2".repeat(32)));
 const two={accounts:[...accounts,{id:"2".repeat(32)}]};
 assert.throws(()=>account(two));
 assert.equal(account(two,id),id);
 for(const list of [[],[prod],[hml],[{...prod,uuid:fresh.uuid},hml],[prod,hml,{...fresh,uuid:prod.uuid}],
 [prod,hml,{...fresh,name:legacy}],[prod,hml,{...fresh,uuid:"invalid"}]])
  assert.throws(()=>inventory(list));
});
test("H0 aceita LF/CRLF, recusa SQL alterado, migração extra e modelo ativado",t=>{
 const dir=scratch(t);
 for(const n of ["migrations","web/hml"])cpSync(join(root,n),join(dir,n),{recursive:true});
 const seed=join(dir,"web/hml/seed-h0.sql"),sql=readFileSync(seed,"utf8");
 writeFileSync(seed,sql.replace(/\r?\n/g,"\r\n"));
 assert.deepEqual(plan(dir).summary,p.summary);
 writeFileSync(seed,sql+"SELECT 1;");
 assert.throws(()=>plan(dir),/SQL_NAO_REVISADO/);
 writeFileSync(seed,sql);
 const more=join(dir,"migrations/0024_extra.sql");
 writeFileSync(more,"SELECT 1;");
 assert.throws(()=>plan(dir),/MIGRACOES_DIVERGENTES/);
 rmSync(more);
 const api=join(dir,"web/hml/wrangler.api.jsonc");
 writeFileSync(api,readFileSync(api,"utf8").replace("DISABLED","H1_H2_READ_ONLY"));
 assert.throws(()=>plan(dir),/MODELO_NAO_ISOLADO/);
});
function mock(t,options={}){
 const dir=scratch(t),db=new DatabaseSync(":memory:");
 t.after(()=>db.close());
 let created=false;
 const events=[],commands=[];
 const run=(label,...args)=>{
  commands.push(label);
  if(label==="SESSAO")return {accounts};
  if(label==="LISTA"){
   if(options.existing)return [prod,hml,fresh];
   if(!created)return [prod,hml];
   if(options.drift)return [prod,hml,fresh,{name:"other",uuid:"16400000-0000-4000-8000-0000000000a3"}];
   return [prod,hml,options.mismatch?{name:target,uuid:"16400000-0000-4000-8000-0000000000a4"}:fresh];
  }
  if(label==="CRIACAO"){
   assert.equal(args[2],target);
   assert.equal(created,false);
   created=true;
   if(options.occupied)db.exec("CREATE TABLE existing(id INTEGER)");
   return options.ambiguous?prod.uuid+" "+fresh.uuid:fresh.uuid;
  }
  const binding=JSON.parse(readFileSync(join(dir,"wrangler.json"))).d1_databases;
  assert.equal(created,true);
  assert.equal(binding.length,1);
  assert.equal(binding[0].database_id,fresh.uuid);
  assert.ok(args.includes("HML_DB")&&args.includes("--remote"));
  if(label==="LEITURA")return [{success:true,results:db.prepare(args.at(-1)).all()}];
  if(label==="MIGRACOES"){
   db.exec("CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY,name TEXT UNIQUE)");
   const m=join(dir,"migrations");
   for(const n of readdirSync(m).sort()){
    db.exec(readFileSync(join(m,n),"utf8"));
    db.prepare("INSERT INTO d1_migrations(name) VALUES (?)").run(n);
   }
   if(options.incomplete)db.exec("DELETE FROM d1_migrations WHERE id=23");
   return;
  }
  if(label==="CARGA"){
   db.exec(readFileSync(join(dir,"h0.sql"),"utf8"));
   if(options.changed)db.exec("UPDATE hml_extension_guard SET client_id='changed'");
   return;
  }
  if(label==="BACKUP"){
   writeFileSync(join(dir,"backup.sql"),options.truncated?"":p.setup+"0023_extensao_documental.sql");
   return;
  }
  assert.fail(label);
 };
 return {commands,events,execute:(mode="provisionar")=>setup({mode,dir,run,p,home:dir,emit:e=>events.push(e)})};
}
test("H0 inventário é só leitura mesmo com destino existente",t=>{
 const m=mock(t,{existing:true});
 m.execute("inventario");
 assert.deepEqual(m.commands,["SESSAO","LISTA"]);
 assert.equal(m.events[0].alvoExiste,true);
});
test("H0 recusa reaproveitamento, mudança de conta, destino incerto e D1 ocupado antes de migrar",t=>{
 for(const option of ["existing","mismatch","ambiguous","drift","occupied"]){
  const m=mock(t,{[option]:true});
  assert.throws(()=>m.execute(),/ALVO_EXISTENTE|DESTINO_NAO_COMPROVADO|AMBIGUA|NAO_VAZIO/);
  assert.ok(!m.commands.includes("MIGRACOES"));
  if(option==="existing")assert.ok(!m.commands.includes("CRIACAO"));
 }
});
test("H0 confere histórico, marcador e backup antes de emitir a prova",t=>{
 for(const option of ["incomplete","changed","truncated"]){
  const m=mock(t,{[option]:true});
  assert.throws(()=>m.execute(),/DIVERGENCIA_|BACKUP_INCOMPLETO/);
  if(option==="incomplete")assert.ok(!m.commands.includes("CARGA"));
  assert.ok(!m.events.some(x=>x.etapa==="H0_D1_VERIFICADO"));
 }
});
test("H0 executa as 23 migrações somente no destino novo e sanitiza a saída",t=>{
 const m=mock(t);
 m.execute();
 const last=m.events.at(-1);
 assert.equal(last.etapa,"H0_D1_VERIFICADO");
 assert.equal(last.totalDepois,last.totalAnterior+1);
 assert.equal(last.objects.table,75);
 assert.equal(last.syntheticLinks,2);
 for(const text of [id,prod.uuid,hml.uuid,fresh.uuid,"@h0.invalid"])
  assert.ok(!JSON.stringify(m.events).includes(text));
});
