import {integerMil} from "./types";
import {moneyFromPtBR,rateFromPtBR} from "../tools/types";

export type ItemPricingFields={
 quantity:string;cost:string;extra:string;purchaseTaxRate:string;tax:string;otherFees:string;
 margin:string;sale:string;vendor:string;reference:string
};
export type ItemPricingInput={
 quantityMil:number;costUnitCent:number;extraCostCent:number;purchaseTaxPpm:number;
 taxBps:number;otherFeeBps:number;targetMarginBps:number;saleUnitCent:number|null
};
export type ItemPricingCalculation={
 formulaVersion:3;quantityMil:number;costUnitCent:number;extraCostCent:number;
 purchaseTaxPpm:number;purchaseTaxCent:number;
 saleFeeBps:number;taxBps:number;otherFeeBps:number;targetMarginBps:number;
 baseCostCent:number;totalCostCent:number;minimumUnitCent:number;
 suggestedUnitCent:number;saleUnitCent:number;revenueCent:number;
 taxCostCent:number;otherFeesCent:number;saleFeesCent:number;profitCent:number;
 actualMarginBps:number|null;markupOverCostBps:number|null;
 belowTargetMargin:boolean;isEstimate:true;realSaleConfirmed:false
};
export type ItemPricingQuote={
 id:string;descricao:string;fornecedor_texto:string|null;referencia_texto:string|null;
 quantidade_mil:number;custo_unit_cent:number;custo_efetivo_total_cent:number;
 preco_minimo_unit_cent:number;preco_venda_unit_cent:number;receita_total_cent:number;
 custos_venda_total_cent:number;lucro_total_cent:number;
 margem_percentual_escala:number|null;lucro_sobre_custo_escala:number|null;
 entrada_json:string;resultado_json:string;versao_calculo:number;criado_em:string|null;
 licitacao_id:string;item_licitacao_id:string
};
const quantityInput=(mil:number)=>{
 const whole=Math.floor(mil/1000),fraction=String(mil%1000).padStart(3,"0").replace(/0+$/,"");
 return fraction?String(whole)+","+fraction:String(whole);
};
const moneyInput=(cent:number)=>String(Math.floor(cent/100))+","+
 String(cent%100).padStart(2,"0");
export const blankItemPricing=(quantityMil:number,saleUnitCent:number|null):ItemPricingFields=>({
 quantity:quantityInput(quantityMil),cost:"",extra:"0,00",purchaseTaxRate:"0,0000",tax:"0,00",
 otherFees:"0,00",margin:"20,00",
 sale:saleUnitCent===null?"":moneyInput(saleUnitCent),vendor:"",reference:""
});
function parseMoneyInput(value:string):number|null{
 const normalized=value.trim().replace(/^R\$\s*/i,"");
 const grouped=/^[0-9]{1,3}(?:\.[0-9]{3})+(?:,[0-9]{1,2})?$/.test(normalized);
 return moneyFromPtBR(grouped?normalized.replace(/\./g,""):normalized);
}
function purchaseRateFromPtBR(value:string):number|null{
 const match=value.trim().match(/^([0-9]{1,3})(?:,([0-9]{1,4}))?$/);
 if(!match)return null;
 const units=BigInt(match[1])*10000n+BigInt((match[2]||"").padEnd(4,"0"));
 return units<=1000000n?Number(units):null;
}
export function parseItemPricing(fields:ItemPricingFields):ItemPricingInput|null{
 const quantityMil=integerMil(fields.quantity),costUnitCent=parseMoneyInput(fields.cost),
  extraCostCent=parseMoneyInput(fields.extra),purchaseTaxPpm=purchaseRateFromPtBR(fields.purchaseTaxRate),
  taxBps=rateFromPtBR(fields.tax),
  otherFeeBps=rateFromPtBR(fields.otherFees),targetMarginBps=rateFromPtBR(fields.margin),
  saleUnitCent=fields.sale.trim()===""?null:parseMoneyInput(fields.sale);
 if(quantityMil===null||quantityMil>1000000000000||costUnitCent===null||extraCostCent===null||
  purchaseTaxPpm===null||taxBps===null||otherFeeBps===null||targetMarginBps===null||
  taxBps+otherFeeBps+targetMarginBps>=10000||
  (fields.sale.trim()!==""&&saleUnitCent===null))return null;
 return {quantityMil,costUnitCent,extraCostCent,purchaseTaxPpm,taxBps,otherFeeBps,
  targetMarginBps,saleUnitCent};
}
const ceil=(a:bigint,b:bigint)=>(a+b-1n)/b;
const round=(a:bigint,b:bigint)=>(a+b/2n)/b;
const LIMIT=BigInt(Number.MAX_SAFE_INTEGER);
function safe(value:bigint):number{
 if(value>LIMIT||value< -LIMIT)throw new Error("Valor ultrapassa o limite seguro.");
 return Number(value);
}
export function estimatePurchaseTax(fields:ItemPricingFields):{
 baseCostCent:number;purchaseTaxCent:number;purchaseTaxPpm:number
}|null{
 const quantityMil=integerMil(fields.quantity),costUnitCent=parseMoneyInput(fields.cost),
  purchaseTaxPpm=purchaseRateFromPtBR(fields.purchaseTaxRate);
 if(quantityMil===null||quantityMil>1000000000000||costUnitCent===null||purchaseTaxPpm===null)return null;
 const base=ceil(BigInt(costUnitCent)*BigInt(quantityMil),1000n),
  amount=ceil(base*BigInt(purchaseTaxPpm),1000000n);
 if(base>LIMIT||amount>LIMIT)return null;
 return {baseCostCent:Number(base),purchaseTaxCent:Number(amount),purchaseTaxPpm};
}
export function formatPurchaseTaxRate(purchaseTaxPpm:number):string{
 return new Intl.NumberFormat("pt-BR",{maximumFractionDigits:4,minimumFractionDigits:0})
  .format(purchaseTaxPpm/10000)+"%";
}
export function simulateItemPricing(input:ItemPricingInput):ItemPricingCalculation{
 const q=BigInt(input.quantityMil),cost=BigInt(input.costUnitCent),
  extra=BigInt(input.extraCostCent),purchaseTaxRate=BigInt(input.purchaseTaxPpm),
  tax=BigInt(input.taxBps),other=BigInt(input.otherFeeBps),margin=BigInt(input.targetMarginBps),
  fee=tax+other;
 if(q<1n||cost<0n||extra<0n||purchaseTaxRate<0n||purchaseTaxRate>1000000n||
  tax<0n||other<0n||margin<0n||fee+margin>=10000n)
  throw new Error("Revise os valores e percentuais informados.");
 const base=ceil(cost*q,1000n),purchaseTax=ceil(base*purchaseTaxRate,1000000n),
  total=base+extra+purchaseTax;
 const selling=(gross:bigint)=>ceil(gross*tax,10000n)+ceil(gross*other,10000n);
 const denominator=10000n-fee-margin;
 let minimum=ceil(ceil(total*10000n,denominator)*1000n,q);
 const meets=(unit:bigint)=>{
  const revenue=round(unit*q,1000n),profit=revenue-total-selling(revenue);
  return profit>=0n&&(revenue>0n||margin===0n)&&profit*10000n>=revenue*margin;
 };
 if(!meets(minimum))minimum=ceil(ceil((total+2n)*10000n,denominator)*1000n,q);
 for(let attempts=0;!meets(minimum)&&attempts<5;attempts++)minimum++;
 if(!meets(minimum))throw new Error("Não foi possível alcançar a margem com os arredondamentos.");
 const chosen=input.saleUnitCent===null?minimum:BigInt(input.saleUnitCent);
 const revenue=round(chosen*q,1000n),taxCost=ceil(revenue*tax,10000n),
  otherCost=ceil(revenue*other,10000n),sellingCost=taxCost+otherCost,
  profit=revenue-total-sellingCost;
 return {formulaVersion:3,...input,purchaseTaxCent:safe(purchaseTax),saleFeeBps:safe(fee),
  baseCostCent:safe(base),totalCostCent:safe(total),minimumUnitCent:safe(minimum),
  suggestedUnitCent:safe(minimum),saleUnitCent:safe(chosen),revenueCent:safe(revenue),
  taxCostCent:safe(taxCost),otherFeesCent:safe(otherCost),saleFeesCent:safe(sellingCost),
  profitCent:safe(profit),actualMarginBps:revenue===0n?null:safe(profit*10000n/revenue),
  markupOverCostBps:total===0n?null:safe(profit*10000n/total),
  belowTargetMargin:profit<0n||(revenue===0n&&margin>0n)||revenue*margin>profit*10000n,
  isEstimate:true,realSaleConfirmed:false};
}
export function validItemPricingList(value:unknown):value is {items:ItemPricingQuote[];hasMore:boolean}{
 const v=value as {items?:unknown;hasMore?:unknown}|null;
 return !!v&&Array.isArray(v.items)&&v.items.length<=50&&typeof v.hasMore==="boolean"&&
  v.items.every((item:unknown)=>{
   const q=item as Partial<ItemPricingQuote>|null;
   return !!q&&typeof q.id==="string"&&typeof q.descricao==="string"&&
    typeof q.preco_minimo_unit_cent==="number"&&typeof q.lucro_total_cent==="number"&&
    typeof q.resultado_json==="string"&&typeof q.entrada_json==="string";
  });
}
