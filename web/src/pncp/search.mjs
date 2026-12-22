// R160 — descoberta de contratações (núcleo; a tela do radar é a R161).
//  1. Descoberta textual pelo /api/search/ do portal: NÃO é contrato oficial documentado; fica
//     isolada, atrás de flag (PNCP_TEXT_SEARCH_ENABLED) e com fallback controlado.
//  2. Fallback/listagem oficial: API de Consulta /contratacoes/proposta (contrato estável).
// Limites de referência do Órbita: até 5 termos, 3 páginas por termo, 50 por página; para de
// paginar o termo esgotado; cobertura sempre declarada (completa, parcial, limite, fallback,
// indisponível). Nenhum resultado com cobertura parcial NUNCA é apresentado como inexistência.
import {urlTextSearch,urlOpenProposals,parseControlNumber} from "./endpoints.mjs";
import {PncpError} from "./errors.mjs";
import {orderBySpecificity,splitTerms,relevanceMetrics,compareRelevance} from "./terms.mjs";
export const DISCOVERY_LIMITS=Object.freeze({maxTerms:5,maxPagesPerTerm:3,pageSize:50,strongTarget:20});
const str=v=>typeof v==="string"&&v.trim()?v.trim():null;
const num=v=>typeof v==="number"&&Number.isFinite(v)?v:typeof v==="string"&&/^\d+$/.test(v.trim())?Number(v):null;
export function textSearchEnabled(env){
 return ["true","1","yes"].includes(String(env?.PNCP_TEXT_SEARCH_ENABLED??"").trim().toLowerCase());
}
/** Envelope do /api/search/: itens sem identidade coerente são descartados e contados. */
export function parseTextSearchEnvelope(json){
 if(!json||typeof json!=="object"||Array.isArray(json)||!Array.isArray(json.items))
  throw new PncpError({codigo:"schema_inesperado",mensagemTecnica:"Envelope /api/search/ sem items[]"});
 const total=num(json.total);
 if(total===null||total<0)throw new PncpError({codigo:"schema_inesperado",mensagemTecnica:"Campo total inválido no /api/search/"});
 const items=[];let ignored=0;
 for(const r of json.items){
  if(!r||typeof r!=="object"){ignored++;continue;}
  const controle=str(r.numero_controle_pncp),cnpj=str(r.orgao_cnpj),ano=num(r.ano),seq=num(r.numero_sequencial);
  let id=null;try{id=controle?parseControlNumber(controle):null;}catch{id=null;}
  if(!id||id.cnpj!==cnpj||id.ano!==ano||id.sequencial!==seq){ignored++;continue;}
  items.push({numeroControlePncp:id.numeroControlePncp,cnpj,ano,sequencial:seq,titulo:str(r.title),descricao:str(r.description),
   orgaoNome:str(r.orgao_nome),modalidadeId:num(r.modalidade_licitacao_id),modalidadeNome:str(r.modalidade_licitacao_nome),
   situacaoNome:str(r.situacao_nome),uf:str(r.uf),municipio:str(r.municipio_nome),dataPublicacao:str(r.data_publicacao_pncp),
   fimRecebimentoProvisorio:str(r.data_fim_vigencia),confirmado:false});
 }
 return {items,total,ignored};
}
// A busca devolve instantes sem segundos ou com microssegundos; o detalhe usa AAAA-MM-DDTHH:MM:SS.
const instant=v=>{const m=/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(:\d{2})?/.exec(str(v)||"");return m?m[1]+(m[2]||":00"):null;};
/**
 * Detalhe de UMA contratação a partir do /api/search/. O detalhe da API de Consulta pode responder
 * 404 por dezenas de minutos depois da publicação, enquanto a busca, os itens e os arquivos já a
 * trazem (medido em 22/12/2026). Só aceita o registro cuja identidade é exatamente a pedida.
 */
export function detailFromSearch(json,id){
 if(!json||!Array.isArray(json.items))throw new PncpError({codigo:"schema_inesperado",mensagemTecnica:"Envelope /api/search/ sem items[]"});
 const found=json.items.filter(r=>{
  if(!r||typeof r!=="object"||str(r.orgao_cnpj)!==id.cnpj||num(r.ano)!==id.ano||num(r.numero_sequencial)!==id.sequencial)return false;
  let c;try{c=parseControlNumber(r.numero_controle_pncp);}catch{return false;}
  return c.cnpj===id.cnpj&&c.ano===id.ano&&c.sequencial===id.sequencial&&/^\d{14}-1-/.test(c.numeroControlePncp);
 });
 if(found.length!==1)return null;
 const r=found[0],amparo=Array.isArray(r.amparo_legal_nome)?str(r.amparo_legal_nome[0]):str(r.amparo_legal_nome);
 return {numeroControlePNCP:r.numero_controle_pncp,anoCompra:id.ano,sequencialCompra:id.sequencial,numeroCompra:str(r.numero),
  orgaoEntidade:{cnpj:id.cnpj,razaoSocial:str(r.orgao_nome),poderId:str(r.poder_id),esferaId:str(r.esfera_id)},
  unidadeOrgao:{codigoUnidade:str(r.unidade_codigo),nomeUnidade:str(r.unidade_nome),ufSigla:str(r.uf),municipioNome:str(r.municipio_nome),codigoIbge:str(r.codigo_ibge)},
  modalidadeId:num(r.modalidade_licitacao_id),modalidadeNome:str(r.modalidade_licitacao_nome),modoDisputaNome:str(r.modo_disputa_nome),
  situacaoCompraId:num(r.situacao_id),situacaoCompraNome:str(r.situacao_nome),objetoCompra:str(r.description),
  informacaoComplementar:str(r.informacao_complementar),srp:r.srp===true,amparoLegal:amparo?{nome:amparo}:null,
  dataAberturaProposta:instant(r.data_inicio_vigencia),dataEncerramentoProposta:instant(r.data_fim_vigencia),
  dataPublicacaoPncp:instant(r.data_publicacao_pncp),dataAtualizacao:instant(r.data_atualizacao_pncp),
  valorTotalEstimado:r.valor_total_estimado??null,linkSistemaOrigem:str(r.link_sistema_origem)};
}
/** Listagem oficial /contratacoes/proposta: mesmo formato de candidato, marcado como da API oficial. */
export function parseOpenProposals(json){
 const data=Array.isArray(json?.data)?json.data:null;
 if(!data)throw new PncpError({codigo:"schema_inesperado",mensagemTecnica:"Listagem /proposta sem data[]"});
 const items=[];let ignored=0;
 for(const c of data){
  let id=null;try{id=parseControlNumber(c?.numeroControlePNCP);}catch{id=null;}
  if(!id||id.cnpj!==c?.orgaoEntidade?.cnpj){ignored++;continue;}
  items.push({numeroControlePncp:id.numeroControlePncp,cnpj:id.cnpj,ano:id.ano,sequencial:id.sequencial,
   titulo:null,descricao:str(c.objetoCompra),orgaoNome:str(c.orgaoEntidade?.razaoSocial),modalidadeId:num(c.modalidadeId),
   modalidadeNome:str(c.modalidadeNome),situacaoNome:str(c.situacaoCompraNome),uf:str(c.unidadeOrgao?.ufSigla),
   municipio:str(c.unidadeOrgao?.municipioNome),dataPublicacao:str(c.dataPublicacaoPncp),
   fimRecebimentoProvisorio:str(c.dataEncerramentoProposta),confirmado:true});
 }
 return {items,ignored,totalRegistros:num(json.totalRegistros),totalPaginas:num(json.totalPaginas)};
}
const candidateText=c=>[c.titulo,c.descricao].filter(Boolean).join("\n");
/**
 * Descoberta textual adaptativa. Retorna candidatos ordenados (ainda NÃO confirmados na API
 * oficial) e a cobertura exata do que foi consultado.
 */
export async function discoverByText(client,{terms,modalidades=null,ufs=null,status="recebendo_proposta",
 limits={},ttlMs=10*60_000}={}){
 const L={...DISCOVERY_LIMITS,...limits};
 const {specific,generic}=splitTerms(terms||[]);
 const chosen=orderBySpecificity(specific,L.maxTerms);
 const cov={fonte:"portal.search",termosConsultados:chosen,termosGenericosIgnorados:generic,termosFalhados:[],
  paginasPorTermo:{},errosPorTermo:{},motivoParada:null,candidatosIgnorados:0,estado:null};
 if(!chosen.length){cov.estado="sem_termos_especificos";cov.motivoParada="sem_termos";return {candidatos:[],cobertura:cov};}
 const map=new Map(),open=new Set(chosen),ok=new Set();
 for(let page=1;page<=L.maxPagesPerTerm&&open.size;page++){
  const batch=await Promise.all([...open].map(async term=>{
   try{const r=await client.getJson({...urlTextSearch({q:term,status,pagina:page,tamPagina:L.pageSize,modalidades,ufs}),search:true,ttlMs});
    return {term,ok:true,...parseTextSearchEnvelope(r.json)};}
   catch(e){return {term,ok:false,error:e};}
  }));
  for(const b of batch){
   if(!b.ok){cov.termosFalhados.push(b.term);cov.errosPorTermo[b.term]={codigo:b.error?.codigo||"fonte_indisponivel",httpStatus:b.error?.httpStatus??null};open.delete(b.term);continue;}
   ok.add(b.term);cov.paginasPorTermo[b.term]=page;cov.candidatosIgnorados+=b.ignored;
   b.items.forEach((it,idx)=>{const prev=map.get(it.numeroControlePncp);
    if(!prev||page<prev.pagina||(page===prev.pagina&&idx<prev.posicao))map.set(it.numeroControlePncp,{it,pagina:page,posicao:idx});});
   if(b.items.length===0||b.total<=page*L.pageSize)open.delete(b.term);
  }
  const strong=[...map.values()].filter(e=>relevanceMetrics(candidateText(e.it),chosen).temMatch).length;
  if(strong>=L.strongTarget){cov.motivoParada="candidatos_fortes_suficientes";break;}
 }
 if(!cov.motivoParada)cov.motivoParada=open.size?"limite_paginas":"fonte_esgotada";
 const ranked=[...map.values()].map(e=>({c:e.it,m:relevanceMetrics(candidateText(e.it),chosen,
  {pagina:e.pagina,posicao:e.posicao,controle:e.it.numeroControlePncp})})).sort((a,b)=>compareRelevance(a.m,b.m));
 cov.estado=!ok.size?"fonte_indisponivel":cov.termosFalhados.length?"parcial":
  cov.motivoParada==="fonte_esgotada"?"completa_no_recorte":"limite_atingido";
 return {candidatos:ranked.map(x=>({...x.c,relevancia:x.m})),cobertura:cov};
}
/** Listagem oficial de contratações com proposta aberta até dataFinal (paginada, com teto). */
export async function listOpenProposals(client,{dataFinal,codigoModalidadeContratacao=null,uf=null,maxPages=3,ttlMs=10*60_000}){
 const items=[],cov={fonte:"consulta.contratacoes.proposta",paginas:0,totalPaginas:null,estado:null,candidatosIgnorados:0};
 for(let p=1;p<=maxPages;p++){
  let r;
  try{r=await client.getJson({...urlOpenProposals({dataFinal,codigoModalidadeContratacao,uf,pagina:p,tamanhoPagina:50}),ttlMs});}
  catch(e){cov.estado=p===1?"fonte_indisponivel":"parcial";cov.erro=e?.codigo||"fonte_indisponivel";return {candidatos:items,cobertura:cov};}
  if(r.json===null){cov.paginas=p;cov.totalPaginas=p-1;break;} // 204 = sem registros
  const page=parseOpenProposals(r.json);
  items.push(...page.items);cov.paginas=p;cov.totalPaginas=page.totalPaginas;cov.candidatosIgnorados+=page.ignored;
  if(!page.totalPaginas||p>=page.totalPaginas)break;
 }
 cov.estado=cov.totalPaginas!==null&&cov.paginas>=cov.totalPaginas?"completa_no_recorte":"limite_atingido";
 return {candidatos:items,cobertura:cov};
}
/**
 * Descoberta com fallback: textual (se habilitada e houver termo específico) e, se ela estiver
 * desligada, sem termos úteis ou indisponível, a listagem oficial. A cobertura informa qual valeu.
 */
export async function discover(client,env,{terms=[],modalidades=[],uf=null,dataFinal}){
 if(textSearchEnabled(env)){
  const t=await discoverByText(client,{terms,modalidades:modalidades.length?modalidades.join(","):null,ufs:uf});
  if(t.cobertura.estado!=="fonte_indisponivel"&&t.cobertura.estado!=="sem_termos_especificos")return t;
  const f=await listOpenProposals(client,{dataFinal,codigoModalidadeContratacao:modalidades.length===1?modalidades[0]:null,uf});
  return {candidatos:f.candidatos,cobertura:{...f.cobertura,fallbackDe:t.cobertura}};
 }
 const f=await listOpenProposals(client,{dataFinal,codigoModalidadeContratacao:modalidades.length===1?modalidades[0]:null,uf});
 return {candidatos:f.candidatos,cobertura:{...f.cobertura,buscaTextual:"desativada"}};
}
