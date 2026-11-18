import test from "node:test";
import assert from "node:assert/strict";
import {singleOperatorAllowed,ensureSingleOperatorAccess}
 from "../ui/worker/f11-single-operator.mjs";
const now=Math.floor(Date.now()/1000);
const principal={issuer:"https://myteam.cloudflareaccess.com",subject:"verified-subject",
 email:"lunaris.licitacoes@gmail.com",expiresAt:now+3600};
const env={APP_ORIGIN:"https://licita.lunaris.dev.br",
 LICITA_SINGLE_OPERATOR_EMAIL:"lunaris.licitacoes@gmail.com",
 LICITA_SINGLE_OPERATOR_COMPANY_ID:"empresa-alvo-testada",
 LICITA_SINGLE_OPERATOR_ACCESS_ENABLED:"single_google_operator_only"};
test("only signed Cloudflare Access principal on configured owner/company is allowed",()=>{
 assert.equal(singleOperatorAllowed(env,principal),true);
 for(const changed of [
  [{APP_ORIGIN:"https://licita-hml.lunaris.dev.br"},{}],
  [{LICITA_SINGLE_OPERATOR_ACCESS_ENABLED:undefined},{}],
  [{LICITA_SINGLE_OPERATOR_EMAIL:"someoneelse@example.com"},{}],
  [{LICITA_SINGLE_OPERATOR_COMPANY_ID:""},{}],
  [{},{email:"someoneelse@gmail.com"}],
  [{},{issuer:"https://evil.example.com"}],
  [{},{expiresAt:now-1}]]){
   assert.equal(singleOperatorAllowed({...env,...changed[0]},{...principal,...changed[1]}),false);
 }
});
test("without explicit enablement, no SQL and no account creation",async()=>{
 let calls=0;
 const db={prepare(){calls++;throw Error("must not query")},batch(){calls++;}};
 const r=await ensureSingleOperatorAccess(db,principal,{...env,LICITA_SINGLE_OPERATOR_ACCESS_ENABLED:undefined});
 assert.deepEqual(r,{provisioned:false,reason:"disabled_or_unmatched"});
 assert.equal(calls,0);
});
test("first verified login links to only configured company with ADMIN and audit",async()=>{
 const queries=[];let batch=[];
 const db={prepare(sql){return {bind(...args){queries.push({sql,args});return {
  async first(){if(sql.includes("FROM empresas WHERE"))return {id:"empresa-alvo-testada"};return null;},
  async run(){return {meta:{changes:1}};},sql,args};}};},
 async batch(stmts){batch=stmts;return stmts.map(()=>({meta:{changes:1}}));}};
 const r=await ensureSingleOperatorAccess(db,principal,env);
 assert.deepEqual(r,{provisioned:true,role:"ADMIN"});
 assert.equal(batch.length,3);
 assert.ok(queries.some(q=>q.sql.includes("INSERT INTO usuarios(")));
 assert.ok(queries.some(q=>q.sql.includes("INSERT INTO usuarios_empresas")));
 assert.ok(queries.some(q=>q.sql.includes("INSERT INTO eventos_auditoria")));
 assert.ok(queries.every(q=>!q.args.includes("outra-empresa")));
});
