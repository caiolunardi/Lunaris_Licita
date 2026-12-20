import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {ArrowRight,ListChecks,RefreshCcw} from "lucide-react";
import {Button,Card,EmptyState,Notice,SectionHeading,Skeleton} from "../components/UI";
import type {IdentityState} from "../identity/session";
import type {RecordPage} from "../navigation";
import {demoAccounts,demoSummary} from "../cash/fixtures";
import {localMonth,validSummary,type Summary} from "../cash/types";
import {demoFulfillment} from "../fulfillment/fixtures";
import type {Row as Shipment} from "../fulfillment/types";
import {demoTenders} from "../tenders/fixtures";
import type {Tender} from "../tenders/types";
import {inboxItem,moneyItems,shipmentItems,sortQueue,tenderItems,zoneDate,type Target} from "./queue";

export type HomeStep="tenders"|"commitments"|"purchases"|"shipments"|"invoices"|"titles"|"receivables";
type Props={identity:IdentityState;onIdentity:()=>void;
 onGoTo:(page:HomeStep|"opportunities"|"recurrences")=>void;
 onOpenRecord:(page:RecordPage,id:string)=>void;
 onOpenPayables:(search:string)=>void;
 /** Para testes: o instante usado como "agora". */
 now?:Date};
type Source="tenders"|"inbox"|"money"|"shipments";
type Loaded={tenders:Tender[];tendersTruncated:boolean;inbox:Tender[];inboxMore:boolean;
 summary:Summary|null;shipments:Shipment[];shipmentsTruncated:boolean};
const EMPTY:Loaded={tenders:[],tendersTruncated:false,inbox:[],inboxMore:false,summary:null,shipments:[],shipmentsTruncated:false};
const SOURCE_TEXT:Record<Source,string>={tenders:"os prazos das licitações",inbox:"as oportunidades",
 money:"as contas e as parcelas",shipments:"os envios"};
const PAGES=4,VISIBLE=8;
export const HOME_STEPS:ReadonlyArray<{page:HomeStep;label:string;text:string}>=[
 {page:"tenders",label:"1. Licitações",text:"Cadastre o edital e os itens, depois registre o resultado."},
 {page:"commitments",label:"2. Empenhos",text:"Registre a nota de empenho que o órgão enviou."},
 {page:"purchases",label:"3. Compras",text:"Compre do fornecedor o que foi empenhado."},
 {page:"shipments",label:"4. Envios",text:"Anote o que saiu e quanto o órgão aceitou."},
 {page:"invoices",label:"5. Notas fiscais",text:"Registre a nota fiscal emitida e as parcelas."},
 {page:"titles",label:"6. Boletos e contas",text:"Pague os fornecedores e as outras contas."},
 {page:"receivables",label:"7. Recebimentos na conta",text:"Confirme o dinheiro que o órgão depositou."}
];
const isTender=(x:unknown):x is Tender=>{const t=x as Partial<Tender>|null;
 return !!t&&typeof t.id==="string"&&typeof t.numero==="string"&&typeof t.orgao_nome==="string";};
const isShipment=(x:unknown):x is Shipment=>{const s=x as Partial<Shipment>|null;
 return !!s&&typeof s.id==="string"&&typeof s.situacao==="string";};
function greeting(now:Date):string{
 const hour=Number(new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",hour:"2-digit",hourCycle:"h23"}).format(now));
 return hour<12?"Bom dia":hour<18?"Boa tarde":"Boa noite";
}

export default function HomePage({identity,onIdentity,onGoTo,onOpenRecord,onOpenPayables,now}:Props){
 const company=identity.active;
 const verified=identity.stage==="verified"&&identity.source==="server"&&!!company;
 const demo=identity.stage==="preview"&&identity.source==="fixture"&&!!company;
 const base="/api/v1/companies/"+encodeURIComponent(company?.id||"none");
 const [data,setData]=useState<Loaded>(EMPTY);
 const [failed,setFailed]=useState<Source[]>([]);
 const [loading,setLoading]=useState(false),[showAll,setShowAll]=useState(false);
 const [refresh,setRefresh]=useState(0),serial=useRef(0);
 const get=useCallback(async(url:string,signal:AbortSignal):Promise<unknown>=>{
  const r=await fetch(url,{credentials:"same-origin",cache:"no-store",headers:{accept:"application/json"},signal});
  if(!r.ok)throw Object.assign(new Error("api_unavailable"),{status:r.status});
  return r.json();
 },[]);
 // Lista paginada com teto seguro; devolve se ainda havia mais páginas.
 const scan=useCallback(async<T,>(path:string,params:Record<string,string>,check:(x:unknown)=>x is T,
  signal:AbortSignal):Promise<{items:T[];truncated:boolean}>=>{
  const items:T[]=[];let after:string|null=null;
  for(let page=0;page<PAGES;page++){
   const q=new URLSearchParams({...params,limit:"50"});if(after)q.set("after",after);
   const body=await get(base+path+"?"+q,signal) as {items?:unknown;nextCursor?:unknown};
   if(!Array.isArray(body?.items)||!body.items.every(check))throw new Error("invalid_list_contract");
   items.push(...body.items);
   after=typeof body.nextCursor==="string"?body.nextCursor:null;
   if(!after)return {items,truncated:false};
  }
  return {items,truncated:true};
 },[base,get]);
 useEffect(()=>{
  if(!verified)return;
  const seq=++serial.current,ctrl=new AbortController();
  setLoading(true);setFailed([]);setData(EMPTY);
  const lost:Source[]=[];const next:Loaded={...EMPTY};
  const run=async(source:Source,job:()=>Promise<void>)=>{
   try{await job();}catch{if(!ctrl.signal.aborted)lost.push(source);}
  };
  void Promise.all([
   run("tenders",async()=>{const r=await scan("/licitacoes",{state:"active"},isTender,ctrl.signal);
    next.tenders=r.items;next.tendersTruncated=r.truncated;}),
   run("inbox",async()=>{const body=await get(base+"/licitacoes?"+new URLSearchParams({state:"inbox",limit:"50"}),ctrl.signal) as {items?:unknown;nextCursor?:unknown};
    if(!Array.isArray(body?.items)||!body.items.every(isTender))throw new Error("invalid_list_contract");
    next.inbox=body.items;next.inboxMore=typeof body.nextCursor==="string";}),
   run("money",async()=>{const s=await get(base+"/cash/overview?month="+encodeURIComponent(localMonth()),ctrl.signal);
    if(!validSummary(s))throw new Error("invalid_summary_contract");next.summary=s;}),
   run("shipments",async()=>{const r=await scan("/fulfillment/shipments",{},isShipment,ctrl.signal);
    next.shipments=r.items;next.shipmentsTruncated=r.truncated;})
  ]).then(()=>{
   if(seq!==serial.current)return;
   setData(next);setFailed(lost);setLoading(false);
  });
  return ()=>{ctrl.abort();serial.current++;};
 },[verified,base,scan,get,refresh]);
 const loaded=useMemo<Loaded>(()=>{
  if(!demo||!company)return data;
  // Demonstração: só os exemplos fictícios que as outras telas já mostram.
  return {...EMPTY,tenders:demoTenders(company.id).map(x=>x.item),
   summary:demoSummary(company.id,localMonth(),demoAccounts(company.id)),
   shipments:demoFulfillment(company.id).shipments.map(x=>x.item)};
 },[demo,company,data]);
 const items=useMemo(()=>{
  const at=now??new Date(),today=zoneDate(at);
  const inbox=new Set(loaded.inbox.map(t=>t.id));
  const list=[...tenderItems(loaded.tenders,at,inbox),...shipmentItems(loaded.shipments,today),
   ...(loaded.summary?moneyItems(loaded.summary,today):[])];
  const pending=inboxItem(loaded.inbox,loaded.inboxMore,at);
  return sortQueue(pending?[...list,pending]:list);
 },[loaded,now]);
 function act(target:Target){
  if(target.kind==="record")onOpenRecord(target.page,target.id);
  else if(target.kind==="payables")onOpenPayables(target.search);
  else onGoTo(target.page);
 }
 if(!company||(!verified&&!demo))return <Card className="f7-gate">
  <SectionHeading title="Escolha a empresa para começar"/>
  <p>O Licita mostra o que fazer depois que você entra e escolhe a empresa.</p>
  <Button onClick={onIdentity}>Escolher empresa</Button></Card>;
 const visible=showAll?items:items.slice(0,VISIBLE);
 const urgent=items.filter(x=>x.urgency===0).length;
 const heading=loading?"Conferindo o que vence…":items.length===0?"Nada vencendo nos próximos dias":
  items.length===1?"1 coisa para fazer":items.length+" coisas para fazer";
 return <section className="home-page" aria-labelledby="home-title">
  <div className="page-intro"><div><p className="eyebrow">Início</p>
   <h1 id="home-title">O que fazer agora</h1>
   <p>{greeting(now??new Date())}. Comece pelo que vence primeiro: cada linha abre a ficha certa.</p></div>
   <span className="intro-decoration" aria-hidden="true"><ListChecks size={36}/></span></div>
  {demo&&<Notice title="Demonstração">Os itens abaixo vêm dos exemplos fictícios desta empresa. Nada é gravado.</Notice>}
  <Card className="home-queue">
   <SectionHeading eyebrow={urgent?urgent+(urgent===1?" atrasado ou para hoje":" atrasados ou para hoje"):"Precisa de você"} title={heading}>
    {verified&&<Button variant="ghost" disabled={loading} onClick={()=>setRefresh(x=>x+1)}>
     <RefreshCcw size={16}/>Atualizar</Button>}
   </SectionHeading>
   {loading&&<Skeleton lines={3}/>}
   {!loading&&items.length>0&&<ul className="home-list">{visible.map((item,index)=>
    <li key={item.key} className={"home-item home-item--"+["now","soon","later"][item.urgency]}>
     <span className="home-tag">{item.tag}</span>
     <div className="home-text"><strong>{item.title}</strong><small>{item.detail}</small></div>
     <Button variant={index===0?"primary":"secondary"} aria-label={item.action.aria}
      onClick={()=>act(item.action.target)}>{item.action.label}<ArrowRight size={16}/></Button>
    </li>)}</ul>}
   {!loading&&items.length>VISIBLE&&<button type="button" className="f7-text-button home-more"
    onClick={()=>setShowAll(x=>!x)}>{showAll?"Mostrar só as primeiras "+VISIBLE:"Mostrar mais "+(items.length-VISIBLE)}</button>}
   {!loading&&items.length===0&&failed.length===0&&<EmptyState title="Tudo em dia por aqui"
    message="Quando houver proposta, disputa, envio, conta ou parcela perto do prazo, ela aparece nesta lista."/>}
   {!loading&&failed.length>0&&<div className="f4-warning home-failed" role="alert">
    <p>Não foi possível conferir {failed.map(x=>SOURCE_TEXT[x]).join(", ").replace(/, ([^,]*)$/," e $1")} agora.
     {" "}A lista acima pode estar incompleta.</p>
    <Button variant="secondary" onClick={()=>setRefresh(x=>x+1)}>Tentar de novo</Button></div>}
   {!loading&&(loaded.tendersTruncated||loaded.shipmentsTruncated)&&<p className="home-note">
    Conferimos só os primeiros {PAGES*50} registros de {[loaded.tendersTruncated&&"licitações",loaded.shipmentsTruncated&&"envios"].filter(Boolean).join(" e ")}.
    {" "}Veja a lista completa em cada etapa.</p>}
   <p className="home-note">Entram aqui: propostas e disputas dos próximos dias, resultados a registrar, oportunidades
    esperando decisão, envios sem entrega anotada, contas a pagar atrasadas ou vencendo em até 3 dias e parcelas a receber atrasadas.</p>
  </Card>
  <Card className="home-steps">
   <SectionHeading eyebrow="Por onde começar" title="As 7 etapas do processo"/>
   <ol className="home-step-list">{HOME_STEPS.map(step=><li key={step.page}>
    <button type="button" className="home-step" onClick={()=>onGoTo(step.page)}>
     <strong>{step.label}</strong><small>{step.text}</small></button></li>)}</ol>
   <p className="home-note">Antes da etapa 1: as licitações trazidas do PNCP esperam em
    {" "}<button type="button" className="f7-text-button" onClick={()=>onGoTo("opportunities")}>Oportunidades</button>.
    {" "}O dinheiro da empresa fica logo abaixo.</p>
  </Card>
 </section>;
}
