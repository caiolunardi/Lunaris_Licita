// R163C: leitura somente. Reutiliza identidade R160 e ACL R7.
import {canonicalIdentity,identityKey,createPncpClient,fetchContract,PncpError} from "../pncp/index.mjs";
import {requireEntityPermission} from "../r7/iam.mjs";
import {SecurityError} from "../r7/security.mjs";
const invalid=()=>new SecurityError("invalid_pncp_request",400);
function exact(body,key){
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).length!==1||!Object.hasOwn(body,key))throw invalid();
 return body[key];
}
export function parsePncpId(raw){
 // O endpoint aceita apenas identificadores de contratação (tipo 1).
 if(typeof raw!=="string"||!/^\d{14}-1-\d{1,10}\/\d{4}$/.test(raw))throw invalid();
 try{return canonicalIdentity({numeroControlePncp:raw});}catch{throw invalid();}
}
export async function statusPncp(db,actor,body){
 const raw=exact(body,"pncpIds");
 if(!Array.isArray(raw)||raw.length>50)throw invalid();
 const unique=new Map();
 for(const v of raw){
  const id=parsePncpId(v),key=identityKey(id);
  if(!unique.has(key))unique.set(key,id);
 }
 const items=[];
 for(const [key,id] of unique){
  // R162 não está versionada: os dois formatos conhecidos são candidatos,
  // não uma prova de ausência. Nenhuma conclusão de que é seguro cadastrar.
  const canonical=id.cnpj+"-1-"+String(id.sequencial).padStart(6,"0")+"/"+id.ano;
  const rows=await db.prepare("SELECT DISTINCT licitacao_id FROM licitacao_referencias_externas WHERE empresa_id=? AND provedor='PNCP' AND referencia_externa IN (?,?,?) AND licitacao_id IS NOT NULL LIMIT 2").bind(actor.companyId,key,id.numeroControlePncp,canonical).all();
  let visible=null;
  if(rows.results.length===1){
   const candidate=rows.results[0].licitacao_id;
   try{
    const member=await requireEntityPermission(db,actor,actor.companyId,"LICITACAO",candidate,"READ");
    if(member.userId===actor.userId)visible=candidate;
   }catch(e){
    if(!(e instanceof SecurityError)||![403,404].includes(e.status))throw e;
   }
  }
  items.push(visible?{pncpId:id.numeroControlePncp,estado:"VINCULADA",licitacaoId:visible}:{pncpId:id.numeroControlePncp,estado:"NAO_CONFIRMADA"});
 }
 return {items,importacaoDisponivel:false};
}
export async function previewPncp(body,{pncpFetch=fetch}={}){
 const id=parsePncpId(exact(body,"pncpId"));
 // Não escrever cache, diário, captura ou dados comerciais nesta porta.
 const client=createPncpClient({fetchFn:pncpFetch,limits:{callBudget:28,maxConcurrency:2}});
 let result;
 try{result=await fetchContract(client,id);}catch(e){
  if(e instanceof PncpError)throw new SecurityError(e.codigo==="contratacao_nao_encontrada"?"pncp_not_found":"pncp_unavailable",e.codigo==="contratacao_nao_encontrada"?404:503);
  throw e;
 }
 const official=parseOfficial(result.contratacao?.identidade?.numeroControlePncp);
 if(identityKey(official)!==identityKey(id))throw new SecurityError("pncp_identity_mismatch",503);
 // Não propagar link arbitrário do sistema de origem para o cliente.
 const {linkSistemaOrigem,...contratacao}=result.contratacao;
 return {contratacao,cobertura:result.cobertura,avisos:result.avisos,fonte:result.fonte,
  importacaoDisponivel:false};
}
function parseOfficial(raw){
 try{return parsePncpId(raw);}catch{throw new SecurityError("pncp_identity_mismatch",503);}
}
