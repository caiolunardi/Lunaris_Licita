import type {IdentityState} from "../identity/session";
import {simulateItemPricing,type ItemPricingCalculation,type ItemPricingInput} from "../tenders/pricing";
export type Mode="pricing"|"notifications"|"settings"|"team"|"audit"|"help";
export type ToolsProps={identity:IdentityState;mode:Mode;onIdentity:()=>void};
// Desde a R161B a calculadora avulsa usa a fórmula v3 da licitação (imposto sobre a compra
// em percentual, ex.: DIFAL). "Taxas sobre a venda" seguem como um único percentual (otherFeeBps).
export type PriceInputs=ItemPricingInput;
export type Pricing=ItemPricingCalculation;
export type Quote={id:string;descricao:string;fornecedor_texto:string|null;
 referencia_texto:string|null;quantidade_mil:number;custo_unit_cent:number;
 custo_efetivo_total_cent:number;preco_minimo_unit_cent:number;
 preco_venda_unit_cent:number;receita_total_cent:number;custos_venda_total_cent:number;
 lucro_total_cent:number;margem_percentual_escala:number|null;
 lucro_sobre_custo_escala:number|null;entrada_json:string;
 resultado_json:string;versao_calculo:number;origem_dado:string;
 conferencia:string;criado_em:string|null;licitacao_id:string|null};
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
export function priceInputs(fields:{qty:string;cost:string;extra:string;purchaseTax:string;
 fee:string;margin:string;sale:string}):PriceInputs|null{
 const quantityMil=quantityFromPtBR(fields.qty),costUnitCent=moneyFromPtBR(fields.cost),
  extraCostCent=moneyFromPtBR(fields.extra),purchaseTaxPpm=purchaseRateFromPtBR(fields.purchaseTax),
  otherFeeBps=rateFromPtBR(fields.fee),targetMarginBps=rateFromPtBR(fields.margin),
  saleUnitCent=fields.sale.trim()===""?null:moneyFromPtBR(fields.sale);
 if(quantityMil===null||quantityMil<1||costUnitCent===null||
  extraCostCent===null||purchaseTaxPpm===null||otherFeeBps===null||targetMarginBps===null||
  otherFeeBps+targetMarginBps>=10000||
  fields.sale.trim()!==""&&saleUnitCent===null)return null;
 return {quantityMil,costUnitCent,extraCostCent,purchaseTaxPpm,taxBps:0,otherFeeBps,
  targetMarginBps,saleUnitCent};
}
export function simulatePricing(p:PriceInputs):Pricing{
 // Mesma equação v3 do Worker (f9-price-math.mjs); usada APENAS em modo de demonstração.
 return simulateItemPricing(p);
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
