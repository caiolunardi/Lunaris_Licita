// Motor de precificação compartilhado F9/F4. Centavos, milésimos e BigInt.
// F1: taxa agregada legada (F9); F2: tributos e demais taxas separados (F4).
import {DomainError} from "../../src/r7/domain.mjs";
const LIM=BigInt(Number.MAX_SAFE_INTEGER);
const MAX_Q=1000000000000;
function integer(v,min,max,code="invalid_pricing"){
 if(!Number.isSafeInteger(v)||v<min||v>max)throw new DomainError(code,400);
 return BigInt(v);
}
const ceil=(a,b)=>(a+b-1n)/b;
const round=(a,b)=>(a+b/2n)/b;
function safe(v){if(v< -LIM||v>LIM)throw new DomainError("price_overflow",409);return Number(v);}
export const PRICING_FORMULA_VERSION=1;
export const ITEM_PRICING_FORMULA_VERSION=3;
export function priceQuote(input){
 const allowed=["quantityMil","costUnitCent","extraCostCent","purchaseTaxCent","purchaseTaxPpm","saleFeeBps",
  "taxBps","otherFeeBps","targetMarginBps","saleUnitCent"];
 if(!input||typeof input!=="object"||Array.isArray(input)||
   Object.keys(input).some(k=>!allowed.includes(k)))
  throw new DomainError("invalid_pricing",400);
 const legacy=Object.hasOwn(input,"saleFeeBps");
 const split=Object.hasOwn(input,"taxBps")||Object.hasOwn(input,"otherFeeBps");
 const hasPurchaseTaxAmount=Object.hasOwn(input,"purchaseTaxCent");
 const hasPurchaseTaxRate=Object.hasOwn(input,"purchaseTaxPpm");
 if(legacy===split||(split&&(!Object.hasOwn(input,"taxBps")||
    !Object.hasOwn(input,"otherFeeBps")||
    hasPurchaseTaxAmount===hasPurchaseTaxRate))||
    (legacy&&(hasPurchaseTaxAmount||hasPurchaseTaxRate)))
  throw new DomainError("invalid_pricing",400);
 const q=integer(input.quantityMil,1,MAX_Q),
  cost=integer(input.costUnitCent,0,9007199254740991),
  extra=integer(input.extraCostCent,0,9007199254740991),
  target=integer(input.targetMarginBps,0,9999);
 const tax=split?integer(input.taxBps,0,9999):0n;
 const other=split?integer(input.otherFeeBps,0,9999):0n;
 const purchaseTaxRate=split&&hasPurchaseTaxRate?integer(input.purchaseTaxPpm,0,1000000):null;
 const fee=legacy?integer(input.saleFeeBps,0,9999):tax+other;
 if(fee+target>=10000n)throw new DomainError("margin_unachievable",400);
 const base=ceil(cost*q,1000n);
 const purchaseTax=split?(hasPurchaseTaxRate?
  ceil(base*purchaseTaxRate,1000000n):
  integer(input.purchaseTaxCent,0,9007199254740991)):0n;
 const total=base+extra+purchaseTax;
 if(total>LIM)throw new DomainError("price_overflow",409);
 // Na F2, tributos e taxas são arredondados separadamente para cima.
 // A soma é conservadora e permite exibir cada componente sem esconder a taxa.
 const sellingCosts=gross=>split?
  ceil(gross*tax,10000n)+ceil(gross*other,10000n):
  ceil(gross*fee,10000n);
 const denominator=10000n-fee-target;
 let minUnit=ceil(ceil(total*10000n,denominator)*1000n,q);
 const meetsTarget=unit=>{
  const gross=round(unit*q,1000n),net=gross-total-sellingCosts(gross);
  return net>=0n&&(gross>0n||target===0n)&&net*10000n>=gross*target;
 };
 // Margem de segurança cobre arredondamentos independentes dos componentes.
 if(!meetsTarget(minUnit)){
  const roundingReserve=split?2n:1n;
  minUnit=ceil(ceil((total+roundingReserve)*10000n,denominator)*1000n,q);
 }
 // A v1 mantém sua reserva histórica de 1 centavo; a v2 reserva 2
 // para a soma de dois arredondamentos independentes (tributos e taxas).
 if(split)for(let attempts=0;!meetsTarget(minUnit)&&attempts<5;attempts++)minUnit++;
 if(!meetsTarget(minUnit))throw new DomainError("margin_unachievable",409);
 const chosen=input.saleUnitCent==null?minUnit:
  integer(input.saleUnitCent,0,9007199254740991);
 const revenue=round(chosen*q,1000n);
 const taxCost=split?ceil(revenue*tax,10000n):null;
 const otherCost=split?ceil(revenue*other,10000n):null;
 const sellingCost=sellingCosts(revenue),profit=revenue-total-sellingCost;
 const margin=revenue===0n?null:safe(profit*10000n/revenue);
 const markup=total===0n?null:safe(profit*10000n/total);
 return Object.freeze({
  formulaVersion:split?(hasPurchaseTaxRate?ITEM_PRICING_FORMULA_VERSION:2):PRICING_FORMULA_VERSION,
  quantityMil:safe(q),costUnitCent:safe(cost),extraCostCent:safe(extra),
  saleFeeBps:safe(fee),...(split?{purchaseTaxCent:safe(purchaseTax),
   ...(hasPurchaseTaxRate?{purchaseTaxPpm:safe(purchaseTaxRate)}:{}),
   taxBps:safe(tax),otherFeeBps:safe(other),taxCostCent:safe(taxCost),
   otherFeesCent:safe(otherCost)}:{}),
  targetMarginBps:safe(target),baseCostCent:safe(base),totalCostCent:safe(total),
  minimumUnitCent:safe(minUnit),suggestedUnitCent:safe(minUnit),
  saleUnitCent:safe(chosen),revenueCent:safe(revenue),
  saleFeesCent:safe(sellingCost),profitCent:safe(profit),
  actualMarginBps:margin,markupOverCostBps:markup,
  belowTargetMargin:profit<0n||(revenue===0n&&target>0n)||revenue*target>profit*10000n,
  isEstimate:true,realSaleConfirmed:false
 });
}
