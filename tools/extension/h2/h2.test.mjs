import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {plan,hash} from "../h0/plan.mjs";
import {membership,sample,smoke} from "../h1/plan.mjs";
import {limitExtension} from "../../../web/src/extension/consent.mjs";
import {previewCount,freshPreview,attempts,closed,history,bindings,settings,proof,smokeH2} from "./plan.mjs";
import {verify,selfCheck} from "../../../web/hml/h1-check.mjs";
import api from "../../../web/hml/h2-api.mjs";

function fixture(t){
 const sql=new DatabaseSync(":memory:");
 t.after(()=>sql.close());
 const {migrations,setup}=plan();
 sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE d1_migrations(name TEXT PRIMARY KEY)");
 for(const m of migrations){
  sql.exec(m.sql);sql.prepare("INSERT INTO d1_migrations VALUES(?)").run(m.name);
 }
 sql.exec(setup+membership(sample).insert);
 sql.exec("PRAGMA query_only=ON");
 const db={prepare(q){
  assert.match(q,/^(SELECT |WITH extensao_autorizacoes AS )/);
  const s=sql.prepare(q);
  return {bind(...args){return {first:()=>s.get(...args)??null};},first:()=>s.get()??null};
 }};
 return {env:{HML_STAGE:"H1_H2_READ_ONLY",HML_DB:db,EXCHANGE_LIMIT:{}},sql};
}
test("H1 · autoteste somente SELECT, controle positivo e três recusas internas",async t=>{
 const {env,sql}=fixture(t);
 const key=hash("test"),send=(u,o)=>verify(new Request(u,o),env,hash(key));
 await smoke(send);
 await proof(send,key);
 await assert.rejects(proof(send,hash("different")),/PROVA_AUSENTE/);
 assert.equal(sql.prepare("SELECT count(*) n FROM extensao_credenciais").get().n,0);
 sql.exec("PRAGMA query_only=OFF;UPDATE usuarios SET ativo=0 WHERE id='h1-leitor';PRAGMA query_only=ON");
 await assert.rejects(selfCheck(env));
 await assert.rejects(proof(send,key),/AUTOTESTE_RECUSADO/);
});
test("H2 · rotas de leitura exigem credencial, todas as escritas fechadas",async()=>{
 const send=(u,o)=>api.fetch(new Request(u,o),{});
 await smokeH2(send);
 await assert.rejects(proof(send,hash("test")),/PROVA_AUSENTE/);
});
test("H2 · falha fechada para histórico, recibo, inventário e controle de tráfego",()=>{
 const ok={estado:"EMISSAO_E_REVOGACAO_CONFIRMADAS",emitidas:2,autorizacoes:2,revogadas:2,emPrazo:0,eventos:6};
 closed(ok,true);
 for(const delta of [{emitidas:1},{revogadas:1},{emPrazo:1},{eventos:7}])assert.throws(()=>closed({...ok,...delta},true));
 assert.throws(()=>history("api",[],[]));
 assert.throws(()=>history("auth",[{versions:[]},{}],[hash("unknown")]));
 const cfg=settings("h2","id","uuid",sample);
 assert.equal(cfg.workers_dev||cfg.preview_urls,false);
 assert.equal(cfg.name,"lunaris-licita-ext-api-hml");
 assert.match(cfg.main,/h2-api.mjs$/);
 const data={resources:{bindings:[{name:"HML_DB",type:"d1",id:"uuid"},{name:"HML_STAGE"},
  {...cfg.ratelimits[0],type:"ratelimit"}]}};
 bindings("api",data,"uuid");
 assert.throws(()=>bindings("api",data,"another"));
 data.resources.bindings[2].simple.limit=21;
 assert.throws(()=>bindings("api",data,"uuid"));
});

test("H2 · tentativas exigem os três contadores do leitor certo",async t=>{
 const {sql}=fixture(t);
 sql.exec("PRAGMA query_only=OFF");
 const db={prepare:q=>({bind:(...values)=>({run:()=>({meta:sql.prepare(q).run(...values)})})})};
 const status=()=>attempts(q=>sql.prepare(q).all());
 await limitExtension(db,"pncp:preview",["other","h0-a"],12);
 assert.deepEqual(status(),{compras:false,status:false,anexos:false});
 for(const op of ["pncp:preview","pncp:status","compras:resolve"])await limitExtension(db,op,["h1-leitor","h0-a"],12);
 assert.deepEqual(status(),{compras:true,status:true,anexos:true});
});

test("H2 · o resultado exige uma tentativa de anexos posterior ao inventário",async t=>{
 const {sql}=fixture(t);
 sql.exec("PRAGMA query_only=OFF");
 const db={prepare:q=>({bind:(...values)=>({run:()=>({meta:sql.prepare(q).run(...values)})})})};
 const snapshot=()=>previewCount(q=>sql.prepare(q).all());
 const empty=snapshot();
 assert.deepEqual(empty,{janela:0,total:0});
 await limitExtension(db,"pncp:preview",["h1-leitor","h0-a"],12);
 const current=snapshot();
 assert.equal(freshPreview(current,empty),true);
 assert.equal(freshPreview(current,current),false);
 assert.equal(freshPreview({...current,total:2},current),true);
 assert.equal(freshPreview({janela:current.janela+1,total:1},current),true);
 assert.equal(freshPreview({janela:current.janela-1,total:2},current),false);
 assert.throws(()=>freshPreview(current,undefined),/RECIBO_PNCP/);
});
