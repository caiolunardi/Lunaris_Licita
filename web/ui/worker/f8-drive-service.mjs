// F8 Drive: OAuth por empresa, criptografia AES-GCM e API Google com acesso MINIMO drive.file.
// Não usa R2, não expõe refresh token, não apaga arquivo ou faz backup do D1.
// Dependências externas injetáveis para testes; URLs fixadas, sem SSRF.
import {DomainError} from "../../src/r7/domain.mjs";
import {a1RuntimeMode} from "./a1-runtime-gate.mjs";
import {a2RuntimeMode} from "./a2-runtime-gate.mjs";

const SCOPE="https://www.googleapis.com/auth/drive.file";
const FILES="https://www.googleapis.com/drive/v3/files/";
const TOKEN="https://oauth2.googleapis.com/token";
const enc=new TextEncoder(),dec=new TextDecoder();
const B64=(b)=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64=(s)=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),x=>x.charCodeAt(0));
const random=(n)=>{const b=new Uint8Array(n);crypto.getRandomValues(b);return B64(b);};
export async function sha256(data){
 const input=typeof data==="string"?enc.encode(data):data;
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",input)))
  .map(x=>x.toString(16).padStart(2,"0")).join("");
}
function credentials(env){
 if(!env?.GOOGLE_DRIVE_CLIENT_ID||!env?.GOOGLE_DRIVE_CLIENT_SECRET||
  !env?.DRIVE_TOKEN_ENCRYPTION_KEY)throw new DomainError("drive_unconfigured",503);
 return {id:env.GOOGLE_DRIVE_CLIENT_ID,secret:env.GOOGLE_DRIVE_CLIENT_SECRET};
}
async function aes(env){
 credentials(env);
 let bytes;
 try{bytes=unb64(env.DRIVE_TOKEN_ENCRYPTION_KEY);}catch{throw new DomainError("drive_crypto_unavailable",503);}
 if(bytes.byteLength!==32)throw new DomainError("drive_crypto_unavailable",503);
 return crypto.subtle.importKey("raw",bytes,"AES-GCM",false,["encrypt","decrypt"]);
}
export async function seal(env,value,context){
 if(typeof value!=="string"||!value)throw new DomainError("drive_secret_invalid",503);
 const iv=new Uint8Array(12);crypto.getRandomValues(iv);
 const data=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(context)},
  await aes(env),enc.encode(value));
 return {ciphertext:B64(data),iv:B64(iv)};
}
export async function unseal(env,ciphertext,iv,context){
 try{const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(iv),
  additionalData:enc.encode(context)},await aes(env),unb64(ciphertext));
  return dec.decode(clear);
 }catch{throw new DomainError("drive_secret_unavailable",503);}
}
export function driveConnectionMode(request,env){
 let u;try{u=new URL(request.url);}catch{return null;}
 if(u.username||u.password||u.hash||u.protocol!=="https:"||
  !env?.DB?.batch||!env?.DB?.prepare||env.APP_ORIGIN!==u.origin||
  !env.GOOGLE_DRIVE_CLIENT_ID||!env.GOOGLE_DRIVE_CLIENT_SECRET||
  !env.DRIVE_TOKEN_ENCRYPTION_KEY)return null;
 const prod=u.origin==="https://licita.lunaris.dev.br" &&
  env.LICITA_DRIVE_CONNECT_ENABLED==="f8_drive_connect_v1" &&
  env.LICITA_DRIVE_HML_ENABLED===undefined &&
  a1RuntimeMode(request,env,"F1")==="prod" &&
  a2RuntimeMode(request,env,"F7")==="prod";
 if(prod)return "prod";
 const hml=u.origin==="https://licita-hml.lunaris.dev.br" &&
  env.LICITA_DRIVE_HML_ENABLED==="f8_drive_hml_only" &&
  env.LICITA_DRIVE_CONNECT_ENABLED===undefined &&
  env.LICITA_PROD_F8_DRIVE_ENABLED===undefined &&
  env.LICITA_PROD_F8_ENABLED===undefined &&
  env.A3_HML_ENABLED===undefined&&env.A3_HML_STAGE===undefined&&
  env.A3_HML_SCOPE===undefined&&env.R2===undefined &&
  a1RuntimeMode(request,env,"F1")==="hml" &&
  a2RuntimeMode(request,env,"F7")==="hml";
 return hml?"hml":null;
}
export function driveSettingsEnabled(request,env){
 return driveConnectionMode(request,env)!==null;
}
export async function getConnection(db,company){
 return db.prepare("SELECT empresa_id,refresh_ciphertext,refresh_iv,drive_user_permission_id,pasta_id,pasta_nome,versao "+
  "FROM f8_drive_conexoes WHERE empresa_id=?").bind(company).first();
}
export function connectionPublic(row){
 return {connected:!!row,folderConfigured:!!row?.pasta_id,
  folderId:row?.pasta_id||null,folderName:row?.pasta_nome||null,
  version:row?.versao||0,provider:"GOOGLE_DRIVE",backupEnabled:false};
}
function redirectUri(env){return env.APP_ORIGIN+"/api/v1/drive/oauth/callback";}
export async function driveAccountIdentity(accessToken,fetcher=fetch){
 let r;
 try{
  r=await fetcher("https://www.googleapis.com/drive/v3/about?fields=user(permissionId)",{
   headers:{authorization:"Bearer "+accessToken},redirect:"manual"
  });
 }catch{throw new DomainError("drive_account_unavailable",503);}
 if(!r.ok)throw new DomainError("drive_account_unavailable",503);
 let about;try{about=await r.json();}catch{throw new DomainError("drive_account_invalid",503);}
 const id=about?.user?.permissionId;
 if(typeof id!=="string"||!/^[A-Za-z0-9_-]{5,128}$/.test(id))
  throw new DomainError("drive_account_invalid",503);
 return id;
}
export async function beginOAuth(db,env,company,user){
 const {id}=credentials(env),state=random(32),verifier=random(32);
 // Apenas estados temporários vencidos há mais de 24 h podem ser excluídos.
 // Nunca limpar dados comerciais nem documentos por causa de OAuth.
 await db.prepare("DELETE FROM f8_drive_oauth_pending WHERE expira_em<?")
  .bind(Math.floor(Date.now()/1000)-86400).run();
 const challenge=B64(await crypto.subtle.digest("SHA-256",enc.encode(verifier)));
 const token=await seal(env,verifier,"drive-pkce:"+company+":"+user);
 const exp=Math.floor(Date.now()/1000)+600;
 await db.prepare("INSERT INTO f8_drive_oauth_pending"+
  "(state_sha256,empresa_id,ator_id,pkce_ciphertext,pkce_iv,expira_em) VALUES(?,?,?,?,?,?)")
  .bind(await sha256(state),company,user,token.ciphertext,token.iv,exp).run();
 const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");
 for(const [k,v] of Object.entries({client_id:id,redirect_uri:redirectUri(env),
  response_type:"code",scope:SCOPE,access_type:"offline",
  include_granted_scopes:"true",prompt:"consent",state,
  code_challenge:challenge,code_challenge_method:"S256"}))url.searchParams.set(k,v);
 return {authorizationUrl:url.toString()};
}
async function tokenPost(env,fields,fetcher=fetch){
 const {id,secret}=credentials(env);
 let r;try{r=await fetcher(TOKEN,{method:"POST",
  headers:{"content-type":"application/x-www-form-urlencoded"},
  body:new URLSearchParams({...fields,client_id:id,client_secret:secret}).toString(),
  redirect:"manual"});}catch{throw new DomainError("drive_token_unavailable",503);}
 if(!r.ok){
  // 27/11: o Google recusa o refresh token quando a autorização expirou ou foi revogada
  // (ex.: app OAuth em modo "Teste" expira tokens em 7 dias). Isso exige reconectar o
  // Drive pela tela de Configurações; não é indisponibilidade temporária.
  let code="";try{code=(await r.json())?.error||"";}catch{/* corpo não JSON */}
  if(code==="invalid_grant")throw new DomainError("drive_reconnect_required",409);
  throw new DomainError("drive_token_rejected",503);
 }
 let data;try{data=await r.json();}catch{throw new DomainError("drive_token_invalid",503);}
 if(!data||typeof data.access_token!=="string"||!data.access_token)
  throw new DomainError("drive_token_invalid",503);
 return data;
}
export async function finishOAuth(db,env,state,code,company,user,fetcher=fetch){
 if(typeof state!=="string"||state.length>200||!state||
  typeof code!=="string"||code.length>4096||!code)
  throw new DomainError("drive_oauth_invalid",400);
 const hash=await sha256(state);
 const row=await db.prepare("SELECT empresa_id,ator_id,pkce_ciphertext,pkce_iv,expira_em,consumido_em "+
  "FROM f8_drive_oauth_pending WHERE state_sha256=?").bind(hash).first();
 if(!row||row.empresa_id!==company||row.ator_id!==user||
  row.consumido_em||row.expira_em<Math.floor(Date.now()/1000))
  throw new DomainError("drive_oauth_state_invalid",403);
 const use=await db.prepare("UPDATE f8_drive_oauth_pending SET consumido_em="+
  "strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE state_sha256=? AND consumido_em IS NULL"+
  " AND expira_em>=?").bind(hash,Math.floor(Date.now()/1000)).run();
 if(use.meta?.changes!==1)throw new DomainError("drive_oauth_state_invalid",403);
 const verifier=await unseal(env,row.pkce_ciphertext,row.pkce_iv,"drive-pkce:"+company+":"+user);
 const data=await tokenPost(env,{grant_type:"authorization_code",code,redirect_uri:redirectUri(env),
  code_verifier:verifier},fetcher);
 if(!data.refresh_token||typeof data.refresh_token!=="string"||
  !String(data.scope||"").split(" ").includes(SCOPE))
  throw new DomainError("drive_refresh_missing",409);
 // Sobrevive à revogação de tokens: reautorização da MESMA conta preserva
 // a pasta e as versões. Outra conta só pode substituí-la antes do 1º documento.
 const permissionId=await driveAccountIdentity(data.access_token,fetcher);
 const existing=await getConnection(db,company);
 const sameAccount=!!existing&&existing.drive_user_permission_id===permissionId;
 if(existing&&!sameAccount){
  const docs=await db.prepare("SELECT 1 AS item FROM documento_localizacoes "+
   "WHERE empresa_id=? AND provedor='DRIVE' LIMIT 1").bind(company).first();
  if(docs)throw new DomainError("drive_account_switch_denied",409);
 }
 const secret=await seal(env,data.refresh_token,"drive-refresh:"+company);
 if(!existing){
  await db.prepare("INSERT INTO f8_drive_conexoes"+
    "(empresa_id,refresh_ciphertext,refresh_iv,drive_user_permission_id,configurado_por)"+
    " VALUES(?,?,?,?,?)")
   .bind(company,secret.ciphertext,secret.iv,permissionId,user).run();
 }else{
  const out=await db.prepare("UPDATE f8_drive_conexoes SET refresh_ciphertext=?,refresh_iv=?,"+
   "drive_user_permission_id=?,pasta_id=CASE WHEN ? THEN pasta_id ELSE NULL END,"+
   "pasta_nome=CASE WHEN ? THEN pasta_nome ELSE NULL END,configurado_por=?,"+
   "versao=versao+1,atualizado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') "+
   "WHERE empresa_id=? AND versao=? AND "+
   "(? OR NOT EXISTS(SELECT 1 FROM documento_localizacoes "+
   "WHERE empresa_id=? AND provedor='DRIVE'))")
   .bind(secret.ciphertext,secret.iv,permissionId,sameAccount?1:0,sameAccount?1:0,
    user,company,existing.versao,sameAccount?1:0,company).run();
  if(out.meta?.changes!==1)throw new DomainError("drive_connection_conflict",409);
 }
 return {connected:true};
}
export async function accessToken(db,env,company,fetcher=fetch){
 const row=await getConnection(db,company);
 if(!row)throw new DomainError("drive_not_connected",503);
 const refresh=await unseal(env,row.refresh_ciphertext,row.refresh_iv,"drive-refresh:"+company);
 const token=await tokenPost(env,{grant_type:"refresh_token",refresh_token:refresh},fetcher);
 return {token:token.access_token,connection:row,expiresIn:Math.min(Number(token.expires_in)||3600,3600)};
}
export async function googleGet(token,id,fields,fetcher=fetch){
 if(typeof id!=="string"||!/^[A-Za-z0-9_-]{5,200}$/.test(id))
  throw new DomainError("drive_id_invalid",400);
 const url=FILES+encodeURIComponent(id)+(fields?"?supportsAllDrives=true&fields="+encodeURIComponent(fields):"?alt=media&supportsAllDrives=true");
 let r;try{r=await fetcher(url,{headers:{authorization:"Bearer "+token},
  redirect:"manual"});}catch{throw new DomainError("drive_unavailable",503);}
 if(!r.ok)throw new DomainError("drive_object_unavailable",r.status===404?404:503);
 return r;
}
export async function chooseFolder(db,env,company,user,folderId,version,fetcher=fetch){
 if(!Number.isInteger(version)||version<1)throw new DomainError("drive_version_invalid",400);
 const {token,connection}=await accessToken(db,env,company,fetcher);
 if(version!==connection.versao)throw new DomainError("drive_connection_conflict",409);
 const r=await googleGet(token,folderId,"id,name,mimeType,trashed,capabilities(canAddChildren)",fetcher);
 const file=await r.json();
 if(file.id!==folderId||file.mimeType!=="application/vnd.google-apps.folder"||
  file.trashed||file.capabilities?.canAddChildren!==true||
  typeof file.name!=="string"||file.name.length>255)
  throw new DomainError("drive_folder_not_writable",409);
 const out=await db.prepare("UPDATE f8_drive_conexoes SET pasta_id=?,pasta_nome=?,"+
  "configurado_por=?,versao=versao+1,atualizado_em=strftime('%Y-%m-%dT%H:%M:%fZ','now') "+
  "WHERE empresa_id=? AND versao=?").bind(folderId,file.name,user,company,version).run();
 if(out.meta?.changes!==1)throw new DomainError("drive_connection_conflict",409);
 return {folderId,folderName:file.name,version:version+1};
}
// Criacao explicita de pasta na raiz do Drive da conta autorizada.
// Nao apaga arquivos, nao movimenta pastas e nao muda o armazenamento sem CAS D1.
export async function createDriveFolder(db,env,company,user,name,version,fetcher=fetch){
 if(typeof name!=="string"||name.length<3||name.length>80||
  name.trim()!==name||name==="."||name===".."||
  /[\/\\\u0000-\u001f\u007f]/.test(name))
  throw new DomainError("drive_folder_name_invalid",400);
 if(!Number.isInteger(version)||version<1)
  throw new DomainError("drive_version_invalid",400);
 const {token,connection}=await accessToken(db,env,company,fetcher);
 if(version!==connection.versao)
  throw new DomainError("drive_connection_conflict",409);
 if(connection.pasta_id)
  throw new DomainError("drive_folder_already_configured",409);
 const url="https://www.googleapis.com/drive/v3/files?fields="+
  encodeURIComponent("id,name,mimeType");
 let response;
 try{
  response=await fetcher(url,{method:"POST",redirect:"manual",
   headers:{authorization:"Bearer "+token,"content-type":"application/json; charset=utf-8"},
   body:JSON.stringify({name,mimeType:"application/vnd.google-apps.folder",
    appProperties:{licita_company:company,licita_purpose:"primary_docs"}})});
 }catch{
  // Google pode ter criado a pasta antes da falha de rede. Nunca repetir em silencio.
  throw new DomainError("drive_folder_creation_uncertain",409);
 }
 if(!response?.ok)throw new DomainError("drive_folder_create_failed",503);
 let created;
 try{created=await response.json();}catch{
  throw new DomainError("drive_folder_creation_uncertain",409);
 }
 if(typeof created?.id!=="string"||!/^[A-Za-z0-9_-]{5,200}$/.test(created.id)||
  created.name!==name||created.mimeType!=="application/vnd.google-apps.folder")
  throw new DomainError("drive_folder_creation_uncertain",409);
 try{
  // Reusa o verificador Google e a atualizacao versionada ja usados no Picker.
  return await chooseFolder(db,env,company,user,created.id,version,fetcher);
 }catch{
  // A pasta criada permanece no Google Drive; operador pode seleciona-la manualmente.
  throw new DomainError("drive_folder_creation_uncertain",409);
 }
}

// IDs generated by Google are reservation tokens, not evidence of existence.
export async function driveGenerateId(token,fetcher=fetch){
 const r=await fetcher("https://www.googleapis.com/drive/v3/files/generateIds?count=1&space=drive&type=files",{method:"GET",redirect:"manual",headers:{authorization:"Bearer "+token}});
 if(!r.ok||r.redirected)throw new DomainError("drive_id_reservation_failed",503);
 const v=await r.json();
 if(!Array.isArray(v.ids)||v.ids.length!==1||typeof v.ids[0]!=="string"||!/^[A-Za-z0-9_-]{5,200}$/.test(v.ids[0]))throw new DomainError("drive_id_reservation_failed",503);
 return v.ids[0];
}
export async function driveUpload(db,env,company,request,name,mime,size,doc,version,digest,fetcher=fetch,destination=null){
 const {token,connection}=await accessToken(db,env,company,fetcher);
 if(!connection.pasta_id)throw new DomainError("drive_folder_required",503);
 let parent=connection.pasta_id;
 if(destination){
  if(destination.root!==connection.pasta_id||destination.connectionVersion!==connection.versao||destination.account!==connection.drive_user_permission_id)throw new DomainError("drive_connection_conflict",409);
  if(destination.fileId&&(!/^[A-Za-z0-9_-]{5,200}$/.test(destination.fileId)||await driveAccountIdentity(token,fetcher)!==destination.account))throw new DomainError("drive_connection_conflict",409);
  const folder=await (await googleGet(token,destination.folderId,"id,mimeType,trashed,parents,capabilities(canAddChildren),appProperties",fetcher)).json();
  if(folder.id!==destination.folderId||folder.mimeType!=="application/vnd.google-apps.folder"||folder.trashed!==false||folder.capabilities?.canAddChildren!==true||!Array.isArray(folder.parents)||folder.parents.length!==1||folder.parents[0]!==connection.pasta_id||folder.appProperties?.licita_company!==company||folder.appProperties?.licita_licitacao!==destination.licitacaoId)throw new DomainError("drive_folder_not_writable",409);
  parent=folder.id;
 }
 const metadata={...(destination?.fileId?{id:destination.fileId}:{}),name,mimeType:mime,parents:[parent],
  appProperties:{licita_company:company,licita_document:doc,licita_version:version}};
 let init;
 try{init=await fetcher("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable"+
  "&supportsAllDrives=true&fields=id,name,size,mimeType,parents",{method:"POST",
  headers:{authorization:"Bearer "+token,"content-type":"application/json; charset=utf-8",
   "x-upload-content-type":mime,"x-upload-content-length":String(size)},
  body:JSON.stringify(metadata),redirect:"manual"});}
 catch{throw new DomainError("drive_upload_uncertain",409);}
 const location=init.headers?.get("location");
 let u;try{u=new URL(location);}catch{}
 if(!init.ok||!u||u.protocol!=="https:"||u.hostname!=="www.googleapis.com"||
  u.origin!=="https://www.googleapis.com"||u.username||u.password||u.hash||u.pathname!=="/upload/drive/v3/files")
  throw new DomainError("drive_upload_uncertain",409);
 let uploaded;
 try{uploaded=await fetcher(u.toString(),{method:"PUT",headers:{
   "content-type":mime,"content-length":String(size)},
   body:request.body,duplex:"half",redirect:"manual"});}
 catch{throw new DomainError("drive_upload_uncertain",409);}
 if(!uploaded.ok)throw new DomainError("drive_upload_uncertain",409);
 let data;try{data=await uploaded.json();}catch{throw new DomainError("drive_upload_uncertain",409);}
 if(!data?.id||typeof data.id!=="string"||
  (data.size!==undefined&&Number(data.size)!==size))
  throw new DomainError("drive_upload_uncertain",409);
 if(destination?.fileId&&data.id!==destination.fileId)throw new DomainError("drive_upload_uncertain",409);
 if(destination&&(!Array.isArray(data.parents)||data.parents.length!==1||data.parents[0]!==parent))throw new DomainError("drive_upload_uncertain",409);
 const bytes=await driveDownload(db,env,company,data.id,size,digest,fetcher,destination?.fileId?{token,connection}:null);
 if(bytes.byteLength!==size)throw new DomainError("drive_integrity_conflict",409);
 return data.id;
}
export async function driveDownload(db,env,company,fileId,size,digest,fetcher=fetch,verifiedSession=null){
 if(!Number.isSafeInteger(size)||size<1||size>8*1024*1024||
  !/^[0-9a-f]{64}$/.test(digest))throw new DomainError("drive_integrity_conflict",409);
 const {token}=verifiedSession||await accessToken(db,env,company,fetcher);
 const r=await googleGet(token,fileId,null,fetcher);
 // Nunca chamar r.arrayBuffer() sem limite: header ou stream remoto pode mentir.
 // Os bytes ficam limitados ao tamanho já validado no D1 (até 8 MiB).
 const declared=r.headers.get("content-length");
 if(declared!==null&&(!/^[0-9]{1,9}$/.test(declared)||Number(declared)!==size))
  throw new DomainError("drive_integrity_conflict",409);
 const reader=r.body?.getReader?.();
 if(!reader)throw new DomainError("drive_integrity_conflict",409);
 const bytes=new Uint8Array(size);
 let count=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   if(!(value instanceof Uint8Array)||value.byteLength>size-count)
    throw new DomainError("drive_integrity_conflict",409);
   bytes.set(value,count);count+=value.byteLength;
  }
 }catch{
  try{await reader.cancel();}catch{/* não ocultar a falha original */}
  throw new DomainError("drive_integrity_conflict",409);
 }finally{reader.releaseLock();}
 if(count!==size||(await sha256(bytes))!==digest)
  throw new DomainError("drive_integrity_conflict",409);
 return bytes;
}
export function driveFileRuntime(request,env){
 const mode=driveConnectionMode(request,env);
 if(!mode||env.F8_RUNTIME_ENABLED!==undefined)return null;
 if(mode==="hml")return "hml_drive";
 if(env.LICITA_PROD_F8_DRIVE_ENABLED==="f8_drive_live" &&
  env.LICITA_PROD_F8_ENABLED===undefined)return "prod_drive";
 return null;
}
