import {pncpId,identity,fail} from "./protocol.mjs";
export async function documentAction(m,s,me,api){
 if(["documents-pending","documents-abandon"].includes(m.type)){
  const id=pncpId(m.pncpId);
  const actor=identity(await me(s),s.companyId);if(actor.role!=="ADMIN")throw fail("forbidden");
  const v=await api("/api/v1/extension/pncp/"+m.type,{token:s.token,body:{pncpId:id,sequencial:m.sequencial,...(m.type==="documents-abandon"?{jobId:m.jobId,acknowledge:"PRESERVAR_EFEITO_INCERTO"}:{})}});
  if(v?.sequencial!==m.sequencial)throw fail("invalid_response");
  if(m.type==="documents-pending"){
   if(!["PREPARACAO","INCERTA"].includes(v.estado)||typeof v.jobId!=="string"||!/^[0-9a-f-]{36}$/.test(v.jobId))throw fail("invalid_response");
   return {pending:{sequencial:v.sequencial,estado:v.estado,jobId:v.jobId}};
  }
  if(v.estado!=="ABANDONADA_ADMIN")throw fail("invalid_response");
  return {result:{sequencial:v.sequencial,estado:v.estado}};
 }
 if(m.type==="documents-status"){
  const body={pncpId:pncpId(m.pncpId),sequencial:m.sequencial,attemptId:m.attemptId};
  const v=await api("/api/v1/extension/pncp/documents-status",{token:s.token,body});
  if(v?.sequencial!==m.sequencial||v?.attemptId!==m.attemptId||
     !["NAO_LOCALIZADA","PREPARACAO","INCERTA","VERIFICADA","CANCELADA_SEM_ENVIO","ABANDONADA_ADMIN"].includes(v.estado))throw fail("invalid_response");
  return {result:{sequencial:v.sequencial,estado:v.estado}};
 }
 if(["documents-import","documents-reconcile"].includes(m.type)){
  const id=pncpId(m.pncpId);
  const v=await api("/api/v1/extension/pncp/"+m.type,{token:s.token,body:{pncpId:id,sequencial:m.sequencial,...(m.attemptId?{attemptId:m.attemptId}:{})}});
  if(v?.sequencial!==m.sequencial||!["IMPORTADO","JA_IMPORTADO","NOVA_VERSAO","RECUPERADO","SEM_ENVIO_CONFIRMADO"].includes(v.estado))throw fail("invalid_response");
  return {result:{sequencial:v.sequencial,estado:v.estado}};
 }
 throw fail("forbidden");
}
