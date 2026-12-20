// UX-01 etapa 3: na ficha do empenho, o "Andamento dos produtos" do Apps Script.
// Cada coluna vem de uma leitura das etapas 3 a 7. Se a leitura falha ou passa do
// limite seguro, a célula diz "Não foi possível conferir aqui" — nunca um zero inventado.
import {useEffect,useState,type ReactNode} from "react";
import {ArrowRight,Barcode,FileText,ShoppingCart,Truck,WalletCards} from "lucide-react";
import {Button,Card,SectionHeading} from "../components/UI";
import {statusText,type RecordNavigation} from "../navigation";
import {validAvailable,validDetail,validList,milText,moneyText,
 type Available,type Detail as DocDetail,type Row as DocRow} from "../fulfillment/types";
import {demoAvailable as demoDocAvailable,demoFulfillment} from "../fulfillment/fixtures";
import {validList as validAccounts,type Account} from "../cash/types";
import {isAvailable,isRecord,type CommitmentLine,type ParentAvailable,type RecordRow} from "./types";

export const UNKNOWN="Não foi possível conferir aqui";
/** Limite seguro de leitura por lista: 10 páginas de 50 (500 registros). */
const PAGES=10,DETAILS=20;
type Source<T>=T|"error"|null;
type Parcel={id:string;parcela:number;nf:string;valor:number|null;creditado:number|null;
 retido:number|null;saldo:number|null;cancelada:boolean};
type Shipments={rows:DocRow[];details:DocDetail[]|"error"};
const ok=<T,>(x:Source<T>):x is T=>x!==null&&x!=="error";
const nf=(numero:string|null|undefined)=>numero?(/^NF\b/i.test(numero)?"":"NF ")+numero:"Nota sem número";
const docName=(r:DocRow,invoice:boolean)=>invoice?nf(r.numero):
 "Envio "+(r.data_despacho?"de "+r.data_despacho.slice(8,10)+"/"+r.data_despacho.slice(5,7)+"/"+r.data_despacho.slice(0,4):r.id.slice(0,8));
const fromAccount=(a:Account):Parcel=>({id:a.id,parcela:a.parcela,nf:nf(a.nf_numero),
 valor:a.valor_bruto_cent,creditado:a.creditado_cent,retido:a.retido_cent,
 saldo:a.estado_saldo==="CONFERIDO"?a.saldo_cent:null,cancelada:a.cancelada===1||a.nf_situacao==="CANCELADA"});
const sum=(xs:(number|null)[])=>xs.some(x=>x===null||!Number.isSafeInteger(x))?null:
 xs.reduce<number>((a,b)=>a+(b as number),0);

export type ProgressProps=Pick<RecordNavigation,"onOpenRecord"|"onStartFrom"|"onOpenPayables">&{
 root:string;companyId:string;commitment:RecordRow;items:CommitmentLine[];
 /** Saldo do empenho já lido pela ficha: empenhado e comprado por item. */
 purchased:ParentAvailable|"error"|null;
 verified:boolean;demo:boolean;canWrite:boolean;
 /** Demonstração: compras e licitação vêm da memória da página. */
 demoPurchases?:RecordRow[];demoTender?:ParentAvailable|null;
};
export default function CommitmentProgress({root,companyId,commitment,items,purchased,verified,demo,canWrite,
 demoPurchases,demoTender,onOpenRecord,onStartFrom,onOpenPayables}:ProgressProps){
 const id=commitment.id;
 const [ship,setShip]=useState<Source<Available>>(null),[invoiced,setInvoiced]=useState<Source<Available>>(null);
 const [purchases,setPurchases]=useState<Source<RecordRow[]>>(null);
 const [shipments,setShipments]=useState<Source<Shipments>>(null);
 const [invoices,setInvoices]=useState<Source<DocRow[]>>(null);
 const [parcels,setParcels]=useState<Source<Parcel[]>>(null);
 const [tender,setTender]=useState<Source<ParentAvailable>>(null);
 useEffect(()=>{
  setShip(null);setInvoiced(null);setPurchases(null);setShipments(null);setInvoices(null);setParcels(null);setTender(null);
  if(demo){
   const f6=demoFulfillment(companyId);
   setShip(demoDocAvailable(companyId,"shipments",id,f6)??"error");
   setInvoiced(demoDocAvailable(companyId,"invoices",id,f6)??"error");
   setPurchases((demoPurchases||[]).filter(x=>x.empenho_id===id));
   setShipments({rows:f6.shipments.filter(x=>x.item.empenho_id===id).map(x=>x.item),
    details:f6.shipments.filter(x=>x.item.empenho_id===id)});
   const docs=f6.invoices.filter(x=>x.item.empenho_id===id);
   setInvoices(docs.map(x=>x.item));
   setParcels(docs.flatMap(d=>(d.parcelas||[]).map(p=>({id:p.id,parcela:p.parcela,nf:docName(d.item,true),
    valor:p.valor_bruto_cent,creditado:0,retido:0,saldo:p.valor_bruto_cent,cancelada:!!p.cancelada}))));
   setTender(demoTender??"error");
   return;
  }
  if(!verified)return;
  let alive=true;
  const get=async(url:string):Promise<unknown>=>{
   const r=await fetch(url,{credentials:"same-origin",cache:"no-store",headers:{accept:"application/json"}});
   if(!r.ok)throw Object.assign(new Error("http"),{status:r.status});
   return r.json();
  };
  // As listas ainda não filtram por empenho no servidor: lê página por página e guarda as deste empenho.
  async function scan<T extends {empenho_id?:string}>(url:string,valid:(x:unknown)=>x is {items:T[];nextCursor:string|null}):Promise<T[]>{
   const found:T[]=[];let after:string|null=null;
   for(let page=0;page<PAGES;page++){
    const data=await get(url+(url.includes("?")?"&":"?")+"limit=50"+(after?"&after="+encodeURIComponent(after):""));
    if(!valid(data))throw Error("invalid_list");
    found.push(...data.items.filter(x=>x.empenho_id===id));
    if(!data.nextCursor)return found;
    after=data.nextCursor;
   }
   throw Error("safe_limit");
  }
  const settle=<T,>(promise:Promise<T>,set:(v:Source<T>)=>void)=>promise
   .then(v=>{if(alive)set(v);}).catch(()=>{if(alive)set("error");});
  const base=root+"/fulfillment/commitments/"+encodeURIComponent(id);
  void settle(get(base+"/available-to-ship").then(x=>{if(!validAvailable(x))throw Error("invalid");return x;}),setShip);
  void settle(get(base+"/available-to-invoice").then(x=>{if(!validAvailable(x))throw Error("invalid");return x;}),setInvoiced);
  void settle(scan<RecordRow>(root+"/commercial/purchases",(x):x is {items:RecordRow[];nextCursor:string|null}=>{
   const v=x as {items?:unknown;nextCursor?:unknown}|null;
   return !!v&&Array.isArray(v.items)&&v.items.length<=50&&v.items.every(isRecord)&&
    (v.nextCursor===null||typeof v.nextCursor==="string");
  }),setPurchases);
  void settle(scan<DocRow>(root+"/fulfillment/shipments",validList).then(async rows=>{
   const active=rows.filter(x=>x.situacao==="DESPACHADO"||x.situacao==="ENTREGUE");
   // Aceite e recusa só existem na ficha de cada envio: uma leitura por envio, até o limite.
   if(active.length>DETAILS)return {rows,details:"error" as const};
   try{
    const details=await Promise.all(active.map(x=>get(root+"/fulfillment/shipments/"+encodeURIComponent(x.id))
     .then(d=>{if(!validDetail(d))throw Error("invalid");return d;})));
    return {rows,details};
   }catch{return {rows,details:"error" as const};}
  }),setShipments);
  void settle(scan<DocRow>(root+"/fulfillment/invoices",validList),setInvoices);
  const q=commitment.numero?"&q="+encodeURIComponent(commitment.numero.slice(0,80)):"";
  void settle(scan<Account>(root+"/cash/receivables?state=all"+q,validAccounts).then(xs=>xs.map(fromAccount)),setParcels);
  if(commitment.licitacao_id)void settle(get(root+"/commercial/tenders/"+encodeURIComponent(commitment.licitacao_id)+"/available")
   .then(x=>{if(!isAvailable(x))throw Error("invalid");return x;}),setTender);
  else setTender("error");
  return ()=>{alive=false;};
 },[id,root,companyId,verified,demo,commitment.numero,commitment.licitacao_id,demoPurchases,demoTender]);

 const bought=(itemId:string)=>ok(purchased)?purchased.items.find(x=>x.id===itemId)?.allocated_mil??0:null;
 const shipped=(itemId:string)=>ok(ship)?ship.items.filter(x=>x.empenho_item_id===itemId)
  .reduce((s,x)=>s+(x.allocated_mil||0),0):null;
 const lines=(itemId:string)=>ok(shipments)&&shipments.details!=="error"?
  shipments.details.flatMap(d=>d.items).filter(x=>x.empenho_item_id===itemId):null;
 const accepted=(itemId:string)=>lines(itemId)?.reduce((s,x)=>s+(x.quantidade_aceita_mil||0),0)??null;
 const refused=(itemId:string)=>lines(itemId)?.reduce((s,x)=>s+(x.quantidade_recusada_mil||0),0)??null;
 const billed=(itemId:string)=>ok(invoiced)?invoiced.items.find(x=>x.id===itemId)?.allocated_mil??0:null;
 const conferenceSource:Source<true>=shipments===null?null:shipments==="error"||shipments.details==="error"?"error":true;
 const unit=(x:number|null,u:string)=>x===null?UNKNOWN:milText(x)+" "+u;
 const show=(src:Source<unknown>,x:number|null,u:string)=>src===null?"…":src==="error"?UNKNOWN:unit(x,u);

 // O que ainda falta, só com as fontes conferidas; as que falharam viram aviso.
 const todo:string[]=[];
 for(const item of items){
  const n="Item "+item.numero_item+": ",u=" "+item.unidade,total=item.quantidade_mil;
  const b=bought(item.id),s=shipped(item.id),ln=lines(item.id),r=refused(item.id),f=billed(item.id);
  if(b!==null&&total-b>0)todo.push(n+"comprar "+milText(total-b)+u+".");
  if(s!==null&&total-s>0)todo.push(n+"enviar "+milText(total-s)+u+".");
  const waiting=ln?.reduce((acc,x)=>acc+Math.max(0,x.quantidade_mil-(x.quantidade_aceita_mil||0)-(x.quantidade_recusada_mil||0)),0)??0;
  if(waiting>0)todo.push(n+"anotar a conferência do órgão de "+milText(waiting)+u+" já enviadas.");
  if(r!==null&&r>0)todo.push(n+"resolver "+milText(r)+u+" recusadas pelo órgão (trocar ou reenviar).");
  if(f!==null&&total-f>0)todo.push(n+"faturar "+milText(total-f)+u+" (registrar nota fiscal).");
 }
 if(ok(parcels))for(const p of parcels)
  if(!p.cancelada&&p.saldo!==null&&p.saldo>0)todo.push("Receber a parcela "+p.parcela+" da "+p.nf+": falta "+moneyText(p.saldo)+".");
 if(ok(tender))for(const t of tender.items)
  if(t.remaining_mil>0)todo.push("Licitação, item "+t.numero_item+": "+milText(t.remaining_mil)+" "+t.unidade+" ganhas ainda sem empenho.");
 const failed=[[purchased,"as compras","3. Compras"],[ship,"os envios","4. Envios"],[conferenceSource,"a conferência do órgão","4. Envios"],
  [invoiced,"as notas fiscais","5. Notas fiscais"],[parcels,"as parcelas","7. Recebimentos na conta"],[tender,"a licitação","1. Licitações"]] as const;
 const notChecked=failed.filter(([src])=>src==="error").map(([,what,where])=>"Não foi possível conferir "+what+" aqui. Confira em "+where+".");
 const loading=[purchased,ship,conferenceSource,invoiced,parcels,tender].some(x=>x===null);

 const writable=canWrite&&!!onStartFrom&&commitment.situacao==="CONFIRMADO"&&commitment.origem_dado==="NATIVO";
 const label=(commitment.numero||"Empenho")+(commitment.orgao_nome?" · "+commitment.orgao_nome:"");
 const canShip=!ok(ship)||ship.items.some(x=>(x.remaining_mil||0)>0);
 const canBill=!ok(invoiced)||invoiced.items.some(x=>(x.remaining_mil||0)>0);
 const live=ok(parcels)?parcels.filter(p=>!p.cancelada):[];
 const totals={valor:sum(live.map(p=>p.valor)),creditado:sum(live.map(p=>p.creditado)),
  retido:sum(live.map(p=>p.retido)),saldo:sum(live.map(p=>p.saldo))};
 const suppliers=ok(purchases)?[...new Set(purchases.filter(x=>x.situacao!=="CANCELADA").map(x=>x.fornecedor_nome?.trim()||"").filter(Boolean))]:[];
 const link=(page:"purchases"|"shipments"|"invoices"|"receivables",rowId:string,title:string,sub:string,icon:ReactNode,aria:string)=>
  <button type="button" className="f4-link-row" key={rowId} disabled={!onOpenRecord||(demo&&page==="receivables")}
   onClick={()=>onOpenRecord?.(page,rowId)} aria-label={aria}>
   {icon}<div><strong>{title}</strong><small>{sub}</small></div>
   {onOpenRecord&&!(demo&&page==="receivables")&&<ArrowRight size={15} className="f4-link-arrow"/>}</button>;
 const list=<T,>(src:Source<T[]>,empty:string,render:(x:T)=>ReactNode)=>
  src===null?<p className="f4-note">Carregando…</p>:src==="error"?<p className="f4-note">{UNKNOWN}.</p>:
   src.length===0?<p className="f4-note">{empty}</p>:<div className="f4-links">{src.map(render)}</div>;

 return <>
  <Card className="f4-section f6-progress">
   <SectionHeading eyebrow="Do empenho ao recebimento" title="Andamento dos produtos"/>
   <p className="f4-note">Quantidades de cada item em cada etapa. Quando uma conta não pode ser conferida, aparece “{UNKNOWN}”, nunca zero.</p>
   <div className="table-scroll"><table className="f4-table f6-progress-table"><thead><tr>
    <th>Item</th><th>Produto</th><th>Empenhado</th><th>Comprado</th><th>Enviado</th><th>Aceito</th><th>Recusado</th><th>Na nota fiscal</th>
   </tr></thead><tbody>{items.map(item=><tr key={item.id}>
    <td>{item.numero_item}</td><td className="f4-name">{item.descricao_exigida}</td>
    <td>{milText(item.quantidade_mil)} {item.unidade}</td>
    <td>{show(purchased,bought(item.id),item.unidade)}</td>
    <td>{show(ship,shipped(item.id),item.unidade)}</td>
    <td>{show(conferenceSource,accepted(item.id),item.unidade)}</td>
    <td>{show(conferenceSource,refused(item.id),item.unidade)}</td>
    <td>{show(invoiced,billed(item.id),item.unidade)}</td>
   </tr>)}</tbody></table></div>
   <div className="f6-todo" aria-live="polite"><strong>O que ainda falta</strong>
    {loading&&<p className="f4-note">Conferindo as etapas…</p>}
    {!loading&&todo.length===0&&notChecked.length===0&&<p className="f4-note">Nada pendente nas etapas 3 a 7 deste empenho.</p>}
    {(todo.length>0||notChecked.length>0)&&<ul>{todo.map(x=><li key={x}>{x}</li>)}
     {notChecked.map(x=><li key={x} className="f6-todo-unknown">{x}</li>)}</ul>}
    <p className="f4-note">Boletos do fornecedor não entram nesta conta: veja o quadro Pagamentos ao fornecedor, abaixo.</p>
   </div>
   {writable&&(canShip||canBill)&&<div className="f4-next f4-next--compact f6-next">
    <strong>Próximos passos deste empenho</strong>
    <div className="f6-next-actions">
     {canShip&&<Button onClick={()=>onStartFrom!({page:"shipments",parentId:id,label})}><Truck size={16}/> Registrar envio deste empenho</Button>}
     {canBill&&<Button variant="secondary" onClick={()=>onStartFrom!({page:"invoices",parentId:id,label})}><FileText size={16}/> Registrar nota fiscal deste empenho</Button>}
    </div></div>}
   <div className="f6-steps">
    <section><h3>3. Compras deste empenho</h3>{list(purchases,"Nenhuma compra registrada ainda.",x=>
     link("purchases",x.id,x.numero_pedido||x.numero||"Compra sem número",(x.fornecedor_nome||"Fornecedor")+" · "+statusText(x.situacao),
      <ShoppingCart size={19}/>,"Abrir compra "+(x.numero_pedido||x.numero||x.id)))}</section>
    <section><h3>4. Envios deste empenho</h3>{list(ok(shipments)?shipments.rows:shipments,"Nenhum envio registrado ainda.",x=>
     link("shipments",x.id,docName(x,false),statusText(x.situacao)+(x.codigo_rastreio?" · rastreio "+x.codigo_rastreio:""),
      <Truck size={19}/>,"Abrir "+docName(x,false)))}</section>
    <section><h3>5. Notas fiscais deste empenho</h3>{list(invoices,"Nenhuma nota fiscal registrada ainda.",x=>
     link("invoices",x.id,docName(x,true),moneyText(x.valor_documento_cent)+" · "+statusText(x.situacao),
      <FileText size={19}/>,"Abrir "+docName(x,true)))}</section>
   </div>
  </Card>
  <Card className="f4-section f6-receive">
   <SectionHeading eyebrow="Etapa 7 · dinheiro que o órgão deve à empresa" title="Recebido do órgão"/>
   {parcels===null?<p className="f4-note">Carregando…</p>:parcels==="error"?
    <p className="f4-note">{UNKNOWN}. Confira em 7. Recebimentos na conta.</p>:<>
    <div className="f4-detail-grid">
     <div><small>Faturado em parcelas</small><strong>{totals.valor===null?UNKNOWN:moneyText(totals.valor)}</strong></div>
     <div><small>Já entrou na conta</small><strong>{totals.creditado===null?UNKNOWN:moneyText(totals.creditado)}</strong></div>
     <div><small>Retido (impostos)</small><strong>{totals.retido===null?UNKNOWN:moneyText(totals.retido)}</strong></div>
     <div><small>Falta receber</small><strong>{totals.saldo===null?UNKNOWN:moneyText(totals.saldo)}</strong></div>
    </div>
    {list(parcels,"Nenhuma parcela ainda: as parcelas nascem com a nota fiscal.",p=>
     link("receivables",p.id,p.nf+" · parcela "+p.parcela,p.cancelada?"Cancelada":
      p.saldo===null?"Valores a conferir":p.saldo===0?"Recebida":"Falta receber "+moneyText(p.saldo),
      <WalletCards size={19}/>,"Abrir parcela "+p.parcela+" da "+p.nf))}
    {demo&&<p className="f4-note">Na demonstração, as parcelas abrem em 7. Recebimentos na conta.</p>}</>}
  </Card>
  <SupplierPayments suppliers={suppliers} loading={purchases===null} failed={purchases==="error"} onOpenPayables={onOpenPayables}/>
 </>;
}
/** Boletos e pagamentos ao fornecedor: quadro separado, nunca somado ao que o órgão deve. */
export function SupplierPayments({suppliers,loading=false,failed=false,onOpenPayables}:{suppliers:string[];loading?:boolean;failed?:boolean;onOpenPayables?:(search:string)=>void}){
 return <Card className="f4-section f6-pay">
  <SectionHeading eyebrow="Etapa 6 · dinheiro que a empresa paga" title="Pagamentos ao fornecedor"/>
  <p className="f4-note">Mostra os boletos deste fornecedor em todos os processos. O Licita ainda não liga um boleto a uma compra.</p>
  {loading?<p className="f4-note">Carregando…</p>:failed?<p className="f4-note">{UNKNOWN}. Confira em 6. Boletos e contas.</p>:
   suppliers.length===0?<p className="f4-note">Nenhuma compra com fornecedor ainda.</p>:
   <div className="f6-next-actions">{suppliers.map(s=><Button key={s} variant="secondary" disabled={!onOpenPayables}
    onClick={()=>onOpenPayables?.(s)}><Barcode size={16}/> Ver boletos de {s}</Button>)}</div>}
  <p className="f4-note">A lista de boletos abre no mês atual; mude a competência para ver outros meses.</p>
 </Card>;
}
