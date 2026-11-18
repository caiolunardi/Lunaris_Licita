// F1 — cadastro voluntario apenas pelo email assinado pelo Cloudflare Access.
// Nenhuma chamada ao banco remoto nem autenticacao falsa por header de email.
import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {enrollmentStatus,enroll,createOwnedCompany,renameCompany,updateOwnName,
 createAccountManagementHandler} from "../ui/worker/f1-account-management.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const principal={issuer:"https://test.cloudflareaccess.com",subject:"google-user-123",
 email:"lunaris.licitacoes@gmail.com"};
const env={LICITA_PROD_SELF_SERVICE_EMAILS:"lunaris.licitacoes@gmail.com"};
function dbMock({registered=null,byEmail=null,admin=true,count=1,
 home="empresa-teste",repeat=null,failBatch=false}={}){
 const calls=[],batches=[];
 const db={
  prepare(sql){return {bind(...args){const item={sql,args};
   calls.push(item);
   return {...item,first:async()=>{
    if(sql.startsWith("SELECT id,nome,email_normalizado FROM usuarios"))return registered;
    if(sql.startsWith("SELECT id FROM usuarios WHERE email_normalizado"))return byEmail;
    if(sql.startsWith("SELECT o.empresa_id,o.hash_pedido FROM operacoes"))return repeat;
    if(sql.startsWith("SELECT 1 AS ok FROM usuarios_empresas"))return admin?{ok:1}:null;
    if(sql.startsWith("SELECT COUNT(*) AS n FROM usuarios_empresas"))return {n:count};
    if(sql.startsWith("SELECT ue.empresa_id FROM usuarios_empresas"))return home?{empresa_id:home}:null;
    throw Error("Unexpected SELECT: "+sql);
   }};
  }};},
  async batch(prepared){
   batches.push(prepared);
   if(failBatch)throw Error("Simulated SQL rollback");
   return prepared.map(()=>({meta:{changes:1}}));
  }
 };
 return {db,calls,batches};
}
test("signed Google email must match explicit allowlist; never trust arbitrary email",async()=>{
 const {db}=dbMock();
 assert.deepEqual(await enrollmentStatus(db,env,principal),
  {eligible:true,email:"lunaris.licitacoes@gmail.com"});
 for(const wrong of ["stranger@gmail.com",null,undefined])
  await assert.rejects(()=>enrollmentStatus(db,env,{...principal,email:wrong}),
   e=>e.code==="account_not_eligible"&&e.status===403);
 await assert.rejects(()=>enrollmentStatus(db,{...env,LICITA_PROD_SELF_SERVICE_EMAILS:""},principal),
  e=>e.code==="account_not_eligible");
 await assert.rejects(()=>enrollmentStatus(db,{...env,LICITA_PROD_SELF_SERVICE_EMAILS:"lunaris.licitacoes@fgmail.com"},principal),
  e=>e.code==="account_not_eligible");
});
test("first access creates exactly own user, empty company, membership ADMIN and audit atomically",async()=>{
 const {db,batches}=dbMock();
 const result=await enroll(db,env,principal,{name:"Operadora",companyName:"Licitações Reais"});
 assert.equal(result.created,true);
 assert.equal(batches.length,1);
 assert.equal(batches[0].length,5);
 const [user,company,membership,operation,audit]=batches[0];
 assert.match(user.sql,/INSERT INTO usuarios/);
 assert.equal(user.args[1],principal.issuer);
 assert.equal(user.args[2],principal.subject);
 assert.equal(user.args[3],principal.email);
 assert.equal(company.args[0],result.companyId);
 assert.equal(company.args[1],"Licitações Reais");
 assert.deepEqual(membership.args,[user.args[0],result.companyId]);
 assert.match(membership.sql,/'ADMIN'/);
 assert.equal(operation.args[1],result.companyId);
 assert.equal(audit.args[1],result.companyId);
 assert.equal(audit.args[5],user.args[0]);
});
test("denies duplicate accounts, invalid names and partial SQL writes",async()=>{
 const user={id:"existing",nome:"Existing",email_normalizado:principal.email};
 await assert.rejects(()=>enroll(dbMock({registered:user}).db,env,principal,
  {name:"Pessoa",companyName:"Company"}),e=>e.code==="already_registered");
 await assert.rejects(()=>enroll(dbMock({byEmail:{id:"other"}}).db,env,principal,
  {name:"Pessoa",companyName:"Company"}),e=>e.code==="already_registered");
 await assert.rejects(()=>enroll(dbMock().db,env,principal,
  {name:"Pessoa",companyName:"x"}),e=>e.code==="invalid_company_name");
 await assert.rejects(()=>enroll(dbMock({failBatch:true}).db,env,principal,
  {name:"Pessoa",companyName:"Empresa Real"}),e=>e.code==="account_conflict");
});
test("registered ADMIN creates separate company but cannot grant access to existing tenants",async()=>{
 const user={id:"admin-1",nome:"Admin",email_normalizado:principal.email};
 const {db,batches}=dbMock({registered:user});
 const result=await createOwnedCompany(db,principal,{companyName:"Empresa Independente",intentId:"once-123"});
 assert.equal(result.created,true);
 const [company,member,operation,audit]=batches[0];
 assert.equal(company.args[0],result.companyId);
 assert.equal(member.args[0],"admin-1");
 assert.equal(member.args[1],result.companyId);
 assert.match(member.sql,/'ADMIN'/);
 assert.equal(operation.args[0],"once-123");
 assert.equal(audit.args[1],result.companyId);
 assert.equal(batches[0].length,4);
 const denied=dbMock({registered:user,admin:false});
 await assert.rejects(()=>createOwnedCompany(denied.db,principal,
  {companyName:"Outra Empresa",intentId:"once-123"}),e=>e.code==="forbidden");
 assert.equal(denied.batches.length,0);
});
test("reused intent with different company name or revoked company must not leak a company",async()=>{
 const user={id:"admin-1",nome:"Admin",email_normalizado:principal.email};
 const conflict=dbMock({registered:user,repeat:{empresa_id:"other-tenant",hash_pedido:"incorrect"}});
 await assert.rejects(()=>createOwnedCompany(conflict.db,principal,
  {companyName:"Outra Empresa",intentId:"same-intent"}),e=>e.code==="company_create_conflict");
 assert.equal(conflict.batches.length,0);
});
test("self profile edit updates only display name while keeping issuer, subject and email",async()=>{
 const user={id:"admin-1",nome:"Nome antigo",email_normalizado:principal.email};
 const {db,batches}=dbMock({registered:user,home:"empresa-testes"});
 const updated=await updateOwnName(db,principal,{name:"Novo Nome"});
 assert.deepEqual(updated,{updated:true,name:"Novo Nome"});
 assert.equal(batches.length,1);
 assert.equal(batches[0].length,3);
 const update=batches[0][0];
 assert.match(update.sql,/UPDATE usuarios SET nome=\?/);
 assert.equal(update.args[1],"admin-1");
 assert.equal(update.args[2],principal.issuer);
 assert.equal(update.args[3],principal.subject);
 assert.equal(batches[0][1].args[1],"empresa-testes");
});
test("routes deny operations when deployment flag is off or Access JWT is absent",async()=>{
 const handler=createAccountManagementHandler();
 const request=new Request("https://licita.lunaris.dev.br/api/v1/account/enrollment");
 const fakeDb={prepare(){return {bind(){return {first:async()=>null}}}},async batch(){}};
 const base={DB:fakeDb,APP_ORIGIN:"https://licita.lunaris.dev.br",
  LICITA_PROD_F1F2_ENABLED:"f1_f2_live",
  ACCESS_TEAM_DOMAIN:"https://test.cloudflareaccess.com",ACCESS_AUD:"test-aud"};
 const closed=await handler(request,base);
 assert.equal(closed.status,503);
 const missingToken=await handler(request,{...base,LICITA_PROD_ACCOUNT_MANAGEMENT_ENABLED:"accounts_v1"});
 assert.equal(missingToken.status,401);
 const unknown=await handler(new Request("https://licita.lunaris.dev.br/api/v1/anything"),base);
 assert.equal(unknown,null);
 const renameRequest=new Request("https://licita.lunaris.dev.br/api/v1/companies/dev-id/name",{
  method:"PATCH",headers:{origin:"https://licita.lunaris.dev.br",
   "content-type":"application/json"},
  body:JSON.stringify({name:"Lunaris Laboratório",expectedName:"Lunaris DEV",intentId:"rename-id"})
 });
 const renameBlocked=await handler(renameRequest,{...base,
  LICITA_PROD_ACCOUNT_MANAGEMENT_ENABLED:"accounts_v1"});
 assert.equal(renameBlocked.status,401,"rename must demand authenticated Access JWT");
});

test("rename company uses ADMIN membership, CAS old name and audit in one D1 batch",async()=>{
 const batch=[],sqls=[];
 const db={
  prepare(sql){return {bind(...args){
   sqls.push({sql,args});
   return {sql,args,first:async()=>{
    if(sql.includes("SELECT u.id AS usuario_id"))return {usuario_id:"admin-1",papel:"ADMIN"};
    if(sql.startsWith("SELECT tipo,hash_pedido,estado FROM operacoes"))return null;
    if(sql.startsWith("SELECT nome FROM empresas"))return {nome:"Lunaris DEV"};
    throw Error("Unexpected SQL "+sql);
   }};
  }};},
  async batch(ops){batch.push(ops);return ops.map(()=>({meta:{changes:1}}));}
 };
 const result=await renameCompany(db,principal,"dev-id",{
  name:"Laboratório Lunaris",expectedName:"Lunaris DEV",intentId:"rename-v1"
 });
 assert.equal(result.updated,true);
 assert.equal(result.companyId,"dev-id");
 assert.equal(batch.length,1);
 const [update,op,audit]=batch[0];
 assert.match(update.sql,/UPDATE empresas SET nome=\?/);
 assert.match(update.sql,/ue.papel='ADMIN'/);
 assert.match(update.sql,/nome=\?/);
 assert.equal(update.args[0],"Laboratório Lunaris");
 assert.equal(update.args[1],"dev-id");
 assert.equal(update.args[2],"Lunaris DEV");
 assert.equal(update.args[3],principal.issuer);
 assert.equal(update.args[4],principal.subject);
 assert.match(op.sql,/WHERE changes\(\)=1/);
 assert.equal(op.args[0],"rename-v1");
 assert.equal(op.args[1],"dev-id");
 assert.equal(op.args[3],"admin-1");
 assert.match(audit.sql,/RENOMEAR_EMPRESA/);
 assert.deepEqual(JSON.parse(audit.args[4]),
  {nome:{anterior:"Lunaris DEV",novo:"Laboratório Lunaris"}});
 assert.equal(sqls.some(x=>/DELETE|UPDATE usuarios|UPDATE usuarios_empresas/.test(x.sql)),false);
});
test("rename company denies non ADMIN and stale company names without batch",async()=>{
 const sqls=[],batch=[];
 const db={
  prepare(sql){return {bind(...args){sqls.push({sql,args});
   return {first:async()=>{
    if(sql.includes("SELECT u.id AS usuario_id"))return {usuario_id:"operator-1",papel:"OPERADOR"};
    if(sql.startsWith("SELECT nome FROM empresas"))return {nome:"Alterado externamente"};
    if(sql.startsWith("SELECT tipo,hash_pedido,estado FROM operacoes"))return null;
    throw Error("Unexpected query "+sql);
   }};
  }};},
  async batch(ops){batch.push(ops);return ops.map(()=>({meta:{changes:1}}));}
 };
 await assert.rejects(()=>renameCompany(db,principal,"dev-id",{
  name:"Fraude",expectedName:"Lunaris DEV",intentId:"intent-a"
 }),e=>e.code==="forbidden");
 assert.equal(batch.length,0);
 assert.equal(sqls.some(x=>x.sql.startsWith("UPDATE empresas")),false);
});
