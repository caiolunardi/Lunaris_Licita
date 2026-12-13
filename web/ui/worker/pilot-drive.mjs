import {bad} from "../../src/extension/http.mjs";
import {getConnection,accessToken,driveAccountIdentity,googleGet} from "./f8-drive-service.mjs";

const verify=ok=>{if(!ok)throw bad("drive_trial_unconfirmed",409);};
const google="https://www.googleapis.com";
const files="/drive/v3/files",upload="/upload/drive/v3/files";
const id=value=>typeof value==="string"&&/^[A-Za-z0-9_-]{5,200}$/.test(value);
export async function connection(db,policy){
 const c=await getConnection(db,policy.company);
 verify(c&&c.pasta_id===policy.root&&c.drive_user_permission_id===policy.account&&c.versao===policy.version);
 return c;
}

// Verify the actual F8 destination before creating a new record with files.
// This read-only check cannot enumerate other folders or change permissions.
export async function assertWritableRoot(db,env,dest,send,authorize){
 try{
  const read=restrictedDrive(db,{...dest,rootCheck:true},send,authorize);
  const {token}=await accessToken(db,env,dest.company,read);
  verify(await driveAccountIdentity(token,read)===dest.account);
  const r=await googleGet(token,dest.root,"id,mimeType,trashed,capabilities(canAddChildren)",read);
  const f=await r.json();
  verify(f.id===dest.root&&f.mimeType==="application/vnd.google-apps.folder"&&
    f.trashed===false&&f.capabilities?.canAddChildren===true);
 }catch{throw bad("drive_root_unavailable",409);}
}

// Per operation. Never permit general Drive browsing, overwrites, deletion,
// arbitrary upload redirects, or traversal to an unrelated file by ID.
export function restrictedDrive(db,policy,send,live){
 const sessions=new Set();
 async function owns(fileId,kind){
  if(!id(fileId))return false;
  const sql=kind==="folder"
   ?"SELECT 1 FROM pncp_document_folders WHERE empresa_id=? AND root_id=? AND account_id=? AND folder_id=?"
   :"SELECT 1 FROM pncp_document_jobs WHERE empresa_id=? AND root_id=? AND account_id=? AND drive_file_id=?";
  return !!await db.prepare(sql).bind(policy.company,policy.root,policy.account,fileId).first();
 }
 return async(raw,opts={})=>{
  const u=new URL(raw),method=opts.method||"GET",path=u.pathname;
  verify(!u.username&&!u.password&&!u.hash&&opts.redirect==="manual");
  const refresh=u.href==="https://oauth2.googleapis.com/token"&&method==="POST";
  const start=path===upload&&method==="POST";
  if(refresh){
   const fields=new URLSearchParams(opts.body);
   verify(fields.get("grant_type")==="refresh_token"&&fields.get("client_id")===policy.client);
  }else{
   verify(u.origin===google);
   if(policy.rootCheck){
    verify(method==="GET"&&(path==="/drive/v3/about"||path===files+"/"+policy.root&&
     u.searchParams.get("fields")==="id,mimeType,trashed,capabilities(canAddChildren)"&&!u.searchParams.has("alt")));
   }else if(method==="GET"){
    if(!["/drive/v3/about",files+"/generateIds"].includes(path)){
     const target=path.slice(files.length+1);
     verify(path.startsWith(files+"/")&&(await owns(target,"file")||await owns(target,"folder")));
    }
   }else if(method==="POST"&&(path===files||start)){
    const meta=JSON.parse(opts.body);
    verify(Array.isArray(meta.parents)&&meta.parents.length===1&&meta.appProperties?.licita_company===policy.company);
    if(start){
     verify(u.searchParams.get("uploadType")==="resumable"&&meta.mimeType==="application/pdf");
     verify(await owns(meta.id,"file")&&await owns(meta.parents[0],"folder"));
     const bound=await db.prepare(`SELECT 1 FROM pncp_document_jobs j JOIN pncp_document_folders f
      ON f.empresa_id=j.empresa_id AND f.licitacao_id=j.licitacao_id AND f.account_id=j.account_id AND f.root_id=j.root_id
      WHERE j.empresa_id=? AND j.drive_file_id=? AND f.folder_id=? AND j.documento_id=? AND j.versao_id=?
      AND j.estado='INCERTA' AND f.estado='VERIFICADA'`).bind(policy.company,meta.id,meta.parents[0],
       meta.appProperties.licita_document,meta.appProperties.licita_version).first();
     verify(bound);
    }else{
     verify(meta.parents[0]===policy.root&&meta.mimeType==="application/vnd.google-apps.folder"&&await owns(meta.id,"folder"));
     if(policy.folderTitle)opts={...opts,body:JSON.stringify({...meta,name:policy.folderTitle})};
    }
   }else verify(method==="PUT"&&sessions.delete(u.href));
  }
  await live();
  await connection(db,policy);
  const r=await send(u.href,{...opts,credentials:"omit",redirect:"manual"});
  verify(!r.redirected&&!(r.status>=300&&r.status<400));
  if(refresh&&r.ok){
   const data=await r.clone().json();
   verify(data.scope==="https://www.googleapis.com/auth/drive.file");
  }
  if(start&&r.ok){
   const location=new URL(r.headers.get("location"));
   verify(location.origin===google&&location.pathname===upload&&!location.username&&!location.password&&
    !location.hash&&location.searchParams.get("upload_id")&&location.searchParams.getAll("upload_id").length===1);
   sessions.add(location.href);
  }
  return r;
 };
}
