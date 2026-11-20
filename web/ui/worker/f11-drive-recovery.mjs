// F11D: recuperar APENAS arquivo criado pelo proprio app Drive, sem reenviar, mover ou apagar.
// Uma busca sem resultado, com multiplos resultados ou com paginacao continua INCONCLUSIVA.
import {DomainError,identifier} from "../../src/r7/domain.mjs";
import {accessToken,driveDownload} from "./f8-drive-service.mjs";

const GOOGLE_FILES="https://www.googleapis.com/drive/v3/files";
const SHA=/^[a-f0-9]{64}$/;
const DRIVE_ID=/^[A-Za-z0-9_-]{5,200}$/;
export async function findF11DriveCopy(db,env,company,plan,fetcher=fetch){
 for(const value of [company,plan?.documentId,plan?.versionId])
  identifier(value);
 if(!SHA.test(plan?.sha256||"")||!Number.isSafeInteger(plan?.size)||
  plan.size<5||plan.size>8*1024*1024||
  typeof plan.name!=="string"||plan.name.length<1||plan.name.length>255)
  throw new DomainError("f11_recovery_invalid_plan",409);
 const {token,connection}=await accessToken(db,env,company,fetcher);
 const folder=connection.pasta_id;
 if(!DRIVE_ID.test(folder||""))throw new DomainError("f11_recovery_folder_missing",409);
 // O operador NAO fornece id ou link de Drive. Busca pelo arquivo criado pelo
 // proprio aplicativo (escopo OAuth drive.file) na pasta configurada do tenant.
 const q="'"+folder+"' in parents and trashed = false and "+
  "appProperties has { key = 'licita_document' and value = '"+plan.documentId+"' }";
 const params=new URLSearchParams({q,fields:"nextPageToken,files(id,name,mimeType,size,parents,appProperties,trashed)",
  pageSize:"100",spaces:"drive",supportsAllDrives:"true"});
 let response;
 try{response=await fetcher(GOOGLE_FILES+"?"+params,{headers:{
  authorization:"Bearer "+token,accept:"application/json"},redirect:"manual"});}
 catch{throw new DomainError("f11_recovery_drive_unavailable",503);}
 if(!response.ok)throw new DomainError("f11_recovery_drive_unavailable",503);
 let data;try{data=await response.json();}catch{
  throw new DomainError("f11_recovery_drive_unavailable",503);
 }
 if(!Array.isArray(data?.files)||data.nextPageToken)
  throw new DomainError("f11_recovery_drive_ambiguous",409);
 const candidates=data.files.filter(f=>f?.trashed===false&&
  DRIVE_ID.test(f.id||"")&&f.name===plan.name&&
  f.mimeType==="application/pdf"&&Number(f.size)===plan.size&&
  Array.isArray(f.parents)&&f.parents.length===1&&f.parents[0]===folder&&
  f.appProperties?.licita_company===company&&
  f.appProperties?.licita_document===plan.documentId&&
  f.appProperties?.licita_version===plan.versionId);
 if(candidates.length!==1)
  throw new DomainError(candidates.length?"f11_recovery_drive_ambiguous":
   "f11_recovery_copy_missing",409);
 // Independente de list/get metadata: sempre reler o conteudo completo com
 // limite, SHA e tamanho. Nunca considerar apenas o nome/ID como prova.
 await driveDownload(db,env,company,candidates[0].id,plan.size,plan.sha256,fetcher);
 return candidates[0].id;
}
