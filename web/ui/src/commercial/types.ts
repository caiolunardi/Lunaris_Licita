import type {PurchasePrefill,Quote} from "../tools/types";
import {simulateItemPricing,type ItemPricingCalculation} from "../tenders/pricing";
import type {IdentityState} from "../identity/session";
export type Kind="commitments"|"purchases";
export type CommercialProps=import("../navigation").RecordNavigation&{kind:Kind;identity:IdentityState;onIdentity:()=>void;onNavigate:(kind:Kind)=>void;purchasePrefill?:PurchasePrefill|null};
export type RecordRow={
 id:string;numero:string|null;numero_pedido?:string|null;situacao:string;
 licitacao_id?:string;licitacao_numero?:string;orgao_nome?:string;
 empenho_id?:string;empenho_numero?:string;fornecedor_id?:string;fornecedor_nome?:string;
 versao:number;origem_dado:"NATIVO"|"LEGADO";conferencia:string;
 frete_cent?:number|null;outros_custos_cent?:number|null;
 condicao_pagamento?:string|null;data_compra?:string|null;
 previsao_despacho?:string|null;previsao_entrega?:string|null;
};
export type CommitmentLine={id:string;empenho_id:string;licitacao_item_id:string;quantidade_mil:number;
 valor_unit_cent:number;versao:number;origem_dado:string;numero_item:string;descricao_exigida:string;
 unidade:string;quantidade_ganha_mil:number;resultado:string};
export type PurchaseLine={id:string;compra_id:string;empenho_item_id:string;quantidade_mil:number;
 valor_unit_cent:number;versao:number;origem_dado:string;licitacao_item_id:string;
 numero_item:string;descricao_exigida:string;unidade:string};
export type QuotePurchaseOrigin={compra_item_id:string;cotacao_id:string;revisao:number;descricao:string;calculation:ItemPricingCalculation};
export type Detail={item:RecordRow;items:(CommitmentLine|PurchaseLine)[];quoteOrigins?:QuotePurchaseOrigin[]};
export type AvailableLine={
 id:string;numero_item:string;descricao_exigida:string;unidade:string;licitacao_item_id?:string;
 quantidade_ganha_mil?:number;valor_final_unit_cent?:number;
 quantidade_mil?:number;valor_unit_cent?:number;
 allocated_mil:number;remaining_mil:number;
};
export type ParentAvailable={parent:{id:string;numero:string;versao:number;origem_dado:string;
 situacao?:string;encerrada_em?:string|null;situacao_participacao?:string;licitacao_id?:string;conferencia?:string};
 items:AvailableLine[]};
export type ParentOption={id:string;numero:string;versao:number;label:string;};
/** F4 publica situacao_participacao; F5 publica situacao. */
export function parseParentOption(raw:unknown,kind:Kind):ParentOption|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>;
 if(typeof r.id!=="string"||!r.id||typeof r.numero!=="string"||!r.numero||
  typeof r.versao!=="number"||!Number.isSafeInteger(r.versao)||r.versao<1||
  (r.origem_dado!=="NATIVO"&&r.origem_dado!=="LEGADO"))return null;
 if(kind==="commitments"){
  if(typeof r.situacao_participacao!=="string")return null;
 }else if(kind==="purchases"){
  if(typeof r.situacao!=="string")return null;
 }else return null;
 const subtitle=(typeof r.orgao_nome==="string"&&r.orgao_nome)||
  (typeof r.licitacao_numero==="string"&&r.licitacao_numero)||"Processo";
 return {id:r.id,numero:r.numero,versao:r.versao,label:r.numero+" · "+subtitle};
}

export type Supplier={id:string;nome:string;ativo?:number};
export type DraftLine={id:string;quantity:string;price:string};
/** O empenho traz o valor de venda; a compra exige o custo real do fornecedor. */
export function blankLine(row:AvailableLine,kind:Kind="commitments"):DraftLine{
 const cent=kind==="purchases"?null:(row.valor_unit_cent??row.valor_final_unit_cent??null);
 return {id:row.id,quantity:"",price:cent===null?"":(cent/100).toFixed(2).replace(".",",")};
}
export function safeRemaining(total:number,used:number):number{
 if(!Number.isSafeInteger(total)||!Number.isSafeInteger(used)||used<0||total<used)
  throw new Error("invalid_commercial_quantity");
 return total-used;
}
export function moneyText(n:number|null|undefined):string{
 if(n===null||n===undefined||!Number.isSafeInteger(n))return "—";
 return new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(n/100);
}
export function sumValue(lines:{quantidade_mil:number;valor_unit_cent:number}[]):number|null{
 let sum=0n;
 for(const l of lines){
  if(!Number.isSafeInteger(l.quantidade_mil)||!Number.isSafeInteger(l.valor_unit_cent))return null;
  sum+=(BigInt(l.quantidade_mil)*BigInt(l.valor_unit_cent)+500n)/1000n;
 }
 return sum>BigInt(Number.MAX_SAFE_INTEGER)?null:Number(sum);
}

export const importableQuote=(q:Quote)=>!!q.licitacao_id&&!!q.item_licitacao_id&&!q.archived&&q.origem_dado==="NATIVO"&&q.conferencia==="VALIDADO"&&q.versao_calculo===3&&Number.isSafeInteger(q.quantidade_mil)&&q.quantidade_mil>0&&Number.isSafeInteger(q.custo_unit_cent)&&q.custo_unit_cent>0;
export function importedPurchaseEstimate(q:Quote,quantityMil:number,costUnitCent:number,extraCostCent:number,saleUnitCent:number):ItemPricingCalculation{
 if(!importableQuote(q))throw Error("Cotação não compatível.");
 const entry=JSON.parse(q.entrada_json);
 return simulateItemPricing({quantityMil,costUnitCent,extraCostCent,saleUnitCent,purchaseTaxPpm:entry.purchaseTaxPpm,taxBps:entry.taxBps,otherFeeBps:entry.otherFeeBps,targetMarginBps:entry.targetMarginBps});
}
export function matchSupplier(text:string|null,suppliers:Supplier[]):string{
 const normalize=(x:string)=>x.normalize("NFKD").replace(/\p{M}/gu,"").toLocaleLowerCase("pt-BR").replace(/\s+/g," ").trim();
 if(!text?.trim())return "";
 const matches=suppliers.filter(s=>s.ativo!==0&&normalize(s.nome)===normalize(text));
 return matches.length===1?matches[0].id:"";
}
export function importedDraft(q:Quote,row:AvailableLine){
 if(!importableQuote(q)||q.item_licitacao_id!==row.licitacao_item_id||row.remaining_mil<=0)throw Error("Cotação incompatível com o saldo do empenho.");
 const quantity=Math.min(q.quantidade_mil,row.remaining_mil),entry=JSON.parse(q.entrada_json);
 if(!Number.isSafeInteger(entry.extraCostCent)||entry.extraCostCent<0)throw Error("Custos da cotação inválidos.");
 return {line:{id:row.id,quantity:String(quantity/1000).replace(".",","),price:(q.custo_unit_cent/100).toFixed(2).replace(".",",")},extra:quantity===q.quantidade_mil?(entry.extraCostCent/100).toFixed(2).replace(".",","):""};
}
export const isRecord=(x:unknown):x is RecordRow=>{
 const r=x as Partial<RecordRow>|null;
 return !!r&&typeof r.id==="string"&&typeof r.versao==="number"&&
  typeof r.situacao==="string"&&typeof r.origem_dado==="string";
};
export const isAvailable=(x:unknown):x is ParentAvailable=>{
 const d=x as Partial<ParentAvailable>|null;
 return !!d&&!!d.parent&&typeof d.parent.id==="string"&&
  Number.isSafeInteger(d.parent.versao)&&Array.isArray(d.items)&&
  d.items.length<=100&&d.items.every(y=>typeof y.id==="string"&&
    typeof y.remaining_mil==="number"&&y.remaining_mil>=0&&
    Number.isSafeInteger(y.remaining_mil));
};
