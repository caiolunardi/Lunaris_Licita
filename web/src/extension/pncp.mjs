// R163C: leitura somente. Reutiliza identidade R160 e ACL R7.
import {canonicalIdentity,identityKey,createPncpClient,fetchContract,normalizeContract,urlContractFiles,PncpError} from "../pncp/index.mjs";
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
 // Batches of 20 identities keep bind count below D1's 100-variable limit.
 // Read status is based solely on ACL-visible rows; hidden duplicates cannot change it.
 // The write service separately rejects ambiguous references across the whole tenant.
 const entries=[...unique];
 for(let offset=0;offset<entries.length;offset+=20){
  const chunk=entries.slice(offset,offset+20);
  const candidates=chunk.map(([key,id])=>[key,id.numeroControlePncp,id.cnpj+"-1-"+String(id.sequencial).padStart(6,"0")+"/"+id.ano]);
  const values=candidates.map(()=>"(?,?,?)").join(",");
  const rows=await db.prepare("WITH requested(k,raw,canonical) AS (VALUES "+values+"), visible AS (SELECT q.k,l.id AS lid FROM requested q JOIN licitacao_referencias_externas r ON r.referencia_externa IN(q.k,q.raw,q.canonical) JOIN licitacoes l ON l.id=r.licitacao_id AND l.empresa_id=r.empresa_id JOIN usuarios u ON u.id=? AND u.ativo=1 AND u.access_issuer=? AND u.access_subject=? JOIN usuarios_empresas ue ON ue.usuario_id=u.id AND ue.empresa_id=l.empresa_id AND ue.ativo=1 JOIN empresas e ON e.id=l.empresa_id AND e.ativo=1 WHERE r.empresa_id=? AND r.provedor='PNCP' AND ue.papel IN ('ADMIN','OPERADOR','CONSULTA') AND NOT EXISTS(SELECT 1 FROM r7_acl_bloqueios b WHERE b.empresa_id=l.empresa_id AND b.usuario_id=u.id AND b.tipo_entidade='LICITACAO' AND b.entidade_id=l.id AND b.acao IN ('READ','ALL'))) SELECT k,MIN(lid) AS lid FROM visible GROUP BY k HAVING COUNT(DISTINCT lid)=1").bind(...candidates.flat(),actor.userId,actor.issuer,actor.subject,actor.companyId).all();
  const visible=new Map(rows.results.map(r=>[r.k,r.lid]));
  for(const [key,id] of chunk){
   const lid=visible.get(key);
   items.push(lid?{pncpId:id.numeroControlePncp,estado:"VINCULADA",licitacaoId:lid}:{pncpId:id.numeroControlePncp,estado:"NAO_CONFIRMADA"});
  }
 }
 return {items,importacaoDisponivel:false};
}
export async function previewPncp(body,{pncpFetch=fetch,searchFallback=false}={}){
 const id=parsePncpId(exact(body,"pncpId"));
 // Não escrever cache, diário, captura ou dados comerciais nesta porta.
 const client=createPncpClient({fetchFn:pncpFetch,limits:{callBudget:28,maxConcurrency:2,maxBytes:512000}});
 let totalBytes=0, exhausted=false;
 const bounded={getJson:async args=>{
  if(exhausted)throw new PncpError({codigo:"resposta_muito_grande"});
  const response=await client.getJson(args);
  totalBytes+=response.bytes;
  if(totalBytes>2000000){exhausted=true;throw new PncpError({codigo:"resposta_muito_grande"});}
  return response;
 }};
 let result;
 try{result=await fetchContract(bounded,id,{searchFallback});}catch(e){
  if(e instanceof PncpError)throw new SecurityError(e.codigo==="contratacao_nao_encontrada"?"pncp_not_found":"pncp_unavailable",e.codigo==="contratacao_nao_encontrada"?404:503);
  throw e;
 }
 if(exhausted)throw new SecurityError("pncp_response_budget_exceeded",503);
 const official=parseOfficial(result.contratacao?.identidade?.numeroControlePncp);
 if(identityKey(official)!==identityKey(id))throw new SecurityError("pncp_identity_mismatch",503);
 // Não propagar link arbitrário do sistema de origem para o cliente.
 const {linkSistemaOrigem,...contratacao}=result.contratacao;
 const output={contratacao,cobertura:result.cobertura,avisos:result.avisos,fonte:result.fonte,importacaoDisponivel:false};
 if(new TextEncoder().encode(JSON.stringify(output)).byteLength>2000000)throw new SecurityError("pncp_response_budget_exceeded",503);
 return output;
}
/**
 * Só a lista de anexos, com o mesmo envelope da prévia. O envio de cada PDF confere o catálogo sem
 * repetir detalhe e itens: menos chamadas ao PNCP e nenhuma dependência do detalhe recém-publicado.
 */
export async function previewCatalog(body,{pncpFetch=fetch}={}){
 const id=parsePncpId(exact(body,"pncpId"));
 const client=createPncpClient({fetchFn:pncpFetch,limits:{callBudget:4,maxConcurrency:1,maxBytes:512000}});
 let files;
 try{files=await client.getJson(urlContractFiles(id));}
 catch(e){if(e instanceof PncpError)throw new SecurityError("document_catalog_unconfirmed",409);throw e;}
 const pncpId=id.cnpj+"-1-"+String(id.sequencial).padStart(6,"0")+"/"+id.ano;
 const {contratacao,cobertura,fonte,avisos}=await normalizeContract({contratacao:{numeroControlePNCP:pncpId,orgaoEntidade:{cnpj:id.cnpj},
  anoCompra:id.ano,sequencialCompra:id.sequencial},itens:[],arquivos:files.json??[]},
  {endpoints:[files.endpoint],cobertura:{itens:"nao_consultados",arquivos:"completa"}});
 return {contratacao,cobertura,avisos,fonte,importacaoDisponivel:false};
}
function parseOfficial(raw){
 try{return parsePncpId(raw);}catch{throw new SecurityError("pncp_identity_mismatch",503);}
}
