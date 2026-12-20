import {Fragment,useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import {a2SyntheticIntent,a2SyntheticHeaders,a2SyntheticOrigin} from "../hml/a2-synthetic";
import {ArrowLeft,FileText,PackageCheck,Plus,RefreshCcw,Truck} from "lucide-react";
import {statusText,type StartFrom} from "../navigation";
import {Badge,Button,Card,EmptyState,Notice,SectionHeading,Skeleton} from "../components/UI";
import {parseMoneyBRL} from "../finance/types";
import {integerMil} from "../tenders/types";
import {demoAvailable,demoCreate,demoFulfillment,demoParents,type DemoState} from "./fixtures";
import {lineTotal,milText,moneyText,rowAmount,validAvailable,validDetail,validList,
 type Available,type Detail,type DraftLine,type Props,type Row,type ParentOption,shipmentSource,shipmentConference,validParentPage} from "./types";

const moneyInput=(v:number|null|undefined)=>v==null?"":(v/100).toFixed(2).replace(".",",");
const dateText=(iso?:string|null)=>iso&&/^\d{4}-\d{2}-\d{2}/.test(iso)?
 iso.slice(8,10)+"/"+iso.slice(5,7)+"/"+iso.slice(0,4):null;
const name=(r:Row,invoices:boolean)=>invoices?(r.numero?(/^NF\b/i.test(r.numero)?"":"NF ")+r.numero:"Nota sem número ("+r.id.slice(0,8)+")"):
 (dateText(r.data_despacho)?"Envio de "+dateText(r.data_despacho):"Envio "+r.id.slice(0,8));
// UX-01: mensagens na língua da operação, sem códigos internos.
const errorText=(s?:number,write=false)=>{
 if(s===401)return "Sua sessão expirou. Abra Identidade e acesso e entre de novo.";
 if(s===403)return "Seu usuário não tem permissão para isso nesta empresa.";
 if(s===404)return "Não encontramos este registro. Ele pode ser de outra empresa ou ter acesso restrito.";
 if(s===409)return "Os dados mudaram ou a quantidade passou do que falta. Clique em Atualizar e confira antes de repetir.";
 if([400,413,415].includes(s||0))return "Confira quantidades, parcelas e campos preenchidos.";
 return write?"Não foi possível confirmar se foi salvo. Clique de novo no mesmo botão, sem mudar os campos: o Licita reconhece o mesmo pedido e não duplica.":
  "Não foi possível carregar agora. Clique em Atualizar em instantes.";
};
type Meta={situacao:string;transportadora:string;codigoRastreio:string;urlRastreio:string;
 dataDespacho:string;previsaoEntrega:string;dataEntrega:string;recebedor:string;enderecoEntrega:string;
 numero:string;serie:string;chaveAcesso:string;emissao:string;protocolo:string;apresentadaEm:string;observacoes:string};
const emptyMeta=():Meta=>({situacao:"DESPACHADO",transportadora:"",codigoRastreio:"",urlRastreio:"",
 dataDespacho:"",previsaoEntrega:"",dataEntrega:"",recebedor:"",enderecoEntrega:"",
 numero:"",serie:"",chaveAcesso:"",emissao:"",protocolo:"",apresentadaEm:"",observacoes:""});
const fromRow=(r:Row):Meta=>({...emptyMeta(),situacao:r.situacao,
 transportadora:r.transportadora||"",codigoRastreio:r.codigo_rastreio||"",urlRastreio:r.url_rastreio||"",
 dataDespacho:r.data_despacho||"",previsaoEntrega:r.previsao_entrega||"",dataEntrega:r.data_entrega||"",
 recebedor:r.recebedor||"",enderecoEntrega:r.endereco_entrega||"",numero:r.numero||"",
 serie:r.serie||"",chaveAcesso:r.chave_acesso||"",emissao:r.emissao||"",
 protocolo:r.protocolo||"",apresentadaEm:r.apresentada_em||"",observacoes:r.observacoes||""});
const nullable=(s:string)=>s.trim()||null;
export default function FulfillmentPage({kind,identity,onIdentity,onNavigate,
 recordId=null,onRecord,onOpenRecord,startFrom}:Props){
 const company=identity.active,preview=identity.stage==="preview"&&identity.source==="fixture"&&!!company;
 const verified=identity.stage==="verified"&&identity.source==="server"&&!!company;
 const writable=!!company?.permissions.canWrite,admin=!!company?.permissions.canApprove;
 const invoice=kind==="invoices",label=invoice?"Notas fiscais":"Envios",action=invoice?"Registrar nota fiscal":"Registrar envio";
 const step=invoice?"Etapa 5 de 7":"Etapa 4 de 7";
 const root="/api/v1/companies/"+encodeURIComponent(company?.id||"none");
 const endpoint=root+"/fulfillment/"+kind;
 const [demo,setDemo]=useState<DemoState>(()=>demoFulfillment(company?.id||""));
 const [rows,setRows]=useState<Row[]>(()=>demoFulfillment(company?.id||"")[kind].map(x=>x.item));
 const [screen,setScreen]=useState<"list"|"detail"|"new"|"metadata"|"rectify">("list");
 const [detail,setDetail]=useState<Detail|null>(null),[parents,setParents]=useState<ParentOption[]>([]);
 const [available,setAvailable]=useState<Available|null>(null),[parent,setParent]=useState(""),[parentCursor,setParentCursor]=useState<string|null>(null);
 const [draft,setDraft]=useState<DraftLine[]>([]),[parcels,setParcels]=useState("");
 const [meta,setMeta]=useState<Meta>(emptyMeta);
 const [accepted,setAccepted]=useState<Record<string,{yes:string;no:string;reason:string}>>({});
 const [reason,setReason]=useState(""),[rectLines,setRectLines]=useState<DraftLine[]>([]);
 const [rectParcels,setRectParcels]=useState("");
 const [query,setQuery]=useState(""),[filter,setFilter]=useState(""),[cursor,setCursor]=useState<string|null>(null);
 const [loading,setLoading]=useState(false),[pending,setPending]=useState(false),[message,setMessage]=useState<string|null>(null),[error,setError]=useState<string|null>(null);
 const [refresh,setRefresh]=useState(0),serial=useRef(0),sourceSeq=useRef(0),selected=useRef<string|null>(null),intent=useRef<string|null>(null);
 // UX-01: empenho escolhido na ficha do empenho; aparece fixo, sem lista para escolher de novo.
 const [fixedParent,setFixedParent]=useState<{id:string;label:string}|null>(null),startHandled=useRef(false);
 const intention=()=>{if(!intent.current)intent.current=a2SyntheticIntent(crypto.randomUUID());return intent.current;};
 const clear=()=>{setError(null);setMessage(null);intent.current=null;};
 const get=useCallback(async<T,>(url:string):Promise<T>=>{
  const response=await fetch(url,{credentials:"same-origin",cache:"no-store",headers:{accept:"application/json"}});
  if(!response.ok)throw Object.assign(new Error("request"),{status:response.status});
  return response.json() as Promise<T>;
 },[]);
 const mutate=useCallback(async(url:string,data:unknown,method="POST"):Promise<Record<string,unknown>>=>{
  const response=await fetch(url,{method,credentials:"same-origin",cache:"no-store",
   headers:{"content-type":"application/json","accept":"application/json",...a2SyntheticHeaders()},body:JSON.stringify(data)});
  if(!response.ok)throw Object.assign(new Error("request"),{status:response.status});
  return response.json() as Promise<Record<string,unknown>>;
 },[]);
 const load=useCallback(async(next:string|null=null)=>{
  if(!verified)return;
  const seq=++serial.current;setLoading(true);setError(null);
  if(!next){setRows([]);setCursor(null);}
  const params=new URLSearchParams({limit:"25"});
  if(filter)params.set("q",filter.slice(0,80));if(next)params.set("after",next);
  try{const result=await get<unknown>(endpoint+"?"+params);
   if(!validList(result))throw Error("invalid_list_contract");
   if(seq===serial.current){setRows(old=>next?[...old,...result.items]:result.items);setCursor(result.nextCursor);}
  }catch(e){if(seq===serial.current)setError(errorText((e as {status?:number}).status));}
  finally{if(seq===serial.current)setLoading(false);}
 },[verified,endpoint,filter,get]);
 const loadDetail=useCallback(async(id:string)=>{
  if(!verified)return;
  const seq=++serial.current;setLoading(true);setError(null);setDetail(null);
  try{const result=await get<unknown>(endpoint+"/"+encodeURIComponent(id));
   if(!validDetail(result))throw Error("invalid_detail_contract");
   if(seq===serial.current&&selected.current===id){setDetail(result);setAccepted({});}
  }catch(e){if(seq===serial.current)setError(errorText((e as {status?:number}).status));}
  finally{if(seq===serial.current)setLoading(false);}
 },[verified,endpoint,get]);
 useEffect(()=>{const t=setTimeout(()=>setFilter(query.trim()),220);return()=>clearTimeout(t);},[query]);
 useEffect(()=>{if(verified&&screen==="list")void load();
  return()=>{serial.current++;};},[verified,screen,load,refresh]);
 useEffect(()=>{if(verified&&screen==="detail"&&selected.current)void loadDetail(selected.current);
  return()=>{serial.current++;};},[verified,screen,loadDetail,refresh]);
 const back=(push=true)=>{sourceSeq.current++;setParentCursor(null);selected.current=null;setDetail(null);setScreen("list");setFixedParent(null);clear();
  if(push)onRecord?.(null);};
 function open(id:string,push=true){clear();setAccepted({});selected.current=id;setScreen("detail");setFixedParent(null);
  if(preview)setDetail(demo[kind].find(d=>d.item.id===id)||null);
  if(push)onRecord?.(id);}
 // UX-01: /envios/<id> e /notas-fiscais/<id> abrem a ficha; voltar/avançar do navegador acompanha.
 useEffect(()=>{
  if(!verified&&!preview)return;
  if(recordId&&recordId!==selected.current)open(recordId,false);
  else if(!recordId&&selected.current)back(false);
 },[recordId,verified,preview]);// eslint-disable-line react-hooks/exhaustive-deps
 async function loadParents(after:string|null=null,seq=sourceSeq.current){
  if(!writable||preview)return;
  setLoading(true);
  try{
   const url=root+"/commercial/commitments?limit=50"+(after?"&after="+encodeURIComponent(after):"");
   const result=await get<unknown>(url);
   if(!validParentPage(result))throw Error("invalid_parents");
   const more=result.items.filter(x=>x.situacao==="CONFIRMADO"&&x.origem_dado==="NATIVO")
    .map(x=>({id:x.id,numero:x.numero||x.id,versao:x.versao}));
   if(seq===sourceSeq.current){
    setParents(old=>after?[...old,...more.filter(x=>!old.some(y=>y.id===x.id))]:more);
    setParentCursor(result.nextCursor);
   }
  }catch(e){if(seq===sourceSeq.current)setError(errorText((e as {status?:number}).status));}
  finally{if(seq===sourceSeq.current)setLoading(false);}
 }
 async function start(from?:StartFrom|null){
  if(!writable)return;
  if(selected.current){selected.current=null;setDetail(null);onRecord?.(null);}
  const seq=++sourceSeq.current;
  clear();setScreen("new");setAvailable(null);setParent("");setDraft([]);setParcels("");setParents([]);
  setParentCursor(null);setFixedParent(from?{id:from.parentId,label:from.label}:null);
  // Origem fixa: o saldo é lido direto pelo código do empenho, sem depender da lista.
  if(from){await selectParent(from.parentId);return;}
  if(preview){setParents(demoParents(company!.id));return;}
  await loadParents(null,seq);
 }
 useEffect(()=>{
  if(startHandled.current||!startFrom||startFrom.page!==kind||!writable||(!verified&&!preview)||
   startFrom.companyId!==company?.id)return;
  startHandled.current=true;void start(startFrom);
 },[startFrom,kind,writable,verified,preview,company?.id]);// eslint-disable-line react-hooks/exhaustive-deps
 async function selectParent(id:string){
  const seq=++sourceSeq.current;
  clear();setParent(id);setAvailable(null);setDraft([]);
  if(!id){setLoading(false);return;}
  if(preview){const av=demoAvailable(company!.id,kind,id,demo);setAvailable(av);
   if(!av)setError("Este empenho não existe nesta demonstração. Escolha um empenho da lista.");
   setDraft(av?.items.map(x=>({id:x.id,quantidade:"",preco:moneyInput(x.valor_unit_cent)}))||[]);return;}
  setLoading(true);
  try{const result=await get<unknown>(root+"/fulfillment/commitments/"+encodeURIComponent(id)+
    (invoice?"/available-to-invoice":"/available-to-ship"));
   if(!validAvailable(result))throw Error("invalid_available_contract");
   if(seq===sourceSeq.current){setAvailable(result);
    setDraft(result.items.map(x=>({id:x.id,quantidade:"",preco:moneyInput(x.valor_unit_cent)})));}
  }catch(e){if(seq===sourceSeq.current)setError(errorText((e as {status?:number}).status));}
  finally{if(seq===sourceSeq.current)setLoading(false);}
 }
 const changeDraft=(id:string,field:"quantidade"|"preco",val:string)=>
  setDraft(xs=>xs.map(x=>x.id===id?{...x,[field]:val}:x));
 async function create(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!writable||pending||!available||!parent)return;
  if(available.parent.situacao!=="CONFIRMADO"||available.parent.origem_dado!=="NATIVO"){
   setError("Este empenho não está confirmado ou veio do sistema anterior. Não dá para registrar aqui.");return;}
  const lines:{parentItemId:string;quantidadeMil:number;valorUnitCent?:number}[]=[];
  for(const x of available.items){
   const d=draft.find(y=>y.id===x.id);if(!d?.quantidade.trim())continue;
   const q=integerMil(d.quantidade),price=invoice?parseMoneyBRL(d.preco):null;
   if(q===null||q>(x.remaining_mil||0)||(invoice&&price===null)){
    setError("Confira as quantidades (não podem passar do que falta) e os preços.");return;}
   lines.push({parentItemId:x.id,quantidadeMil:q,...(invoice?{valorUnitCent:price!}:{})});
  }
  if(lines.length<1||lines.length>20){setError("Preencha a quantidade em pelo menos 1 item (no máximo 20).");return;}
  const total=invoice?lineTotal(lines.map(x=>({quantidadeMil:x.quantidadeMil,valorUnitCent:x.valorUnitCent||0}))):null;
  const values=invoice?(parcels.trim()?parcels.split(";").map(x=>parseMoneyBRL(x.trim())):[total]):[];
  if(invoice&&(total===null||total<=0||values.length<1||values.length>12||values.some(x=>x===null)||
    values.reduce<number>((sum,x)=>sum+(x||0),0)!==total)){
   setError("As parcelas devem somar exatamente o valor dos itens (máximo 12).");return;}
  const id=intention(),payload={intentId:id,parentId:parent,expectedParentVersion:available.parent.versao,
   items:lines,...(invoice?{parcelasCent:values}:{})};
  setPending(true);setError(null);setMessage(null);
  if(preview){
   const doc=demoCreate(company!.id,kind,demo,parent,lines,values as number[]);
   setDemo(old=>({...old,[kind]:[doc,...old[kind]]}));setRows(old=>[doc.item,...old]);
   selected.current=doc.item.id;setDetail(doc);setScreen("detail");intent.current=null;setFixedParent(null);
   onRecord?.(doc.item.id);
   setMessage("Registro criado apenas na demonstração sintética.");setPending(false);return;
  }
  try{const result=await mutate(endpoint,payload);
   if(result.intentId!==id)throw Error("unconfirmed_intent");
   intent.current=null;
   const created=invoice?result.notaFiscalId:result.envioId;
   const done=invoice?"Nota fiscal registrada. As parcelas aparecem em 7. Recebimentos na conta; nada foi marcado como recebido.":
    "Envio registrado. Quando o órgão conferir, anote nesta ficha quanto aceitou e quanto recusou.";
   // UX-01: como no Apps Script, abre a ficha recém-criada. Repetição reconhecida volta à lista.
   if(typeof created==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(created)){open(created);setMessage(done);}
   else{setScreen("list");setFixedParent(null);setRefresh(x=>x+1);setMessage(done);}
  }catch(err){setError(errorText((err as {status?:number}).status,true));}
  finally{setPending(false);}
 }
 function startMeta(){if(!detail||!writable)return;
  clear();setMeta(fromRow(detail.item));setScreen("metadata");}
 async function saveMeta(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!detail||pending||!writable)return;
  const id=intention(),record=detail.item;
  const fields=invoice?{numero:nullable(meta.numero),serie:nullable(meta.serie),
   chaveAcesso:nullable(meta.chaveAcesso),emissao:nullable(meta.emissao),
   protocolo:nullable(meta.protocolo),apresentadaEm:nullable(meta.apresentadaEm),
   observacoes:nullable(meta.observacoes)}:
   {situacao:meta.situacao,transportadora:nullable(meta.transportadora),
    codigoRastreio:nullable(meta.codigoRastreio),urlRastreio:nullable(meta.urlRastreio),
    dataDespacho:nullable(meta.dataDespacho),previsaoEntrega:nullable(meta.previsaoEntrega),
    dataEntrega:nullable(meta.dataEntrega),recebedor:nullable(meta.recebedor),
    enderecoEntrega:nullable(meta.enderecoEntrega),observacoes:nullable(meta.observacoes)};
  if(!invoice&&meta.situacao==="ENTREGUE"){
   if(!shipmentConference(detail.items).complete){
    setError("Antes de marcar Entregue, anote em cada item quanto o órgão aceitou e quanto recusou, até somar o que foi enviado.");return;
   }
   if(!meta.dataEntrega){setError("Informe a data da entrega para concluir a conferência.");return;}
  }
  setPending(true);setError(null);
  if(preview){
   const item:Row={...record,versao:record.versao+1,...(invoice?
    {numero:nullable(meta.numero),serie:nullable(meta.serie),emissao:nullable(meta.emissao)}:
    {situacao:meta.situacao,transportadora:nullable(meta.transportadora),
     codigo_rastreio:nullable(meta.codigoRastreio),data_despacho:nullable(meta.dataDespacho),
     previsao_entrega:nullable(meta.previsaoEntrega),data_entrega:nullable(meta.dataEntrega)})};
   const next={...detail,item};setDetail(next);
   setDemo(old=>({...old,[kind]:old[kind].map(x=>x.item.id===item.id?next:x)}));
   setRows(old=>old.map(x=>x.id===item.id?item:x));setScreen("detail");
   intent.current=null;setPending(false);setMessage("Dados alterados somente na demonstração.");return;
  }
  try{const result=await mutate(endpoint+"/"+encodeURIComponent(record.id)+"/metadata",
    {intentId:id,expectedVersion:record.versao,...fields},"PATCH");
   if(result.intentId!==id)throw Error("unconfirmed_intent");
   intent.current=null;setScreen("detail");setRefresh(x=>x+1);
   setMessage(invoice?"Dados da nota salvos.":"Dados do envio salvos.");
  }catch(err){setError(errorText((err as {status?:number}).status,true));}
  finally{setPending(false);}
 }
 function changeAcceptance(id:string,key:"yes"|"no"|"reason",value:string){
  const line=detail?.items.find(x=>x.id===id);
  if(!line)return;
  setAccepted(old=>({...old,[id]:{
   yes:old[id]?.yes??milText(line.quantidade_aceita_mil??0),
   no:old[id]?.no??milText(line.quantidade_recusada_mil??0),
   reason:old[id]?.reason??line.motivo_recusa??"",
   [key]:value}}));
 }
 async function saveAcceptance(lineId:string){
  if(!detail||pending||!writable||invoice)return;
  const item=detail.items.find(x=>x.id===lineId),draft=accepted[lineId];
  if(!item)return;
  const yes=draft?.yes??milText(item.quantidade_aceita_mil??0);
  const no=draft?.no??milText(item.quantidade_recusada_mil??0);
  const qYes=yes==="0"?0:integerMil(yes),qNo=no==="0"?0:integerMil(no);
  const reason=draft?.reason??item.motivo_recusa??"";
  if(qYes===null||qNo===null||qYes+qNo<=0||qYes+qNo>item.quantidade_mil||
   (qNo>0&&reason.trim().length<3)||(qNo===0&&!!reason.trim())){
   setError("Quantidade aceita mais recusada não pode passar do que foi enviado, e a recusa precisa de motivo.");return;}
  const id=intention(),payload={intentId:id,envioId:detail.item.id,envioItemId:item.id,
   expectedVersion:item.versao||1,quantidadeAceitaMil:qYes,quantidadeRecusadaMil:qNo,
   motivoRecusa:qNo>0?reason.trim():null};
  setPending(true);setError(null);
  if(preview){
   const next:Detail={...detail,items:detail.items.map(x=>x.id===lineId?
    {...x,quantidade_aceita_mil:qYes,quantidade_recusada_mil:qNo,
     motivo_recusa:payload.motivoRecusa,versao:(x.versao||1)+1}:x)};
   setDetail(next);setDemo(old=>({...old,shipments:old.shipments.map(x=>x.item.id===detail.item.id?next:x)}));
   intent.current=null;setPending(false);setMessage("Aceite salvo somente na demonstração.");return;
  }
  try{const result=await mutate(endpoint+"/"+encodeURIComponent(detail.item.id)+"/acceptances",payload);
   if(result.intentId!==id)throw Error("unconfirmed_intent");
   intent.current=null;setRefresh(x=>x+1);setMessage("Conferência do item salva.");
  }catch(e){setError(errorText((e as {status?:number}).status,true));}
  finally{setPending(false);}
 }
 async function confirm(){
  if(!detail||pending||!invoice||!writable)return;
  const id=intention(),payload={intentId:id,notaFiscalId:detail.item.id,expectedVersion:detail.item.versao};
  setPending(true);setError(null);
  if(preview){
   const next={...detail,selo:{id:"f6-demo-seal",numero_versao_nf:detail.item.versao,
    valor_documento_cent:detail.item.valor_documento_cent||0}};
   setDetail(next);setDemo(old=>({...old,invoices:old.invoices.map(x=>x.item.id===detail.item.id?next:x)}));
   intent.current=null;setPending(false);setMessage("Valores confirmados apenas na demonstração; nada foi recebido.");return;
  }
  try{const result=await mutate(endpoint+"/"+encodeURIComponent(detail.item.id)+"/confirm",payload);
   if(result.intentId!==id)throw Error("unconfirmed_intent");
   intent.current=null;setRefresh(x=>x+1);setMessage("Valores da nota confirmados. Nada foi marcado como recebido.");
  }catch(e){setError(errorText((e as {status?:number}).status,true));}
  finally{setPending(false);}
 }
 function startRectify(){
  if(!detail||!invoice||!admin||!detail.selo)return;
  clear();setReason("");setRectLines(detail.items.map(x=>({
   id:x.empenho_item_id||"",quantidade:milText(x.quantidade_mil),
   preco:moneyInput(x.valor_unit_cent)})));
  setRectParcels((detail.parcelas||[]).filter(x=>!x.cancelada)
   .map(x=>moneyInput(x.valor_bruto_cent)).join("; "));setScreen("rectify");
 }
 async function rectify(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!detail||pending||!invoice||!admin)return;
  const items=rectLines.map(x=>({empenhoItemId:x.id,quantidadeMil:integerMil(x.quantidade),
   valorUnitCent:parseMoneyBRL(x.preco)}));
  const total=items.every(x=>x.quantidadeMil!==null&&x.valorUnitCent!==null)?
   lineTotal(items.map(x=>({quantidadeMil:x.quantidadeMil!,valorUnitCent:x.valorUnitCent!}))):null;
  const installment=rectParcels.split(";").map(x=>parseMoneyBRL(x.trim()));
  if(reason.trim().length<5||total===null||installment.length<1||installment.length>12||
   installment.some(x=>x===null)||installment.reduce<number>((sum,x)=>sum+(x||0),0)!==total){
   setError("Escreva o motivo e confira itens e parcelas: as parcelas precisam somar o valor dos itens.");return;}
  const id=intention(),payload={intentId:id,notaFiscalOriginalId:detail.item.id,
   expectedVersion:detail.item.versao,motivo:reason.trim(),items,parcelasCent:installment};
  setPending(true);setError(null);
  if(preview){
   const old={...detail,item:{...detail.item,situacao:"CANCELADA"}};
   const newer:Detail={...detail,item:{...detail.item,id:"f6-preview-"+crypto.randomUUID(),
    numero:null,situacao:"EMITIDA",versao:1,valor_documento_cent:total},
    items:detail.items.map((x,i)=>({...x,id:"f6-new-item-"+i,
     quantidade_mil:items[i].quantidadeMil!,valor_unit_cent:items[i].valorUnitCent!})),
    parcelas:installment.map((v,i)=>({id:"f6-new-part-"+i,parcela:i+1,
     valor_bruto_cent:v!,cancelada:0,versao:1})),
    selo:{id:"f6-new-seal",numero_versao_nf:1,valor_documento_cent:total}};
   setDemo(s=>({...s,invoices:[newer,...s.invoices.map(x=>x.item.id===old.item.id?old:x)]}));
   setRows(s=>[newer.item,...s.map(x=>x.id===old.item.id?old.item:x)]);
   setDetail(newer);selected.current=newer.item.id;setScreen("detail");
   onRecord?.(newer.item.id);
   intent.current=null;setPending(false);setMessage("Correção fictícia; a nota original continua no histórico.");return;
  }
  try{const result=await mutate(endpoint+"/"+encodeURIComponent(detail.item.id)+"/rectify",payload);
   if(result.intentId!==id)throw Error("unconfirmed_intent");
   intent.current=null;setScreen("list");setRefresh(x=>x+1);onRecord?.(null);
   setMessage("Nota corrigida: a nova nota foi registrada e ligada à original, que continua no histórico.");
  }catch(err){setError(errorText((err as {status?:number}).status,true));}
  finally{setPending(false);}
 }
 if(!company||(!verified&&!preview))return <Card className="f4-unavailable">
  <SectionHeading title="Selecione uma empresa autorizada"/>
  <p>Envios e notas fiscais exigem sessão e empresa ativa.</p>
  <Button onClick={onIdentity}>Abrir identidade</Button></Card>;
 const hml=a2SyntheticOrigin(window.location.origin);
 const conference=!invoice&&detail?shipmentConference(detail.items):null;
 const legacy=(r:Row)=>r.origem_dado==="LEGADO";
 return <div className="f6-page">
  <div className="page-intro"><div><p className="eyebrow">{step}</p>
   <h1>{label}</h1><p>{invoice?"Registre a nota fiscal já emitida fora do Licita e as parcelas que o órgão vai pagar.":
   "Registre o que foi enviado ao órgão, acompanhe o rastreio e anote quanto o órgão aceitou ou recusou."}</p></div>
   {invoice?<FileText size={32}/>:<Truck size={32}/>}</div>
  {(hml||preview)&&<Notice title={hml?"Homologação A2 — envios e notas D1 HML":"Demonstração sintética"}>
   {hml?"Somente registros TESTE -, sem chave fiscal real, rastreio externo, documentos, contatos ou arquivos. Emissões e créditos reais permanecem proibidos; o Worker aplica as permissões.":
    "Demonstração sintética; sem persistência no banco."}</Notice>}
  <div className="f4-company"><span><PackageCheck size={21}/></span><div><small>Empresa ativa</small>
   <strong>{company.name}</strong></div>
   <Button variant="secondary" onClick={onIdentity}>Trocar empresa</Button></div>
  {error&&<div className="f4-error" role="alert">{error}</div>}
  {message&&<div className="f4-success" role="status">{message}</div>}
  {screen!=="list"&&<Button variant="ghost" onClick={()=>back()} className="f4-back">
   <ArrowLeft size={16}/> Voltar à lista</Button>}
  {screen==="list"&&<Card className="f4-list">
   <SectionHeading eyebrow={invoice?"Notas fiscais registradas":"Envios registrados"} title={label}>
    <Button disabled={!writable||pending} onClick={()=>void start()}><Plus size={15}/>{action}</Button>
   </SectionHeading>
   <div className="f4-filters"><label className="f4-field f6-search"><span>Buscar {invoice?"pelo número da nota":"pelo código de rastreio"}</span>
    <input type="search" aria-label="Buscar documentos" maxLength={80}
     value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <Button variant="secondary" onClick={()=>setRefresh(v=>v+1)}><RefreshCcw size={15}/>Atualizar</Button>
    {invoice&&onNavigate&&<Button variant="secondary" onClick={()=>onNavigate("receivables")}>Ver parcelas a receber</Button>}</div>
   {loading&&<Skeleton lines={3}/>}
   {!loading&&rows.length===0&&<EmptyState title={filter?"Nada encontrado com essa busca":invoice?"Nenhuma nota fiscal registrada ainda":"Nenhum envio registrado ainda"}
    message={filter?"Limpe a busca para ver todos.":"Abra o empenho em 2. Empenhos e use "+(invoice?"Registrar nota fiscal deste empenho":"Registrar envio deste empenho")+", ou clique em "+action+" aqui."}/>}
   {rows.length>0&&<div className="table-scroll"><table className="f4-table"><thead><tr>
    <th>{invoice?"Nota fiscal":"Envio"}</th><th>Empenho</th><th>Situação</th><th>{invoice?"Valor":"Rastreio"}</th><th>Ficha</th>
   </tr></thead><tbody>{rows.map(x=><tr key={x.id}>
    <td className="f4-name"><strong>{name(x,invoice)}</strong>{legacy(x)&&<small>Trazido do sistema anterior</small>}</td>
    <td>{x.empenho_numero||x.empenho_id}</td>
    <td><Badge tone={x.situacao==="CANCELADA"?"warning":"info"}>{statusText(x.situacao)}</Badge></td>
    <td>{invoice?moneyText(x.valor_documento_cent):(x.codigo_rastreio||"Não informado")}</td>
    <td><Button variant="secondary" onClick={()=>open(x.id)}>Abrir ficha</Button></td>
   </tr>)}</tbody></table></div>}
   {!!cursor&&<div className="f4-pagination"><Button disabled={loading} variant="secondary" onClick={()=>void load(cursor)}>Carregar mais</Button></div>}
  </Card>}
  {screen==="new"&&<Card className="f4-form-card"><SectionHeading eyebrow={step} title={action}/>
   <p className="f4-guide">{invoice?"Escolha o empenho, informe a quantidade e o preço de venda de cada item da nota e, se houver, as parcelas.":
    "Escolha o empenho e informe quanto de cada compra está saindo neste envio."}</p>
   {invoice&&<Notice title="Nota fiscal emitida fora do Licita">O Licita não emite NF-e. Emita a nota no emissor de sempre e registre aqui os itens e as parcelas. Depois, na ficha da nota, informe número, série e chave de acesso.</Notice>}
   <form className="f5-form" onSubmit={e=>void create(e)}>
    {fixedParent?<div className="f4-field f5-full"><span>Empenho de origem</span>
     <strong className="f5-fixed-parent">{fixedParent.label}</strong></div>:
    <label className="f4-field f5-full"><span>Empenho de origem *</span>
     <select required aria-label="Empenho de origem" value={parent} onChange={e=>void selectParent(e.target.value)}>
      <option value="">Selecione o empenho</option>
      {parents.map(x=><option key={x.id} value={x.id}>{x.numero}</option>)}</select></label>}
    {!fixedParent&&parentCursor&&<div className="f5-full"><Button type="button" variant="secondary" disabled={loading||pending} onClick={()=>void loadParents(parentCursor)}>Carregar mais empenhos</Button></div>}
    {loading&&<Skeleton lines={3}/>}
    {available&&<div className="f5-full"><p className="f4-note">
      {invoice?"A nota pode ser registrada antes da entrega. Parcelas são o que o órgão vai pagar, não dinheiro recebido.":
       "Só aparecem compras confirmadas deste empenho. A quantidade não pode passar do que ainda falta enviar."}</p>
     <div className="table-scroll"><table className="f4-table f5-balance-table"><thead><tr>
       <th>Item</th><th>Descrição</th>{!invoice&&<th>Compra / fornecedor</th>}<th>{invoice?"Falta faturar":"Falta enviar"}</th><th>{invoice?"Quantidade nesta nota":"Quantidade neste envio"}</th>
       {invoice&&<th>Preço de venda ao órgão (R$)</th>}</tr></thead>
      <tbody>{available.items.map(x=><tr key={x.id}><td>{x.numero_item}</td>
       <td className="f4-name">{x.descricao_exigida}</td>
       {!invoice&&<td>{shipmentSource(x)}</td>}
       <td>{milText(x.remaining_mil)} {x.unidade}</td>
       <td><input className="f5-cell-input" disabled={!writable||!x.remaining_mil}
        aria-label={"Nova quantidade item "+x.numero_item+(invoice?"":" · "+shipmentSource(x)+" · linha "+x.id)} value={draft.find(d=>d.id===x.id)?.quantidade||""}
        placeholder="0,000" onChange={e=>changeDraft(x.id,"quantidade",e.target.value)}/></td>
       {invoice&&<td><input className="f5-cell-input" disabled={!writable}
        aria-label={"Preço unitário item "+x.numero_item} value={draft.find(d=>d.id===x.id)?.preco||""}
        onChange={e=>changeDraft(x.id,"preco",e.target.value)}/></td>}</tr>)}</tbody></table></div>
     {available.items.length===0&&<p className="f4-note">{invoice?"Este empenho não tem itens.":"Este empenho ainda não tem compra confirmada. Registre a compra antes do envio."}</p>}
     {invoice&&<label className="f4-field f6-installments"><span>Parcelas (R$), separadas por ponto e vírgula</span>
      <input aria-label="Parcelas em R$" placeholder="Deixe vazio para parcela única. Ex.: 100,00; 200,00"
       value={parcels} onChange={e=>setParcels(e.target.value)}/></label>}
    </div>}
    <div className="f4-submit f5-full"><span>{invoice?"Registrar não emite a nota nem marca nada como recebido.":
     "Registrar não confirma a entrega: o aceite do órgão é anotado na ficha do envio."}</span>
     <Button type="submit" disabled={!writable||pending||!available}>{pending?"Registrando…":action}</Button></div>
   </form>
  </Card>}
  {screen==="detail"&&!detail&&!loading&&!error&&<Card><EmptyState title="Ficha indisponível" message="Volte à lista e abra de novo. Se for de outra empresa, troque a empresa primeiro."/></Card>}
  {screen==="detail"&&detail&&<>
   <Card className="f4-detail"><SectionHeading eyebrow={step+" · "+(invoice?"Nota fiscal":"Envio")} title={name(detail.item,invoice)}>
    <Badge tone={detail.item.situacao==="CANCELADA"?"warning":"info"}>{statusText(detail.item.situacao)}</Badge>
   </SectionHeading>
   <div className="f4-origin">
    <span>Empenho de origem: <strong>{detail.item.empenho_numero||"—"}</strong></span>
    {onOpenRecord&&detail.item.empenho_id&&<button type="button" className="f4-link-button"
     onClick={()=>onOpenRecord("commitments",detail.item.empenho_id)}>Abrir empenho</button>}
   </div>
   {invoice&&<p className="f4-note">Nota fiscal emitida fora do Licita. Esta ficha guarda os dados da nota e as parcelas; ela não comprova a emissão na SEFAZ. Valor faturado não é dinheiro recebido: o recebimento é marcado em cada parcela.</p>}
   {conference&&<p className="f4-note" role="status">Conferência de itens: {conference.decided} de {conference.total} conferidos pelo órgão. Para marcar como entregue, anote em cada item quanto o órgão aceitou e quanto recusou.</p>}
   <div className="f4-detail-grid"><div><small>Empenho</small><strong>{detail.item.empenho_numero||detail.item.empenho_id}</strong></div>
    <div><small>{invoice?"Total da nota":"Despacho"}</small><strong>{invoice?moneyText(detail.item.valor_documento_cent):
     (dateText(detail.item.data_despacho)||"Não informado")}</strong></div>
    <div><small>{invoice?"Emissão":"Entrega"}</small>
     <strong>{invoice?(dateText(detail.item.emissao)||"Não informada"):
      (dateText(detail.item.data_entrega)||(detail.item.previsao_entrega?"Previsão "+dateText(detail.item.previsao_entrega):"Não informada"))}</strong></div>
    <div><small>{invoice?"Valores conferidos":"Rastreio"}</small>
     <strong>{invoice?(detail.selo?"Sim, confirmados":"Ainda não"):(detail.item.codigo_rastreio||"Não informado")}</strong></div></div>
   <p className="f4-note">{invoice?
    ("Série: "+(detail.item.serie||"—")+" · chave de acesso: "+(detail.item.chave_acesso?"informada":"não informada")):
    ("Transportadora: "+(detail.item.transportadora||"não informada")+(detail.item.recebedor?" · recebido por "+detail.item.recebedor:""))}</p>
   {legacy(detail.item)&&<p className="f4-warning">Registro trazido do sistema anterior: não pode ser alterado aqui.</p>}
   <div className="f5-switch"><Button variant="secondary" onClick={startMeta}
     disabled={!writable||detail.item.origem_dado!=="NATIVO"||
      (invoice?!!detail.selo:detail.item.situacao!=="DESPACHADO")}>Editar dados</Button>
    {invoice&&<Button onClick={()=>void confirm()} disabled={!writable||pending||
      !!detail.selo||detail.item.situacao==="CANCELADA"}>Confirmar valores da nota</Button>}
    {invoice&&admin&&<Button variant="secondary" onClick={startRectify}
      disabled={!detail.selo||detail.item.situacao==="CANCELADA"}>Corrigir nota (administrador)</Button>}
   </div>
   {invoice&&!detail.selo&&detail.item.situacao!=="CANCELADA"&&<p className="f4-note">Confira número, itens e parcelas com a nota emitida e clique em Confirmar valores da nota. Depois disso, só um administrador pode corrigir.</p>}
   </Card>
   <Card className="f4-section"><SectionHeading title={invoice?"Itens da nota":"Itens enviados"} eyebrow={invoice?"Quantidades e valores":"Quanto o órgão aceitou ou recusou"}/>
    <div className="table-scroll"><table className="f4-table"><thead><tr>
     <th>Item</th><th>Descrição</th>{!invoice&&<th>Compra / fornecedor</th>}<th>{invoice?"Quantidade":"Enviado"}</th>
     {invoice?<th>Valor</th>:<><th>Aceito</th><th>Recusado</th></>}
    </tr></thead><tbody>{detail.items.map(x=><Fragment key={x.id}><tr><td>{x.numero_item}</td>
     <td className="f4-name">{x.descricao_exigida}</td>
     {!invoice&&<td>{shipmentSource(x)}</td>}
     <td>{milText(x.quantidade_mil)} {x.unidade}</td>
     {invoice?<td>{moneyText(rowAmount(x.quantidade_mil,x.valor_unit_cent||0))}</td>:<>
      <td>{milText(x.quantidade_aceita_mil)}</td><td>{milText(x.quantidade_recusada_mil)}
       <small>{x.motivo_recusa&&" · "+x.motivo_recusa}</small></td></>}</tr>
     {!invoice&&<tr className="f6-accept-row"><td colSpan={6}><div className="f6-accept">
       <strong className="f6-accept-title">Conferência do órgão, item {x.numero_item}</strong>
       <label className="f6-accept-field"><small>Quantas o órgão aceitou?</small>
       <input className="f5-cell-input" aria-label={"Aceita item "+x.numero_item+" · "+shipmentSource(x)+" · linha "+x.id}
        value={accepted[x.id]?.yes??milText(x.quantidade_aceita_mil??0)}
        onChange={e=>changeAcceptance(x.id,"yes",e.target.value)}
        disabled={!writable||detail.item.situacao!=="DESPACHADO"}/></label>
       <label className="f6-accept-field"><small>Quantas recusou?</small>
       <input className="f5-cell-input" aria-label={"Recusada item "+x.numero_item+" · "+shipmentSource(x)+" · linha "+x.id}
        value={accepted[x.id]?.no??milText(x.quantidade_recusada_mil??0)}
        onChange={e=>changeAcceptance(x.id,"no",e.target.value)}
        disabled={!writable||detail.item.situacao!=="DESPACHADO"}/></label>
       <label className="f6-accept-field"><small>Por que recusou?</small>
       <input aria-label={"Motivo de recusa item "+x.numero_item+" · "+shipmentSource(x)+" · linha "+x.id} placeholder="Só se houver recusa"
        value={accepted[x.id]?.reason??x.motivo_recusa??""}
        onChange={e=>changeAcceptance(x.id,"reason",e.target.value)}
        disabled={!writable||detail.item.situacao!=="DESPACHADO"}/></label>
       <Button variant="secondary" aria-label={"Salvar aceite de item "+x.numero_item+" · "+shipmentSource(x)+" · linha "+x.id}
        onClick={()=>void saveAcceptance(x.id)}
        disabled={!writable||pending||detail.item.situacao!=="DESPACHADO"}>Salvar</Button>
      </div></td></tr>}</Fragment>)}</tbody></table></div>
    {!invoice&&<p className="f4-note">Informe o total aceito e o total recusado do item, não só o que mudou. Unidade recusada conta como conferida, mas não como aceita.</p>}
   </Card>
   {invoice&&<Card className="f4-section"><SectionHeading title="Parcelas desta nota" eyebrow="Etapa 7 · o que o órgão vai pagar"/>
    <p className="f4-note">Parcela é o que o órgão deve pagar. O recebimento é marcado na ficha de cada parcela, depois de conferir o extrato.</p>
    <div className="table-scroll"><table className="f4-table"><thead><tr><th>Parcela</th><th>Valor</th><th>Estado</th><th>Ficha</th></tr></thead>
    <tbody>{(detail.parcelas||[]).map(x=><tr key={x.id}><td>{x.parcela}</td>
     <td>{moneyText(x.valor_bruto_cent)}</td><td>{x.cancelada?"Cancelada":"A receber"}</td>
     <td>{onOpenRecord&&!preview&&<Button variant="secondary" aria-label={"Abrir parcela "+x.parcela}
      onClick={()=>onOpenRecord("receivables",x.id)}>Abrir parcela</Button>}</td></tr>)}</tbody></table></div>
    {detail.retificacoes?.map(x=><div className="f4-origin" key={x.nota_substituta_id}>
     <span>{x.nota_original_id===detail.item.id?"Esta nota foi corrigida por outra nota.":"Esta nota corrige uma nota anterior."} Motivo: {x.motivo}</span>
     <button type="button" className="f4-link-button" onClick={()=>open(x.nota_original_id===detail.item.id?x.nota_substituta_id:x.nota_original_id)}>
      {x.nota_original_id===detail.item.id?"Abrir nota corrigida":"Abrir nota anterior"}</button></div>)}
   </Card>}
  </>}
  {screen==="metadata"&&detail&&<Card className="f4-form-card">
   <SectionHeading title={invoice?"Dados da nota fiscal":"Despacho e entrega"} eyebrow={step+" · "+name(detail.item,invoice)}/>
    {!invoice&&<p className="f4-note">Antes de marcar Entregue, anote em cada item quanto o órgão aceitou e quanto recusou, até completar a quantidade enviada. Recusa precisa de motivo, mas não impede encerrar a conferência.</p>}
   <form className="f5-form" onSubmit={e=>void saveMeta(e)}>
    {!invoice&&<label className="f4-field"><span>Situação</span>
     <select value={meta.situacao} onChange={e=>setMeta(x=>({...x,situacao:e.target.value}))}>
      <option value="DESPACHADO">Despachado</option>
      <option value="ENTREGUE" disabled={!shipmentConference(detail.items).complete}>Entregue (todos os itens conferidos)</option></select></label>}
    {(invoice?([["numero","Número da NF"],["serie","Série"],["chaveAcesso","Chave de acesso"],
     ["emissao","Data de emissão"],["protocolo","Protocolo"],["apresentadaEm","Data de apresentação"],
     ["observacoes","Observações"]] as const):([["transportadora","Transportadora"],
     ["codigoRastreio","Código de rastreio"],["urlRastreio","Link de rastreio (https://)"],
     ["dataDespacho","Data de despacho"],["previsaoEntrega","Previsão de entrega"],
     ["dataEntrega","Data da entrega"],["recebedor","Quem recebeu"],
     ["enderecoEntrega","Endereço de entrega"],["observacoes","Observações"]] as const))
    .map(([field,title])=><label className="f4-field" key={field}><span>{title}</span>
     <input aria-label={title} type={["emissao","apresentadaEm","dataDespacho","previsaoEntrega",
      "dataEntrega"].includes(field)?"date":"text"} value={meta[field]}
      onChange={e=>setMeta(x=>({...x,[field]:e.target.value}))}/></label>)}
    <div className="f4-submit f5-full"><span>As alterações ficam no histórico da ficha.</span>
     <Button disabled={!writable||pending} type="submit">{invoice?"Salvar dados da nota":"Salvar dados do envio"}</Button></div>
   </form></Card>}
  {screen==="rectify"&&detail&&invoice&&<Card className="f4-form-card">
   <SectionHeading title="Corrigir nota com valores confirmados" eyebrow="Somente administrador · a nota original fica no histórico"/>
   <Notice title="Sem apagar o passado">A correção cria uma nova nota, com itens e parcelas, e guarda a original no histórico.</Notice>
   <form className="f5-form" onSubmit={e=>void rectify(e)}>
    <label className="f4-field f5-full"><span>Por que corrigir? *</span><textarea
     aria-label="Motivo da retificação" required maxLength={2000} value={reason}
     onChange={e=>setReason(e.target.value)}/></label>
    <div className="f5-full table-scroll"><table className="f4-table"><thead>
     <tr><th>Item</th><th>Quantidade correta</th><th>Preço unitário correto (R$)</th></tr></thead>
     <tbody>{rectLines.map((x,i)=><tr key={x.id}><td>{detail.items[i]?.numero_item||i+1}</td>
      <td><input className="f5-cell-input" aria-label={"Quantidade retificada item "+(i+1)}
       value={x.quantidade} onChange={e=>setRectLines(v=>v.map(a=>a.id===x.id?{...a,quantidade:e.target.value}:a))}/></td>
      <td><input className="f5-cell-input" aria-label={"Preço retificado item "+(i+1)}
       value={x.preco} onChange={e=>setRectLines(v=>v.map(a=>a.id===x.id?{...a,preco:e.target.value}:a))}/></td>
      </tr>)}</tbody></table></div>
    <label className="f4-field f5-full"><span>Parcelas corretas (R$), separadas por ponto e vírgula</span>
     <input aria-label="Parcelas retificadas" value={rectParcels}
      onChange={e=>setRectParcels(e.target.value)}/></label>
    <div className="f4-submit f5-full"><span>Não é possível corrigir depois de marcar algum recebimento.</span>
     <Button type="submit" disabled={!admin||pending}>Corrigir nota e guardar a original</Button></div>
   </form></Card>}
 </div>;
}
