// R160 — normalização determinística e versionada de uma contratação PNCP
// (portada do Lunaris Órbita, contrato 1.0.0-3.3a, com ajustes do mandato R160):
//  - dinheiro e quantidade como decimal em texto (nunca float canônico) + conversão exata
//    para centavos e milésimos quando representável;
//  - datas sem offset preservadas no bruto; ISO com -03:00 só porque a documentação do PNCP
//    declara horário de Brasília (aviso "timezone_nao_confirmado");
//  - prazo de propostas NUNCA vira data da disputa;
//  - presença de grupo/lote NÃO implica lote integral ("nao_confirmada" pede conferência);
//  - URL de documento só é aceita se for HTTPS no host oficial (senão fica nula, com aviso).
import {PNCP_HOST} from "./endpoints.mjs";
export const ADAPTADOR_PNCP_VERSAO="lunaris-pncp-adaptador-1";
export const NORMALIZADOR_PNCP_VERSAO="lunaris-pncp-normalizador-1";
const str=v=>typeof v==="string"&&v.trim()?v.trim():null;
const int=v=>Number.isInteger(v)?v:null;
const aviso=(codigo,mensagemTecnica,caminhoFonte,severidade="aviso",exigeRevisaoHumana=false)=>
 ({codigo,mensagemTecnica,caminhoFonte,severidade,exigeRevisaoHumana});
/** Decimal seguro da fonte: string canônica "123.45" ou null; nunca inventa valor. */
export function decimalFromSource(raw){
 if(raw===null||raw===undefined||raw==="")return {decimal:null,bruto:raw??null};
 if(typeof raw==="string"){const t=raw.trim();return {decimal:/^\d+(\.\d+)?$/.test(t)?t:null,bruto:raw};}
 if(typeof raw==="number"&&Number.isFinite(raw)&&raw>=0){
  if(Number.isInteger(raw))return {decimal:String(raw),bruto:raw};
  const s=String(raw);return {decimal:/^\d+\.\d+$/.test(s)?s:null,bruto:raw};
 }
 return {decimal:null,bruto:raw};
}
/** Decimal → inteiro escalado (centavos: 2 casas; milésimos: 3) SEM arredondar; null se perderia precisão. */
export function decimalToScaled(decimal,places){
 if(typeof decimal!=="string"||!/^\d+(\.\d+)?$/.test(decimal))return null;
 const [i,f=""]=decimal.split(".");
 const frac=f.replace(/0+$/,"");
 if(frac.length>places)return null;
 const v=BigInt(i)*10n**BigInt(places)+BigInt((frac+"0".repeat(places)).slice(0,places)||"0");
 return v<=BigInt(Number.MAX_SAFE_INTEGER)?Number(v):null;
}
export const decimalToCents=d=>decimalToScaled(d,2);
export const decimalToMil=d=>decimalToScaled(d,3);
export function dateFromSource(raw){
 if(raw===null||raw===undefined||raw==="")return {bruto:null,iso:null,timezoneFonte:null};
 if(typeof raw!=="string")return {bruto:String(raw),iso:null,timezoneFonte:"nao_comprovado"};
 const t=raw.trim();
 if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?$/.test(t))
  return {bruto:t,iso:t.slice(0,19)+"-03:00",timezoneFonte:"america_sao_paulo_documentado"};
 if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(t))
  return {bruto:t,iso:t,timezoneFonte:"offset_da_fonte"};
 if(/^\d{4}-\d{2}-\d{2}$/.test(t))return {bruto:t,iso:null,data:t,timezoneFonte:"data_civil"};
 return {bruto:t,iso:null,timezoneFonte:"nao_comprovado"};
}
export function listFrom(payload){
 if(Array.isArray(payload))return payload.filter(x=>x&&typeof x==="object");
 if(payload&&typeof payload==="object"){
  for(const k of ["data","itens","items","arquivos"])if(Array.isArray(payload[k]))return payload[k].filter(x=>x&&typeof x==="object");
 }
 return [];
}
function groupField(item){
 for(const k of Object.keys(item))if(/grupo|lote/i.test(k)&&item[k]!=null&&String(item[k]).trim()!=="")return {campo:k,valor:item[k]};
 return null;
}
/** Regra de participação: só "nao_aplicavel" é afirmada sem evidência explícita. */
export function classifyParticipation(items){
 if(items.length===0)return {regra:"nao_aplicavel",evidencia:{campoFonte:"(itens)",regraAplicada:"lista_vazia"},avisos:[]};
 const withGroup=items.map((it,i)=>({i,g:groupField(it)})).filter(x=>x.g);
 if(withGroup.length===0){
  if(items.length===1)return {regra:"nao_aplicavel",evidencia:{campoFonte:"numeroItem",regraAplicada:"um_item_sem_grupo"},avisos:[]};
  return {regra:"nao_confirmada",evidencia:null,avisos:[
   aviso("regra_participacao_nao_confirmada","Vários itens sem grupo/lote comprovado; participação por item precisa de conferência","itens","bloqueante_revisao",true)]};
 }
 const f=withGroup[0];
 return {regra:"nao_confirmada",evidencia:{campoFonte:f.g.campo,caminhoPayload:"itens["+f.i+"]."+f.g.campo,valorBruto:f.g.valor,
  regraAplicada:"presenca_grupo_nao_implica_lote_integral"},avisos:[
  aviso("regra_participacao_nao_confirmada","Grupo/lote presente, sem evidência explícita de lote integral ou itens independentes",
   "itens["+f.i+"]."+f.g.campo,"bloqueante_revisao",true)]};
}
function officialDocUrl(v){
 if(typeof v!=="string")return null;
 try{const u=new URL(v);return u.protocol==="https:"&&u.hostname===PNCP_HOST&&!u.username&&!u.password&&!u.port?u.toString():null;}
 catch{return null;}
}
async function sha256Hex(text){
 const d=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text)));
 return Array.from(d,b=>b.toString(16).padStart(2,"0")).join("");
}
/**
 * @param raw {contratacao, itens, arquivos, rawTexts?:{contratacao,itens,arquivos}}
 * @returns envelope {fonte, contratacao, avisos, cobertura}
 */
export async function normalizeContract({contratacao,itens,arquivos=null,rawTexts=null},
 {consultadoEm=new Date().toISOString(),endpoints=[],cobertura={itens:"completa",arquivos:"completa"}}={}){
 const c=contratacao&&typeof contratacao==="object"?contratacao:{};
 const avisos=[];
 const org=c.orgaoEntidade&&typeof c.orgaoEntidade==="object"?c.orgaoEntidade:{};
 const uni=c.unidadeOrgao&&typeof c.unidadeOrgao==="object"?c.unidadeOrgao:{};
 const controle=str(c.numeroControlePNCP)||"";
 const faltas=[];
 if(!controle)faltas.push("numeroControlePNCP");
 if(!str(org.cnpj))faltas.push("orgaoEntidade.cnpj");
 if(int(c.anoCompra)===null)faltas.push("anoCompra");
 if(int(c.sequencialCompra)===null)faltas.push("sequencialCompra");
 if(faltas.length)avisos.push(aviso("schema_fonte_divergente","Envelope mínimo incompleto: "+faltas.join(", "),"contratacao","bloqueante_revisao",true));
 const inicio=dateFromSource(c.dataAberturaProposta),fim=dateFromSource(c.dataEncerramentoProposta);
 if(!inicio.bruto||!fim.bruto)avisos.push(aviso("prazo_proposta_ausente","Prazo de recebimento de propostas ausente na fonte",
  !inicio.bruto?"contratacao.dataAberturaProposta":"contratacao.dataEncerramentoProposta"));
 if([inicio,fim].some(d=>d.timezoneFonte==="america_sao_paulo_documentado"))
  avisos.push(aviso("timezone_nao_confirmado","Instantes sem offset; ISO usa -03:00 pela documentação do PNCP (Brasília)","contratacao","info"));
 avisos.push(aviso("data_sessao_ausente","Data da disputa não informada pela fonte; não substituída pelo prazo de propostas","contratacao","info"));
 const lista=listFrom(itens),docsRaw=arquivos?listFrom(arquivos):[];
 const part=classifyParticipation(lista);avisos.push(...part.avisos);
 const total=decimalFromSource(c.valorTotalEstimado);
 if(total.decimal===null&&c.valorTotalEstimado!=null)
  avisos.push(aviso("valor_estimado_ausente","valorTotalEstimado não representável como decimal seguro","contratacao.valorTotalEstimado"));
 const seenItems=new Set();
 const items=lista.map((it,idx)=>{
  const numero=it.numeroItem!=null?String(it.numeroItem):String(idx+1);
  if(seenItems.has(numero))avisos.push(aviso("item_duplicado_na_fonte","Número de item repetido na fonte: "+numero,"itens["+idx+"]","bloqueante_revisao",true));
  seenItems.add(numero);
  const qtd=decimalFromSource(it.quantidade),unit=decimalFromSource(it.valorUnitarioEstimado),tot=decimalFromSource(it.valorTotal);
  const sigiloso=it.orcamentoSigiloso===true;
  if(unit.decimal===null&&!sigiloso)avisos.push(aviso("valor_estimado_ausente","Valor unitário estimado ausente ou inválido","itens["+idx+"].valorUnitarioEstimado","info"));
  const g=groupField(it);
  return {idExterno:controle+"#item:"+numero,numeroItem:numero,descricao:str(it.descricao),
   materialOuServico:str(it.materialOuServicoNome),unidadeMedida:str(it.unidadeMedida),
   quantidade:qtd,quantidadeMil:decimalToMil(qtd.decimal),
   valorUnitarioEstimado:unit,valorUnitarioEstimadoCent:decimalToCents(unit.decimal),
   valorTotalEstimado:tot,valorTotalEstimadoCent:decimalToCents(tot.decimal),orcamentoSigiloso:sigiloso,
   criterioJulgamento:str(it.criterioJulgamentoNome),beneficio:str(it.tipoBeneficioNome),
   catalogoCodigoItem:it.catalogoCodigoItem!=null?String(it.catalogoCodigoItem):null,
   loteIdExterno:g?controle+"#lote:"+String(g.valor):null,situacao:str(it.situacaoCompraItemNome),
   temResultado:it.temResultado===true};
 });
 const lotes=[],seenLots=new Set();
 for(const it of items){if(!it.loteIdExterno||seenLots.has(it.loteIdExterno))continue;seenLots.add(it.loteIdExterno);
  lotes.push({idExterno:it.loteIdExterno,numeroLote:it.loteIdExterno.split("#lote:")[1],regraParticipacao:"nao_confirmada",evidencia:part.evidencia});}
 const documentos=docsRaw.map((d,idx)=>{
  const seq=d.sequencialDocumento!=null?String(d.sequencialDocumento):null;
  const url=officialDocUrl(d.url)||officialDocUrl(d.uri);
  if(!url)avisos.push(aviso((d.url||d.uri)?"documento_url_nao_oficial":"documento_sem_url",
   (d.url||d.uri)?"URL do documento fora do host oficial; ignorada":"Documento listado sem URL oficial","arquivos["+idx+"]"));
  if(!seq)avisos.push(aviso("documento_sem_sequencial","Documento sem sequencial oficial; identidade depende de conferência","arquivos["+idx+"]","aviso",true));
  return {idExterno:controle+"#doc:"+(seq||"idx"+(idx+1)),sequencialDocumento:seq===null?null:Number(seq),
   titulo:str(d.titulo),tipoId:int(d.tipoDocumentoId),tipo:str(d.tipoDocumentoNome)||str(d.tipoDocumentoDescricao),
   ativo:d.statusAtivo!==false,urlOficial:url,dataPublicacao:dateFromSource(d.dataPublicacaoPncp),
   estado:"documento_disponivel_na_fonte"};
 });
 if(cobertura.itens!=="completa")avisos.push(aviso("itens_incompletos","Lista de itens incompleta ("+cobertura.itens+")","itens","bloqueante_revisao",true));
 if(cobertura.arquivos!=="completa"&&cobertura.arquivos!=="nao_consultados")avisos.push(aviso("documentos_incompletos","Lista de documentos incompleta ("+cobertura.arquivos+")","arquivos","aviso",false));
 const rawConcat=rawTexts?[rawTexts.contratacao||"",rawTexts.itens||"",rawTexts.arquivos||""].join("\n\u0000\n"):
  JSON.stringify({contratacao,itens,arquivos});
 return {
  fonte:{provedor:"pncp",identificadorExternoOficial:controle,endpointsConsultados:endpoints,consultadoEm,
   versaoAdaptador:ADAPTADOR_PNCP_VERSAO,versaoNormalizador:NORMALIZADOR_PNCP_VERSAO,hashBrutoSha256:await sha256Hex(rawConcat)},
  contratacao:{
   identidade:{provedor:"pncp",numeroControlePncp:controle,cnpjOrgao:str(org.cnpj),anoCompra:int(c.anoCompra),
    sequencialCompra:int(c.sequencialCompra),numeroCompra:str(c.numeroCompra),processo:str(c.processo)},
   modalidadeId:int(c.modalidadeId),modalidadeNome:str(c.modalidadeNome),modoDisputa:str(c.modoDisputaNome),
   objeto:str(c.objetoCompra),informacaoComplementar:str(c.informacaoComplementar),srp:c.srp===true,
   situacaoId:int(c.situacaoCompraId),situacaoNome:str(c.situacaoCompraNome),
   linkSistemaOrigem:str(c.linkSistemaOrigem),amparoLegal:str(c.amparoLegal?.nome),
   orgao:{cnpj:str(org.cnpj),razaoSocial:str(org.razaoSocial),poderId:str(org.poderId),esferaId:str(org.esferaId)},
   unidadeCompradora:{codigoUnidade:str(uni.codigoUnidade),nomeUnidade:str(uni.nomeUnidade),ufSigla:str(uni.ufSigla),
    municipioNome:str(uni.municipioNome),codigoIbge:str(uni.codigoIbge)},
   prazos:{inicioRecebimentoPropostas:inicio,encerramentoRecebimentoPropostas:fim,
    dataSessaoOuDisputa:{bruto:null,iso:null,timezoneFonte:null},
    dataPublicacao:dateFromSource(c.dataPublicacaoPncp),dataAtualizacaoFonte:dateFromSource(c.dataAtualizacaoGlobal??c.dataAtualizacao)},
   valorTotalEstimado:total,valorTotalEstimadoCent:decimalToCents(total.decimal),
   lotes,itens:items,documentos,regraParticipacao:part.regra,evidenciaRegraParticipacao:part.evidencia},
  avisos,cobertura
 };
}
