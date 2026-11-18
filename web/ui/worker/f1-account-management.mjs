// F1: cadastro de conta por Cloudflare Access e empresas isoladas no D1.
// Nunca recebe email, issuer, subject, papel ou empresa_id arbitrarios do navegador.
import {authenticateAccess,requireCompanyRole,SecurityError} from "../../src/r7/security.mjs";
import {assertSessionActive} from "../../src/r7/iam.mjs";
import {DomainError,hashIntent,strictlyObject,requireBatch,identifier,replayOrConflict} from "../../src/r7/domain.mjs";
import {a1RuntimeMode} from "./a1-runtime-gate.mjs";

const HEADERS={"cache-control":"private, no-store, max-age=0",
 "content-type":"application/json; charset=utf-8","x-content-type-options":"nosniff",
 "x-frame-options":"DENY","referrer-policy":"no-referrer",
 "content-security-policy":"default-src 'none'; frame-ancestors 'none'",
 "vary":"cf-access-jwt-assertion"};
const NAME_CONTROL=/[\u0000-\u001f\u007f]/;
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GATE="accounts_v1";
const ENROLL="/api/v1/account/enrollment";
const PROFILE="/api/v1/me/profile";
const COMPANIES="/api/v1/companies";
const RENAME_COMPANY=/^\/api\/v1\/companies\/([A-Za-z0-9_-]{1,128})\/name$/;
const ALLOWED=new Set(["forbidden","invalid_origin","invalid_name","invalid_company_name",
 "invalid_fields","invalid_json","invalid_content_type","payload_too_large",
 "account_not_eligible","already_registered","account_conflict","invalid_intent",
 "company_limit","company_create_conflict","company_rename_conflict",
 "company_not_found","profile_conflict","invalid_session",
 "session_revoked","access_token_required","access_not_configured",
 "access_keys_unavailable","access_keys_invalid","invalid_token"]);
function json(data,status=200){return new Response(JSON.stringify(data),{
 status,headers:HEADERS});}
function cleanName(value,min,max,code){
 if(typeof value!=="string"||value.trim()!==value||
  value.length<min||value.length>max||NAME_CONTROL.test(value)||
  !value.trim())throw new DomainError(code,400);
 return value;
}
function emailFor(principal){
 const value=principal?.email;
 if(typeof value!=="string"||value.length>254||!EMAIL.test(value))return null;
 const email=value.trim().toLowerCase();
 return email===value.toLowerCase()?email:null;
}
function eligibleEmail(env,email){
 if(!email||typeof env?.LICITA_PROD_SELF_SERVICE_EMAILS!=="string")return false;
 const items=env.LICITA_PROD_SELF_SERVICE_EMAILS.split(",").map(s=>s.trim().toLowerCase());
 return items.length<=20&&items.includes(email);
}
function sameOrigin(request,env){
 if(new URL(request.url).origin!==env.APP_ORIGIN||
  request.headers.get("origin")!==env.APP_ORIGIN)
  throw new SecurityError("invalid_origin",403);
}
async function body(request,fields){
 const content=request.headers.get("content-type")||"";
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(content))
  throw new DomainError("invalid_content_type",415);
 const length=Number(request.headers.get("content-length")||0);
 if(!Number.isFinite(length)||length>2048)throw new DomainError("payload_too_large",413);
 const raw=await request.text();
 if(new TextEncoder().encode(raw).byteLength>2048)
  throw new DomainError("payload_too_large",413);
 let data;
 try{data=JSON.parse(raw);}catch{throw new DomainError("invalid_json",400);}
 strictlyObject(data,new Set(fields));
 return data;
}
async function current(db,principal){
 return db.prepare("SELECT id,nome,email_normalizado FROM usuarios "+
  "WHERE access_issuer=? AND access_subject=? AND ativo=1 LIMIT 1")
  .bind(principal.issuer,principal.subject).first();
}
async function auditBatch(db,companyId,userId,opType,hash,action,details,statements){
 const opId=crypto.randomUUID(),eventId=crypto.randomUUID();
 const op=db.prepare("INSERT INTO operacoes"+
  "(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) "+
  "VALUES (?,?,?,?,?,'CONCLUIDA','NATIVO','VALIDADO')")
  .bind(opId,companyId,opType,hash,userId);
 const audit=db.prepare("INSERT INTO eventos_auditoria"+
  "(id,empresa_id,tipo_entidade,entidade_id_texto,acao,ator_id,resumo,operacao_id,"+
  "origem_dado,conferencia) VALUES (?,?,?,?,?,?,?,?,'NATIVO','VALIDADO')")
  .bind(eventId,companyId,action==="ATUALIZAR_PERFIL"?"USUARIO":"EMPRESA",
   action==="ATUALIZAR_PERFIL"?userId:companyId,action,userId,details,opId);
 const result=await db.batch([...statements,op,audit]);
 if(result?.length!==statements.length+2||
  result.some(x=>x?.meta?.changes!==1))throw new DomainError("account_conflict",409);
}
export async function enrollmentStatus(db,env,principal){
 const email=emailFor(principal);
 if(!eligibleEmail(env,email))throw new SecurityError("account_not_eligible",403);
 const existing=await current(db,principal);
 if(existing)throw new SecurityError("already_registered",409);
 const other=await db.prepare("SELECT id FROM usuarios WHERE email_normalizado=? LIMIT 1")
  .bind(email).first();
 if(other)throw new SecurityError("already_registered",409);
 return {eligible:true,email};
}
export async function enroll(db,env,principal,data){
 requireBatch(db);
 const {email}=await enrollmentStatus(db,env,principal);
 const name=cleanName(data.name,2,140,"invalid_name");
 const companyName=cleanName(data.companyName,3,180,"invalid_company_name");
 const userId=crypto.randomUUID(),companyId=crypto.randomUUID();
 const user=db.prepare("INSERT INTO usuarios"+
  "(id,access_issuer,access_subject,email_normalizado,nome,criado_em) "+
  "VALUES (?,?,?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))")
  .bind(userId,principal.issuer,principal.subject,email,name);
 const company=db.prepare("INSERT INTO empresas(id,nome,criado_em) "+
  "VALUES (?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))")
  .bind(companyId,companyName);
 const membership=db.prepare("INSERT INTO usuarios_empresas"+
  "(usuario_id,empresa_id,papel,ativo) VALUES (?,?,'ADMIN',1)")
  .bind(userId,companyId);
 const hash=await hashIntent("F1_PRIMEIRO_ACESSO",[principal.issuer,principal.subject,companyId]);
 try{await auditBatch(db,companyId,userId,"F1_PRIMEIRO_ACESSO",hash,
  "CADASTRAR_EMPRESA","Primeiro acesso autorizado; empresa isolada",
  [user,company,membership]);}
 catch{throw new DomainError("account_conflict",409);}
 return {created:true,companyId};
}
async function registered(db,principal){
 const u=await current(db,principal);
 if(!u)throw new SecurityError("forbidden",403);
 return u;
}
export async function createOwnedCompany(db,principal,data){
 requireBatch(db);
 const user=await registered(db,principal);
 const companyName=cleanName(data.companyName,3,180,"invalid_company_name");
 const intent=identifier(data.intentId);
 const hash=await hashIntent("F1_CRIAR_EMPRESA",[intent,companyName]);
 const repeat=await db.prepare("SELECT o.empresa_id,o.hash_pedido FROM operacoes o "+
  "JOIN usuarios_empresas ue ON ue.empresa_id=o.empresa_id "+
  "JOIN empresas e ON e.id=o.empresa_id AND e.ativo=1 "+
  "WHERE o.id=? AND o.ator_id=? AND o.tipo='F1_CRIAR_EMPRESA' "+
  "AND ue.usuario_id=? AND ue.ativo=1 AND ue.papel='ADMIN' LIMIT 1")
  .bind(intent,user.id,user.id).first();
 if(repeat){
  if(repeat.hash_pedido!==hash)throw new DomainError("company_create_conflict",409);
  return {created:true,companyId:repeat.empresa_id,replayed:true};
 }
 const eligible=await db.prepare("SELECT 1 AS ok FROM usuarios_empresas ue "+
  "JOIN empresas e ON e.id=ue.empresa_id WHERE ue.usuario_id=? AND ue.ativo=1 "+
  "AND ue.papel='ADMIN' AND e.ativo=1 LIMIT 1").bind(user.id).first();
 if(!eligible)throw new SecurityError("forbidden",403);
 const row=await db.prepare("SELECT COUNT(*) AS n FROM usuarios_empresas "+
  "WHERE usuario_id=? AND ativo=1").bind(user.id).first();
 if(Number(row?.n)>=10)throw new DomainError("company_limit",409);
 const companyId=crypto.randomUUID();
 const company=db.prepare("INSERT INTO empresas(id,nome,criado_em) "+
  "VALUES (?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))")
  .bind(companyId,companyName);
 const member=db.prepare("INSERT INTO usuarios_empresas"+
  "(usuario_id,empresa_id,papel,ativo) VALUES (?,?,'ADMIN',1)")
  .bind(user.id,companyId);
 const op=db.prepare("INSERT INTO operacoes"+
  "(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) "+
  "VALUES (?,?,'F1_CRIAR_EMPRESA',?,?,'CONCLUIDA','NATIVO','VALIDADO')")
  .bind(intent,companyId,hash,user.id);
 const audit=db.prepare("INSERT INTO eventos_auditoria"+
  "(id,empresa_id,tipo_entidade,entidade_id_texto,acao,ator_id,resumo,operacao_id,"+
  "origem_dado,conferencia) VALUES (?,?,'EMPRESA',?,'CRIAR_EMPRESA',?,"+
  "'Empresa criada pelo administrador autenticado',?,'NATIVO','VALIDADO')")
  .bind(crypto.randomUUID(),companyId,companyId,user.id,intent);
 try{
  const res=await db.batch([company,member,op,audit]);
  if(res?.length!==4||res.some(x=>x?.meta?.changes!==1))
   throw new DomainError("company_create_conflict",409);
 }catch{throw new DomainError("company_create_conflict",409);}
 return {created:true,companyId,replayed:false};
}
// Renomeia SOMENTE a empresa autorizada; IDs, vinculos, Drive e registros permanecem.
export async function renameCompany(db,principal,companyId,data){
 requireBatch(db);
 const actor=await requireCompanyRole(db,principal,companyId,"approve");
 strictlyObject(data,new Set(["name","expectedName","intentId"]));
 const intent=identifier(data.intentId);
 const name=cleanName(data.name,3,180,"invalid_company_name");
 const expectedName=cleanName(data.expectedName,1,500,"invalid_company_name");
 const hash=await hashIntent("F1_RENOMEAR_EMPRESA",[companyId,expectedName,name]);
 const prior=await replayOrConflict(db,companyId,intent,hash,"F1_RENOMEAR_EMPRESA");
 if(prior)return {updated:true,replayed:true,companyId,name};
 const old=await db.prepare("SELECT nome FROM empresas WHERE id=? AND ativo=1")
  .bind(companyId).first();
 if(!old)throw new DomainError("company_not_found",404);
 if(old.nome!==expectedName)throw new DomainError("company_rename_conflict",409);
 if(name===expectedName)return {updated:false,replayed:false,companyId,name};
 // A checagem SQL da membership impede uso de permissao revogada entre SELECT e UPDATE.
 // changes() encadeia journal/auditoria SOMENTE se a atualizacao CAS afetou 1 linha.
 const update=db.prepare("UPDATE empresas SET nome=? "+
  "WHERE id=? AND nome=? AND ativo=1 AND EXISTS ("+
  "SELECT 1 FROM usuarios u JOIN usuarios_empresas ue ON ue.usuario_id=u.id "+
  "WHERE u.access_issuer=? AND u.access_subject=? AND u.ativo=1 "+
  "AND ue.empresa_id=? AND ue.ativo=1 AND ue.papel='ADMIN')")
  .bind(name,companyId,expectedName,principal.issuer,principal.subject,companyId);
 const op=db.prepare("INSERT INTO operacoes"+
  "(id,empresa_id,tipo,hash_pedido,ator_id,estado,origem_dado,conferencia) "+
  "SELECT ?,?,'F1_RENOMEAR_EMPRESA',?,?,'CONCLUIDA','NATIVO','VALIDADO' "+
  "WHERE changes()=1")
  .bind(intent,companyId,hash,actor.userId);
 const changes=JSON.stringify({nome:{anterior:expectedName,novo:name}});
 const audit=db.prepare("INSERT INTO eventos_auditoria"+
  "(id,empresa_id,tipo_entidade,entidade_id_texto,acao,ator_id,resumo,"+
  "alteracoes_json,operacao_id,origem_dado,conferencia) "+
  "SELECT ?,?,'EMPRESA',?,'RENOMEAR_EMPRESA',?,"+
  "'Nome da empresa alterado por administrador',?,?,'NATIVO','VALIDADO' "+
  "FROM operacoes WHERE id=? AND empresa_id=? "+
  "AND tipo='F1_RENOMEAR_EMPRESA' AND ator_id=?")
  .bind(crypto.randomUUID(),companyId,companyId,actor.userId,
   changes,intent,intent,companyId,actor.userId);
 let res;
 try{res=await db.batch([update,op,audit]);}
 catch{throw new DomainError("company_rename_conflict",409);}
 if(res?.length!==3||res.some(x=>x?.meta?.changes!==1))
  throw new DomainError("company_rename_conflict",409);
 return {updated:true,replayed:false,companyId,name};
}

export async function updateOwnName(db,principal,data){
 requireBatch(db);
 const user=await registered(db,principal);
 const name=cleanName(data.name,2,140,"invalid_name");
 const home=await db.prepare("SELECT ue.empresa_id FROM usuarios_empresas ue "+
  "JOIN empresas e ON e.id=ue.empresa_id AND e.ativo=1 "+
  "WHERE ue.usuario_id=? AND ue.ativo=1 ORDER BY ue.empresa_id LIMIT 1")
  .bind(user.id).first();
 if(!home)throw new SecurityError("forbidden",403);
 if(user.nome===name)return {updated:true,name};
 const update=db.prepare("UPDATE usuarios SET nome=? "+
  "WHERE id=? AND access_issuer=? AND access_subject=? AND ativo=1")
  .bind(name,user.id,principal.issuer,principal.subject);
 const hash=await hashIntent("F1_PERFIL",[user.id,name]);
 try{await auditBatch(db,home.empresa_id,user.id,"F1_PERFIL",hash,
  "ATUALIZAR_PERFIL","Nome de exibição atualizado pelo próprio usuário",[update]);}
 catch{throw new DomainError("profile_conflict",409);}
 return {updated:true,name};
}
function errorResponse(e){
 if(e instanceof SecurityError||e instanceof DomainError){
  const status=Number.isInteger(e.status)&&e.status>=400&&e.status<=503?e.status:403;
  return json({error:ALLOWED.has(e.code)?e.code:"request_rejected"},status);
 }
 return json({error:"account_unavailable"},503);
}
export function createAccountManagementHandler({fetchKeys}={}){
 return async(request,env)=>{
  const path=new URL(request.url).pathname;
  const method=request.method,renaming=RENAME_COMPANY.exec(path);
  const isEnroll=path===ENROLL,isProfile=path===PROFILE,
   isCreate=path===COMPANIES&&method==="POST";
  if(!isEnroll&&!isProfile&&!isCreate&&!renaming)return null;
  if((isEnroll&&!["GET","POST"].includes(method))||
   (isProfile&&method!=="PATCH")||(renaming&&method!=="PATCH"))
   return json({error:"method_not_allowed"},405);
  try{
   if(a1RuntimeMode(request,env,"F1")!=="prod"||
    env.LICITA_PROD_ACCOUNT_MANAGEMENT_ENABLED!==GATE)
    throw new SecurityError("account_management_not_enabled",503);
   if(method!=="GET")sameOrigin(request,env);
   const principal=await authenticateAccess(request,env,fetchKeys||fetch);
   await assertSessionActive(env.DB,principal);
   if(isEnroll){
    if(method==="GET")return json(await enrollmentStatus(env.DB,env,principal));
    return json(await enroll(env.DB,env,principal,
      await body(request,["name","companyName"])),201);
   }
   if(isCreate)return json(await createOwnedCompany(env.DB,principal,
     await body(request,["companyName","intentId"])),201);
   if(renaming)return json(await renameCompany(env.DB,principal,renaming[1],
     await body(request,["name","expectedName","intentId"])));
   return json(await updateOwnName(env.DB,principal,await body(request,["name"])));
  }catch(e){return errorResponse(e);}
 };
}
