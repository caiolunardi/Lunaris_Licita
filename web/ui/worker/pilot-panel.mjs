import {prepareConsent,limitExtension,grantScopes} from "../../src/extension/consent.mjs";
import {issueCode,exchangeCode,authenticateExtension,revokeExtension} from "../../src/extension/auth.mjs";
import {sha256,SECRET} from "../../src/extension/crypto.mjs";
import {bad,body,json,html,escape} from "../../src/extension/http.mjs";
import {seal,unseal} from "./f8-drive-service.mjs";

function requireKeys(obj,keys){
 if(!obj||Object.keys(obj).sort().join()!==keys)throw bad();
}
const denied=()=>bad("panel_session",401);
const now=()=>Math.floor(Date.now()/1000);

// Consent is scoped to this destination. A changed Drive binding invalidates the form.
export async function connect(request,query,{db,principal,dest,allow},key){
 const get=request.method==="GET";
 requireKeys(query,get?"challenge,client,state":"client");
 const fields=get?query:await body(request,"application/x-www-form-urlencoded",6144);
 if(!get)requireKeys(fields,"challenge,state,ticket");
 const {state,challenge}=fields;
 const req={companyId:dest.company,method:"S256",redirectUri:allow[0],state,challenge};
 const secret=await sha256(JSON.stringify([key,"panel",dest.fingerprint,dest.version]));
 if(!get){
  const {callback}=await issueCode(db,principal,req,allow,fields.ticket,secret,true);
  return new Response(null,{status:303,headers:{location:callback,"cache-control":"no-store","referrer-policy":"no-referrer"}});
 }
 await limitExtension(db,"panel-connect",[dest.uid],12);
 const {ticket}=await prepareConsent(db,principal,req,allow,secret,true);
 const response=html(`<meta name="viewport" content="width=device-width,initial-scale=1">
 <h1>Conectar ao Lunaris Licita</h1>
 <p>Conta &middot; ${escape(principal.email)}</p>
 <p>Empresa &middot; <strong>${escape(dest.nome)}</strong></p>
 <p>Google Drive &middot; ${escape(dest.folder)}</p>
 <p>Consulte editais nesta sessão. Cada importação e envio de PDFs depende da sua confirmação no painel.</p>
 <form method="post" action="?client=${query.client}">
 <input type="hidden" name="state" value="${state}">
 <input type="hidden" name="challenge" value="${challenge}">
 <input type="hidden" name="ticket" value="${ticket}">
 <button type="submit">Autorizar extensão</button></form>
 <p>Para cancelar, feche esta janela.</p>`);
 // Chrome applies form-action to the final redirect as well.
 // Native form POST must preserve the same-site Origin; never accept Origin: null.
 response.headers.set("referrer-policy","strict-origin");
 const policy=response.headers.get("content-security-policy");
 response.headers.set("content-security-policy",policy.replace("form-action 'self'","form-action 'self' "+allow[0]));
 return response;
}

// Only sealed handles leave the server. Access, pin, membership and revocation
// are checked independently of the extension origin on every request.
export async function panelSession(input,query,{db,principal,dest,allow,env}){
 const aad=JSON.stringify(["panel-v1",principal.tokenSha256,dest.fingerprint,dest.version,allow[0]]);
 const scope=await sha256(JSON.stringify(["queue-v1",dest.fingerprint,dest.version]));
 const profile=until=>({scope,email:principal.email,company:dest.nome,folder:dest.folder,until});
 if(input.action==="exchange"){
  requireKeys(query,"client");
  requireKeys(input,"action,code,verifier");
  if(typeof input.code!=="string"||!SECRET.test(input.code))throw denied();
  const match=await db.prepare("SELECT 1 FROM extensao_autorizacoes WHERE code_hash=? AND usuario_id=? AND empresa_id=? AND session_hash=? AND scopes_json=?")
   .bind(await sha256(input.code),dest.uid,dest.company,principal.tokenSha256,JSON.stringify(grantScopes("CONSULTA"))).first();
  if(!match)throw denied();
  const grant=await exchangeCode(db,{code:input.code,code_verifier:input.verifier,redirect_uri:allow[0]},allow);
  const until=Math.min(principal.expiresAt,now()+grant.expires_in);
  const session=await seal(env,JSON.stringify({token:grant.access_token,until}),aad);
  return json({session,...profile(until)});
 }
 const {session,...data}=input;
 let value;
 try{value=JSON.parse(await unseal(env,session.ciphertext,session.iv,aad));}
 catch{throw denied();}
 async function verify(){
  if(!(value.until>now()))throw denied();
  const actor=await authenticateExtension(db,value.token,"extension:identify",allow);
  if(actor.companyId!==dest.company||actor.userId!==dest.uid)throw denied();
  return actor.credentialId;
 }
 const id=await verify();
 if(["state","disconnect"].includes(data.action)){
  requireKeys(query,"client");
  requireKeys(data,"action");
  return json(data.action==="state"?profile(value.until):await revokeExtension(db,value.token));
 }
 if(data.action==="preview")requireKeys(data,"action");
 return {id,verify,data};
}
