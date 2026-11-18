// F11 single-operator: Login EXCLUSIVO via Cloudflare Access.
 // O registro em usuarios/usuarios_empresas e um vinculo INTERNO para IAM/FK,
 // nao um cadastro de senha, convite nem segunda autenticacao.
import {SecurityError} from "../../src/r7/security.mjs";
const PROD="https://licita.lunaris.dev.br";
const EMAIL=/^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{3,190}$/;
const ID=/^[a-zA-Z0-9_-]{1,128}$/;
const ACCESS_ISSUER=/^https:\/\/[a-z0-9][a-z0-9-]*\.cloudflareaccess\.com$/;
export function singleOperatorAllowed(env,principal) {
 const email=env?.LICITA_SINGLE_OPERATOR_EMAIL;
 const company=env?.LICITA_SINGLE_OPERATOR_COMPANY_ID;
 return Boolean(env?.APP_ORIGIN===PROD&&
  env?.LICITA_SINGLE_OPERATOR_ACCESS_ENABLED==="single_google_operator_only"&&
  typeof email==="string"&&EMAIL.test(email)&&email===email.toLowerCase()&&
  typeof company==="string"&&ID.test(company)&&
  typeof principal?.issuer==="string"&&ACCESS_ISSUER.test(principal.issuer)&&
  typeof principal?.subject==="string"&&principal.subject.length>0&&
  typeof principal?.email==="string"&&principal.email.toLowerCase()===email&&
  Number.isSafeInteger(principal.expiresAt)&&principal.expiresAt>Math.floor(Date.now()/1000));
}
export async function ensureSingleOperatorAccess(db,principal,env) {
 if(!singleOperatorAllowed(env,principal))return {provisioned:false,reason:"disabled_or_unmatched"};
 if(!db?.prepare||!db?.batch)throw new SecurityError("identity_unavailable",503);
 const email=env.LICITA_SINGLE_OPERATOR_EMAIL;
 const companyId=env.LICITA_SINGLE_OPERATOR_COMPANY_ID;
 // O primeiro acesso normal continua restrito a empresa ATIVA. O modo
 // de recuperacao F11B so admite empresa inativa se o vinculo ja existir;
 // nao permite criar conta ou conceder ADMIN enquanto o D1 esta parcial.
 const activeCompany=await db.prepare(
  "SELECT id FROM empresas WHERE id=? AND ativo=1 LIMIT 1").bind(companyId).first();
 const company=activeCompany?{id:activeCompany.id,ativo:1}:
  (env.LICITA_PROD_F11_BATCHED_ENABLED==="f11_batches_v1"
   ?await db.prepare("SELECT id,ativo FROM empresas WHERE id=? AND ativo=0 LIMIT 1")
     .bind(companyId).first():null);
 if(!company)throw new SecurityError("forbidden",403);
 const user=await db.prepare(
  "SELECT id,ativo,email_normalizado FROM usuarios "+
  "WHERE access_issuer=? AND access_subject=? LIMIT 1")
  .bind(principal.issuer,principal.subject).first();
 if(user&&(user.ativo!==1||user.email_normalizado!==email))
  throw new SecurityError("forbidden",403);
 const other=await db.prepare(
  "SELECT 1 AS duplicate FROM usuarios WHERE email_normalizado=? "+
  "AND (access_issuer<>? OR access_subject<>?) LIMIT 1")
  .bind(email,principal.issuer,principal.subject).first();
 if(other)throw new SecurityError("forbidden",403);
 const userId=user?.id||crypto.randomUUID();
 const membership=user?await db.prepare(
  "SELECT papel,ativo FROM usuarios_empresas WHERE usuario_id=? AND empresa_id=? LIMIT 1")
  .bind(userId,companyId).first():null;
 // Nenhuma auto-promocao e nenhuma reativacao de vinculo revogado.
 if(membership){
  if(membership.ativo!==1)throw new SecurityError("forbidden",403);
  return {provisioned:false,reason:"already_linked",role:membership.papel};
 }
 if(company.ativo!==1)throw new SecurityError("forbidden",403);
 const statements=[];
 if(!user){
  statements.push(db.prepare(
   "INSERT INTO usuarios(id,access_issuer,access_subject,email_normalizado,nome,ativo) "+
   "VALUES (?,?,?,?,?,1)")
   .bind(userId,principal.issuer,principal.subject,email,"Lunaris Licitações"));
 }
 statements.push(db.prepare(
  "INSERT INTO usuarios_empresas(usuario_id,empresa_id,papel,ativo) "+
  "SELECT ?,id,'ADMIN',1 FROM empresas WHERE id=? AND ativo=1")
  .bind(userId,companyId));
 statements.push(db.prepare("INSERT INTO eventos_auditoria"+
  "(id,empresa_id,tipo_entidade,entidade_id_texto,acao,ator_id,resumo,origem_dado,conferencia) "+
  "VALUES(?,?,'USUARIO_EMPRESA',?,'VINCULO_GOOGLE_ACCESS',?,"+
  "'Vínculo de operadora autorizado por Google/Cloudflare Access',"+
  "'NATIVO','VALIDADO')")
  .bind(crypto.randomUUID(),companyId,userId,userId));
 let result;
 try{result=await db.batch(statements);}catch{
  // Em corrida concurrente nao criar outra conta nem conceder permissao fora do banco.
  throw new SecurityError("identity_unavailable",503);
 }
 if(!Array.isArray(result)||result.length!==statements.length||
  result.some(r=>r?.meta?.changes!==1))
  throw new SecurityError("identity_unavailable",503);
 return {provisioned:true,role:"ADMIN"};
}
