// F11 — mapeamento determinístico do Apps Script para o D1.
// A linha original INTEGRAL fica em legado_linhas. Transformações são projeções
// tipadas para domínio; ambiguidade financeira permanece PENDENTE.
const DAY_MS=86400000,BASE=25569;
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const DATE=/^\d{4}-\d{2}-\d{2}$/;
const DATETIME=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/;
const EMPTY=v=>v===undefined||v===null||v==="";
function err(code,tab,col){throw new Error("legacy_"+code+":"+tab+":"+col);}
export function textValue(value){return EMPTY(value)?null:String(value).trim()||null;}
export function identifierOrNull(value,tab,col){
 if(EMPTY(value))return null;
 const v=textValue(value);
 if(!ID.test(v))err("bad_id",tab,col);
 return v;
}
export function integer(value,tab,col,{min=0,max=Number.MAX_SAFE_INTEGER}={}){
 if(EMPTY(value))return null;
 const n=typeof value==="number"?value:Number(value);
 if(!Number.isSafeInteger(n)||n<min||n>max)err("bad_integer",tab,col);
 return n;
}
function decimalParts(value,tab,col){
 if(EMPTY(value))return null;
 if(typeof value!=="number"&&typeof value!=="string")err("bad_decimal",tab,col);
 let v=String(value).trim().replace(/^\s*R\$\s*/i,"").replace(/\s/g,"");
 if(v.includes(",")){
  if(!/^-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(v))
   err("bad_decimal",tab,col);
  v=v.replace(/\./g,"").replace(",",".");
 }
 if(!/^-?\d+(?:\.\d+)?$/.test(v))err("bad_decimal",tab,col);
 const sign=v.startsWith("-")?-1n:1n;
 const [whole,fraction=""]=v.replace("-","").split(".");
 return {sign,whole:BigInt(whole),fraction};
}
function scaled(value,tab,col,scale,{allowNegative=false,positive=false}={}){
 const parts=decimalParts(value,tab,col);
 if(!parts)return null;
 const places=scale===100?2:3;
 if(parts.fraction.length>places&&/[1-9]/.test(parts.fraction.slice(places)))
  err("precision_loss",tab,col);
 const n=parts.sign*(parts.whole*BigInt(scale)+
  BigInt((parts.fraction.slice(0,places)+"0".repeat(places)).slice(0,places)));
 if((!allowNegative&&n<0n)||(positive&&n<=0n)||
  n>BigInt(Number.MAX_SAFE_INTEGER)||n < -BigInt(Number.MAX_SAFE_INTEGER))
  err("out_of_range",tab,col);
 return Number(n);
}
export const cents=(v,tab,col,opts={})=>scaled(v,tab,col,100,opts);
export const thousandths=(v,tab,col,opts={})=>scaled(v,tab,col,1000,opts);
export function yesNo(v,tab,col,{nullable=false}={}){
 if(EMPTY(v))return nullable?null:err("missing_boolean",tab,col);
 if(v===true||v===1||String(v).toUpperCase()==="SIM"||String(v).toUpperCase()==="S")return 1;
 if(v===false||v===0||["NÃO","NAO","N","FALSE"].includes(String(v).toUpperCase()))return 0;
 err("bad_boolean",tab,col);
}
function validCivil(x){
 if(!DATE.test(x))return false;
 const a=new Date(x+"T12:00:00Z");return !Number.isNaN(+a)&&a.toISOString().slice(0,10)===x;
}
function serialToDate(value,tab,col){
 if(typeof value!=="number"||!Number.isFinite(value)||value<61||value>2958465)
  err("bad_excel_date",tab,col);
 const days=Math.floor(value+1e-8),ms=(days-BASE)*DAY_MS;
 const d=new Date(ms);
 if(!Number.isFinite(+d))err("bad_excel_date",tab,col);
 return d.toISOString().slice(0,10);
}
export function civil(v,tab,col){
 if(EMPTY(v))return null;
 if(typeof v==="number")return serialToDate(v,tab,col);
 const raw=String(v).trim();
 let iso=raw;
 const br=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw);
 if(br)iso=br[3]+"-"+br[2]+"-"+br[1];
 if(!validCivil(iso))err("bad_civil_date",tab,col);
 return iso;
}
export function timestamp(v,tab,col){
 if(EMPTY(v))return null;
 if(typeof v==="number"){
  const day=serialToDate(v,tab,col);
  const ms=Math.round((v-Math.floor(v))*DAY_MS);
  const t=new Date(ms).toISOString().slice(11,19);
  // Excel e Sheets serializam horas como horário de parede, não UTC:
  // preservar hora civil -03:00 de São Paulo (legado 2026; sem horário de verão).
  return day+"T"+t+"-03:00";
 }
 const s=String(v).trim();
 if(!DATETIME.test(s)||!Number.isFinite(Date.parse(s)))err("bad_timestamp",tab,col);
 return s;
}
export function hhmm(v,tab,col){
 if(EMPTY(v))err("missing_time",tab,col);
 if(typeof v==="number"){
  if(v<0||v>=1)err("bad_time",tab,col);
  const minutes=Math.round(v*1440);
  if(minutes>=1440||Math.abs(v*1440-minutes)>0.02)err("bad_time_precision",tab,col);
  return String(Math.floor(minutes/60)).padStart(2,"0")+":"+
   String(minutes%60).padStart(2,"0");
 }
 const s=String(v);
 if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s))err("bad_time",tab,col);
 return s;
}
export function optionalJson(value){
 if(EMPTY(value))return null;
 if(typeof value!=="string")return JSON.stringify(value);
 try{return JSON.stringify(JSON.parse(value));}catch{return null;}
}
const normalize=v=>textValue(v)?.normalize("NFD").replace(/[\u0300-\u036f]/g,"")
 .toLocaleLowerCase("pt-BR").replace(/\s+/g," ")||null;
const allowed=(v,list,tab,col)=>{const s=textValue(v);if(s&&!list.includes(s))err("bad_enum",tab,col);return s;};
const active=(r,tab)=>EMPTY(r.Ativo)?1:yesNo(r.Ativo,tab,"Ativo");
function common(tab,r,id,company){
 const v=integer(r.Versao,tab,"Versao",{min:1})??1;
 return {id,empresa_id:company,versao:v,
  origem_dado:"LEGADO",conferencia:"PENDENTE",
  criado_em:timestamp(r.CriadoEm,tab,"CriadoEm"),
  atualizado_em:timestamp(r.AtualizadoEm,tab,"AtualizadoEm")};
}
const m=(v,t,c,opts)=>cents(v,t,c,opts);
const q=(v,t,c,opts)=>thousandths(v,t,c,opts);
const key=(v,t,c)=>identifierOrNull(v,t,c);
export const IMPORT_ORDER=Object.freeze([
 "Orgaos","Fornecedores","Licitacoes","ItensLicitacao","Empenhos",
 "ItensEmpenho","Compras","ItensCompra","Envios","ItensEnvio",
 "NotasFiscais","ItensNotaFiscal","ContasRecorrentes","Boletos",
 "ContasReceber","Recebimentos","CotacoesPrecos","Operacoes",
 "Historico","Configuracoes","NotificacoesEnvios"
]);
export const LEGACY_PRIMARY_KEY=Object.freeze({
 Orgaos:"OrgaoID",Fornecedores:"FornecedorID",Licitacoes:"LicitacaoID",
 ItensLicitacao:"ItemLicitacaoID",Empenhos:"EmpenhoID",
 ItensEmpenho:"ItemEmpenhoID",Compras:"CompraID",ItensCompra:"ItemCompraID",
 Envios:"EnvioID",ItensEnvio:"ItemEnvioID",NotasFiscais:"NotaFiscalID",
 ItensNotaFiscal:"ItemNotaFiscalID",ContasRecorrentes:"RecorrenciaID",
 Boletos:"BoletoID",ContasReceber:"ContaReceberID",
 Recebimentos:"RecebimentoID",CotacoesPrecos:"CotacaoPrecoID",
 Operacoes:"OperacaoID",Historico:"EventoID",
 Configuracoes:"Chave",NotificacoesEnvios:"EnvioID"
});
export function transformLegacyRow(tab,r,company,hash){
 const id=String(r[LEGACY_PRIMARY_KEY[tab]]).trim();
 if(tab==="Orgaos")return {table:"orgaos",data:{
  ...common(tab,r,id,company),nome:textValue(r.Nome),
  nome_normalizado:normalize(r.Nome),cnpj:textValue(r.CNPJ),uasg:textValue(r.UASG),
  contato:textValue(r.Contato),email:textValue(r.Email),telefone:textValue(r.Telefone),
  endereco_entrega_padrao:textValue(r.EnderecoEntregaPadrao),
  observacoes:textValue(r.Observacoes),ativo:active(r,tab)}};
 if(tab==="Fornecedores")return {table:"fornecedores",data:{
  ...common(tab,r,id,company),nome:textValue(r.FORNECEDORES),
  nome_original_legado:textValue(r.FORNECEDORES),
  nome_normalizado:normalize(r.FORNECEDORES),cnpj:textValue(r.CNPJ),
  contato:textValue(r.Contato),email:textValue(r.Email),telefone:textValue(r.Telefone),
  observacoes:textValue(r.Observacoes),ativo:active(r,tab),
  legado_migrado_em:timestamp(r.MigradoEm,tab,"MigradoEm")}};
 if(tab==="Licitacoes")return {table:"licitacoes",data:{
  ...common(tab,r,id,company),orgao_id:key(r.OrgaoID,tab,"OrgaoID"),
  numero:textValue(r.Numero),numero_normalizado:normalize(r.Numero),
  ano:integer(r.Ano,tab,"Ano",{min:1900,max:9999}),
  modalidade:textValue(r.Modalidade),objeto:textValue(r.Objeto),
  portal:textValue(r.Portal),url_processo:textValue(r.URLProcesso),
  limite_proposta_em:timestamp(r.LimitePropostaEm,tab,"LimitePropostaEm"),
  inicio_disputa_em:timestamp(r.InicioDisputaEm,tab,"InicioDisputaEm"),
  decisao_participacao:allowed(r.DecisaoParticipacao,["PENDENTE","PARTICIPAR","NAO_PARTICIPAR"],tab,"DecisaoParticipacao"),
  motivo_decisao:textValue(r.MotivoDecisao),
  situacao_participacao:allowed(r.SituacaoParticipacao,["EM_ANALISE","EM_PREPARACAO",
   "AGUARDANDO_DISPUTA","RESULTADO_PENDENTE","CANCELADA"],tab,"SituacaoParticipacao"),
  responsavel_texto:textValue(r.Responsavel),
  encerrada_em:timestamp(r.EncerradaEm,tab,"EncerradaEm"),
  motivo_encerramento:textValue(r.MotivoEncerramento),
  observacoes:textValue(r.Observacoes)}};
 if(tab==="ItensLicitacao")return {table:"licitacao_itens",data:{
  ...common(tab,r,id,company),licitacao_id:key(r.LicitacaoID,tab,"LicitacaoID"),
  numero_item:textValue(r.NumeroItem),numero_item_normalizado:normalize(r.NumeroItem),
  lote:textValue(r.Lote),lote_normalizado:normalize(r.Lote),
  descricao_exigida:textValue(r.DescricaoExigida),unidade:textValue(r.Unidade),
  quantidade_prevista_mil:q(r.QuantidadePrevista,tab,"QuantidadePrevista"),
  especificacao_exigida:textValue(r.EspecificacaoExigida),produto_ofertado:textValue(r.ProdutoOfertado),
  marca_ofertada:textValue(r.MarcaOfertada),modelo_ofertado:textValue(r.ModeloOfertado),
  especificacao_ofertada:textValue(r.EspecificacaoOfertada),
  valor_referencia_unit_cent:m(r.ValorReferenciaUnitario,tab,"ValorReferenciaUnitario"),
  custo_estimado_unit_cent:m(r.CustoEstimadoUnitario,tab,"CustoEstimadoUnitario"),
  frete_estimado_cent:m(r.FreteEstimado,tab,"FreteEstimado"),
  outros_custos_estimados_cent:m(r.OutrosCustosEstimados,tab,"OutrosCustosEstimados"),
  tributos_estimados_cent:m(r.TributosEstimados,tab,"TributosEstimados"),
  valor_proposta_unit_cent:m(r.ValorPropostaUnitario,tab,"ValorPropostaUnitario"),
  resultado:allowed(r.Resultado,["PENDENTE","GANHO","PERDIDO","CANCELADO"],tab,"Resultado"),
  quantidade_ganha_mil:q(r.QuantidadeGanha,tab,"QuantidadeGanha"),
  valor_final_unit_cent:m(r.ValorFinalUnitario,tab,"ValorFinalUnitario"),
  observacoes:textValue(r.Observacoes)}};
 if(tab==="ContasRecorrentes")return {table:"recorrencias",data:{
  ...common(tab,r,id,company),beneficiario:textValue(r.Beneficiario),
  categoria_despesa:textValue(r.CategoriaDespesa),
  descricao_boleto:textValue(r.DescricaoBoleto),
  valor_atual_cent:m(r.Valor,tab,"Valor",{positive:true}),
  dia_vencimento:integer(r.DiaVencimento,tab,"DiaVencimento",{min:1,max:31}),
  primeiro_vencimento:civil(r.PrimeiroVencimento,tab,"PrimeiroVencimento"),
  ultima_competencia:textValue(r.UltimaCompetencia),estado:"LEGADO_PENDENTE"}};
 if(tab==="Boletos"){
  const type=allowed(r.TipoBoleto,["FORNECEDOR","DIVERSO"],tab,"TipoBoleto");
  const paid=yesNo(r.Pago,tab,"Pago"),paidValue=m(r.ValorPago,tab,"ValorPago");
  const date=civil(r["Pago em"],tab,"Pago em");
  const cPaid=paid&&paidValue>0&&date;
  return {table:"titulos_pagar",paid:{flag:paid,date,cent:paidValue,valid:!!cPaid},
   data:{...common(tab,r,id,company),tipo:type,
    compra_id:key(r.CompraID,tab,"CompraID"),fornecedor_id:key(r.FornecedorID,tab,"FornecedorID"),
    fornecedor_nome_original:textValue(r.Fornecedor),
    beneficiario:textValue(r.Beneficiario),categoria_despesa:textValue(r.CategoriaDespesa),
    descricao_boleto:textValue(r.DescricaoBoleto),
    recorrencia_id:key(r.RecorrenciaID,tab,"RecorrenciaID"),
    competencia:textValue(r.Competencia),
    valor_nominal_cent:m(r.Valor,tab,"Valor",{positive:true}),
    vencimento:civil(r.Vencimento,tab,"Vencimento"),
    observacoes:textValue(r.Observacoes),
    cancelado:yesNo(r.Cancelado,tab,"Cancelado"),
    motivo_cancelamento:textValue(r.MotivoCancelamento),
    pago_legado_status:paid?"SIM":"NAO",
    data_pagamento_legado:date,valor_pago_legado_cent:paidValue,
    legado_migrado_em:timestamp(r.MigradoEm,tab,"MigradoEm")}};
 }
 if(tab==="Operacoes")return {table:"operacoes",data:{
  ...common(tab,r,id,company),tipo:textValue(r.Tipo),
  hash_pedido:/^[0-9a-f]{64}$/.test(r.HashPedido||"")?r.HashPedido:hash,
  estado:allowed(r.Estado,["REGISTRADA","EM_ANDAMENTO","PENDENTE","CONCLUIDA","RECUSADA","FALHA"],tab,"Estado"),
  ator_original:textValue(r.Ator),etapa_atual:textValue(r.EtapaAtual),
  plano_json:optionalJson(r.PlanoJSON),resultado_json:optionalJson(r.ResultadoJSON),
  erro:textValue(r.Erro)}};
 if(tab==="Historico")return {table:"eventos_auditoria",data:{
  ...common(tab,r,id,company),tipo_entidade:textValue(r.TipoEntidade),
  entidade_id_texto:textValue(r.EntidadeID),
  licitacao_id:key(r.LicitacaoID,tab,"LicitacaoID"),
  acao:textValue(r.Acao),data_hora:timestamp(r.DataHora,tab,"DataHora"),
  ator_original:textValue(r.Ator),resumo:textValue(r.Resumo),
  alteracoes_json:optionalJson(r.AlteracoesJSON),
  operacao_id:textValue(r.OperacaoID)}};
 if(tab==="Configuracoes")return {table:null,archived:true,reason:"legacy_settings_not_enabled"};
 if(tab==="NotificacoesEnvios")return {table:"notificacoes_envios",historical:true,data:{
  ...common(tab,r,id,company),preferencia_id:null,
  data_referencia:civil(r.DataReferencia,tab,"DataReferencia"),
  horario:hhmm(r.Horario,tab,"Horario"),
  destinatario_hash:null,email_protegido:null,
  estado:allowed(r.Estado,["ENVIADO","INCERTO","FALHA","SEM_COTA","BLOQUEADO_DADOS"],tab,"Estado"),
  quantidade_boletos:integer(r.QuantidadeBoletos,tab,"QuantidadeBoletos"),
  total_centavos:integer(r.TotalCentavos,tab,"TotalCentavos"),
  hash_resumo:/^[0-9a-f]{64}$/.test(r.HashResumo||"")?r.HashResumo:null,
  remetente:textValue(r.Remetente),erro:textValue(r.Erro),
  enviado_em:timestamp(r.EnviadoEm,tab,"EnviadoEm")}};
 // Demais abas com zero linhas no snapshot de 17/11: NÃO omitir novos registros.
 err("mapping_not_implemented",tab,"*");
}
