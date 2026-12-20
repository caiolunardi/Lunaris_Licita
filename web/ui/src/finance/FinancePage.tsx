import {useCallback,useEffect,useRef,useState,type FormEvent,type ReactNode} from "react";
import {a2SyntheticIntent,a2SyntheticHeaders,a2SyntheticOrigin} from "../hml/a2-synthetic";
import {ArrowRight,CalendarDays,CheckCircle2,ChevronRight,
 Landmark,Plus,RefreshCcw,Repeat2,Search,ShieldAlert,
 Undo2,WalletCards} from "lucide-react";
import {Badge,Button,Card,EmptyState,Notice,SectionHeading,Skeleton} from "../components/UI";
import {fictionalFinance,fictionalMonthly} from "./fixtures";
import {demoAccounts,demoSummary} from "../cash/fixtures";
import {validSummary as validCashSummary,type Summary as CashSummary} from "../cash/types";
import FlowMonthDashboard from "./FlowMonthDashboard";
import FinancialEvidence,{uploadFinanceEvidence,EVIDENCE_ACCEPT} from "../cash/FinancialEvidence";
import ActionDialog from "../components/ActionDialog";
import {roleText} from "../navigation";
/** AAAA-MM-DD em dd/mm/aaaa; outro formato aparece como veio. */
const brDate=(v:string|null|undefined)=>v&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v.slice(8,10)+"/"+v.slice(5,7)+"/"+v.slice(0,4):v||"Sem data";
import {dueForMonth,emptyRecurrence,emptyTitle,formatMoney,monthLocal,parseMoneyBRL,
 titleName,awaitingLegacyReview,awaitingPaidLegacyReview,pendingCents,titleOperable,titleEconomicsEditable,
 titleRevisable,ruleAwaitingLegacyReview,ruleOperable,todayLocal,financeMessage,
 type EditingAction,type FinanceProps,type MonthlySummary,type Payable,
 type PaymentHistory,type Recurrence,type RecurrenceForm,type TitleForm} from "./types";
type Detail={kind:"title";item:Payable;payments:PaymentHistory[]}|
 {kind:"recurrence";item:Recurrence;revisions:Record<string,unknown>[]};
type ActiveAction={kind:EditingAction;item:Payable|Recurrence;eventId?:string}|null;
const labels={
 overview:{title:"Fluxo mensal",eyebrow:"Balanço consolidado",sub:"Entradas, saídas e quanto sobra, separando projeções de dinheiro efetivamente movimentado."},
 titles:{title:"Contas a pagar",eyebrow:"Boletos e despesas avulsas",sub:"Vencimentos, baixas e despesas com ou sem boleto."},
 recurrences:{title:"Contas recorrentes",eyebrow:"Compromissos mensais",sub:"Regras para despesas repetidas, sem duplicar o título da competência."}
} as const;
const monthValid=(v:string)=>/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const validTitle=(x:unknown):x is Payable=>{
 const v=x as Partial<Payable>|null;
 return !!v&&typeof v.id==="string"&&typeof v.versao==="number"&&
  typeof v.situacao==="string"&&(v.tipo==="DIVERSO"||v.tipo==="FORNECEDOR");
};
const validRec=(x:unknown):x is Recurrence=>{
 const v=x as Partial<Recurrence>|null;
 return !!v&&typeof v.id==="string"&&typeof v.versao==="number"&&
  typeof v.beneficiario==="string"&&typeof v.dia_vencimento==="number";
};
const statusText=(s:Payable["situacao"])=>({
 ABERTO:"Em aberto",PAGO:"Pago",PAGO_LEGADO_SEM_BAIXA:"Pago histórico",
 PENDENTE_CONFERENCIA:"Pendente de conferência",INCONSISTENTE:"Inconsistente",
 CANCELADO:"Cancelado"
}[s]||s);
const statusTone=(s:Payable["situacao"]):"success"|"warning"|"danger"|"neutral"=>
 s==="PAGO"?"success":s==="ABERTO"?"warning":
 s==="CANCELADO"?"neutral":"danger";
const readable=(status:number,code?:string,detail?:string)=>financeMessage(status,code,detail);
const ruleStatus=(r:Recurrence)=>ruleAwaitingLegacyReview(r)?"Migrada · a conferir":
 r.estado==="ATIVA"?"Ativa":r.estado==="ENCERRADA"?"Encerrada":r.estado;
function Field({label,value,onChange,type="text",required=false,children,maxLength=180}:{
 label:string;value:string;onChange:(v:string)=>void;type?:string;required?:boolean;
 children?:ReactNode;maxLength?:number
}){
 return <label className="f3-field"><span>{label}</span>
  {children||<input type={type} value={value} onChange={e=>onChange(e.target.value)}
   required={required} maxLength={maxLength} autoComplete="off"/>}
 </label>;
}
function FinancialNotes(){
 return <div className="f3-caveat"><ShieldAlert size={17} aria-hidden="true"/>
  <span><strong>Previsão não é saldo bancário.</strong> Compromissos, pagamentos e recorrências têm históricos próprios. Comprovantes financeiros podem ser anexados ao Google Drive autorizado da empresa.</span>
 </div>;
}
export default function FinancePage({mode,identity,onIdentity,onNavigate,initialSearch=null}:FinanceProps){
 const company=identity.active,verified=identity.source==="server"&&identity.stage==="verified"&&!!company;
 const demo=identity.source==="fixture"&&identity.stage==="preview"&&!!company;
 const enabled=verified||demo,write=Boolean(company?.permissions.canWrite);
 const [month,setMonth]=useState(monthLocal);
 const [query,setQuery]=useState(initialSearch??""),[search,setSearch]=useState(initialSearch??"");
 const [stateFilter,setStateFilter]=useState("active");
 const [titles,setTitles]=useState<Payable[]>(()=>fictionalFinance(company?.id||"").titles);
 const [rules,setRules]=useState<Recurrence[]>(()=>fictionalFinance(company?.id||"").recurrences);
 const [payments,setPayments]=useState<Record<string,PaymentHistory[]>>(
  ()=>fictionalFinance(company?.id||"").payments);
 const [ends,setEnds]=useState<Record<string,string>>({});
 const [monthly,setMonthly]=useState<MonthlySummary|null>(null);
 const [cashMonthly,setCashMonthly]=useState<CashSummary|null>(null);
 const [overviewScope,setOverviewScope]=useState<string|null>(null);
 const [cursor,setCursor]=useState<string|null>(null);
 const [loading,setLoading]=useState(false),[loadingMore,setLoadingMore]=useState(false);
 const [error,setError]=useState<string|null>(null),[flash,setFlash]=useState<string|null>(null);
 const [detail,setDetail]=useState<Detail|null>(null),[detailLoading,setDetailLoading]=useState(false);
 const [newKind,setNewKind]=useState<"title"|"recurrence"|null>(null);
 const [titleForm,setTitleForm]=useState<TitleForm>(emptyTitle);
 const [ruleForm,setRuleForm]=useState<RecurrenceForm>(emptyRecurrence);
 const [action,setAction]=useState<ActiveAction>(null);
 const [actionValue,setActionValue]=useState(""),[actionDate,setActionDate]=useState(""),
       [reason,setReason]=useState(""),[actionMonth,setActionMonth]=useState(month);
 const [saving,setSaving]=useState(false),[refresh,setRefresh]=useState(0);
 const [proofFile,setProofFile]=useState<File|null>(null);
 const [detailNotice,setDetailNotice]=useState<{tone:"success"|"warning";text:string}|null>(null);
 const actionIntent=useRef<string|null>(null),requestGeneration=useRef(0);
 const listAbort=useRef<AbortController|null>(null);
 const base=company?"/api/v1/companies/"+encodeURIComponent(company.id)+"/finance":"";
 const titlesURL=base+"/titles",recURL=base+"/recurrences";
 const cashURL=company?"/api/v1/companies/"+encodeURIComponent(company.id)+"/cash/overview":"";
 useEffect(()=>{const id=setTimeout(()=>setSearch(query.trim()),250);return ()=>clearTimeout(id);},[query]);
 const resetEdit=()=>{setNewKind(null);setAction(null);setDetail(null);
  setError(null);actionIntent.current=null;};
 const requestJSON=useCallback(async<T,>(url:string,signal?:AbortSignal):Promise<T>=>{
  const result=await fetch(url,{cache:"no-store",credentials:"same-origin",signal,
    headers:{"accept":"application/json"}});
  if(!result.ok)throw Object.assign(new Error("fetch_rejected"),{status:result.status});
  return result.json() as Promise<T>;
 },[]);
 const load=useCallback(async(after:string|null=null)=>{
  if(!verified)return;
  const current=++requestGeneration.current;
  listAbort.current?.abort();const abort=new AbortController();listAbort.current=abort;
  if(after)setLoadingMore(true);
  else{setLoading(true);if(mode==="titles")setTitles([]);if(mode==="recurrences")setRules([]);
    if(mode==="overview"){setMonthly(null);setCashMonthly(null);setOverviewScope(null);}setCursor(null);}
  setError(null);
  try{
   if(mode==="overview"){
    // Duas leituras, mesmo tenant/competência. Falha fechada se uma fonte falhar.
    const [summary,cash]=await Promise.all([
     requestJSON<MonthlySummary>(base+"/monthly?month="+month,abort.signal),
     requestJSON<CashSummary>(cashURL+"?month="+month,abort.signal)
    ]);
    if(typeof summary.totalConhecidoCent!=="number"||!Array.isArray(summary.linhas)||
      !Array.isArray(summary.incompletos)||typeof summary.completo!=="boolean"||
      summary.competencia!==month||!validCashSummary(cash)||cash.month!==month)
      throw new Error("invalid_monthly_contract");
    if(current===requestGeneration.current){
      setMonthly(summary);setCashMonthly(cash);
      setOverviewScope(company!.id+":"+month);
     }
   }else{
    const params=new URLSearchParams({limit:"25",state:stateFilter});
    if(search)params.set("q",search.slice(0,80));
    if(after)params.set("after",after);
    if(mode==="titles")params.set("month",month);
    const data=await requestJSON<{items:unknown;nextCursor:string|null}>(
      (mode==="titles"?titlesURL:recURL)+"?"+params,abort.signal);
    const validator=mode==="titles"?validTitle:validRec;
    if(!Array.isArray(data.items)||data.items.length>25||
       !data.items.every(validator)||
       (data.nextCursor!==null&&typeof data.nextCursor!=="string"))
       throw new Error("invalid_list_contract");
    if(current===requestGeneration.current){
     if(mode==="titles")setTitles(old=>after?[...old,...data.items as Payable[]]:data.items as Payable[]);
     else setRules(old=>after?[...old,...data.items as Recurrence[]]:data.items as Recurrence[]);
     setCursor(data.nextCursor);
    }
   }
  }catch(e){
   if(current===requestGeneration.current&&!abort.signal.aborted){
    setError(mode==="overview"?"Não foi possível conciliar entradas e saídas. Nenhum valor foi substituído por zero.":readable((e as {status?:number}).status||503));
     setMonthly(null);setCashMonthly(null);
   }
  }finally{
   if(current===requestGeneration.current){setLoading(false);setLoadingMore(false);}
  }
 },[verified,mode,month,stateFilter,search,base,titlesURL,recURL,cashURL,requestJSON]);
 useEffect(()=>{
  if(verified)void load();
  return ()=>{requestGeneration.current++;listAbort.current?.abort();};
 },[verified,load,refresh]);
 useEffect(()=>{setStateFilter("active");setQuery(initialSearch??"");setSearch(initialSearch??"");setAction(null);
  setDetail(null);setNewKind(null);actionIntent.current=null;},[mode]);
 const normalized=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLocaleLowerCase("pt-BR");
 const displayedTitles=demo?titles.filter(t=>
   (t.recorrencia_id?t.competencia:t.vencimento?.slice(0,7))===month &&
   (stateFilter==="all"||stateFilter==="active"&&(t.situacao==="ABERTO"||awaitingLegacyReview(t))||
    stateFilter==="legacy"&&awaitingLegacyReview(t)||
    stateFilter==="paid"&&(t.situacao==="PAGO"||t.situacao==="PAGO_LEGADO_SEM_BAIXA")||
    stateFilter==="cancelled"&&t.situacao==="CANCELADO")&&
   (!search||normalized(titleName(t)).includes(normalized(search))||
    normalized(t.categoria_despesa||"").includes(normalized(search)))):titles;
 const displayedRules=demo?rules.filter(r=>
  (stateFilter==="all"||stateFilter==="active"&&r.estado==="ATIVA"||
   stateFilter==="ended"&&r.estado!=="ATIVA")&&
  (!search||normalized(r.beneficiario).includes(normalized(search)))):rules;
 const scopeVerified=overviewScope===company?.id+":"+month;
 const summary=demo?fictionalMonthly(titles,rules,month,ends):scopeVerified?monthly:null;
 const cashSummary=demo?demoSummary(company!.id,month,demoAccounts(company!.id,month)):
  scopeVerified?cashMonthly:null;
 async function openDetail(item:Payable|Recurrence,isTitle:boolean,keep=false){
  if(!keep){resetEdit();setDetailNotice(null);}
  setDetailLoading(true);
  if(demo){
   setDetail(isTitle?{kind:"title",item:item as Payable,payments:payments[item.id]||[]}:
    {kind:"recurrence",item:item as Recurrence,revisions:[]});
   setDetailLoading(false);return;
  }
  try{
   const data=await requestJSON<{item:unknown;payments?:PaymentHistory[];revisions?:Record<string,unknown>[]}>(
    (isTitle?titlesURL:recURL)+"/"+encodeURIComponent(item.id));
   if(!(isTitle?validTitle(data.item):validRec(data.item)))throw new Error("detail_contract");
   setDetail(isTitle?{kind:"title",item:data.item as Payable,payments:data.payments||[]}:
     {kind:"recurrence",item:data.item as Recurrence,revisions:data.revisions||[]});
  }catch(e){setError(readable((e as {status?:number}).status||503));}
  finally{setDetailLoading(false);}
 }
 const beginNew=(kind:"title"|"recurrence")=>{
  setTitleForm(emptyTitle());setRuleForm(emptyRecurrence());setNewKind(kind);
  setAction(null);setDetail(null);setError(null);setFlash(null);actionIntent.current=null;
 };
 const beginAction=(kind:EditingAction,item:Payable|Recurrence,eventId?:string)=>{
  setNewKind(null);setAction({kind,item,eventId});setError(null);setFlash(null);
  // R159C: saldo devido (inclui pagamento parcial do legado) e data de HOJE em São Paulo.
  setActionValue(kind==="pay"?String((pendingCents(item as Payable)||0)/100).replace(".",","):"");
  setActionDate(kind==="pay"?todayLocal():(item as Payable).vencimento||month+"-15");
  setActionMonth(month);setProofFile(null);setDetailNotice(null);
  setReason(kind==="notes"?((item as Payable).observacoes||""):"");actionIntent.current=null;
 };
 async function post(path:string,payload:Record<string,unknown>):Promise<{intentId:string;replayed?:boolean;paymentId?:string}>{
  const response=await fetch(path,{method:"POST",credentials:"same-origin",cache:"no-store",
   headers:{"content-type":"application/json","accept":"application/json",...a2SyntheticHeaders()},
   body:JSON.stringify(payload)});
  if(!response.ok){
   let code="",detail="";
   try{const j=await response.json() as {error?:unknown;detail?:unknown};
    code=typeof j.error==="string"?j.error:"";detail=typeof j.detail==="string"?j.detail:"";}catch{/* sem JSON */}
   throw Object.assign(new Error("write_rejected"),{status:response.status,code,detail});
  }
  return response.json() as Promise<{intentId:string;replayed?:boolean;paymentId?:string}>;
 }
 const failMessage=(e:unknown)=>{const x=e as {status?:number;code?:string;detail?:string};
  return readable(x.status||503,x.code,x.detail);};
 function writeSuccess(message:string){
  setFlash(message);setAction(null);setNewKind(null);setDetail(null);
  actionIntent.current=null;setRefresh(n=>n+1);
 }
 // R159C: após ação confirmada, a ficha continua aberta e é RECONSULTADA no servidor
 // (situação, saldo, histórico); a lista e o fluxo também são atualizados.
 function actionSuccess(message:string,tone:"success"|"warning"="success"){
  const item=action?.item,isTitle=!!action&&!["materialize","revise-value","end-after","confirm-legacy-rule"].includes(action.kind);
  setAction(null);actionIntent.current=null;setProofFile(null);setRefresh(n=>n+1);
  setDetailNotice({tone,text:message});
  if(item&&!demo)void openDetail(item,isTitle,true);
 }
 async function submitNew(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!write||saving||!newKind)return;
  const valor=parseMoneyBRL(newKind==="title"?titleForm.valor:ruleForm.valor);
  if(!valor){setError("Informe um valor maior que zero, com até duas casas decimais.");return;}
  const intentId=actionIntent.current||a2SyntheticIntent(crypto.randomUUID());actionIntent.current=intentId;
  setSaving(true);setError(null);
  if(demo){
   const id="f3-demo-created-"+crypto.randomUUID();
   if(newKind==="title"){
    const t:Payable={id,tipo:titleForm.tipo,
      beneficiario:titleForm.tipo==="DIVERSO"?titleForm.beneficiario:null,
      categoria_despesa:titleForm.tipo==="DIVERSO"?titleForm.categoriaDespesa:null,
      fornecedor_id:null,fornecedor_nome:titleForm.tipo==="FORNECEDOR"?titleForm.fornecedorNome:null,
      descricao_boleto:titleForm.descricao||null,valor_nominal_cent:valor,
      vencimento:titleForm.vencimento,recorrencia_id:null,competencia:null,
      observacoes:titleForm.observacoes||null,cancelado:0,pago_legado_status:null,
      origem_dado:"NATIVO",conferencia:"VALIDADO",versao:1,situacao:"ABERTO"};
    setTitles(v=>[...v,t]);
   }else{
    const r:Recurrence={id,beneficiario:ruleForm.beneficiario,
     categoria_despesa:ruleForm.categoriaDespesa,descricao_boleto:ruleForm.descricao||null,
     valor_atual_cent:valor,dia_vencimento:Number(ruleForm.dia),
     primeiro_vencimento:ruleForm.primeiroVencimento,ultima_competencia:null,
     estado:"ATIVA",origem_dado:"NATIVO",conferencia:"VALIDADO",versao:1};
    setRules(v=>[...v,r]);
   }
   writeSuccess("Lançamento criado somente na demonstração. Nada foi gravado.");setSaving(false);return;
  }
  try{
   const payload=newKind==="title"?
     {intentId,tipo:titleForm.tipo,
      ...(titleForm.tipo==="DIVERSO"?{beneficiario:titleForm.beneficiario,
       categoriaDespesa:titleForm.categoriaDespesa}:{fornecedorNome:titleForm.fornecedorNome}),
      descricao:titleForm.descricao||null,valorCent:valor,
      vencimento:titleForm.vencimento,observacoes:titleForm.observacoes||null}:
     {intentId,beneficiario:ruleForm.beneficiario,
      categoriaDespesa:ruleForm.categoriaDespesa,descricao:ruleForm.descricao||null,
      valorCent:valor,diaVencimento:Number(ruleForm.dia),
      primeiroVencimento:ruleForm.primeiroVencimento};
   const outcome=await post(newKind==="title"?titlesURL:recURL,payload);
   if(outcome.intentId!==intentId)throw Error("write_not_confirmed");
   writeSuccess(outcome.replayed?"Lançamento já confirmado; lista atualizada.":
      "Conta registrada.");
  }catch(error){setError(failMessage(error));}
  finally{setSaving(false);}
 }
 async function submitAction(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!action||!write||saving)return;
  const isTitle=["pay","undo","revise","cancel","notes","confirm-legacy"].includes(action.kind);
  const id=action.item.id,versao=action.item.versao;
  const intentId=actionIntent.current||a2SyntheticIntent(crypto.randomUUID());actionIntent.current=intentId;
  let url=(isTitle?titlesURL:recURL)+"/"+encodeURIComponent(id);
  let payload:Record<string,unknown>={intentId,expectedVersion:versao};
  if(action.kind==="pay"){
   const paid=parseMoneyBRL(actionValue);if(paid===null){setError("Valor pago inválido.");return;}
   url+="/payments";payload={...payload,valorPagoCent:paid,dataPagamento:actionDate};
  }else if(action.kind==="undo"){
   url+="/payments/"+encodeURIComponent(action.eventId||"")+"/undo";
   payload={...payload,motivo:reason.trim()};
  }else if(action.kind==="revise"){
   url+="/revise";const val=actionValue.trim()?parseMoneyBRL(actionValue):null;
   if(actionValue.trim()&&val===null){setError("Novo valor inválido.");return;}
   payload={...payload,...(val!==null?{novoValorCent:val}:{}),
    ...(actionDate?{novoVencimento:actionDate}:{}),motivo:reason.trim()};
  }else if(action.kind==="cancel"){
   url+="/cancel";payload={...payload,motivo:reason.trim()};
  }else if(action.kind==="confirm-legacy"||action.kind==="confirm-legacy-rule"){
   url+="/confirm-legacy";payload={...payload,motivo:reason.trim()};
  }else if(action.kind==="notes"){
   url+="/notes";payload={...payload,observacoes:reason.trim()};
  }else if(action.kind==="materialize"){
   url+="/materialize";payload={...payload,competencia:actionMonth};
  }else if(action.kind==="revise-value"){
   const val=parseMoneyBRL(actionValue);if(val===null){setError("Valor recorrente inválido.");return;}
   url+="/revise-value";
   payload={...payload,valorNovoCent:val,vigenteAPartir:actionMonth,motivo:reason.trim()};
  }else if(action.kind==="end-after"){
   url+="/end-after";payload={...payload,fimDepois:actionMonth,motivo:reason.trim()};
  }
  setError(null);setSaving(true);
  if(demo){
   if(isTitle){
    setTitles(old=>old.map(t=>{
     if(t.id!==id)return t;
     if(action.kind==="pay")return {...t,situacao:"PAGO",versao:t.versao+1};
     if(action.kind==="undo")return {...t,situacao:"ABERTO",versao:t.versao+1};
     if(action.kind==="revise")return {...t,valor_nominal_cent:actionValue?parseMoneyBRL(actionValue):t.valor_nominal_cent,
       vencimento:actionDate||t.vencimento,versao:t.versao+1};
     if(action.kind==="cancel")return {...t,situacao:"CANCELADO",cancelado:1,versao:t.versao+1};
     if(action.kind==="notes")return {...t,observacoes:reason.trim(),versao:t.versao+1};
     if(action.kind==="confirm-legacy")return {...t,conferencia:"VALIDADO",situacao:"ABERTO",versao:t.versao+1};
     return t;
    }));
    if(action.kind==="pay"){
     const event:PaymentHistory={id:"f3-demo-pay-"+crypto.randomUUID(),tipo:"QUITACAO",
      baixa_original_id:null,data_pagamento:actionDate,valor_pago_cent:parseMoneyBRL(actionValue),
      comprovante_documento_id:null,motivo:null,origem_dado:"NATIVO",conferencia:"VALIDADO",criado_em:null};
     setPayments(v=>({...v,[id]:[...(v[id]||[]),event]}));
    }
    if(action.kind==="undo"){
     const event:PaymentHistory={id:"f3-demo-undo-"+crypto.randomUUID(),tipo:"DESFAZIMENTO",
      baixa_original_id:action.eventId||null,data_pagamento:null,valor_pago_cent:null,
      comprovante_documento_id:null,motivo:reason,origem_dado:"NATIVO",conferencia:"VALIDADO",criado_em:null};
     setPayments(v=>({...v,[id]:[...(v[id]||[]),event]}));
    }
   }else{
    const rule=action.item as Recurrence;
    if(action.kind==="materialize"){
     const due=dueForMonth(actionMonth,rule.dia_vencimento);
     const t:Payable={id:"f3-demo-title-"+crypto.randomUUID(),tipo:"DIVERSO",
      beneficiario:rule.beneficiario,categoria_despesa:rule.categoria_despesa,
      fornecedor_id:null,fornecedor_nome:null,descricao_boleto:rule.descricao_boleto,
      valor_nominal_cent:rule.valor_atual_cent,vencimento:due,
      recorrencia_id:rule.id,competencia:actionMonth,observacoes:null,cancelado:0,
      pago_legado_status:null,origem_dado:"NATIVO",conferencia:"VALIDADO",versao:1,situacao:"ABERTO"};
     if(!titles.some(v=>v.recorrencia_id===rule.id&&v.competencia===actionMonth)){
      setTitles(v=>[...v,t]);
      setRules(v=>v.map(x=>x.id===id?{...x,ultima_competencia:actionMonth,versao:x.versao+1}:x));
     }else{setError("Competência já gerada nesta simulação.");setSaving(false);return;}
    }else if(action.kind==="revise-value"){
     setRules(v=>v.map(x=>x.id===id?{...x,valor_atual_cent:parseMoneyBRL(actionValue),versao:x.versao+1}:x));
    }else if(action.kind==="end-after"){
     setEnds(v=>({...v,[id]:actionMonth}));
     setRules(v=>v.map(x=>x.id===id?{...x,versao:x.versao+1}:x));
    }else if(action.kind==="confirm-legacy-rule"){
     setRules(v=>v.map(x=>x.id===id?{...x,estado:"ATIVA",conferencia:"VALIDADO",versao:x.versao+1}:x));
    }
   }
   writeSuccess("Ação simulada. Nenhum dado foi persistido.");setSaving(false);return;
  }
  let result:{intentId:string;replayed?:boolean;paymentId?:string};
  try{
   result=await post(url,payload);
   if(result.intentId!==intentId)throw Error("write_not_confirmed");
  }catch(error){setError(failMessage(error));setSaving(false);return;}
  const done:Record<EditingAction,[string,string]>={
   pay:["Pagamento registrado.","Pagamento já registrado anteriormente."],
   undo:["Pagamento desfeito. O valor voltou a ficar em aberto.","Este pagamento já havia sido desfeito."],
   revise:["Compromisso revisado.","Esta revisão já havia sido registrada."],
   cancel:["Compromisso cancelado.","Este cancelamento já havia sido registrado."],
   notes:["Observações atualizadas.","Observações já estavam registradas."],
   "confirm-legacy":["Título conferido. Agora ele pode ser pago e editado normalmente.","Este título já havia sido conferido."],
   "confirm-legacy-rule":["Regra conferida. Agora ela pode ser reajustada, gerar meses e ser encerrada.","Esta regra já havia sido conferida."],
   materialize:["Mês gerado como conta a pagar.","Este mês já havia sido gerado."],
   "revise-value":["Valor futuro reajustado.","Este reajuste já havia sido registrado."],
   "end-after":["Último mês definido.","O último mês já havia sido definido."]};
  const text=done[action.kind][result.replayed?1:0];
  // Comprovante opcional: o pagamento NÃO depende do envio; falha não desfaz nem repete a baixa.
  if(action.kind==="pay"&&proofFile&&result.paymentId&&company){
   const up=await uploadFinanceEvidence(company.id,"baixa",result.paymentId,proofFile);
   setSaving(false);
   if(up.ok)actionSuccess(text+" Comprovante anexado.");
   else actionSuccess(text+" O comprovante não foi enviado: "+up.message+
    " Anexe-o depois em “Histórico de pagamentos”, nesta ficha.","warning");
   return;
  }
  if(action.kind==="pay"&&proofFile&&result.replayed)
   {setSaving(false);actionSuccess(text+" Se o comprovante ainda não aparece, anexe-o em “Histórico de pagamentos”.","warning");return;}
  setSaving(false);actionSuccess(text);
 }
 const isRuleAction=(k:EditingAction)=>k==="materialize"||k==="revise-value"||k==="end-after"||k==="confirm-legacy-rule";
 const confirmLabel=(k:EditingAction)=>({pay:"Confirmar pagamento",undo:"Desfazer pagamento",revise:"Salvar revisão",
  cancel:"Cancelar conta",notes:"Salvar observações","confirm-legacy":"Confirmar conferência",
  "confirm-legacy-rule":"Confirmar conferência",materialize:"Gerar mês","revise-value":"Salvar reajuste",
  "end-after":"Definir último mês"} as Record<EditingAction,string>)[k];
 const actionTitle=action?({
  pay:"Registrar pagamento",undo:"Desfazer pagamento",revise:"Revisar valor e vencimento",
  cancel:"Cancelar título",notes:"Atualizar observações","confirm-legacy":"Conferir título migrado",
  "confirm-legacy-rule":"Conferir regra migrada",
  materialize:"Gerar título da competência", "revise-value":"Reajustar valor futuro",
  "end-after":"Encerrar após competência"
 }[action.kind]):"";
 const noCompany=!enabled;
 return <div className="f3-page">
  <div className="page-intro"><div><p className="eyebrow">{mode==="titles"?"Etapa 6 de 7 · ":""}{labels[mode].eyebrow}</p>
   <h1>{labels[mode].title}</h1><p>{labels[mode].sub}</p></div>
   <span className="intro-decoration"><WalletCards size={34}/></span></div>
  <Notice title={a2SyntheticOrigin(window.location.origin)?"Homologação A2 — financeiro no D1 HML":demo?"Demonstração com valores fictícios":verified?"Contas da empresa":"Escolha a empresa"}>
   {a2SyntheticOrigin(window.location.origin)?"Somente dados fictícios: nomes, descrições e motivos precisam começar com TESTE -. Sem pagamentos bancários, dados pessoais ou documentos reais. Operações autorizadas são registradas no D1 de homologação.":
    demo?"Valores e pagamentos demonstrativos, sem movimento real ou dados bancários.":
    verified?"O que você registra aqui fica salvo, com o histórico de quem lançou, pagou ou alterou.":
    "Valide sua identidade e escolha uma empresa para consultar o financeiro. Prévia fictícia disponível no seletor de identidade."}
  </Notice>
  <div className="f3-navigation" aria-label="Módulos financeiros">
   {([
    ["overview","Fluxo mensal",CalendarDays],["titles","Contas a pagar",WalletCards],
    ["recurrences","Recorrências",Repeat2]
   ] as const).map(([key,label,Icon])=><button key={key} type="button" onClick={()=>onNavigate(key)}
     className={`f3-tab ${mode===key?"f3-tab--active":""}`}
     aria-current={mode===key?"page":undefined}><Icon size={17}/>{label}</button>)}
  </div>
  {noCompany?<Card className="f3-locked"><ShieldAlert size={26}/><h2>Nenhuma empresa ativa</h2>
   <p>Não carregamos dados financeiros sem um contexto autorizado. Você pode escolher uma empresa fictícia para conhecer as telas.</p>
   <Button onClick={onIdentity}>Abrir identidade e acesso <ArrowRight size={16}/></Button></Card>:
   <>
    <div className="f3-company-strip"><span className="f3-company-symbol"><Landmark size={20}/></span>
     <div><small>Empresa ativa</small><strong>{company!.name}</strong><span>{demo?"Demonstração":"Empresa escolhida"} · {roleText(company!.role)}</span></div>
     {demo&&<Badge tone="warning">Fictício</Badge>}
     <Button variant="ghost" onClick={onIdentity}>Trocar empresa <ChevronRight size={16}/></Button>
    </div>
    {mode==="titles"&&<p className="f4-note">Aqui ficam os boletos e as contas que a empresa paga, inclusive aos fornecedores. O dinheiro que o órgão deve à empresa fica em 7. Recebimentos na conta.</p>}
    {mode!=="overview"&&<FinancialNotes/>}
    {flash&&<p className="f3-success" role="status">{flash}</p>}
    {error&&!action&&<p className="f3-error" role="alert">{error}</p>}
    {mode==="overview"&&<Card className="f3-overview">
      <SectionHeading eyebrow="Um mês, duas perspectivas" title="Balanço do mês"/>
      <div className="f3-top-controls"><Field label="Competência" value={month} type="month"
       onChange={setMonth}/><Button variant="secondary" onClick={()=>setRefresh(v=>v+1)}
       disabled={loading}><RefreshCcw size={16}/> Atualizar</Button></div>
      {loading?<Skeleton lines={4}/>:
       summary&&cashSummary?<FlowMonthDashboard monthly={summary} cash={cashSummary}
        onNavigate={onNavigate}/>:
       <EmptyState title="Balanço indisponível"
        message="Não foi possível conferir juntas as entradas e saídas deste mês. Atualize ou revise as permissões."/>}
     </Card>}
     {(mode==="titles"||mode==="recurrences")&&<>
     <Card className="f3-records">
      <SectionHeading eyebrow={mode==="titles"?"Histórico com baixas e conferência":"Regras e competências"}
       title={mode==="titles"?"Compromissos cadastrados":"Regras mensais cadastradas"}>
       <Button disabled={!write||saving} onClick={()=>beginNew(mode==="titles"?"title":"recurrence")}>
        <Plus size={16}/> {mode==="titles"?"Nova conta":"Nova recorrência"}</Button>
      </SectionHeading>
      <div className="f3-filters">
       <label className="f3-search"><Search size={16}/><input type="search" value={query}
        onChange={e=>setQuery(e.target.value)} maxLength={80}
        aria-label="Buscar compromissos" placeholder="Buscar por nome ou categoria"/></label>
       {mode==="titles"&&<Field label="Competência" type="month" value={month} onChange={setMonth}/>}
       <label className="f3-field">Situação
        <select value={stateFilter} onChange={e=>setStateFilter(e.target.value)}>
         <option value="active">{mode==="titles"?"Em aberto":"Ativas"}</option>
         {mode==="titles"?<><option value="legacy">Migrados a conferir</option><option value="paid">Pagas</option><option value="cancelled">Canceladas</option></>:
          <option value="ended">Encerradas</option>}
         <option value="all">Todas</option></select></label>
       <Button variant="ghost" disabled={loading} onClick={()=>setRefresh(x=>x+1)}>
        <RefreshCcw size={16}/> Atualizar</Button>
      </div>
      {loading?<Skeleton lines={4}/>:
       (mode==="titles"?displayedTitles:displayedRules).length===0?
         <EmptyState title="Nenhum compromisso encontrado" message="Tente outro filtro ou cadastre um compromisso autorizado."/>:
       <div className="table-scroll"><table className="f3-table">
        <thead><tr><th>Descrição</th><th>{mode==="titles"?"Vencimento":"Dia"}</th>
         <th>Valor</th><th>Situação</th><th>Ações</th></tr></thead>
        <tbody>{mode==="titles"?displayedTitles.map(t=><tr key={t.id}>
         <td className="f3-primary-cell"><strong>{titleName(t)}</strong>
          <small>{t.tipo==="FORNECEDOR"?"Fornecedor":t.categoria_despesa||"Despesas diversas"}</small></td>
         <td>{t.vencimento?brDate(t.vencimento):"Sem data"}</td>
         <td className="f3-money">{formatMoney(pendingCents(t))}
          {pendingCents(t)!==t.valor_nominal_cent&&<small>saldo de {formatMoney(t.valor_nominal_cent)}</small>}</td>
         <td>{awaitingLegacyReview(t)?<Badge tone="warning">Migrado · em aberto, a conferir</Badge>:
          <Badge tone={statusTone(t.situacao)}>{statusText(t.situacao)}</Badge>}
          {t.origem_dado==="LEGADO"&&<small>Histórico protegido</small>}</td>
         <td><Button variant="secondary" onClick={()=>void openDetail(t,true)}>Abrir ficha</Button></td>
        </tr>):displayedRules.map(t=><tr key={t.id}>
         <td className="f3-primary-cell"><strong>{t.beneficiario}</strong><small>{t.categoria_despesa}</small></td>
         <td>Dia {t.dia_vencimento}</td><td className="f3-money">{formatMoney(t.valor_atual_cent)}</td>
         <td><Badge tone={ruleAwaitingLegacyReview(t)?"warning":t.estado==="ATIVA"?"success":"neutral"}>{ruleStatus(t)}</Badge>
          {t.origem_dado==="LEGADO"&&<small>Migrada do sistema anterior</small>}</td>
         <td><Button variant="secondary" onClick={()=>void openDetail(t,false)}>Abrir regra</Button></td>
        </tr>)}</tbody></table></div>}
       {cursor&&verified&&<div className="f3-more"><Button variant="secondary"
        disabled={loadingMore} onClick={()=>void load(cursor)}>{loadingMore?"Carregando…":"Carregar mais"}</Button></div>}
       <p className="f3-caption">Consultas de até 25 registros por requisição. Valores sempre em centavos no backend;
        a apresentação usa a formatação monetária brasileira.</p>
     </Card>
     {detailLoading&&<Card role="status"><Skeleton lines={3}/></Card>}
     {detail&&<Card className="f3-detail">
      <SectionHeading eyebrow={detail.kind==="title"?"Ficha e eventos financeiros":"Regra e revisões"}
       title={detail.kind==="title"?titleName(detail.item):detail.item.beneficiario}>
       <Button variant="ghost" onClick={()=>setDetail(null)}>Fechar ficha</Button>
      </SectionHeading>
      {detailNotice&&<p className={detailNotice.tone==="success"?"f3-success":"f3-warning"} role="status">{detailNotice.text}</p>}
      <div className="f3-detail-grid">
       <div><small>Valor {detail.kind==="title"?"nominal":"atual"}</small>
        <strong>{formatMoney(detail.kind==="title"?detail.item.valor_nominal_cent:detail.item.valor_atual_cent)}</strong></div>
       <div><small>Versão</small><strong>{detail.item.versao}</strong></div>
       <div><small>{detail.kind==="title"?"Vencimento":"Primeiro vencimento"}</small>
        <strong>{brDate(detail.kind==="title"?detail.item.vencimento:detail.item.primeiro_vencimento)}</strong></div>
       <div><small>Origem</small><strong>{detail.item.origem_dado} · {detail.item.conferencia}</strong></div>
      </div>
      {detail.kind==="title"?<>
       <div className="f3-history"><strong>Histórico de pagamentos</strong>
        {detail.payments.length===0?<p>Não existem baixas registradas para este título.</p>:
         <div className="f3-events">{detail.payments.map(x=><div className="f3-event" key={x.id}>
          {x.tipo==="QUITACAO"?<CheckCircle2 size={17}/>:<Undo2 size={17}/>}
          <div><strong>{x.tipo==="QUITACAO"?"Quitação":"Desfazimento"}</strong>
           <small>{x.data_pagamento||x.motivo||"Registro administrativo"}</small></div>
          <span>{x.valor_pago_cent!=null?formatMoney(x.valor_pago_cent):"—"}</span>
          <FinancialEvidence identity={identity} type="baixa" id={x.id}/>
          {write&&detail.item.situacao==="PAGO"&&x.tipo==="QUITACAO"&&
           !detail.payments.some(a=>a.baixa_original_id===x.id)&&
           x.origem_dado==="NATIVO"&&titleOperable(detail.item)&&
           <Button variant="ghost" onClick={()=>beginAction("undo",detail.item,x.id)}>Desfazer</Button>}
          {x.tipo==="QUITACAO"&&x.origem_dado==="LEGADO"&&<small className="f3-event-origin">Sistema anterior</small>}
         </div>)}</div>}</div>
       {write&&awaitingLegacyReview(detail.item)&&<div className="f3-legacy-review">
        <p><strong>Título migrado do sistema anterior, declarado em aberto.</strong> Confira-o com o boleto ou a
         nota antes de registrar pagamento. A conferência não altera valor, vencimento nem o histórico;
         fica registrada com seu nome e motivo.{pendingCents(detail.item)!==detail.item.valor_nominal_cent&&
         " O legado registra pagamento parcial: saldo de "+formatMoney(pendingCents(detail.item))+"."}</p>
        <Button onClick={()=>beginAction("confirm-legacy",detail.item)}>Conferir título migrado</Button>
       </div>}
       {write&&awaitingPaidLegacyReview(detail.item)&&<div className="f3-legacy-review">
        <p><strong>Título migrado, registrado como pago no sistema anterior.</strong> Confira-o com o
         comprovante para que o fluxo mensal deixe de marcar este mês como incompleto. A conferência não
         altera valor, vencimento nem o pagamento histórico.</p>
        <Button onClick={()=>beginAction("confirm-legacy",detail.item)}>Conferir título migrado</Button>
       </div>}
       {write&&titleOperable(detail.item)&&
        <div className="f3-actions-inline f3-actions-primary">
         {detail.item.situacao==="ABERTO"&&<>
          <Button onClick={()=>beginAction("pay",detail.item)}><CheckCircle2 size={16}/> Registrar pagamento</Button>
          {titleRevisable(detail.item)&&<Button variant="secondary"
           onClick={()=>beginAction("revise",detail.item)}>Revisar valor ou vencimento</Button>}
          {titleEconomicsEditable(detail.item)&&<Button variant="ghost" onClick={()=>beginAction("cancel",detail.item)}>Cancelar conta</Button>}
         </>}
         <Button variant="ghost" onClick={()=>beginAction("notes",detail.item)}>Observações</Button>
        </div>}
       {detail.item.observacoes&&<p className="f3-caption"><strong>Observações:</strong> {detail.item.observacoes}</p>}
      </>:<>
       <p className="f3-caption">Uma competência materializada vira um título. A regra deixa de entrar
        como previsão desse mesmo mês, evitando contagem em dobro.</p>
       {write&&ruleAwaitingLegacyReview(detail.item)&&<div className="f3-legacy-review">
        <p><strong>Regra mensal migrada do sistema anterior.</strong> Confira beneficiário, valor e dia de
         vencimento. Depois da conferência você poderá reajustar o valor, gerar os próximos meses e definir o
         último mês. Os meses que o sistema anterior já gerou continuam como estão
         {detail.item.ultima_competencia?" e o último mês informado por ele ("+detail.item.ultima_competencia+") vira o encerramento da regra":""}.</p>
        <Button onClick={()=>beginAction("confirm-legacy-rule",detail.item)}>Conferir regra migrada</Button>
       </div>}
       {write&&ruleOperable(detail.item)&&
        <div className="f3-actions-inline">
         <Button onClick={()=>beginAction("materialize",detail.item)}>Gerar mês</Button>
         <Button variant="secondary" onClick={()=>beginAction("revise-value",detail.item)}>Revisar valor futuro</Button>
         <Button variant="ghost" onClick={()=>beginAction("end-after",detail.item)}>Definir último mês</Button>
        </div>}
      </>}
      <FinancialEvidence identity={identity}
       type={detail.kind==="title"?"titulo":"recorrencia"} id={detail.item.id}/>
     </Card>}
     {newKind&&<Card className="f3-form-card">
      <SectionHeading eyebrow="Lançamento controlado" title={newKind==="title"?"Nova conta":"Nova regra recorrente"}>
       <Button variant="ghost" disabled={saving} onClick={resetEdit}>Cancelar</Button></SectionHeading>
      <form onSubmit={e=>void submitNew(e)} className="f3-form">
       {newKind==="title"?<>
        <label className="f3-field">Tipo de despesa
         <select value={titleForm.tipo} onChange={e=>setTitleForm(o=>({...o,tipo:e.target.value as TitleForm["tipo"]}))}>
          <option value="DIVERSO">Despesa avulsa / sem boleto</option>
          <option value="FORNECEDOR">Cobrança de fornecedor</option></select></label>
        {titleForm.tipo==="DIVERSO"?<>
         <Field label="Beneficiário *" value={titleForm.beneficiario} required
          onChange={v=>setTitleForm(o=>({...o,beneficiario:v}))}/>
         <Field label="Categoria de despesa *" value={titleForm.categoriaDespesa} required
          onChange={v=>setTitleForm(o=>({...o,categoriaDespesa:v}))}/>
        </>:<Field label="Nome do fornecedor *" value={titleForm.fornecedorNome} required
          onChange={v=>setTitleForm(o=>({...o,fornecedorNome:v}))}/>}
        <Field label="Valor R$ *" value={titleForm.valor} required
         onChange={v=>setTitleForm(o=>({...o,valor:v}))}/>
        <Field label="Vencimento *" type="date" value={titleForm.vencimento} required
         onChange={v=>setTitleForm(o=>({...o,vencimento:v}))}/>
        <Field label="Descrição / boleto opcional" value={titleForm.descricao}
         onChange={v=>setTitleForm(o=>({...o,descricao:v}))} maxLength={1000}/>
        <Field label="Observações" value={titleForm.observacoes}
         onChange={v=>setTitleForm(o=>({...o,observacoes:v}))} maxLength={4000}/>
       </>:<>
        <Field label="Beneficiário *" value={ruleForm.beneficiario} required
         onChange={v=>setRuleForm(o=>({...o,beneficiario:v}))}/>
        <Field label="Categoria *" value={ruleForm.categoriaDespesa} required
         onChange={v=>setRuleForm(o=>({...o,categoriaDespesa:v}))}/>
        <Field label="Valor mensal R$ *" value={ruleForm.valor} required
         onChange={v=>setRuleForm(o=>({...o,valor:v}))}/>
        <label className="f3-field">Dia do vencimento
         <select value={ruleForm.dia} onChange={e=>{
           const day=e.target.value;
           setRuleForm(o=>({...o,dia:day,
            primeiroVencimento:dueForMonth(o.primeiroVencimento.slice(0,7),Number(day))}));
         }}>{Array.from({length:31},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label>
        <Field label="Primeiro vencimento *" type="date" required value={ruleForm.primeiroVencimento}
         onChange={v=>{
          const m=v.slice(0,7);
          if(monthValid(m))setRuleForm(o=>({...o,primeiroVencimento:dueForMonth(m,Number(o.dia))}));
         }}/>
        <Field label="Descrição" value={ruleForm.descricao} maxLength={1000}
         onChange={v=>setRuleForm(o=>({...o,descricao:v}))}/>
       </>}
       <div className="f3-submit"><span>Não aceita campo de empresa ou ator da interface.</span>
        <Button type="submit" disabled={saving||!write}>{saving?"Gravando…":"Salvar com auditoria"} <ArrowRight size={16}/></Button></div>
      </form>
     </Card>}
     {action&&<ActionDialog title={actionTitle} eyebrow={action.kind==="pay"?"Contas a pagar":
       action.kind==="confirm-legacy"||action.kind==="confirm-legacy-rule"?"Conferência do sistema anterior":"Financeiro"}
      busy={saving} onClose={()=>{setAction(null);setError(null);actionIntent.current=null;}}>
      {isRuleAction(action.kind)?
       <p className="f3-caption">Regra: <strong>{(action.item as Recurrence).beneficiario}</strong> · valor atual {formatMoney((action.item as Recurrence).valor_atual_cent)}</p>:
       <dl className="f3-action-summary">
        <div><dt>Beneficiário</dt><dd>{titleName(action.item as Payable)}</dd></div>
        <div><dt>Identificação</dt><dd>{(action.item as Payable).descricao_boleto||
         ((action.item as Payable).tipo==="FORNECEDOR"?"Cobrança de fornecedor":(action.item as Payable).categoria_despesa||"Conta avulsa")}
         {(action.item as Payable).vencimento?" · vence "+(action.item as Payable).vencimento:""}</dd></div>
        <div><dt>Valor nominal</dt><dd>{formatMoney((action.item as Payable).valor_nominal_cent)}</dd></div>
        <div><dt>Saldo pendente</dt><dd><strong>{formatMoney(pendingCents(action.item as Payable))}</strong></dd></div>
       </dl>}
      <form className="f3-form" onSubmit={e=>void submitAction(e)}>
       {(action.kind==="pay"||action.kind==="revise"||action.kind==="revise-value")&&
        <Field label={action.kind==="pay"?"Valor efetivamente pago (R$) *":action.kind==="revise"?"Novo valor (R$) — deixe vazio para manter":"Novo valor mensal (R$) *"}
         value={actionValue} required={action.kind!=="revise"}
         onChange={setActionValue}/>}
       {(action.kind==="pay"||action.kind==="revise")&&
        <Field label={action.kind==="pay"?"Data do pagamento *":"Novo vencimento"}
         type="date" value={actionDate} onChange={setActionDate} required={action.kind==="pay"}/>}
       {action.kind==="pay"&&<label className="f3-field f3-wide"><span>Comprovante (opcional)</span>
        <input type="file" accept={EVIDENCE_ACCEPT} onChange={e=>setProofFile(e.target.files?.[0]||null)}/>
        <small>PDF, imagem, XML ou texto, até 8 MB. Se o envio falhar, o pagamento continua registrado e você pode anexar depois.</small>
       </label>}
       {(action.kind==="materialize"||action.kind==="revise-value"||action.kind==="end-after")&&
        <Field label={action.kind==="materialize"?"Mês a gerar *":action.kind==="end-after"?"Último mês da regra *":"Vale a partir do mês *"}
         type="month" value={actionMonth} onChange={setActionMonth} required/>}
       {!["pay","materialize"].includes(action.kind)&&
        <label className="f3-field f3-wide">
         <span>{action.kind==="notes"?"Observações":"Justificativa (mínimo de 5 caracteres) *"}</span>
         <textarea value={reason} onChange={e=>setReason(e.target.value)}
          minLength={action.kind==="notes"?0:5} required={action.kind!=="notes"} maxLength={1500} rows={3}/>
        </label>}
       {error&&<p className="f3-error" role="alert">{error}</p>}
       <div className="f3-submit"><span>{demo?"Demonstração: nada será gravado.":
        "Fica registrado com seu nome, data e motivo."}</span>
        <Button disabled={saving||!write} type="submit">{saving?"Gravando…":confirmLabel(action.kind)}</Button></div>
      </form>
     </ActionDialog>}
    </>}
   </>}
 </div>;
}
