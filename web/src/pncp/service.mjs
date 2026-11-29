// R160 — consulta oficial de UMA contratação: detalhe → itens (paginados) → arquivos → envelope
// normalizado com cobertura explícita. Sequência deliberada (reduz 429). O detalhe é obrigatório;
// falha em itens ou arquivos vira cobertura parcial declarada, nunca lista vazia silenciosa.
// Também confirma um candidato da descoberta textual pela fonte oficial.
import {canonicalIdentity,urlContractDetail,urlContractItems,urlContractItemCount,urlContractFiles} from "./endpoints.mjs";
import {PncpError} from "./errors.mjs";
import {normalizeContract,listFrom} from "./normalize.mjs";
export const CONTRACT_LIMITS=Object.freeze({itemPageSize:50,maxItemPages:20,ttlMs:15*60_000});
export async function fetchContract(client,identity,{limits={},consultadoEm,includeFiles=true,checkCount=true}={}){
 const L={...CONTRACT_LIMITS,...limits};
 const id=canonicalIdentity(identity);
 const endpoints=[],raw={};
 const d=await client.getJson({...urlContractDetail(id),ttlMs:L.ttlMs});
 endpoints.push(d.endpoint);raw.contratacao=d.rawText;
 const det=d.json;
 if(!det||typeof det!=="object"||Array.isArray(det))
  throw new PncpError({codigo:"schema_inesperado",mensagemTecnica:"Detalhe da contratação não é objeto"});
 if(det.orgaoEntidade?.cnpj!==id.cnpj||det.anoCompra!==id.ano||det.sequencialCompra!==id.sequencial)
  throw new PncpError({codigo:"identidade_externa_ausente",mensagemTecnica:"Detalhe retornado não corresponde à identidade consultada"});
 const cobertura={itens:"completa",arquivos:"completa",paginasItens:0};
 const items=[],itemTexts=[];
 for(let p=1;p<=L.maxItemPages;p++){
  let r;
  try{r=await client.getJson({...urlContractItems(id,p,L.itemPageSize),ttlMs:L.ttlMs});}
  catch(e){cobertura.itens=p===1?"falhou":"parcial";cobertura.erroItens=e?.codigo||"fonte_indisponivel";break;}
  if(p===1)endpoints.push(r.endpoint);
  const page=listFrom(r.json);cobertura.paginasItens=p;items.push(...page);itemTexts.push(r.rawText);
  if(page.length<L.itemPageSize)break;
  if(p===L.maxItemPages)cobertura.itens="limite_atingido";
 }
 // Conferência de completude: a fonte informa a quantidade total de itens (R160, verificado ao vivo).
 if(checkCount&&cobertura.itens==="completa"){
  try{const q=await client.getJson({...urlContractItemCount(id),ttlMs:L.ttlMs});
   if(Number.isInteger(q.json)){cobertura.quantidadeItensFonte=q.json;if(q.json!==items.length)cobertura.itens="divergente_da_contagem";}}
  catch{cobertura.quantidadeItensFonte=null;}
 }
 let files=null;
 if(!includeFiles)cobertura.arquivos="nao_consultados";
 else try{const f=await client.getJson({...urlContractFiles(id),ttlMs:L.ttlMs});endpoints.push(f.endpoint);files=f.json??[];raw.arquivos=f.rawText;}
 catch(e){cobertura.arquivos="falhou";cobertura.erroArquivos=e?.codigo||"fonte_indisponivel";}
 raw.itens=itemTexts.join("\n");
 return normalizeContract({contratacao:det,itens:items,arquivos:files,rawTexts:raw},
  {consultadoEm:consultadoEm||new Date().toISOString(),endpoints,cobertura});
}
/** Confirma na API oficial um candidato vindo da descoberta textual (identidade idêntica). */
export async function confirmCandidate(client,candidate,opts){
 const env=await fetchContract(client,{numeroControlePncp:candidate.numeroControlePncp},opts);
 if(env.contratacao.identidade.numeroControlePncp&&env.contratacao.identidade.numeroControlePncp!==candidate.numeroControlePncp)
  throw new PncpError({codigo:"identidade_externa_ausente",mensagemTecnica:"Identidade confirmada diverge do candidato"});
 return env;
}

/** Só os itens (todas as páginas), para o radar avaliar termos nos itens de um candidato. */
export async function fetchItems(client,identity,{limits={}}={}){
 const L={...CONTRACT_LIMITS,...limits};const id=canonicalIdentity(identity);
 const items=[];let cobertura="completa";
 for(let p=1;p<=L.maxItemPages;p++){
  let r;try{r=await client.getJson({...urlContractItems(id,p,L.itemPageSize),ttlMs:L.ttlMs});}
  catch(e){cobertura=p===1?"falhou":"parcial";break;}
  const page=listFrom(r.json);items.push(...page);
  if(page.length<L.itemPageSize)break;
  if(p===L.maxItemPages)cobertura="limite_atingido";
 }
 return {itens:items.map((it,i)=>({numeroItem:it.numeroItem!=null?String(it.numeroItem):String(i+1),
  descricao:typeof it.descricao==="string"?it.descricao.trim():null})),cobertura};
}
