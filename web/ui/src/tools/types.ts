import type {IdentityState} from "../identity/session";
import {simulateItemPricing,type ItemPricingCalculation,type ItemPricingInput} from "../tenders/pricing";
export type Mode="pricing"|"notifications"|"settings"|"team"|"audit"|"help";
export type QuotePrefill={companyId:string;tenderId:string;itemId:string;description:string;quantityMil:number;saleUnitCent:number|null};
export type PurchasePrefill={companyId:string;quoteId:string;commitmentId?:string};
export type ToolsProps={identity:IdentityState;mode:Mode;onIdentity:()=>void;initialQuote?:QuotePrefill|null;onGeneratePurchase?:(source:PurchasePrefill)=>void;
 /** UX-01: cotação aberta a partir de um item volta à ficha da licitação. */
 onBackToTender?:(tenderId:string)=>void};
// Desde a R161B a calculadora avulsa usa a fórmula v3 da licitação, como a calculadora do
// sistema antigo: linhas nomeadas de impostos sobre a COMPRA (ex.: DIFAL, base = quantidade x
// custo) e sobre a VENDA (ex.: Simples Nacional, base = receita). O motor recebe as somas:
// purchaseTaxPpm (compra) e otherFeeBps (venda; taxBps fica 0). As linhas vão junto ao salvar.
export type PriceInputs=ItemPricingInput;
export type Pricing=ItemPricingCalculation&{breakEvenUnitCent?:number};
export type RateLine={name:string;rate:string};
export type PriceFields={qty:string;cost:string;extra:string;margin:string;sale:string;
 purchaseLines:RateLine[];saleLines:RateLine[]};
export type PriceLines={compra:Array<{nome:string;ppm:number}>;venda:Array<{nome:string;bps:number}>};
export const MAX_RATE_LINES=8;
export type Quote={id:string;descricao:string;fornecedor_texto:string|null;
 referencia_texto:string|null;quantidade_mil:number;custo_unit_cent:number;
 custo_efetivo_total_cent:number;preco_minimo_unit_cent:number;
 preco_venda_unit_cent:number;receita_total_cent:number;custos_venda_total_cent:number;
 lucro_total_cent:number;margem_percentual_escala:number|null;
 lucro_sobre_custo_escala:number|null;entrada_json:string;
 resultado_json:string;versao_calculo:number;origem_dado:string;
 conferencia:string;criado_em:string|null;licitacao_id:string|null;
 item_licitacao_id?:string|null;revision?:number;archived?:boolean;editable?:boolean;deletable?:boolean};
export type QuoteCommercialContext={quote:Quote;commitments:Array<{id:string;numero:string;versao:number;empenho_item_id:string;remaining_mil:number;valor_unit_cent:number}>;purchases:Array<{id:string;numero:string|null;situacao:string;quantidade_mil:number;revisao:number}>};
export type QuoteVersion={revision:number;action:string;actor:string|null;date:string|null;item:Quote};
export type Schedule={id:string;ativo:number;dias_semana_json:string|null;
 horarios_json:string|null;quantidade_proximos:number;remetente:string|null;
 versao:number;origem_dado:string;conferencia:string};
export type Recipient={id:string;email_normalizado:string;ativo:number;versao:number;
 conferencia:string};
export type Send={id:string;data_referencia:string;horario:string;estado:string;
 quantidade_boletos:number|null;total_centavos:number|null;criado_em:string|null;
 enviado_em:string|null;erro?:string|null};
export type Operational={code:"provedor_nao_configurado"|"agendador_desativado"|
 "configuracao_incompleta"|"pausado_pela_operadora"|"envio_habilitado";label:string;
 providerConfigured:boolean;cronEnabled:boolean;paused:boolean;activeRecipients:number};
export type Notifications={preference:Schedule|null;recipients:Recipient[];
 history:Send[];dispatchEnabled:boolean;providerConfigured:boolean;cronEnabled:boolean;
 deliveryStatus:string;operational?:Operational;timezone?:string};
export type SummaryItem={id:string;beneficiario:string;descricao:string|null;categoria:string;
 vencimento:string;nominalCent:number;pendenteCent:number;parcial:boolean;
 origem:"NATIVO"|"LEGADO"|"RECORRENCIA";prevista:boolean;dias:number};
export type NoticeLine={code:string;message:string;affected?:number};
export type NotificationSummary={state:"COMPLETO"|"VAZIO"|"BLOQUEADO";refDate:string;
 quantity:number;groups:{vencidos:SummaryItem[];hoje:SummaryItem[];proximos:SummaryItem[]};
 subtotals:{vencidos:number|null;hoje:number|null;proximos:number|null};
 totalShownCent:number|null;count:number;futureTotal:number;futureShown:number;
 blockers:NoticeLine[];notices:NoticeLine[]};
export type NotificationPreview={today:string;summary:NotificationSummary;
 email:{subject:string;text:string;html:string;bytes:number}|null;sendable:boolean;
 message:string;sent:false;sendAuthorized:false;persisted:false};
export function validatedPreview(v:unknown):v is NotificationPreview{
 const x=v as Partial<NotificationPreview>|null;
 return !!x&&x.sent===false&&x.sendAuthorized===false&&x.persisted===false&&
  !!x.summary&&["COMPLETO","VAZIO","BLOQUEADO"].includes(x.summary.state)&&
  Array.isArray(x.summary.groups?.vencidos)&&Array.isArray(x.summary.groups?.hoje)&&
  Array.isArray(x.summary.groups?.proximos)&&
  (x.summary.state!=="BLOQUEADO"||x.email===null);
}
export type Setting={chave:string;valor_texto:string;tipo:string;atualizado_em:string|null};
export type Member={id:string;nome:string|null;email_normalizado:string;papel:string;
 ativo:number;versao:number};
export type Restriction={id:string;usuario_id:string;tipo_entidade:string;
 entidade_id:string;acao:string;motivo:string;criado_em:string|null};
export type Audit={seq:number;id:string;tipo:string;acao:string;ator_id:string|null;
 criado_em:string|null;data_hora:string|null};
const LIMIT=BigInt(Number.MAX_SAFE_INTEGER);
function fromDecimal(value:string,scale:number):number|null{
 const normalized=value.trim().replace(/^R\$\s*/i,"");
 const r=normalized.match(new RegExp("^([0-9]{1,13})(?:,([0-9]{1,"+scale+"}))?$"));
 if(!r)return null;
 const units=BigInt(r[1])*10n**BigInt(scale)+
  BigInt((r[2]||"").padEnd(scale,"0"));
 if(units>LIMIT)return null;
 return Number(units);
}
export function moneyFromPtBR(s:string){return fromDecimal(s,2);}
export function quantityFromPtBR(s:string){return fromDecimal(s,3);}
export function rateFromPtBR(s:string){
 const v=fromDecimal(s,2);return v!==null&&v>=0&&v<=9999?v:null;
}
export function formatMoney(cents:number|null):string{
 return cents===null||!Number.isSafeInteger(cents)?"Não informado":
 new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(cents/100);
}
export function formatPercent(bps:number|null):string{
 return bps===null||!Number.isFinite(bps)?"Indefinida":
 new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2,minimumFractionDigits:0})
 .format(bps/100)+"%";
}
export function formatQuantity(mil:number):string{
 return new Intl.NumberFormat("pt-BR",{maximumFractionDigits:3}).format(mil/1000);
}
export function purchaseRateFromPtBR(value:string):number|null{
 // Percentual com até 4 casas, em partes por milhão: "6" = 60000 = 6%.
 const match=value.trim().match(/^([0-9]{1,3})(?:,([0-9]{1,4}))?$/);
 if(!match)return null;
 const units=BigInt(match[1])*10000n+BigInt((match[2]||"").padEnd(4,"0"));
 return units<=1000000n?Number(units):null;
}
function lineName(v:string):string|null{
 const t=v.trim().replace(/\s+/g," ");
 return t.length>=1&&t.length<=40&&!/[\u0000-\u001f\u007f]/.test(t)?t:null;
}
export type PriceProblem={field:string;message:string};
export function priceInputs(fields:PriceFields):{input:PriceInputs;lines:PriceLines}|PriceProblem{
 const quantityMil=quantityFromPtBR(fields.qty),costUnitCent=moneyFromPtBR(fields.cost),
  extraCostCent=fields.extra.trim()===""?0:moneyFromPtBR(fields.extra),
  targetMarginBps=rateFromPtBR(fields.margin),
  saleUnitCent=fields.sale.trim()===""?null:moneyFromPtBR(fields.sale);
 if(quantityMil===null||quantityMil<1)return {field:"qty",message:"Informe a quantidade, com até 3 casas depois da vírgula."};
 if(costUnitCent===null)return {field:"cost",message:"Informe o custo de cada unidade, como 80,00."};
 if(extraCostCent===null)return {field:"extra",message:"Outros custos: use um valor como 50,00 ou deixe 0,00."};
 if(targetMarginBps===null)return {field:"margin",message:"Margem: use um percentual como 20 ou 12,5."};
 if(fields.sale.trim()!==""&&saleUnitCent===null)return {field:"sale",message:"Preço a testar: use um valor como 120,00 ou deixe vazio."};
 const compra:PriceLines["compra"]=[],venda:PriceLines["venda"]=[];
 let purchaseTaxPpm=0,otherFeeBps=0;
 for(const [i,l] of fields.purchaseLines.entries()){
  if(l.name.trim()===""&&(l.rate.trim()===""||l.rate.trim()==="0"))continue;
  const nome=lineName(l.name),ppm=purchaseRateFromPtBR(l.rate.trim()===""?"0":l.rate);
  if(!nome)return {field:"purchase-"+i,message:"Dê um nome ao imposto da compra (até 40 letras), como DIFAL."};
  if(ppm===null)return {field:"purchase-"+i,message:nome+": use um percentual de 0 a 100, com até 4 casas, como 6 ou 5,25."};
  compra.push({nome,ppm});purchaseTaxPpm+=ppm;
 }
 for(const [i,l] of fields.saleLines.entries()){
  if(l.name.trim()===""&&(l.rate.trim()===""||l.rate.trim()==="0"))continue;
  const nome=lineName(l.name),bps=rateFromPtBR(l.rate.trim()===""?"0":l.rate);
  if(!nome)return {field:"sale-"+i,message:"Dê um nome ao imposto ou taxa da venda (até 40 letras), como Simples Nacional."};
  if(bps===null)return {field:"sale-"+i,message:nome+": use um percentual com até 2 casas, como 6 ou 7,30."};
  venda.push({nome,bps});otherFeeBps+=bps;
 }
 if(compra.length>MAX_RATE_LINES||venda.length>MAX_RATE_LINES)
  return {field:"lines",message:"Use no máximo "+MAX_RATE_LINES+" linhas de cada tipo."};
 if(purchaseTaxPpm>1000000)return {field:"purchase",message:"Os impostos sobre a compra somam mais de 100%."};
 if(otherFeeBps+targetMarginBps>=10000)
  return {field:"sale",message:"Impostos da venda + margem precisam somar menos de 100%."};
 return {input:{quantityMil,costUnitCent,extraCostCent,purchaseTaxPpm,taxBps:0,otherFeeBps,
  targetMarginBps,saleUnitCent},lines:{compra,venda}};
}
export function isPriceProblem(v:ReturnType<typeof priceInputs>):v is PriceProblem{
 return "message" in v;
}
/** Reparte um total em centavos entre linhas pelo peso, pelo maior resto, sem perder centavo. */
export function allocateCents(totalCent:number,weights:number[]):number[]{
 const sum=weights.reduce((a,b)=>a+b,0);
 if(sum<=0||totalCent<=0)return weights.map(()=>0);
 const T=BigInt(totalCent),S=BigInt(sum);
 const parts=weights.map(w=>({q:T*BigInt(w)/S,r:T*BigInt(w)%S}));
 let left=T-parts.reduce((a,p)=>a+p.q,0n);
 const order=parts.map((_,i)=>i).sort((x,y)=>parts[y].r>parts[x].r?1:parts[y].r<parts[x].r?-1:x-y);
 for(const i of order){if(left<=0n)break;parts[i].q+=1n;left-=1n;}
 return parts.map(p=>Number(p.q));
}
export function simulatePricing(p:PriceInputs):Pricing{
 // Mesma equação v3 do Worker (f9-price-math.mjs); usada APENAS em modo de demonstração.
 const calc=simulateItemPricing(p);
 const breakEven=p.targetMarginBps===0?calc.minimumUnitCent:
  simulateItemPricing({...p,targetMarginBps:0,saleUnitCent:null}).minimumUnitCent;
 return {...calc,breakEvenUnitCent:breakEven};
}
export function validatedNotifications(v:unknown):v is Notifications{
 const x=v as Partial<Notifications>|null;
 return !!x&&typeof x.dispatchEnabled==="boolean"&&
  typeof x.providerConfigured==="boolean"&&typeof x.cronEnabled==="boolean"&&
  (!x.dispatchEnabled||(x.providerConfigured&&x.cronEnabled))&&
  Array.isArray(x.recipients)&&x.recipients.length<=100&&
  Array.isArray(x.history)&&x.history.length<=50;
}
export function validatedQuoteList(v:unknown):v is {items:Quote[];nextCursor:string|null}{
 const r=v as {items?:Quote[];nextCursor?:string|null}|null;
 return !!r&&Array.isArray(r.items)&&r.items.length<=50&&
  r.items.every(x=>typeof x.id==="string"&&typeof x.descricao==="string")&&
  (r.nextCursor===null||typeof r.nextCursor==="string");
}

/** Recupera somente entradas comprovadas. Nenhum resultado histórico é recalculado aqui. */
export function quoteToFields(q:Quote):{fields:PriceFields;warning:string|null}{
 const e=JSON.parse(q.entrada_json) as Record<string,unknown>;
 if(!e||typeof e!=="object"||Array.isArray(e))throw Error("Esta cotação não possui entradas recuperáveis.");
 const integer=(v:unknown,max=Number.MAX_SAFE_INTEGER):number=>{
  if(typeof v!=="number"||!Number.isSafeInteger(v)||v<0||v>max)throw Error("Os valores históricos precisam de conferência.");
  return v;
 };
 const decimal=(v:number,scale:number)=>{
  const d=10n**BigInt(scale),n=BigInt(v);
  return String(n/d)+(scale?","+String(n%d).padStart(scale,"0"):"");
 };
 const quantity=integer(e.quantityMil,1000000000000);
 if(quantity<1)throw Error("Quantidade histórica inválida.");
 const fields:PriceFields={qty:decimal(quantity,3),cost:decimal(integer(e.costUnitCent),2),
  extra:decimal(integer(e.extraCostCent),2),margin:decimal(integer(e.targetMarginBps,9999),2),
  sale:e.saleUnitCent==null?"":decimal(integer(e.saleUnitCent),2),purchaseLines:[],saleLines:[]};
 let warning:string|null=null;
 const purchase=q.versao_calculo===3?integer(e.purchaseTaxPpm,1000000):0;
 const sale=q.versao_calculo===1?integer(e.saleFeeBps,9999):integer(e.taxBps,9999)+integer(e.otherFeeBps,9999);
 if(![1,2,3].includes(q.versao_calculo)||sale>9999)throw Error("Versão da fórmula não reconhecida.");
 if(q.versao_calculo===3&&e.linhas!==undefined){
  const l=e.linhas as PriceLines;
  if(!l||!Array.isArray(l.compra)||!Array.isArray(l.venda)||l.compra.length>MAX_RATE_LINES||l.venda.length>MAX_RATE_LINES)
   throw Error("Linhas históricas inválidas.");
  fields.purchaseLines=l.compra.map(x=>({name:x.nome,rate:decimal(integer(x.ppm,1000000),4)}));
  fields.saleLines=l.venda.map(x=>({name:x.nome,rate:decimal(integer(x.bps,9999),2)}));
  const parsed=priceInputs(fields);
  if(isPriceProblem(parsed)||parsed.input.purchaseTaxPpm!==purchase||parsed.input.otherFeeBps!==sale)
   throw Error("Os totais históricos não conferem com as linhas.");
 }else{
  if(purchase)fields.purchaseLines=[{name:"Imposto da compra (total histórico)",rate:decimal(purchase,4)}];
  if(sale)fields.saleLines=[{name:"Taxas da venda (total histórico)",rate:decimal(sale,2)}];
  warning="A cotação não possui todas as linhas de impostos identificadas. Confira os totais antes de recalcular na fórmula atual.";
 }
 if(q.versao_calculo===2&&integer(e.purchaseTaxCent)>0){
  fields.purchaseLines=[{name:"Imposto da compra (revisar)",rate:"?"}];
  warning="A versão antiga guardava o imposto da compra em reais ("+formatMoney(integer(e.purchaseTaxCent))+"). Informe o percentual correto antes de recalcular; o valor original não será alterado.";
 }
 if(q.versao_calculo!==1&&integer(e.taxBps,9999)>0)
  warning=(warning?warning+" ":"")+"A fórmula atual agrega as taxas de venda; o arredondamento pode ser diferente do histórico.";
 return {fields,warning};
}
