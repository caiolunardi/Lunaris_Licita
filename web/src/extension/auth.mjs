// R163B local candidate. Never authenticate an Access request with extension Bearer.
import {SecurityError,requireCompanyRole} from "../r7/security.mjs";
import {assertSessionActive} from "../r7/iam.mjs";
import {authorizationRequest,challenge,randomSecret,sha256,SECRET,redirectUri} from "./crypto.mjs";
const deny=()=>new SecurityError("invalid_extension_credential",401);
const ACTIVE=" JOIN usuarios u ON u.id=a.usuario_id AND u.ativo=1 JOIN empresas e ON e.id=a.empresa_id AND e.ativo=1 JOIN usuarios_empresas m ON m.usuario_id=a.usuario_id AND m.empresa_id=a.empresa_id AND m.ativo=1 AND m.versao=a.membership_version AND m.papel=a.papel ";
const NOT_REVOKED=" NOT EXISTS (SELECT 1 FROM r7_sessoes_revogadas s WHERE s.token_sha256=a.session_hash) ";
const now=()=>Math.floor(Date.now()/1000);
const scopes=role=>role==="CONSULTA"?["extension:identify","pncp:status","pncp:preview"]:["extension:identify","pncp:status","pncp:preview","pncp:import"];
export async function issueCode(db,principal,input,allowlist){
 const req=authorizationRequest(input,allowlist);
 await assertSessionActive(db,principal);
 const actor=await requireCompanyRole(db,principal,req.companyId,"read");
 const code=randomSecret(),id=crypto.randomUUID(),hash=await sha256(code),t=now();
 const result=await db.prepare("INSERT INTO extensao_autorizacoes(id,code_hash,usuario_id,empresa_id,membership_version,papel,redirect_uri,challenge,session_hash,emitido,expira) SELECT ?,?,u.id,m.empresa_id,m.versao,m.papel,?,?,?, ?,? FROM usuarios u JOIN usuarios_empresas m ON m.usuario_id=u.id JOIN empresas e ON e.id=m.empresa_id WHERE u.id=? AND u.ativo=1 AND u.access_issuer=? AND u.access_subject=? AND m.empresa_id=? AND m.ativo=1 AND e.ativo=1 AND m.papel=? AND NOT EXISTS(SELECT 1 FROM r7_sessoes_revogadas WHERE token_sha256=?) AND ? > ?")
 .bind(id,hash,req.redirectUri,req.challenge,principal.tokenSha256,t,t+90,actor.userId,principal.issuer,principal.subject,req.companyId,actor.role,principal.tokenSha256,principal.expiresAt,t).run();
 if(result.meta.changes!==1)throw deny();
 const url=new URL(req.redirectUri);url.searchParams.set("code",code);url.searchParams.set("state",req.state);
 return {callback:url.toString()};
}
export async function exchangeCode(db,input,allowlist){
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).sort().join(",")!=="code,code_verifier,redirect_uri"||typeof input.code!=="string"||!SECRET.test(input.code))throw deny();
 const redirect=redirectUri(input.redirect_uri,allowlist),proof=await challenge(input.code_verifier),hash=await sha256(input.code);
 const token=randomSecret(),tokenHash=await sha256(token),id=crypto.randomUUID(),t=now();
 const out=await db.batch([
 db.prepare("UPDATE extensao_autorizacoes AS a SET consumo_id=?,consumido=? WHERE code_hash=? AND redirect_uri=? AND challenge=? AND consumo_id IS NULL AND emitido<=? AND expira>? AND EXISTS(SELECT 1 FROM extensao_autorizacoes z"+ACTIVE.replaceAll("a.","z.")+" WHERE z.id=a.id) AND"+NOT_REVOKED).bind(id,t,hash,redirect,proof,t,t),
 db.prepare("INSERT INTO extensao_credenciais(id,token_hash,autorizacao_id,emitido,expira) SELECT ?,?,id,?,? FROM extensao_autorizacoes WHERE consumo_id=?").bind(id,tokenHash,t,t+28800,id)
 ]);
 if(out[0].meta.changes!==1||out[1].meta.changes!==1)throw deny();
 const row=await db.prepare("SELECT papel FROM extensao_autorizacoes WHERE consumo_id=?").bind(id).first();
 if(!row)throw deny();
 return {access_token:token,token_type:"Bearer",expires_in:28800,scopes:scopes(row.papel)};
}
export async function authenticateExtension(db,token,scope="extension:identify"){
 if(typeof token!=="string"||!SECRET.test(token))throw deny();
 const hash=await sha256(token),t=now();
 const row=await db.prepare("SELECT c.id,a.usuario_id,a.empresa_id,a.papel,u.access_issuer,u.access_subject FROM extensao_credenciais c JOIN extensao_autorizacoes a ON a.id=c.autorizacao_id"+ACTIVE+" WHERE c.token_hash=? AND c.revogado IS NULL AND c.emitido<=? AND c.expira>? AND"+NOT_REVOKED).bind(hash,t,t).first();
 if(!row)throw deny();
 if(!scopes(row.papel).includes(scope))throw new SecurityError("forbidden",403);
 return Object.freeze({credentialId:row.id,userId:row.usuario_id,companyId:row.empresa_id,role:row.papel,issuer:row.access_issuer,subject:row.access_subject});
}
export async function revokeExtension(db,token){
 if(typeof token!=="string"||!SECRET.test(token))throw deny();
 await db.prepare("UPDATE extensao_credenciais SET revogado=? WHERE token_hash=? AND revogado IS NULL").bind(now(),await sha256(token)).run();
 return {revoked:true};
}
