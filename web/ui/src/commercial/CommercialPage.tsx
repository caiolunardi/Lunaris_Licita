import {useCallback,useEffect,useMemo,useRef,useState,type FormEvent} from "react";
import {a2SyntheticIntent,a2SyntheticHeaders,a2SyntheticOrigin} from "../hml/a2-synthetic";
import {ArrowLeft,ArrowRight,Box,Building2,ClipboardList,
 Plus,RefreshCcw,Search,ShieldAlert,ShoppingCart,Truck} from "lucide-react";
import {Badge,Button,Card,EmptyState,Notice,SectionHeading,Skeleton} from "../components/UI";
import {parseMoneyBRL} from "../finance/types";
import {validatedQuoteList,type Quote,type QuoteCommercialContext} from "../tools/types";
import {integerMil,milToText} from "../tenders/types";
import {blankLine,moneyText,sumValue,parseParentOption,type CommercialProps,type Kind,
 type Detail,type RecordRow,type ParentAvailable,type ParentOption,type CommitmentLine,
 type Supplier,type DraftLine,importableQuote,importedDraft,importedPurchaseEstimate,matchSupplier,isAvailable,isRecord} from "./types";
import {demoCommercial,demoSuppliers,demoParents,demoAvailable,type DemoState} from "./fixtures";
import {statusText,type StartFrom} from "../navigation";
import CommitmentProgress,{SupplierPayments} from "./CommitmentProgress";

const isDetail=(x:unknown):x is Detail=>{
 const d=x as Partial<Detail>|null;
 return !!d&&isRecord(d.item)&&Array.isArray(d.items);
};
const errors=(n:number|undefined,write=false)=>{
 if(n===401)return "Sua sessão expirou. Entre de novo em Identidade e acesso.";
 if(n===403)return "Seu usuário não tem permissão para fazer isso nesta empresa.";
 if(n===404)return "Não encontramos esta ficha. Ela pode ser de outra empresa ou ter saído da sua permissão.";
 if(n===409)return "A quantidade passou do disponível, a ficha mudou ou o mesmo pedido já foi salvo. Confira os saldos antes de tentar de novo.";
 if(n===400||n===413||n===415)return "Confira quantidades, valores e campos preenchidos.";
 return write?"Não foi possível confirmar se foi salvo. Clique de novo no mesmo botão, sem mudar os campos: o Licita reconhece o mesmo pedido e não duplica.":
  "Não foi possível carregar agora. Clique em Atualizar em instantes.";
};
const names={commitments:{title:"Empenhos",singular:"Empenho",parent:"Licitação",step:"Etapa 2 de 7",
 action:"Registrar empenho",description:"Registre a nota de empenho enviada pelo órgão, item por item, dentro do que foi ganho.",
 partner:"Órgão"},purchases:{title:"Compras",singular:"Compra",parent:"Empenho",step:"Etapa 3 de 7",
 action:"Registrar compra",description:"Registre o pedido ao fornecedor, sem comprar mais do que foi empenhado.",
 partner:"Fornecedor"}} as const;
const demoId=()=>crypto.randomUUID();
const parseCents=(raw:string)=>{
 const n=parseMoneyBRL(raw);
 return n!==null&&n>0?n:null;
};
type CostForm={frete:string;outros:string;condicao:string;dataCompra:string;previsaoDespacho:string;previsaoEntrega:string};
const blankCosts=():CostForm=>({frete:"0,00",outros:"0,00",condicao:"",dataCompra:"",previsaoDespacho:"",previsaoEntrega:""});
const cents=(v:number|null|undefined)=>v==null?"0,00":(v/100).toFixed(2).replace(".",",");
const costValue=(v:string):number|null=>{
 const x=v.trim();
 return !x||/^0+(?:,0{1,2})?$/.test(x)?0:parseCents(x);
};
const displayName=(row:RecordRow)=>row.numero||row.numero_pedido||"Registro sem número";
const isWriteable=(kind:Kind,a:ParentAvailable)=>(a.parent.origem_dado==="NATIVO"||(kind==="purchases"&&a.parent.conferencia==="VALIDADO"))&&
 (kind==="commitments"?!a.parent.encerrada_em&&a.parent.situacao_participacao!=="CANCELADA":
 a.parent.situacao==="CONFIRMADO");
export default function CommercialPage({kind,identity,onIdentity,onNavigate,purchasePrefill,
 recordId=null,onRecord,onOpenRecord,onStartFrom,startFrom,onOpenPayables}:CommercialProps){
 const company=identity.active,verified=identity.stage==="verified"&&identity.source==="server"&&!!company;
 const demo=identity.stage==="preview"&&identity.source==="fixture"&&!!company;
 const ready=verified||demo,canWrite=!!company?.permissions.canWrite;
 const label=names[kind];
 const root="/api/v1/companies/"+encodeURIComponent(company?.id||"none");
 const endpoint=root+"/commercial/"+kind;
 const [demoState,setDemoState]=useState<DemoState>(()=>demoCommercial(company?.id||""));
 const [records,setRecords]=useState<RecordRow[]>(()=>demoCommercial(company?.id||"")[kind].map(x=>x.item));
 const [selected,setSelected]=useState<string|null>(null),[detail,setDetail]=useState<Detail|null>(null);
 const [screen,setScreen]=useState<"list"|"detail"|"new"|"costs">("list");
 const [search,setSearch]=useState(""),[query,setQuery]=useState("");
 const [cursor,setCursor]=useState<string|null>(null);
 const [parents,setParents]=useState<ParentOption[]>(()=>demoParents(company?.id||"",kind,demoState));
 const [supplierList,setSupplierList]=useState<Supplier[]>(()=>demoSuppliers(company?.id||""));
 const [parentId,setParentId]=useState(""),[available,setAvailable]=useState<ParentAvailable|null>(null);
 const [draft,setDraft]=useState<DraftLine[]>([]),[numero,setNumero]=useState("");
 const [supplierId,setSupplierId]=useState("");
 const [quoteOptions,setQuoteOptions]=useState<Quote[]>([]),[imported,setImported]=useState<{quote:Quote;rowId:string}|null>(null);
 const [importExtra,setImportExtra]=useState(""),[confirmLoss,setConfirmLoss]=useState(false),[quoteNotice,setQuoteNotice]=useState<string|null>(null);
 const [quotesBusy,setQuotesBusy]=useState(false),prefillHandled=useRef(false),startHandled=useRef(false);
 // UX-01: origem escolhida na ficha anterior; aparece fixa, sem lista para escolher de novo.
 const [fixedParent,setFixedParent]=useState<{id:string;label:string}|null>(null);
 // Saldo do empenho aberto: empenhado, já comprado e ainda sem compra (null: carregando; "error": sem conferência).
 const [lineBalance,setLineBalance]=useState<ParentAvailable|"error"|null>(null);
 // Demonstração: compras e licitação do andamento vêm da memória desta página.
 const demoPurchases=useMemo(()=>demo?demoState.purchases.map(x=>x.item):undefined,[demo,demoState]);
 const [costs,setCosts]=useState<CostForm>(blankCosts);
 const [loading,setLoading]=useState(false),[pending,setPending]=useState(false);
 const [error,setError]=useState<string|null>(null),[notice,setNotice]=useState<string|null>(null);
 const [refresh,setRefresh]=useState(0);
 const seq=useRef(0),parentSeq=useRef(0),intent=useRef<string|null>(null);
 const selectedNow=useRef<string|null>(null);
 const fetchJSON=useCallback(async<T,>(path:string,signal?:AbortSignal):Promise<T>=>{
  const res=await fetch(path,{credentials:"same-origin",cache:"no-store",
   signal,headers:{"accept":"application/json"}});
  if(!res.ok)throw Object.assign(new Error("http"),{status:res.status});
  return res.json() as Promise<T>;
 },[]);
 const loadList=useCallback(async(next:string|null=null)=>{
  if(!verified)return;
  const current=++seq.current;
  setLoading(true);setError(null);
  if(!next){setRecords([]);setCursor(null);}
  const params=new URLSearchParams({limit:"25"});
  if(query)params.set("q",query.slice(0,80));
  if(next)params.set("after",next);
  try{
   const result=await fetchJSON<{items:unknown[];nextCursor:string|null}>(endpoint+"?"+params);
   if(!Array.isArray(result.items)||result.items.length>25||
      !result.items.every(isRecord)||!((typeof result.nextCursor==="string")||result.nextCursor===null))
    throw new Error("invalid_commercial_contract");
   if(current===seq.current){
    setRecords(old=>next?[...old,...result.items as RecordRow[]]:result.items as RecordRow[]);
    setCursor(result.nextCursor);
   }
  }catch(e){if(current===seq.current)setError(errors((e as {status?:number}).status));}
  finally{if(current===seq.current)setLoading(false);}
 },[verified,query,fetchJSON,endpoint]);
 const loadDetail=useCallback(async(id:string)=>{
  if(!verified)return;
  const current=++seq.current;setLoading(true);setDetail(null);setError(null);
  try{
   const result=await fetchJSON<unknown>(endpoint+"/"+encodeURIComponent(id));
   if(!isDetail(result))throw new Error("invalid_detail_contract");
   if(current===seq.current&&selectedNow.current===id)setDetail(result);
  }catch(e){if(current===seq.current)setError(errors((e as {status?:number}).status));}
  finally{if(current===seq.current)setLoading(false);}
 },[verified,endpoint,fetchJSON]);
 useEffect(()=>{const t=setTimeout(()=>setQuery(search.trim()),220);return()=>clearTimeout(t);},[search]);
 useEffect(()=>{if(verified&&screen==="list")void loadList();return()=>{seq.current++;};},
  [verified,screen,loadList,refresh]);
 useEffect(()=>{if(verified&&screen==="detail"&&selected)void loadDetail(selected);return()=>{seq.current++;};},
  [verified,screen,selected,loadDetail,refresh]);
 const reset=()=>{intent.current=null;setError(null);setNotice(null);};
 const back=(push=true)=>{parentSeq.current++;setImported(null);setQuoteOptions([]);setQuoteNotice(null);selectedNow.current=null;setSelected(null);setDetail(null);setScreen("list");setFixedParent(null);reset();
  if(push)onRecord?.(null);};
 function open(id:string,push=true,state:DemoState=demoState){
  reset();selectedNow.current=id;setSelected(id);setScreen("detail");setFixedParent(null);
  if(demo)setDetail(state[kind].find(x=>x.item.id===id)||null);
  if(push)onRecord?.(id);
 }
 // UX-01: /empenhos/<id> e /compras/<id> abrem a ficha; voltar/avançar do navegador acompanha.
 useEffect(()=>{
  if(!ready)return;
  if(recordId&&recordId!==selectedNow.current)open(recordId,false);
  else if(!recordId&&selectedNow.current)back(false);
 },[recordId,ready]);// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{
  setLineBalance(null);
  if(kind!=="commitments"||screen!=="detail"||!detail)return;
  if(demo){setLineBalance(demoAvailable(company!.id,"purchases",detail.item.id,demoState)??"error");return;}
  if(!verified)return;
  let alive=true;
  fetchJSON<unknown>(root+"/commercial/commitments/"+encodeURIComponent(detail.item.id)+"/available")
   .then(a=>{if(alive)setLineBalance(isAvailable(a)?a:"error");})
   .catch(()=>{if(alive)setLineBalance("error");});
  return ()=>{alive=false;};
 },[kind,screen,detail,demo,verified,root,fetchJSON]);// eslint-disable-line react-hooks/exhaustive-deps
 async function start(initial?:typeof purchasePrefill,from?:StartFrom|null){
  if(!canWrite)return;
  if(selectedNow.current){selectedNow.current=null;setSelected(null);setDetail(null);onRecord?.(null);}
  setFixedParent(from?{id:from.parentId,label:from.label}:null);
  reset();setNumero("");setParentId("");setAvailable(null);setDraft([]);
  setSupplierId("");setParents([]);setSupplierList([]);setScreen("new");setImported(null);setImportExtra("");setConfirmLoss(false);setQuoteOptions([]);setQuoteNotice(null);
  if(demo){
   setParents(demoParents(company!.id,kind,demoState));
   setSupplierList(demoSuppliers(company!.id));
   if(from)void selectParent(from.parentId);
   return;
  }
  setLoading(true);
  try{
   const context=initial&&kind==="purchases"?await fetchJSON<QuoteCommercialContext>(root+"/tools/quotes/"+encodeURIComponent(initial.quoteId)+"/commercial"):null;
   const parentURL=kind==="commitments"?root+"/licitacoes?limit=50&state=active":
     root+"/commercial/commitments?limit=50";
   // Origem fixa: lida direto pelo código na consulta de saldo, sem depender da lista das 50 primeiras.
   const options=from?{items:[]}:context?{items:context.commitments.filter(x=>x.remaining_mil>0).map(x=>({...x,situacao:"CONFIRMADO"}))}:await fetchJSON<{items:unknown[]}>(parentURL);
   if(!Array.isArray(options.items)||options.items.length>(context?100:50))
    throw new Error("invalid_options");
   const list:ParentOption[]=options.items.map(raw=>{
    const option=parseParentOption(raw,kind);
    if(!option)throw new Error("invalid_option");
    return option;
   });
   setParents(list.filter((x,i)=>list.findIndex(y=>y.id===x.id)===i));
   const all:Supplier[]=[];
   if(kind==="purchases"){
    let after:string|null=null;
    do{const p=new URLSearchParams({state:"active",limit:"50"});if(after)p.set("after",after);
     const suppliers=await fetchJSON<{items:unknown[];nextCursor:string|null}>(root+"/fornecedores?"+p);
     if(!Array.isArray(suppliers.items)||suppliers.items.length>50)throw Error("invalid_suppliers");
     all.push(...suppliers.items.map(raw=>{const s=raw as Supplier;if(typeof s?.id!=="string"||typeof s?.nome!=="string")throw Error("invalid_supplier");return {id:s.id,nome:s.nome,ativo:s.ativo};}));
     after=suppliers.nextCursor;if(all.length>5000)throw Error("invalid_suppliers");
    }while(after);
    setSupplierList(all);
    if(context&&initial){
     if(!importableQuote(context.quote)||list.length===0){setQuoteNotice("A cotação não possui empenho confirmado com saldo disponível.");return;}
     const chosen=list.find(x=>x.id===initial.commitmentId)??(list.length===1?list[0]:null);
     if(chosen)await selectParent(chosen.id,context.quote,all);
     else {setQuoteOptions([context.quote]);setQuoteNotice("Selecione o empenho e importe a cotação compatível.");}
    }
   }
   if(from)await selectParent(from.parentId,undefined,kind==="purchases"?all:undefined);
  }catch(e){setError(errors((e as {status?:number}).status));}
  finally{setLoading(false);}
 }
 useEffect(()=>{if(verified&&canWrite&&kind==="purchases"&&purchasePrefill?.companyId===company?.id&&!prefillHandled.current){prefillHandled.current=true;void start(purchasePrefill);}},[verified,canWrite,kind,purchasePrefill,company?.id]);
 useEffect(()=>{if(ready&&canWrite&&startFrom?.page===kind&&startFrom.companyId===company?.id&&!startHandled.current){startHandled.current=true;void start(undefined,startFrom);}},[ready,canWrite,kind,startFrom,company?.id]);// eslint-disable-line react-hooks/exhaustive-deps
 function applyQuote(q:Quote,a:ParentAvailable,existing:DraftLine[],suppliers:Supplier[]){
  const matches=a.items.filter(x=>x.licitacao_item_id===q.item_licitacao_id&&x.remaining_mil>0);
  if(matches.length!==1||q.licitacao_id!==a.parent.licitacao_id)throw Error("Selecione um empenho compatível com esta cotação.");
  const row=matches[0];if(existing.some(x=>x.id!==row.id&&x.quantity.trim()))throw Error("Limpe as quantidades dos outros itens antes de importar uma cotação.");
  const next=importedDraft(q,row);setDraft(xs=>xs.map(x=>x.id===row.id?next.line:x));setImported({quote:q,rowId:row.id});setImportExtra(next.extra);setConfirmLoss(false);
  const supplier=matchSupplier(q.fornecedor_texto,suppliers);setSupplierId(supplier);setQuoteNotice(supplier?"Cotação importada. Confira fornecedor, quantidade e custos.":"Cotação importada. Selecione o fornecedor ativo e confira os custos.");
 }
 async function selectParent(id:string,initialQuote?:Quote,initialSuppliers?:Supplier[]){
  parentSeq.current++;
  setParentId(id);setAvailable(null);setDraft([]);reset();setImported(null);setImportExtra("");setConfirmLoss(false);setQuoteOptions([]);setQuoteNotice(null);setQuotesBusy(false);
  if(!id){setLoading(false);return;}
  if(demo){
   const a=demoAvailable(company!.id,kind,id,demoState);
   if(!a)setError("Não encontramos os itens desta origem nesta demonstração.");
   setAvailable(a);setDraft(a?.items.map(item=>blankLine(item,kind))||[]);return;
  }
  const generation=parentSeq.current;
  setLoading(true);
  const location=kind==="commitments"?root+"/commercial/tenders/"+encodeURIComponent(id)+"/available":
    root+"/commercial/commitments/"+encodeURIComponent(id)+"/available";
  try{
   const a=await fetchJSON<unknown>(location);
   if(!isAvailable(a))throw new Error("invalid_available");
   if(generation===parentSeq.current){
    const blanks=a.items.map(item=>blankLine(item,kind));setAvailable(a);setDraft(blanks);
    if(kind==="purchases"&&a.parent.licitacao_id){
     if(initialQuote)try{applyQuote(initialQuote,a,blanks,initialSuppliers??supplierList);}catch(e){setQuoteNotice(e instanceof Error?e.message:"Cotação não importada.");}
     setQuotesBusy(true);try{
      const list:Quote[]=[];let after:string|null=null;
      do{const p=new URLSearchParams({limit:"50",tenderId:a.parent.licitacao_id});if(after)p.set("after",after);
       const data=await fetchJSON<unknown>(root+"/tools/quotes?"+p);if(!validatedQuoteList(data))throw Error("Lista de cotações incompleta.");
       list.push(...data.items);after=data.nextCursor;if(list.length>5000)throw Error("Muitas cotações; não foi possível listar todas.");
      }while(after);
      if(generation===parentSeq.current)setQuoteOptions(list.filter(q=>importableQuote(q)&&a.items.some(x=>x.licitacao_item_id===q.item_licitacao_id&&x.remaining_mil>0)));
     }catch(e){if(generation===parentSeq.current)setQuoteNotice("Não foi possível consultar as cotações. O preenchimento manual continua disponível.");}
     finally{if(generation===parentSeq.current)setQuotesBusy(false);}
    }
   }
  }catch(e){if(generation===parentSeq.current)setError(errors((e as {status?:number}).status));}
  finally{if(generation===parentSeq.current)setLoading(false);}
 }
 const update=(id:string,k:"quantity"|"price",value:string)=>{setConfirmLoss(false);if(k==="quantity"&&imported?.rowId===id)setImportExtra("");setDraft(xs=>xs.map(x=>x.id===id?{...x,[k]:value}:x));};
 const rows=available?.items||[];
 const selectedLines=rows.flatMap(row=>{
  const value=draft.find(x=>x.id===row.id);
  const q=value?.quantity.trim()?integerMil(value.quantity):null;
  const price=value?.price.trim()?parseCents(value.price):null;
  return q!==null&&price!==null?[{parentItemId:row.id,quantidadeMil:q,valorUnitCent:price}]:[];
 });
 const total=sumValue(selectedLines.map(x=>({quantidade_mil:x.quantidadeMil,valor_unit_cent:x.valorUnitCent})));
 const importedLine=imported?selectedLines.find(x=>x.parentItemId===imported.rowId):null;
 const importedRow=imported?rows.find(x=>x.id===imported.rowId):null;
 const extra=importExtra.trim()?costValue(importExtra):null;
 const estimate=(()=>{try{return imported&&importedLine&&importedRow&&extra!==null&&typeof importedRow.valor_unit_cent==="number"?importedPurchaseEstimate(imported.quote,importedLine.quantidadeMil,importedLine.valorUnitCent,extra,importedRow.valor_unit_cent):null;}catch{return null;}})();
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(pending||!canWrite||!available||!isWriteable(kind,available))return;
  if(!numero.trim()||!parentId||(kind==="purchases"&&!supplierId)){
   setError(kind==="purchases"?"Informe o número do pedido, o empenho de origem e o fornecedor.":"Informe o número do empenho e a licitação de origem.");return;
  }
  const lines:typeof selectedLines=[];
  for(const row of rows){
   const x=draft.find(a=>a.id===row.id);
   if(!x?.quantity.trim())continue;
   const q=integerMil(x.quantity),price=parseCents(x.price);
   if(q===null||price===null||q>row.remaining_mil){
    setError("Confira as linhas: a quantidade deve ser maior que zero e caber no disponível, e o preço precisa estar preenchido.");
    return;
   }
   lines.push({parentItemId:row.id,quantidadeMil:q,valorUnitCent:price});
  }
  if(lines.length===0||lines.length>20){setError("Preencha a quantidade de pelo menos um item (até 20 itens por documento).");return;}
  if(imported&&(!estimate||extra===null||lines.length!==1||lines[0].parentItemId!==imported.rowId||(estimate.profitCent<0&&!confirmLoss))){setError("Confira a cotação importada, custos adicionais e eventual confirmação de prejuízo.");return;}
  const id=intent.current||a2SyntheticIntent(crypto.randomUUID());intent.current=id;
  const payload={intentId:id,parentId,expectedParentVersion:available.parent.versao,
   numero:numero.trim(),items:lines,...(kind==="purchases"?{fornecedorId:supplierId,...(imported&&extra!==null?{quoteImport:{quoteId:imported.quote.id,expectedRevision:imported.quote.revision??1,extraCostCent:extra,confirmLoss}}:{})}:{})};
  setPending(true);setError(null);setNotice(null);
  if(demo){
   const idNew="f5-demo-new-"+demoId(),supplier=demoSuppliers(company!.id).find(x=>x.id===supplierId);
   const parent=parents.find(x=>x.id===parentId);
   const data:RecordRow=kind==="commitments"?
    {id:idNew,numero:numero.trim(),licitacao_id:parentId,
     licitacao_numero:parent?.numero||"",orgao_nome:"Órgão fictício",situacao:"CONFIRMADO",
     versao:1,origem_dado:"NATIVO",conferencia:"VALIDADO"}:
    {id:idNew,numero:numero.trim(),numero_pedido:numero.trim(),empenho_id:parentId,
     empenho_numero:parent?.numero||"",fornecedor_id:supplierId,fornecedor_nome:supplier?.nome||"",
     situacao:"CONFIRMADA",versao:1,origem_dado:"NATIVO",conferencia:"VALIDADO"};
   const entries:Detail["items"]=lines.map((x,i)=>{
    const item=rows.find(y=>y.id===x.parentItemId)!;
    return kind==="commitments"?{
     id:idNew+"-"+i,empenho_id:idNew,licitacao_item_id:item.id,
     numero_item:item.numero_item,descricao_exigida:item.descricao_exigida,unidade:item.unidade,
     quantidade_ganha_mil:item.quantidade_ganha_mil||0,resultado:"GANHO",
     quantidade_mil:x.quantidadeMil,valor_unit_cent:x.valorUnitCent,versao:1,origem_dado:"NATIVO"
    }:{
     id:idNew+"-"+i,compra_id:idNew,empenho_item_id:item.id,
     licitacao_item_id:"demo-linked-item",numero_item:item.numero_item,
     descricao_exigida:item.descricao_exigida,unidade:item.unidade,
     quantidade_mil:x.quantidadeMil,valor_unit_cent:x.valorUnitCent,versao:1,origem_dado:"NATIVO"
    };
   });
   const detailNew:Detail={item:data,items:entries};
   setDemoState(old=>({...old,[kind]:[detailNew,...old[kind]]}));
   setRecords(old=>[data,...old]);setSelected(idNew);selectedNow.current=idNew;
   setDetail(detailNew);setScreen("detail");intent.current=null;setFixedParent(null);onRecord?.(idNew);
   setNotice((kind==="commitments"?"Empenho registrado":"Compra registrada")+" só nesta demonstração. Nada foi gravado.");
   setPending(false);return;
  }
  try{
   const res=await fetch(endpoint,{method:"POST",credentials:"same-origin",cache:"no-store",
    headers:{"content-type":"application/json","accept":"application/json",...a2SyntheticHeaders()},
    body:JSON.stringify(payload)});
   if(!res.ok)throw Object.assign(new Error("post_failed"),{status:res.status});
   const data=await res.json() as {intentId?:string;empenhoId?:string;compraId?:string;replayed?:boolean};
   if(data.intentId!==id)throw new Error("intent_unconfirmed");
   intent.current=null;
   const createdId=data.empenhoId||data.compraId;
   if(createdId&&!data.replayed){
    open(createdId);
    setNotice(kind==="commitments"?"Empenho registrado. Quando for comprar, use Registrar compra deste empenho.":
     "Compra registrada. Nenhum boleto ou nota fiscal foi criado.");
   }else{
    setScreen("list");setSelected(null);setDetail(null);setFixedParent(null);setRefresh(v=>v+1);
    setNotice((kind==="commitments"?"Este empenho":"Esta compra")+" já estava registrad"+(kind==="commitments"?"o":"a")+". Nada foi duplicado; confira na lista.");
   }
  }catch(err){setError(errors((err as {status?:number}).status,true));}
  finally{setPending(false);}
 }
 function beginCosts(){
  if(!canWrite||!detail||kind!=="purchases"||detail.item.origem_dado!=="NATIVO")return;
  const x=detail.item;
  setCosts({frete:cents(x.frete_cent),outros:cents(x.outros_custos_cent),
   condicao:x.condicao_pagamento||"",dataCompra:x.data_compra||"",
   previsaoDespacho:x.previsao_despacho||"",previsaoEntrega:x.previsao_entrega||""});
  intent.current=null;setError(null);setNotice(null);setScreen("costs");
 }
 async function submitCosts(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(pending||!canWrite||!detail||kind!=="purchases")return;
  const frete=costValue(costs.frete),outros=costValue(costs.outros);
  if(frete===null||outros===null){setError("Confira frete e outros custos: use valores como 150,00.");return;}
  const intentId=intent.current||a2SyntheticIntent(crypto.randomUUID());intent.current=intentId;
  const payload={intentId,expectedVersion:detail.item.versao,
   freteCent:frete,outrosCustosCent:outros,condicaoPagamento:costs.condicao.trim()||null,
   dataCompra:costs.dataCompra||null,previsaoDespacho:costs.previsaoDespacho||null,
   previsaoEntrega:costs.previsaoEntrega||null};
  setPending(true);setError(null);setNotice(null);
  if(demo){
   const updated={...detail.item,versao:detail.item.versao+1,frete_cent:frete,
    outros_custos_cent:outros,condicao_pagamento:payload.condicaoPagamento,
    data_compra:payload.dataCompra,previsao_despacho:payload.previsaoDespacho,
    previsao_entrega:payload.previsaoEntrega};
   setDemoState(old=>({...old,purchases:old.purchases.map(row=>
    row.item.id===updated.id?{...row,item:updated}:row)}));
   setDetail({...detail,item:updated});setRecords(prev=>prev.map(x=>x.id===updated.id?updated:x));
   intent.current=null;setScreen("detail");setPending(false);
   setNotice("Custos e prazos salvos só nesta demonstração.");return;
  }
  try{
   const response=await fetch(endpoint+"/"+encodeURIComponent(detail.item.id),{
    method:"PATCH",credentials:"same-origin",cache:"no-store",
    headers:{"content-type":"application/json","accept":"application/json",...a2SyntheticHeaders()},
    body:JSON.stringify(payload)});
   if(!response.ok)throw Object.assign(new Error("cost_failed"),{status:response.status});
   const result=await response.json() as {intentId?:string;replayed?:boolean};
   if(result.intentId!==intentId)throw new Error("intent_unconfirmed");
   intent.current=null;setScreen("detail");setRefresh(n=>n+1);
   setNotice(result.replayed?"Já estava salvo. Nada foi duplicado.":
    "Custos e prazos salvos. Nenhum boleto foi criado.");
  }catch(error){setError(errors((error as {status?:number}).status,true));}
  finally{setPending(false);}
 }
 const displayed=demo?records.filter(x=>displayName(x).toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"))):records;
 const chosen=detail?.item;
 const demoTender=useMemo(()=>demo&&company&&chosen?.licitacao_id?
  demoAvailable(company.id,"commitments",chosen.licitacao_id,demoState):undefined,[demo,company?.id,chosen?.licitacao_id,demoState]);// eslint-disable-line react-hooks/exhaustive-deps
 return <div className="f5-page">
  <div className="page-intro">
   <div><p className="eyebrow">{label.step}</p><h1>{label.title}</h1>
    <p>{label.description}</p></div>
   <span className="intro-decoration" aria-hidden="true">{kind==="commitments"?<ClipboardList size={34}/>:<ShoppingCart size={34}/>}</span>
  </div>
  {(a2SyntheticOrigin(window.location.origin)||!verified)&&<Notice title={a2SyntheticOrigin(window.location.origin)?"Homologação A2 — empenhos/compras D1 HML":demo?"Demonstração sintética; sem persistência":"Escolha a empresa"}>
   {a2SyntheticOrigin(window.location.origin)?"Somente empenhos e compras fictícios, com números e campos textuais TESTE -. Sem fornecedores, endereços ou documentos reais; o Worker confere empresa, versões, saldos e idempotência.":
    demo?"Estes registros são fictícios e as ações existem somente na memória do navegador. Não criam dinheiro, boleto ou NF.":
    "Escolha uma empresa em Identidade e acesso para ver os empenhos e as compras dela."}
  </Notice>}
  {!ready?<Card className="f4-unavailable"><ShieldAlert size={25}/><h2>Selecione uma empresa autorizada</h2>
   <p>Os compromissos só são carregados após validar identidade e empresa.</p>
   <Button onClick={onIdentity}>Identidade e acesso <ArrowRight size={16}/></Button></Card>:<>
   <div className="f4-company"><span>{kind==="commitments"?<Building2 size={19}/>:<Truck size={19}/>}</span>
    <div><small>Empresa ativa</small><strong>{company!.name}</strong></div>
    {demo&&<Badge tone="warning">Exemplo</Badge>}
    <Button variant="ghost" onClick={onIdentity}>Trocar empresa</Button>
   </div>
   <div className="f5-switch" aria-label="Fluxo operacional">
    <Button variant={kind==="commitments"?"secondary":"ghost"} onClick={()=>onNavigate("commitments")}>
     <ClipboardList size={16}/> Empenhos</Button>
    <Button variant={kind==="purchases"?"secondary":"ghost"} onClick={()=>onNavigate("purchases")}>
     <ShoppingCart size={16}/> Compras</Button>
   </div>
   {error&&<p role="alert" className="f4-error">{error}</p>}
   {notice&&<p role="status" className="f4-success">{notice}</p>}
   {screen!=="list"&&<div className="f4-back"><Button variant="ghost" onClick={()=>back()} disabled={pending}>
    <ArrowLeft size={16}/> Voltar à lista</Button></div>}
   {screen==="list"&&<Card className="f4-list">
    <SectionHeading eyebrow={kind==="commitments"?"Notas de empenho recebidas":"Pedidos aos fornecedores"} title={label.title+" cadastrad"+(kind==="commitments"?"os":"as")}>
     <Button onClick={()=>void start()} disabled={!canWrite}><Plus size={16}/>{label.action}</Button>
    </SectionHeading>
    <div className="f4-filters">
     <label className="f4-search"><Search size={16}/><input type="search" aria-label={"Buscar "+label.title.toLowerCase()}
      value={search} onChange={e=>setSearch(e.target.value)}
      placeholder="Buscar número do documento" maxLength={80}/></label>
     <Button variant="ghost" onClick={()=>setRefresh(n=>n+1)} disabled={loading}>
      <RefreshCcw size={15}/> Atualizar</Button>
    </div>
    {loading?<Skeleton lines={4}/>:displayed.length===0?
     <EmptyState title={query?"Nada encontrado com essa busca":kind==="commitments"?"Nenhum empenho cadastrado ainda":"Nenhuma compra cadastrada ainda"}
      message={query?"Limpe a busca para ver todos.":kind==="commitments"?
       "Abra a licitação ganha em 1. Licitações e use Registrar empenho desta licitação, ou clique em Registrar empenho aqui.":
       "Abra o empenho em 2. Empenhos e use Registrar compra deste empenho, ou clique em Registrar compra aqui."}/>:
     <div className="table-scroll"><table className="f4-table"><thead><tr>
      <th>Número</th><th>{kind==="commitments"?"Licitação":"Empenho"}</th><th>{label.partner}</th><th>Situação</th><th>Ficha</th>
     </tr></thead><tbody>{displayed.map(x=><tr key={x.id}>
      <td><strong>{displayName(x)}</strong></td>
      <td>{kind==="commitments"?x.licitacao_numero:x.empenho_numero}</td>
      <td>{kind==="commitments"?x.orgao_nome:x.fornecedor_nome}</td>
      <td><Badge tone="success">{statusText(x.situacao)}</Badge></td>
      <td><Button variant="secondary" onClick={()=>open(x.id)}>Abrir ficha</Button></td>
     </tr>)}</tbody></table></div>}
    {!demo&&cursor&&<div className="f4-pagination">
     <Button variant="secondary" onClick={()=>void loadList(cursor)} disabled={loading}>Carregar mais</Button>
    </div>}
   </Card>}
   {screen==="detail"&&<>{loading?<Card><Skeleton lines={4}/></Card>:chosen&&detail?<>
    <Card className="f4-detail">
     <SectionHeading eyebrow={label.step+" · "+label.singular} title={displayName(chosen)}>
      <Badge tone="success">{statusText(chosen.situacao)}</Badge></SectionHeading>
     <div className="f4-origin">
      {kind==="commitments"?<>
       <span>Licitação de origem: <strong>{chosen.licitacao_numero||"—"}{chosen.orgao_nome?" · "+chosen.orgao_nome:""}</strong></span>
       {chosen.licitacao_id&&onOpenRecord&&<button type="button" className="f4-link-button"
        onClick={()=>onOpenRecord("tenders",chosen.licitacao_id!)}>Abrir licitação</button>}
      </>:<>
       <span>Empenho de origem: <strong>{chosen.empenho_numero||"—"}</strong></span>
       {chosen.empenho_id&&onOpenRecord&&<button type="button" className="f4-link-button"
        onClick={()=>onOpenRecord("commitments",chosen.empenho_id!)}>Abrir empenho</button>}
       {chosen.licitacao_id&&onOpenRecord&&<button type="button" className="f4-link-button"
        onClick={()=>onOpenRecord("tenders",chosen.licitacao_id!)}>Abrir licitação</button>}
      </>}
     </div>
     <div className="f4-detail-grid">
      <div><small>{kind==="commitments"?"Licitação":"Empenho"}</small><strong>{kind==="commitments"?chosen.licitacao_numero:chosen.empenho_numero}</strong></div>
      <div><small>{label.partner}</small><strong>{kind==="commitments"?chosen.orgao_nome:chosen.fornecedor_nome}</strong></div>
      <div><small>Itens</small><strong>{detail.items.length}</strong></div>
      <div><small>{kind==="purchases"?"Custo dos itens (fornecedor)":"Venda dos itens (órgão)"}</small><strong>{moneyText(sumValue(detail.items))}</strong></div>
     </div>
     <SectionHeading eyebrow="Item por item" title={kind==="commitments"?"Itens empenhados":"Itens comprados"}/>
     <div className="table-scroll"><table className="f4-table"><thead><tr>
      <th>Item</th><th>Produto</th><th>{kind==="commitments"?"Empenhado":"Comprado"}</th>
      <th>{kind==="purchases"?"Custo unitário de compra":"Preço unitário de venda"}</th><th>{kind==="purchases"?"Custo dos itens":"Total de venda"}</th>
     </tr></thead><tbody>{detail.items.map(item=>{
      return <tr key={item.id}>
      <td>{item.numero_item}</td><td className="f4-name">{item.descricao_exigida}</td>
      <td>{milToText(item.quantidade_mil)} {item.unidade}</td>
      <td>{moneyText(item.valor_unit_cent)}</td>
      <td>{moneyText(sumValue([item]))}</td>
     </tr>;})}</tbody></table></div>
     {kind==="commitments"&&canWrite&&onStartFrom&&chosen.situacao==="CONFIRMADO"&&chosen.origem_dado==="NATIVO"&&
      (lineBalance&&lineBalance!=="error"&&lineBalance.items.every(x=>x.remaining_mil===0)?
       <p className="f4-note">Todos os itens deste empenho já foram comprados.</p>:
       <div className="f4-next f4-next--compact">
        <strong>Próximo passo: registrar a compra ao fornecedor.</strong>
        <Button onClick={()=>onStartFrom({page:"purchases",parentId:chosen.id,
         label:displayName(chosen)+(chosen.orgao_nome?" · "+chosen.orgao_nome:"")})}>
         <Plus size={16}/> Registrar compra deste empenho</Button>
       </div>)}
     {kind==="purchases"&&!!detail.quoteOrigins?.length&&<section className="f9-memory"><h3>Cotação de origem</h3>{detail.quoteOrigins.map(o=><div key={o.compra_item_id}><strong>{o.descricao} · revisão {o.revisao}</strong><p>Venda formalizada: {moneyText(o.calculation.saleUnitCent)}/un. · Lucro estimado na criação: {moneyText(o.calculation.profitCent)}. Estimativa histórica, não resultado financeiro realizado.</p></div>)}</section>}
     {kind==="purchases"&&<p className="f4-note">O custo unitário exibido é o valor gravado nesta compra. Análises de precificação em Licitações são estimativas independentes e não alteram compras confirmadas. Confira os valores com o fornecedor antes de utilizá-los nos relatórios financeiros.</p>}
     {kind==="purchases"&&<section className="f5-cost-summary" aria-label="Custos da compra">
      <div className="f4-detail-grid">
       <div><small>Frete</small><strong>{moneyText(chosen.frete_cent)}</strong></div>
       <div><small>Outros custos</small><strong>{moneyText(chosen.outros_custos_cent)}</strong></div>
       <div><small>Pagamento</small><strong>{chosen.condicao_pagamento||"Não informado"}</strong></div>
       <div><small>Entrega prevista</small><strong>{chosen.previsao_entrega||"Não informada"}</strong></div>
      </div>
      {canWrite&&chosen.origem_dado==="NATIVO"&&<Button variant="secondary" onClick={beginCosts}>Editar custos e prazos</Button>}
     </section>}
     <p className="f4-note">Registrar {kind==="commitments"?"o empenho":"a compra"} não cria boletos, notas fiscais nem valores a receber. Envios e notas fiscais são as etapas 4 e 5.</p>
     {kind==="purchases"&&canWrite&&onStartFrom&&chosen.empenho_id&&chosen.situacao==="CONFIRMADA"&&
      <div className="f4-next f4-next--compact">
       <strong>Próximo passo: quando sair para o órgão, registrar o envio.</strong>
       <p>O envio é registrado pelo empenho e já mostra o que falta enviar desta compra.</p>
       <Button onClick={()=>onStartFrom({page:"shipments",parentId:chosen.empenho_id!,
        label:(chosen.empenho_numero||"Empenho")})}><Truck size={16}/> Registrar envio deste empenho</Button>
      </div>}
     {chosen.origem_dado==="LEGADO"&&<p className="f4-warning">Registro trazido do sistema anterior: não pode ser alterado aqui.</p>}
    </Card>
    {kind==="commitments"&&company&&<CommitmentProgress root={root} companyId={company.id} commitment={chosen}
     items={detail.items as CommitmentLine[]} purchased={lineBalance} verified={verified} demo={demo} canWrite={canWrite}
     demoPurchases={demoPurchases} demoTender={demoTender} onOpenRecord={onOpenRecord} onStartFrom={onStartFrom}
     onOpenPayables={onOpenPayables}/>}
    {kind==="purchases"&&<SupplierPayments suppliers={chosen.fornecedor_nome?[chosen.fornecedor_nome]:[]} onOpenPayables={onOpenPayables}/>}
    </>:<Card><EmptyState title="Ficha indisponível" message="Volte à lista e abra de novo. Se for de outra empresa, troque a empresa primeiro."/></Card>}</>}
   {screen==="costs"&&kind==="purchases"&&<Card className="f4-form-card">
    <SectionHeading eyebrow={"Compra "+(chosen?displayName(chosen):"")} title="Custos e prazos da compra"/>
    <Notice title="Custo não é quitação">Estes campos não geram boleto, título a pagar, pagamento nem nota fiscal.</Notice>
    <form className="f5-form" onSubmit={e=>void submitCosts(e)}>
     <label className="f4-field"><span>Frete R$ *</span><input aria-label="Frete R$ *"
      required value={costs.frete} onChange={e=>setCosts(v=>({...v,frete:e.target.value}))}/></label>
     <label className="f4-field"><span>Outros custos R$ *</span><input aria-label="Outros custos R$ *"
      required value={costs.outros} onChange={e=>setCosts(v=>({...v,outros:e.target.value}))}/></label>
     <label className="f4-field"><span>Condição de pagamento</span><input aria-label="Condição de pagamento"
      maxLength={300} value={costs.condicao} onChange={e=>setCosts(v=>({...v,condicao:e.target.value}))}/></label>
     <label className="f4-field"><span>Data da compra</span><input aria-label="Data da compra" type="date"
      value={costs.dataCompra} onChange={e=>setCosts(v=>({...v,dataCompra:e.target.value}))}/></label>
     <label className="f4-field"><span>Previsão de despacho</span><input aria-label="Previsão de despacho" type="date"
      value={costs.previsaoDespacho} onChange={e=>setCosts(v=>({...v,previsaoDespacho:e.target.value}))}/></label>
     <label className="f4-field"><span>Previsão de entrega</span><input aria-label="Previsão de entrega" type="date"
      value={costs.previsaoEntrega} onChange={e=>setCosts(v=>({...v,previsaoEntrega:e.target.value}))}/></label>
     <div className="f4-submit f5-full"><span>Não altera fornecedor nem quantidades.</span>
      <Button type="submit" disabled={!canWrite||pending}>{pending?"Salvando…":"Salvar custos e prazos"}</Button>
     </div>
    </form>
   </Card>}
   {screen==="new"&&<Card className="f4-form-card">
    <SectionHeading eyebrow={label.step} title={label.action}/>
    <p className="f4-guide">{kind==="commitments"?"Copie o número da nota de empenho e informe, item por item, a quantidade empenhada pelo órgão.":
     "Informe o número do pedido, o fornecedor e, item por item, a quantidade e o custo combinados com o fornecedor."}</p>
    <form className="f5-form" onSubmit={e=>void submit(e)}>
     {fixedParent?<div className="f4-field"><span>{label.parent} de origem</span>
      <strong className="f5-fixed-parent">{fixedParent.label}</strong></div>:
     <label className="f4-field"><span>{label.parent} de origem *</span>
      <select aria-label={label.parent+" de origem *"} required value={parentId}
       onChange={e=>void selectParent(e.target.value)}>
       <option value="">Selecione {kind==="commitments"?"a licitação":"o empenho"}</option>
       {parents.map(p=><option value={p.id} key={p.id}>{p.label}</option>)}</select>
     </label>}
     <label className="f4-field"><span>Número {kind==="purchases"?"da compra":"do empenho"} *</span>
      <input aria-label={"Número "+(kind==="purchases"?"da compra":"do empenho")+" *"} value={numero} required
       onChange={e=>setNumero(e.target.value)} maxLength={100} autoComplete="off"
       placeholder={kind==="commitments"?"Ex.: NE 2027/041":"Ex.: PED 2027/015"}/>
     </label>
     {kind==="purchases"&&<label className="f4-field"><span>Fornecedor ativo *</span>
      <select aria-label="Fornecedor ativo *" value={supplierId} required
       onChange={e=>setSupplierId(e.target.value)}>
       <option value="">Selecione fornecedor</option>{supplierList.map(s=><option value={s.id} key={s.id}>{s.nome}</option>)}
      </select></label>}
     {loading&&<div className="f5-full"><Skeleton lines={3}/></div>}
     {available&&<section className="f5-full" aria-label="Saldos quantitativos">
      <div className="f5-source"><Box size={18}/><div>
       <strong>{label.parent}: {available.parent.numero}</strong><small>Use vírgula para frações: 1,5</small>
      </div></div>
      {!isWriteable(kind,available)&&<p className="f4-error">{kind==="commitments"?"Esta licitação está encerrada, cancelada ou veio do sistema anterior sem conferência. Não dá para registrar empenho nela.":
       "Este empenho não está confirmado ou veio do sistema anterior. Não dá para registrar compra nele."}</p>}
      {kind==="purchases"&&<p className="f4-note">O valor unitário do empenho é o preço de venda ao órgão, não o custo da compra. Informe o custo unitário efetivamente cobrado pelo fornecedor.</p>}
      {kind==="purchases"&&verified&&<section className="f9-memory" aria-label="Importar cotação"><h3>Importar cotação</h3><p className="f4-note">Escolher uma cotação só preenche este formulário. A compra é salva quando você clicar em Registrar compra.</p><label className="f4-field"><span>Cotações compatíveis com o empenho</span><select aria-label="Importar cotação" disabled={pending||quotesBusy} value={imported?.quote.id??""} onChange={e=>{if(!e.target.value){setImported(null);setConfirmLoss(false);setQuoteNotice("Importação removida. Confira os valores preenchidos antes de registrar manualmente.");return;}const q=quoteOptions.find(x=>x.id===e.target.value);if(q&&available)try{applyQuote(q,available,draft,supplierList);}catch(err){setQuoteNotice(err instanceof Error?err.message:"Não foi possível importar.");}}}><option value="">{quotesBusy?"Consultando…":"Preenchimento manual"}</option>{quoteOptions.map(q=><option key={q.id} value={q.id}>{q.descricao} · {q.fornecedor_texto||"Sem fornecedor"} · {moneyText(q.custo_unit_cent)}/un. · rev. {q.revision??1}</option>)}{imported&&!quoteOptions.some(x=>x.id===imported.quote.id)&&<option value={imported.quote.id}>{imported.quote.descricao} · revisão {imported.quote.revision??1}</option>}</select></label>{quoteNotice&&<p role="status">{quoteNotice}</p>}{!quotesBusy&&!quoteOptions.length&&!imported&&<p className="f4-note">Nenhuma cotação v3 ativa vinculada aos itens com saldo.</p>}{imported&&<><p><strong>{imported.quote.descricao}</strong> · Revisão {imported.quote.revision??1}</p><p>Fornecedor cotado: {imported.quote.fornecedor_texto||"Não informado"}. Uma cotação por compra importada; compras manuais continuam aceitando vários itens.</p><label className="f4-field"><span>Frete e outros custos desta compra, sem DIFAL (R$) *</span><input aria-label="Custos adicionais da cotação importada" value={importExtra} onChange={e=>{setImportExtra(e.target.value);setConfirmLoss(false);}} disabled={pending} placeholder="0,00" required/></label>{!importExtra.trim()&&<p className="f4-note">Quantidade parcial: informe o custo adicional deste pedido, sem copiar automaticamente o total da cotação.</p>}{estimate&&<div className="f4-detail-grid"><div><small>Venda simulada na cotação/un.</small><strong>{moneyText(imported.quote.preco_venda_unit_cent)}</strong></div><div><small>Venda formalizada no empenho/un.</small><strong>{moneyText(estimate.saleUnitCent)}</strong></div><div><small>Tributos sobre aquisição</small><strong>{moneyText(estimate.purchaseTaxCent)}</strong></div><div><small>Custo total estimado da compra</small><strong>{moneyText(estimate.totalCostCent)}</strong></div><div><small>Lucro estimado</small><strong>{moneyText(estimate.profitCent)}</strong></div><div><small>Margem efetiva</small><strong>{estimate.actualMarginBps===null?"—":(estimate.actualMarginBps/100).toFixed(2).replace(".",",")+"%"}</strong></div></div>}{estimate?.belowTargetMargin&&<p className="f4-warning">Preço formalizado abaixo da margem desejada.</p>}{estimate&&estimate.profitCent<0&&<label><input type="checkbox" checked={confirmLoss} onChange={e=>setConfirmLoss(e.target.checked)} disabled={pending}/> Confirmo que aceito a compra com prejuízo estimado.</label>}<p className="f4-note">Os tributos e custos adicionais conferidos serão registrados em outros custos da compra. O valor de venda vem do empenho; ajuste a proposta na cotação antes da formalização. Não gera boleto ou pagamento.</p></>}</section>}
      <div className="table-scroll"><table className="f4-table f5-balance-table"><thead><tr>
       <th>Item</th><th>Descrição</th><th>{kind==="commitments"?"Ganho":"Empenhado"}</th>
       <th>{kind==="commitments"?"Já empenhado":"Já comprado"}</th><th>Disponível</th>
       <th>Nova quantidade</th><th>{kind==="purchases"?"Custo unitário da compra (R$)":"Valor unitário (R$)"}</th>
      </tr></thead><tbody>{rows.map(item=>{
       const line=draft.find(x=>x.id===item.id)||blankLine(item,kind);
       const won=item.quantidade_ganha_mil??item.quantidade_mil??0;
       return <tr key={item.id}><td>{item.numero_item}</td>
        <td className="f4-name">{item.descricao_exigida}</td>
        <td className="f4-num">{milToText(won)} {item.unidade}</td>
        <td className="f4-num">{milToText(item.allocated_mil)}</td>
        <td className="f4-num"><strong>{milToText(item.remaining_mil)}</strong></td>
        <td><input className="f5-cell-input" aria-label={"Nova quantidade item "+item.numero_item}
         value={line.quantity} disabled={!canWrite||item.remaining_mil===0||pending||!!(imported&&item.id!==imported.rowId)}
         onChange={e=>update(item.id,"quantity",e.target.value)} placeholder="0,000"/></td>
        <td><input className="f5-cell-input" aria-label={(kind==="purchases"?"Custo unitário item ":"Preço unitário item ")+item.numero_item}
         value={line.price} disabled={!canWrite||item.remaining_mil===0||pending||!!(imported&&item.id!==imported.rowId)}
         onChange={e=>update(item.id,"price",e.target.value)} placeholder="0,00"/></td>
       </tr>;
      })}</tbody></table></div>
      <p className="f4-note">Preencha a quantidade só nos itens deste documento. O Licita não aceita quantidade acima do disponível.</p>
     </section>}
     <div className="f4-submit f5-full">
      <div><strong>Total indicado: {moneyText(total)}</strong>
       <p className="f4-note">Soma das linhas preenchidas. Não é pagamento nem boleto.</p>
      </div>
      <Button type="submit" disabled={!canWrite||pending||loading||!available||
       !isWriteable(kind,available)||selectedLines.length===0||selectedLines.length>20||!!(imported&&(!estimate||selectedLines.length!==1||(estimate.profitCent<0&&!confirmLoss)))}>
       {pending?"Confirmando…":label.action} <ArrowRight size={16}/></Button>
     </div>
    </form>
   </Card>}
  </>}
 </div>;
}
