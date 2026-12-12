// R163B. Never authenticate an Access request with extension Bearer.
import {SecurityError,requireCompanyRole} from "../r7/security.mjs";
import {assertSessionActive} from "../r7/iam.mjs";
import {challenge,randomSecret,sha256,SECRET,redirectUri} from "./crypto.mjs";
const deny=()=>new SecurityError("invalid_extension_credential",401);
const ACTIVE=" JOIN usuarios u ON u.id=a.usuario_id AND u.ativo=1 JOIN empresas e ON e.id=a.empresa_id AND e.ativo=1 JOIN usuarios_empresas m ON m.usuario_id=a.usuario_id AND m.empresa_id=a.empresa_id AND m.ativo=1 AND m.versao=a.membership_version AND m.papel=a.papel ";
const NOT_REVOKED=" NOT EXISTS (SELECT 1 FROM r7_sessoes_revogadas s WHERE s.token_sha256=a.session_hash) ";
const now=()=>Math.floor(Date.now()/1000);
import {verifyConsent,grantScopes,limitExtension} from "./consent.mjs";
export async function issueCode(db,principal,input,allowlist,ticket,secret,readOnly=false){
 const consent=await verifyConsent(db,principal,input,ticket,allowlist,secret,readOnly),req=consent.request;
 await assertSessionActive(db,principal);
 const actor=await requireCompanyRole(db,principal,req.companyId,"read");
 await limitExtension(db,"issue",[actor.userId,actor.companyId],12);
 const code=randomSecret(),id=crypto.randomUUID(),hash=await sha256(code),t=now();
 if(!Number.isSafeInteger(principal.expiresAt)||principal.expiresAt<=t)throw deny();
 const result=await db.prepare("INSERT INTO extensao_autorizacoes(id,code_hash,usuario_id,empresa_id,membership_version,papel,scopes_json,consent_hash,redirect_uri,challenge,session_hash,emitido,session_expira,expira) SELECT ?,?,u.id,m.empresa_id,m.versao,m.papel,?,?,?,?,?, ?,?,? FROM usuarios u JOIN usuarios_empresas m ON m.usuario_id=u.id JOIN empresas e ON e.id=m.empresa_id WHERE u.id=? AND u.ativo=1 AND u.access_issuer=? AND u.access_subject=? AND m.empresa_id=? AND m.ativo=1 AND e.ativo=1 AND m.papel=? AND m.versao=? AND NOT EXISTS(SELECT 1 FROM r7_sessoes_revogadas WHERE token_sha256=?) AND ? > ? AND NOT EXISTS(SELECT 1 FROM extensao_autorizacoes WHERE consent_hash=?) RETURNING id")
 .bind(id,hash,JSON.stringify(consent.scopes),consent.consentHash,req.redirectUri,req.challenge,principal.tokenSha256,t,principal.expiresAt,Math.min(t+90,principal.expiresAt),actor.userId,principal.issuer,principal.subject,req.companyId,consent.role,consent.version,principal.tokenSha256,principal.expiresAt,t,consent.consentHash).first();
 if(result?.id!==id)throw deny();
 const url=new URL(req.redirectUri);url.searchParams.set("code",code);url.searchParams.set("state",req.state);
 return {callback:url.toString()};
}
export async function exchangeCode(db,input,allowlist){
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).sort().join(",")!=="code,code_verifier,redirect_uri"||typeof input.code!=="string"||!SECRET.test(input.code))throw deny();
 const redirect=redirectUri(input.redirect_uri,allowlist),proof=await challenge(input.code_verifier),hash=await sha256(input.code);
 const t=now();
 // Unknown/random codes do not create counters or consume a shared quota.
 // Only a real outstanding authorization can allocate a per-code bucket.
 const known=await db.prepare("SELECT id FROM extensao_autorizacoes WHERE code_hash=? AND consumo_id IS NULL AND emitido<=? AND expira>? AND session_expira>?").bind(hash,t,t,t).first();
 if(!known)throw deny();
 // Lifetime quota, not a minute window. Never create rows for unknown codes.
 const bucket=await sha256(JSON.stringify(["exchange-code",known.id]));
 const limited=await db.prepare("INSERT INTO extensao_limites(chave,janela,total) VALUES(?,0,1) ON CONFLICT(chave) DO UPDATE SET total=extensao_limites.total+1 WHERE extensao_limites.janela=0 AND extensao_limites.total<12").bind(bucket).run();
 if(limited.meta.changes!==1)throw new SecurityError("extension_rate_limited",429);
 const token=randomSecret(),tokenHash=await sha256(token),id=crypto.randomUUID();
 const out=await db.batch([
 db.prepare("UPDATE extensao_autorizacoes AS a SET consumo_id=?,consumido=? WHERE code_hash=? AND redirect_uri=? AND challenge=? AND consumo_id IS NULL AND emitido<=? AND expira>? AND session_expira>? AND session_expira>unixepoch() AND expira>unixepoch() AND EXISTS(SELECT 1 FROM extensao_autorizacoes z"+ACTIVE.replaceAll("a.","z.")+" WHERE z.id=a.id) AND"+NOT_REVOKED+" RETURNING consumo_id").bind(id,t,hash,redirect,proof,t,t,t),
 db.prepare("INSERT INTO extensao_credenciais(id,token_hash,autorizacao_id,emitido,expira) SELECT ?,?,id,?,min(?,session_expira) FROM extensao_autorizacoes WHERE consumo_id=? RETURNING id,expira").bind(id,tokenHash,t,t+3600,id)
 ]);
 if(out[0].results?.length!==1||out[0].results[0].consumo_id!==id||out[1].results?.length!==1||out[1].results[0].id!==id)throw deny();
 const row=await db.prepare("SELECT scopes_json FROM extensao_autorizacoes WHERE consumo_id=?").bind(id).first();
 if(!row)throw deny();
 return {access_token:token,token_type:"Bearer",expires_in:out[1].results[0].expira-t,scopes:JSON.parse(row.scopes_json)};
}
export async function authenticateExtension(db,token,scope="extension:identify",allowlist){
 if(typeof token!=="string"||!SECRET.test(token))throw deny();
 const hash=await sha256(token),t=now();
 const row=await db.prepare("SELECT c.id,a.usuario_id,a.empresa_id,a.papel,a.scopes_json,a.redirect_uri,u.access_issuer,u.access_subject FROM extensao_credenciais c JOIN extensao_autorizacoes a ON a.id=c.autorizacao_id"+ACTIVE+" WHERE c.token_hash=? AND c.revogado IS NULL AND c.emitido<=? AND c.expira>? AND a.session_expira>? AND"+NOT_REVOKED).bind(hash,t,t,t).first();
 if(!row||(allowlist&&!allowlist.includes(row.redirect_uri)))throw deny();
 if(!JSON.parse(row.scopes_json).includes(scope)||!grantScopes(row.papel).includes(scope))throw new SecurityError("forbidden",403);
 return Object.freeze({credentialId:row.id,userId:row.usuario_id,companyId:row.empresa_id,role:row.papel,issuer:row.access_issuer,subject:row.access_subject});
}
export async function revokeExtension(db,token){
 if(typeof token!=="string"||!SECRET.test(token))throw deny();
 await db.prepare("UPDATE extensao_credenciais SET revogado=? WHERE token_hash=? AND revogado IS NULL").bind(now(),await sha256(token)).run();
 return {revoked:true};
}
