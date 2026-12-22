// R160 — URLs oficiais do PNCP (adaptado do Lunaris Órbita). Host e caminhos fixos, montados
// só a partir de identidade validada (CNPJ, ano, sequencial ou numeroControlePNCP); nunca a
// partir de URL recebida de usuário ou extensão.
import {PncpError} from "./errors.mjs";
export const PNCP_HOST="pncp.gov.br";
export const PNCP_ORIGIN="https://pncp.gov.br";
export const PNCP_SEARCH_PATH="/api/search/";
// Prefixos de caminho permitidos (allowlist): API de Consulta, API PNCP e busca textual.
const ALLOWED_PREFIXES=["/api/consulta/v1/","/api/pncp/v1/","/pncp-api/v1/"];
const RE_CONTROLE=/^(\d{14})-(\d{1,2})-(\d{1,10})\/(\d{4})$/;
const bad=(codigo,msg,campo)=>new PncpError({codigo,mensagemTecnica:msg,caminhoFonte:campo||null});
export function validCnpj(v){
 const d=String(v??"").replace(/\D/g,"");
 if(!/^\d{14}$/.test(d))throw bad("payload_invalido","CNPJ inválido (14 dígitos)","cnpj");
 return d;
}
export function validYear(v){
 if(!Number.isInteger(v)||v<2000||v>2100)throw bad("payload_invalido","Ano de compra inválido","ano");
 return v;
}
export function validSequential(v){
 if(!Number.isInteger(v)||v<1||v>99_999_999)throw bad("payload_invalido","Sequencial de compra inválido","sequencial");
 return v;
}
export function validPage(v){
 if(!Number.isInteger(v)||v<1||v>10_000)throw bad("paginacao_inconsistente","Página inválida","pagina");
 return v;
}
/** A API de Consulta exige tamanhoPagina >= 10; o núcleo limita a 50. */
export function validPageSize(v){
 if(!Number.isInteger(v)||v<10||v>50)throw bad("paginacao_inconsistente","tamanhoPagina deve estar entre 10 e 50","tamanhoPagina");
 return v;
}
export function validYyyymmdd(v,campo){
 const d=String(v??"").trim();
 if(!/^\d{8}$/.test(d))throw bad("payload_invalido",campo+" deve estar em AAAAMMDD",campo);
 return d;
}
/** numeroControlePNCP: {cnpj}-{tipo}-{sequencial}/{ano}. */
export function parseControlNumber(raw){
 const s=String(raw??"").trim(),m=RE_CONTROLE.exec(s);
 if(!m)throw bad("identidade_externa_ausente","numeroControlePNCP inválido (esperado CNPJ-tipo-seq/ano)","numeroControlePNCP");
 const id={cnpj:m[1],sequencial:Number(m[3]),ano:Number(m[4]),numeroControlePncp:s};
 validYear(id.ano);validSequential(id.sequencial);
 return id;
}
/** Identidade canônica a partir de numeroControlePNCP ou da trinca CNPJ/ano/sequencial. */
export function canonicalIdentity(input){
 if(input&&typeof input.numeroControlePncp==="string"&&!input.cnpj)return parseControlNumber(input.numeroControlePncp);
 const id={cnpj:validCnpj(input?.cnpj),ano:validYear(input?.ano),sequencial:validSequential(input?.sequencial)};
 if(input?.numeroControlePncp!=null){
  const p=parseControlNumber(input.numeroControlePncp);
  if(p.cnpj!==id.cnpj||p.ano!==id.ano||p.sequencial!==id.sequencial)
   throw bad("identidade_externa_ausente","numeroControlePNCP diverge de CNPJ/ano/sequencial","numeroControlePNCP");
  id.numeroControlePncp=p.numeroControlePncp;
 }
 return id;
}
/** Chave estável da contratação para deduplicação e cache (independe do formato de entrada). */
export const identityKey=id=>"pncp:"+id.cnpj+":"+id.ano+":"+id.sequencial;
/** Rejeita entrada que seja URL (a extensão nunca escolhe o endereço consultado). */
export function rejectArbitraryUrl(v){
 if(typeof v==="string"&&(/^\s*[a-z][a-z0-9+.-]*:/i.test(v)||v.includes("://")))
  throw bad("ssrf_bloqueado","URL arbitrária rejeitada; use a identidade oficial","url");
}
/** Garante HTTPS, host oficial, sem credenciais/porta e caminho na allowlist. */
export function assertOfficialUrl(url,{search=false}={}){
 let u;try{u=new URL(url);}catch{throw bad("ssrf_bloqueado","URL inválida","url");}
 if(u.protocol!=="https:")throw bad("ssrf_bloqueado","Somente https","url");
 if(u.hostname!==PNCP_HOST||u.port)throw bad("ssrf_bloqueado","Host não oficial","url");
 if(u.username||u.password)throw bad("ssrf_bloqueado","Credenciais em URL","url");
 if(u.pathname.includes("..")||u.pathname.includes("//")||u.pathname.includes("\\"))
  throw bad("ssrf_bloqueado","Caminho inválido","url");
 const ok=search?(u.pathname===PNCP_SEARCH_PATH||u.pathname==="/api/search"):
  ALLOWED_PREFIXES.some(p=>u.pathname.startsWith(p));
 if(!ok)throw bad("ssrf_bloqueado","Caminho fora da allowlist","url");
 return u;
}
const build=(path)=>{const url=PNCP_ORIGIN+path;assertOfficialUrl(url);return url;};
const seg=id=>{const c=validCnpj(id.cnpj),a=validYear(id.ano),s=validSequential(id.sequencial);return c+"/compras/"+a+"/"+s;};
export function urlContractDetail(id){
 return {url:build("/api/consulta/v1/orgaos/"+seg(id)),endpoint:"consulta.orgaos.compras.detalhe"};
}
export function urlContractItems(id,pagina=1,tamanhoPagina=50){
 const q=new URLSearchParams({pagina:String(validPage(pagina)),tamanhoPagina:String(validPageSize(tamanhoPagina))});
 return {url:build("/api/pncp/v1/orgaos/"+seg(id)+"/itens?"+q),endpoint:"pncp.orgaos.compras.itens"};
}
export function urlContractItemCount(id){
 return {url:build("/api/pncp/v1/orgaos/"+seg(id)+"/itens/quantidade"),endpoint:"pncp.orgaos.compras.itens.quantidade"};
}
export function urlContractFiles(id){
 return {url:build("/api/pncp/v1/orgaos/"+seg(id)+"/arquivos"),endpoint:"pncp.orgaos.compras.arquivos"};
}
/** Contratações com recebimento de propostas aberto até dataFinal (API de Consulta, contrato estável). */
export function urlOpenProposals({dataFinal,codigoModalidadeContratacao=null,uf=null,pagina=1,tamanhoPagina=50}){
 const q=new URLSearchParams();q.set("dataFinal",validYyyymmdd(dataFinal,"dataFinal"));
 if(codigoModalidadeContratacao!=null){
  if(!Number.isInteger(codigoModalidadeContratacao)||codigoModalidadeContratacao<1)
   throw bad("payload_invalido","codigoModalidadeContratacao inválido","codigoModalidadeContratacao");
  q.set("codigoModalidadeContratacao",String(codigoModalidadeContratacao));
 }
 if(uf!=null){if(!/^[A-Z]{2}$/.test(uf))throw bad("payload_invalido","UF inválida","uf");q.set("uf",uf);}
 q.set("pagina",String(validPage(pagina)));q.set("tamanhoPagina",String(validPageSize(tamanhoPagina)));
 return {url:build("/api/consulta/v1/contratacoes/proposta?"+q),endpoint:"consulta.contratacoes.proposta"};
}
/** Descoberta textual do portal (/api/search/): não documentada no OpenAPI; isolada e com flag. */
export function urlTextSearch({q,status="recebendo_proposta",pagina=1,tamPagina=50,modalidades=null,ufs=null}){
 const term=String(q??"").replace(/\s+/g," ").trim();
 if(!term||term.length>120)throw bad("payload_invalido","Termo de busca vazio ou longo demais","q");
 rejectArbitraryUrl(term);
 const p=new URLSearchParams();
 p.set("q",term);p.set("tipos_documento","edital");
 p.set("pagina",String(validPage(pagina)));p.set("tam_pagina",String(Math.min(50,Math.max(1,tamPagina|0))));
 p.set("ordenacao","-data");
 if(status){if(!["recebendo_proposta","encerradas"].includes(status))throw bad("payload_invalido","status inválido","status");p.set("status",status);}
 if(modalidades!=null){if(!/^\d{1,3}(,\d{1,3}){0,19}$/.test(modalidades))throw bad("payload_invalido","modalidades inválidas","modalidades");p.set("modalidades",modalidades);}
 if(ufs!=null){if(!/^[A-Z]{2}(,[A-Z]{2}){0,26}$/.test(ufs))throw bad("payload_invalido","UFs inválidas","ufs");p.set("ufs",ufs);}
 const url=PNCP_ORIGIN+PNCP_SEARCH_PATH+"?"+p;assertOfficialUrl(url,{search:true});
 return {url,endpoint:"portal.search"};
}
/** Busca do portal por UMA contratação já identificada (segunda fonte do detalhe). */
export function urlContractSearch(id){
 const c=canonicalIdentity(id);
 return urlTextSearch({q:c.cnpj+"-1-"+String(c.sequencial).padStart(6,"0")+"/"+c.ano,status:null,tamPagina:10});
}
// Pregão, dispensa, concorrência, inexigibilidade e credenciamento, da mais comum à menos comum.
export const RECENT_MODALITIES=Object.freeze([6,8,4,9,12]);
/** Publicações recentes de um órgão (API de Consulta; a modalidade e o CNPJ são obrigatórios na fonte). */
export function urlRecentPublications({cnpj},modalidade,{now=Date.now(),days=7,pagina=1}={}){
 if(!Number.isInteger(modalidade)||modalidade<1||modalidade>99)throw bad("payload_invalido","Modalidade inválida","codigoModalidadeContratacao");
 if(!Number.isInteger(pagina)||pagina<1||pagina>99)throw bad("payload_invalido","Página inválida","pagina");
 const day=t=>new Date(t-3*3600000).toISOString().slice(0,10).replaceAll("-",""); // data civil de Brasília
 const q=new URLSearchParams({dataInicial:day(now-days*86400000),dataFinal:day(now),codigoModalidadeContratacao:String(modalidade),
  cnpj:validCnpj(cnpj),pagina:String(pagina),tamanhoPagina:"50"});
 return {url:build("/api/consulta/v1/contratacoes/publicacao?"+q),endpoint:"consulta.contratacoes.publicacao"};
}
/** Catálogo oficial de modalidades. */
export function urlModalities(){return {url:build("/api/pncp/v1/modalidades?statusAtivo=true"),endpoint:"pncp.modalidades"};}
