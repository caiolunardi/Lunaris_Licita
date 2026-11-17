// F11: convites com vinculo por empresa; o email nao é prova de acesso.
 // Só o próprio JWT Cloudflare Access pode aceitar um convite para seu email.
import {authenticateAccess,requireCompanyRole,SecurityError} from "../../src/r7/security.mjs";
import {assertSessionActive} from "../../src/r7/iam.mjs";
import {DomainError} from "../../src/r7/domain.mjs";
import {a1RuntimeMode} from "./a1-runtime-gate.mjs";
import {a2RuntimeMode} from "./a2-runtime-gate.mjs";
const COMPANY=/^\/api\/v1\/companies\/([A-Za-z0-9_-]{1,128})\/invitations$/;
const ACCEPT="/api/v1/invitations/accept";
const EXACT_PROD="https://licita.lunaris.dev.br";
const EMAIL=/^[^\s@<>,;:"()\\]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;
const HEX=/^[a-f0-9]{64}$/;
const HEAD={"cache-control":"private, no-store, max-age=0",
 "content-type":"application/json; charset=utf-8",
 "x-content-type-options":"nosniff","referrer-policy":"no-referrer",
 "x-frame-options":"DENY","vary":"cf-access-jwt-assertion"};
const ERRORS=new Set(["access_token_required","invalid_token","session_revoked",
 "invalid_session","forbidden","invitation_invalid","invitation_expired",
 "invitation_used","invitation_email_mismatch","invitation_duplicate_identity",
 "invitation_membership_exists","invitation_limit_reached","invitation_conflict",
 "invitation_disabled","invalid_origin"]);
const answer=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:HEAD});
export function normalizedInviteEmail(value){
 if(typeof value!=="string"||value!==value.trim()||value.length>254)return null;
 const email=value.toLowerCase();
 return EMAIL.test(email)&&!email.includes("..")&&!email.includes("@-")?email:null;
}
export function f11Enabled(request,env){
 let url;try{url=new URL(request.url);}catch{return false;}
 return Boolean(url.origin===EXACT_PROD&&env?.APP_ORIGIN===EXACT_PROD&&
   env?.LICITA_PROD_F11_INVITES_ENABLED==="f11_invites_live"&&
   env?.F11_RUNTIME_ENABLED===undefined&&env?.DB?.batch&&env?.DB?.prepare&&
   a1RuntimeMode(request,env,"F1")==="prod"&&
   a2RuntimeMode(request,env,"F7")==="prod");
}
function origin(request,env){
 if(request.headers.get("origin")!==env.APP_ORIGIN||new URL(request.url).origin!==env.APP_ORIGIN)
  throw new SecurityError("invalid_origin",403);
}
async function input(request){
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get("content-type")||""))
  throw new DomainError("invitation_invalid",415);
 const raw=await request.text();
 if(new TextEncoder().encode(raw).length>1500)throw new DomainError("invitation_invalid",413);
 let data;try{data=JSON.parse(raw);}catch{throw new DomainError("invitation_invalid",400);}
 if(!data||typeof data!=="object"||Array.isArray(data))throw new DomainError("invitation_invalid",400);
 return data;
}
function fields(value,names){
 return Object.keys(value).length===names.length&&names.every(k=>Object.hasOwn(value,k));
}
function token(){
 const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);
 return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
async function digest(v){
 const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));
 return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
}
function validCode(value){return typeof value==="string"&&/^[A-Za-z0-9_-]{43}$/.test(value);}
async function create(db,principal,company,data){
 if(!fields(data,["email","role"])||!["ADMIN","OPERADOR","CONSULTA"].includes(data.role))
  throw new DomainError("invitation_invalid",400);
 const email=normalizedInviteEmail(data.email);
 if(!email)throw new DomainError("invitation_invalid",400);
 const actor=await requireCompanyRole(db,principal,company,"approve");
 const member=await db.prepare("SELECT 1 AS present FROM usuarios u "+
   "JOIN usuarios_empresas ue ON ue.usuario_id=u.id "+
   "WHERE ue.empresa_id=? AND ue.ativo=1 AND u.email_normalizado=? LIMIT 1")
   .bind(company,email).first();
 if(member)throw new DomainError("invitation_membership_exists",409);
 const count=await db.prepare("SELECT COUNT(*) AS total FROM convites_empresa "+
   "WHERE empresa_id=? AND usado_em IS NULL AND expira_epoch>?")
   .bind(company,Math.floor(Date.now()/1000)).first();
 if(Number(count?.total)>19)throw new DomainError("invitation_limit_reached",409);
 const value=token(),hash=await digest(value),expiry=Math.floor(Date.now()/1000)+7*86400;
 const saved=await db.prepare("INSERT INTO convites_empresa "+
  "(token_sha256,empresa_id,email_normalizado,papel,criado_por,expira_epoch) VALUES(?,?,?,?,?,?)")
  .bind(hash,company,email,data.role,actor.userId,expiry).run();
 if(saved.meta?.changes!==1)throw new DomainError("invitation_conflict",409);
 return {created:true,email,role:data.role,expiresAt:expiry,
  inviteCode:value,oneTimeDisplay:true};
}
async function accept(db,principal,data){
 if(!fields(data,["inviteCode"])||!validCode(data.inviteCode))
  throw new DomainError("invitation_invalid",400);
 const email=normalizedInviteEmail(principal.email);
 if(!email)throw new DomainError("invitation_email_mismatch",403);
 const hash=await digest(data.inviteCode);
 const invitation=await db.prepare("SELECT empresa_id,email_normalizado,papel,expira_epoch,usado_em "+
   "FROM convites_empresa WHERE token_sha256=?").bind(hash).first();
 if(!invitation)throw new DomainError("invitation_invalid",404);
 if(invitation.usado_em)throw new DomainError("invitation_used",409);
 if(invitation.expira_epoch<Math.floor(Date.now()/1000))
  throw new DomainError("invitation_expired",409);
 if(invitation.email_normalizado!==email)
  throw new DomainError("invitation_email_mismatch",403);
 const existing=await db.prepare("SELECT id,email_normalizado,ativo FROM usuarios "+
   "WHERE access_issuer=? AND access_subject=? LIMIT 1")
   .bind(principal.issuer,principal.subject).first();
 if(existing&&(existing.ativo!==1||existing.email_normalizado!==email))
  throw new DomainError("invitation_duplicate_identity",409);
 const duplicates=(await db.prepare("SELECT id,access_issuer,access_subject "+
  "FROM usuarios WHERE email_normalizado=? AND ativo=1 LIMIT 2").bind(email).all())?.results||[];
 if(duplicates.some(u=>u.access_issuer!==principal.issuer||u.access_subject!==principal.subject))
  throw new DomainError("invitation_duplicate_identity",409);
 const userId=existing?.id||crypto.randomUUID();
 const membership=await db.prepare("SELECT 1 AS exists FROM usuarios_empresas "+
   "WHERE usuario_id=? AND empresa_id=?").bind(userId,invitation.empresa_id).first();
 // Revogação anterior não é revertida automaticamente com outro convite.
 if(membership)throw new DomainError("invitation_membership_exists",409);
 const now=Math.floor(Date.now()/1000);
 const statements=[];
 if(!existing)statements.push(db.prepare("INSERT INTO usuarios(id,access_issuer,access_subject,"+
  "email_normalizado,nome,ativo) VALUES(?,?,?,?,?,1)")
   .bind(userId,principal.issuer,principal.subject,email,email.split("@")[0]));
 statements.push(db.prepare("UPDATE convites_empresa SET "+
  "usado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now'),aceito_por=? "+
  "WHERE token_sha256=? AND usado_em IS NULL AND email_normalizado=? AND expira_epoch>=?")
  .bind(userId,hash,email,now));
 statements.push(db.prepare("INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) "+
  "SELECT ?,empresa_id,papel,1 FROM convites_empresa "+
  "WHERE token_sha256=? AND usado_em IS NOT NULL AND aceito_por=? "+
  "AND email_normalizado=? AND expira_epoch>=?")
  .bind(userId,hash,userId,email,now));
 const result=await db.batch(statements);
 if(!Array.isArray(result)||result.length!==statements.length||
  result.some(r=>r.meta?.changes!==1))throw new DomainError("invitation_conflict",409);
 return {accepted:true,companyId:invitation.empresa_id,role:invitation.papel};
}
export function createF11InvitationHandler({fetchKeys}={}){
 return async(request,env)=>{
  const url=new URL(request.url),company=COMPANY.exec(url.pathname);
  if(!company&&url.pathname!==ACCEPT)return null;
  if(request.method!=="POST"||url.search)return answer({error:"method_not_allowed"},405);
  try{
   if(!f11Enabled(request,env))throw new DomainError("invitation_disabled",503);
   origin(request,env);
   const principal=await authenticateAccess(request,env,fetchKeys||fetch);
   await assertSessionActive(env.DB,principal);
   const body=await input(request);
   const result=company?await create(env.DB,principal,company[1],body):
    await accept(env.DB,principal,body);
   return answer(result,company?201:200);
  }catch(e){
   if(e instanceof SecurityError||e instanceof DomainError){
    return answer({error:ERRORS.has(e.code)?e.code:"invitation_invalid"},e.status||403);
   }
   return answer({error:"invitation_conflict"},503);
  }
 };
}
