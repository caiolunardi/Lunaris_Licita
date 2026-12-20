import {useEffect,useRef,useState,type FormEvent} from "react";
import {Calculator,Eye,History,Info,Link2,Pencil,Plus,Save,ShieldCheck,ShoppingCart,Trash2,TrendingUp,WalletCards} from "lucide-react";
import {Badge,Button,Card,EmptyState,Notice,SectionHeading,Skeleton} from "../components/UI";
import {allocateCents,formatMoney,formatPercent,formatQuantity,isPriceProblem,MAX_RATE_LINES,priceInputs,
 simulatePricing,quoteToFields,type PriceFields,type PriceInputs,type PriceLines,type Pricing,type Quote,type QuoteVersion,type RateLine,
 type ToolsProps,type QuoteCommercialContext,validatedQuoteList} from "./types";
type Fields=PriceFields;
const defaults:Fields={qty:"1",cost:"80,00",extra:"0,00",margin:"20",sale:"",
 purchaseLines:[{name:"DIFAL",rate:"0"}],saleLines:[{name:"Simples Nacional",rate:"0"}]};
type Scalar="qty"|"cost"|"extra"|"margin"|"sale";
const purchaseSpecs:Array<{key:Scalar;label:string;placeholder:string;hint:string}>=[
 {key:"qty",label:"Quantas unidades pretende vender?",placeholder:"1",hint:"Aceita frações: 1,500 = uma unidade e meia."},
 {key:"cost",label:"Quanto custa cada unidade?",placeholder:"80,00",hint:"Preço pago ao fornecedor, sem os impostos da compra abaixo."},
 {key:"extra",label:"Frete e outros custos no total",placeholder:"0,00",hint:"Valor total em reais (frete, embalagem…), não por unidade."}
];
const goalSpecs:Array<{key:Scalar;label:string;placeholder:string;hint:string}>=[
 {key:"margin",label:"Margem de lucro desejada (%)",placeholder:"20",hint:"Lucro como porcentagem do preço de venda."},
 {key:"sale",label:"Preço que pensa cobrar por unidade (opcional)",placeholder:"120,00",hint:"Deixe vazio para usar o preço mínimo calculado."}
];
function RateLines({title,hint,lines,kind,decimals,onChange,invalid}:{title:string;hint:string;
 lines:RateLine[];kind:"purchase"|"sale";decimals:number;onChange:(lines:RateLine[])=>void;invalid:string|null}){
 const set=(i:number,patch:Partial<RateLine>)=>onChange(lines.map((l,j)=>j===i?{...l,...patch}:l));
 const label=kind==="purchase"?"compra":"venda";
 return <fieldset className="f9-lines"><legend>{title}</legend>
  <p className="f9-lines-hint">{hint}</p>
  {lines.map((l,i)=><div className={"f9-line"+(invalid===kind+"-"+i?" f9-line--invalid":"")} key={i}>
   <input aria-label={"Nome do imposto da "+label+" "+(i+1)} maxLength={40} value={l.name}
    placeholder={kind==="purchase"?"Ex.: DIFAL":"Ex.: Simples Nacional"}
    onChange={e=>set(i,{name:e.target.value})}/>
   <span className="f9-line-rate"><input aria-label={"Percentual do imposto da "+label+" "+(i+1)}
    inputMode="decimal" autoComplete="off" maxLength={8} value={l.rate}
    placeholder={decimals===4?"6,0000":"6,00"} onChange={e=>set(i,{rate:e.target.value})}/>%</span>
   <Button type="button" variant="ghost" aria-label={"Remover linha "+(i+1)+" da "+label}
    onClick={()=>onChange(lines.filter((_,j)=>j!==i))}><Trash2 size={16}/></Button>
  </div>)}
  {lines.length<MAX_RATE_LINES&&<Button type="button" variant="secondary"
   onClick={()=>onChange([...lines,{name:"",rate:""}])}><Plus size={16}/>
   {kind==="purchase"?"Adicionar imposto da compra":"Adicionar imposto ou taxa da venda"}</Button>}
 </fieldset>;
}
async function responseJSON<T>(response:Response):Promise<T>{
 if(!response.ok)throw new Error(response.status===403?"Você não tem acesso a esta operação.":
  response.status===409?"A informação mudou ou os dados não foram aceitos. Revise antes de tentar novamente.":
  response.status===401?"Sua sessão expirou. Escolha sua empresa novamente.":
  "Não foi possível confirmar o cálculo. Confira a conexão e os valores.");
 return response.json() as Promise<T>;
}
function ScalarField({spec,value,invalid,onChange}:{spec:{key:string;label:string;placeholder:string;hint:string};
 value:string;invalid:boolean;onChange:(v:string)=>void}){
 return <label className={"f9-field"+(invalid?" f9-field--invalid":"")}>
  <span>{spec.label}</span><input aria-label={spec.label} aria-invalid={invalid||undefined} type="text"
   inputMode="decimal" autoComplete="off" placeholder={spec.placeholder} value={value}
   onChange={e=>onChange(e.target.value)} maxLength={26}/>
  <small>{spec.hint}</small></label>;
}
function Memory({calc,lines}:{calc:Pricing;lines:PriceLines}){
 const buy=allocateCents(calc.purchaseTaxCent,lines.compra.map(l=>l.ppm));
 const sell=allocateCents(calc.saleFeesCent,lines.venda.map(l=>l.bps));
 const ppm=(v:number)=>new Intl.NumberFormat("pt-BR",{maximumFractionDigits:4}).format(v/10000)+"%";
 return <details className="f9-memory"><summary>Ver a conta passo a passo</summary>
  <table><tbody>
   <tr><th scope="row">Compra: {formatQuantity(calc.quantityMil)} × {formatMoney(calc.costUnitCent)}</th>
    <td>{formatMoney(calc.baseCostCent)}</td></tr>
   {lines.compra.map((l,i)=><tr key={"c"+i}><th scope="row">+ {l.nome} ({ppm(l.ppm)} da compra)</th>
    <td>{formatMoney(buy[i])}</td></tr>)}
   {calc.extraCostCent>0&&<tr><th scope="row">+ Frete e outros custos</th><td>{formatMoney(calc.extraCostCent)}</td></tr>}
   <tr className="f9-memory-total"><th scope="row">= Custo total</th><td>{formatMoney(calc.totalCostCent)}</td></tr>
   <tr><th scope="row">Receita: {formatQuantity(calc.quantityMil)} × {formatMoney(calc.saleUnitCent)}</th>
    <td>{formatMoney(calc.revenueCent)}</td></tr>
   {lines.venda.map((l,i)=><tr key={"v"+i}><th scope="row">− {l.nome} ({formatPercent(l.bps)} da receita)</th>
    <td>{formatMoney(sell[i])}</td></tr>)}
   <tr><th scope="row">− Custo total</th><td>{formatMoney(calc.totalCostCent)}</td></tr>
   <tr className="f9-memory-total"><th scope="row">= Lucro estimado</th><td>{formatMoney(calc.profitCent)}</td></tr>
  </tbody></table>
  <p>Preço mínimo = custo total ÷ [quantidade × (1 − impostos da venda − margem)], arredondado
   para cima ao centavo. Impostos da compra incidem só sobre quantidade × custo, não sobre o frete.</p>
 </details>;
}
export default function PricingTool({identity,onIdentity,initialQuote,onGeneratePurchase,onBackToTender}:ToolsProps){
 const company=identity.active,preview=!!company&&identity.stage==="preview"&&identity.source==="fixture";
 const verified=!!company&&identity.stage==="verified"&&identity.source==="server";
 const canSave=!!company?.permissions.canWrite;
 const [fields,setFields]=useState<Fields>(defaults),[calc,setCalc]=useState<Pricing|null>(null);
 const [desc,setDesc]=useState(""),[vendor,setVendor]=useState(""),[reference,setReference]=useState("");
 const [tenderId,setTenderId]=useState(""),[itemId,setItemId]=useState("");
 const [tenders,setTenders]=useState<Array<{id:string;numero:string;orgao_nome?:string}>>([]),[tenderItems,setTenderItems]=useState<Array<{id:string;numero_item:string;descricao_exigida:string}>>([]);
 const [linkBusy,setLinkBusy]=useState(false),[commercial,setCommercial]=useState<QuoteCommercialContext|null>(null);
 const linkIntent=useRef<string|null>(null),linkSeq=useRef(0),modalLinkSeq=useRef(0);
 const [modalTenderId,setModalTenderId]=useState(""),[modalItemId,setModalItemId]=useState(""),[modalItems,setModalItems]=useState<typeof tenderItems>([]),[modalLinkBusy,setModalLinkBusy]=useState(false);
 const [tenderListBusy,setTenderListBusy]=useState(false);
 const [quotes,setQuotes]=useState<Quote[]>([]),[listBusy,setListBusy]=useState(false),
  [busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),
  [message,setMessage]=useState<string|null>(null),[cursor,setCursor]=useState<string|null>(null);
 const [entry,setEntry]=useState<PriceInputs|null>(null),saveIntent=useRef<string|null>(null);
 const [lines,setLines]=useState<PriceLines|null>(null),[invalid,setInvalid]=useState<string|null>(null);
 const [archived,setArchived]=useState(false),[editing,setEditing]=useState<{id:string;revision:number}|null>(null);
 const [editWarning,setEditWarning]=useState<string|null>(null),[reviewed,setReviewed]=useState(false);
 const [modal,setModal]=useState<{kind:"view"|"history"|"delete"|"restore"|"link"|"commercial";quote:Quote}|null>(null);
 const [versions,setVersions]=useState<QuoteVersion[]>([]),[nextBefore,setNextBefore]=useState<number|null>(null);
 const [modalBusy,setModalBusy]=useState(false),[modalError,setModalError]=useState<string|null>(null);
 const [demoVersions,setDemoVersions]=useState<Record<string,QuoteVersion[]>>({});
 const formRef=useRef<HTMLDivElement>(null),dialogRef=useRef<HTMLDialogElement>(null);
 const mutationIntent=useRef<string|null>(null),scopeRef=useRef(""),listSeq=useRef(0);
 const scope=(company?.id||"")+":"+identity.stage;
 scopeRef.current=scope;
 const root="/api/v1/companies/"+encodeURIComponent(company?.id||"")+"/tools";
 const activeQuotes=quotes.filter(q=>!!q.archived===archived);
 const quoteURL=(q:Quote)=>root+"/quotes/"+encodeURIComponent(q.id);
 const versionOf=(q:Quote)=>q.revision??1;
 const canEdit=(q:Quote)=>canSave&&q.editable===true;
 const canDelete=(q:Quote)=>canEdit(q)&&q.deletable!==false;
 const companyRoot="/api/v1/companies/"+encodeURIComponent(company?.id||"");
 async function loadTenders(){
  const own=scope;setTenderListBusy(true);try{
   const out:Array<{id:string;numero:string;orgao_nome?:string}>=[];let after:string|null=null;
   do{const p=new URLSearchParams({limit:"50",state:"active"});if(after)p.set("after",after);
    const data=await responseJSON<{items:typeof out;nextCursor:string|null}>(await fetch(companyRoot+"/licitacoes?"+p,{credentials:"same-origin",cache:"no-store"}));
    out.push(...data.items);after=data.nextCursor;if(out.length>5000)throw Error("Muitas licitações. Refine a seleção na tela de Licitações.");
   }while(after);
   if(scopeRef.current===own)setTenders(out);
  }catch(e){if(scopeRef.current===own)setError(e instanceof Error?e.message:"Licitações indisponíveis.");}finally{if(scopeRef.current===own)setTenderListBusy(false);}
 }
 async function chooseTender(id:string,initialItem=""){
  const seq=++linkSeq.current;setTenderId(id);setItemId("");setTenderItems([]);saveIntent.current=null;linkIntent.current=null;
  if(!id){setLinkBusy(false);return;}setLinkBusy(true);const own=scope;
  try{const data=await responseJSON<{items:typeof tenderItems}>(await fetch(companyRoot+"/licitacoes/"+encodeURIComponent(id),{credentials:"same-origin",cache:"no-store"}));
   if(scopeRef.current===own&&seq===linkSeq.current){setTenderItems(data.items);if(initialItem&&data.items.some(x=>x.id===initialItem))setItemId(initialItem);}
  }catch(e){if(scopeRef.current===own&&seq===linkSeq.current)setError(e instanceof Error?e.message:"Itens indisponíveis.");}finally{if(scopeRef.current===own&&seq===linkSeq.current)setLinkBusy(false);}
 }
 const resetLink=()=>{linkSeq.current++;setLinkBusy(false);setTenderId("");setItemId("");setTenderItems([]);};
 const resetModalLink=()=>{modalLinkSeq.current++;setModalLinkBusy(false);setModalTenderId("");setModalItemId("");setModalItems([]);linkIntent.current=null;};
 async function chooseModalTender(id:string){
  const seq=++modalLinkSeq.current,own=scope;setModalTenderId(id);setModalItemId("");setModalItems([]);linkIntent.current=null;setModalError(null);
  if(!id){setModalLinkBusy(false);return;}setModalLinkBusy(true);
  try{const data=await responseJSON<{items:typeof tenderItems}>(await fetch(companyRoot+"/licitacoes/"+encodeURIComponent(id),{credentials:"same-origin",cache:"no-store"}));
   if(scopeRef.current===own&&seq===modalLinkSeq.current)setModalItems(data.items);
  }catch(e){if(scopeRef.current===own&&seq===modalLinkSeq.current)setModalError(e instanceof Error?e.message:"Itens indisponíveis.");}
  finally{if(scopeRef.current===own&&seq===modalLinkSeq.current)setModalLinkBusy(false);}
 }
 const closeModal=()=>{resetModalLink();setCommercial(null);setModal(null);};
 async function confirmLink(){
  if(!modal||modal.kind!=="link"||!modalTenderId||!modalItemId||modalBusy||modalLinkBusy)return;
  const own=scope;setModalBusy(true);setModalError(null);try{linkIntent.current??=crypto.randomUUID();
   const res=await responseJSON<{intentId:string}>(await fetch(quoteURL(modal.quote)+"/link",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"content-type":"application/json"},body:JSON.stringify({intentId:linkIntent.current,expectedRevision:versionOf(modal.quote),tenderId:modalTenderId,itemId:modalItemId})}));
   if(scopeRef.current!==own)return;if(res.intentId!==linkIntent.current)throw Error("Vínculo não confirmado.");
   closeModal();await load();setMessage("Cotação vinculada à licitação e ao item.");
  }catch(e){if(scopeRef.current===own)setModalError(e instanceof Error?e.message:"Não foi possível vincular.");}finally{if(scopeRef.current===own)setModalBusy(false);}
 }
 async function openCommercial(q:Quote){
  setModal({kind:"commercial",quote:q});setCommercial(null);setModalError(null);setModalBusy(true);const own=scope;
  try{const data=await responseJSON<QuoteCommercialContext>(await fetch(quoteURL(q)+"/commercial",{credentials:"same-origin",cache:"no-store"}));if(scopeRef.current===own)setCommercial(data);}
  catch(e){if(scopeRef.current===own)setModalError(e instanceof Error?e.message:"Empenhos indisponíveis.");}finally{if(scopeRef.current===own)setModalBusy(false);}
 }
 function linkPicker(inModal=false){
  const tender=inModal?modalTenderId:tenderId,item=inModal?modalItemId:itemId,items=inModal?modalItems:tenderItems;
  const disabled=tenderListBusy||(inModal?modalLinkBusy:linkBusy)||busy||modalBusy;
  return <div className="f9-fields"><label className="f9-field"><span>{inModal?"Licitação *":"Licitação (opcional ao salvar)"}</span><select aria-label="Licitação da cotação" value={tender} disabled={disabled} onChange={e=>void (inModal?chooseModalTender(e.target.value):chooseTender(e.target.value))}><option value="">{inModal?"Selecione a licitação":"Sem vínculo"}</option>{tenders.map(t=><option key={t.id} value={t.id}>{t.numero}{t.orgao_nome?" · "+t.orgao_nome:""}</option>)}</select></label>{tender&&<label className="f9-field"><span>Item da licitação *</span><select aria-label="Item da cotação" value={item} disabled={disabled} onChange={e=>{if(inModal){setModalItemId(e.target.value);linkIntent.current=null;}else{setItemId(e.target.value);saveIntent.current=null;}}}><option value="">Selecione o item</option>{items.map(i=><option key={i.id} value={i.id}>{i.numero_item} — {i.descricao_exigida}</option>)}</select></label>}</div>;
 }


 function clearCalc(){setCalc(null);setEntry(null);setLines(null);saveIntent.current=null;setInvalid(null);}
 function cancelEdit(){setEditing(null);setEditWarning(null);setReviewed(false);setFields(defaults);
  setDesc("");setVendor("");setReference("");resetLink();clearCalc();setError(null);}
 function focusForm(){requestAnimationFrame(()=>{formRef.current?.scrollIntoView({block:"start"});formRef.current?.focus();});}
 function beginEdit(q:Quote,current=q){
  try{
   const loaded=quoteToFields(q);
   setFields(loaded.fields);setDesc(q.descricao||"");setVendor(q.fornecedor_texto||"");setReference(q.referencia_texto||"");
   setEditing({id:current.id,revision:versionOf(current)});setEditWarning(loaded.warning);setReviewed(false);
   clearCalc();setModal(null);setError(null);setMessage(null);focusForm();
  }catch(e){setModalError(e instanceof Error?e.message:"Não foi possível recuperar os valores.");if(!modal)setError(e instanceof Error?e.message:"Não foi possível recuperar os valores.");}
 }
 useEffect(()=>{
  if(modal&&!dialogRef.current?.open)dialogRef.current?.showModal();
  else if(!modal&&dialogRef.current?.open)dialogRef.current.close();
 },[modal]);
 useEffect(()=>{listSeq.current++;setQuotes([]);setCursor(null);setDemoVersions({});setArchived(false);
  closeModal();setModalBusy(false);setBusy(false);cancelEdit();setMessage(null);setTenders([]);},[scope]);
 useEffect(()=>{if(verified&&canSave){void loadTenders();if(initialQuote&&initialQuote.companyId===company?.id){setDesc(initialQuote.description.slice(0,150));setFields({...defaults,cost:"",qty:String(initialQuote.quantityMil/1000).replace(".",","),sale:initialQuote.saleUnitCent===null?"":(initialQuote.saleUnitCent/100).toFixed(2).replace(".",",")});void chooseTender(initialQuote.tenderId,initialQuote.itemId);}}},[scope,verified,initialQuote]);
 async function loadHistory(q:Quote,before:number|null=null){
  setModalBusy(true);setModalError(null);const ownScope=scope;
  try{
   if(preview){
    setVersions(demoVersions[q.id]||[{revision:versionOf(q),action:"ORIGINAL",actor:null,date:q.criado_em,item:q}]);
    setNextBefore(null);return;
   }
   const data=await responseJSON<{items:QuoteVersion[];nextBefore:number|null}>(await fetch(quoteURL(q)+"/history"+(before?"?before="+before:""),{credentials:"same-origin",cache:"no-store"}));
   if(scopeRef.current!==ownScope)return;
   if(!Array.isArray(data.items))throw Error("Histórico indisponível.");
   setVersions(old=>before?[...old,...data.items]:data.items);setNextBefore(data.nextBefore);
  }catch(e){if(scopeRef.current===ownScope)setModalError(e instanceof Error?e.message:"Histórico indisponível.");}
  finally{if(scopeRef.current===ownScope)setModalBusy(false);}
 }
 function openModal(kind:"view"|"history"|"delete"|"restore",q:Quote){
  setModalError(null);setVersions([]);setNextBefore(null);mutationIntent.current=null;setModal({kind,quote:q});
  if(kind==="history")void loadHistory(q);
 }
 function demoRecord(q:Quote,action:string){
  setDemoVersions(old=>({...old,[q.id]:[{revision:versionOf(q),action,actor:null,date:new Date().toISOString(),item:q},...(old[q.id]||[])]}));
 }
 async function confirmMutation(){
  if(!modal||modalBusy||!["delete","restore"].includes(modal.kind)||!canEdit(modal.quote))return;
  const {quote:q,kind}=modal,ownScope=scope;
  setModalBusy(true);setModalError(null);
  try{
   if(preview){
    const next={...q,revision:versionOf(q)+1,archived:kind==="delete"};
    setQuotes(old=>old.map(x=>x.id===q.id?next:x));demoRecord(next,kind==="delete"?"EXCLUIR":"RESTAURAR");
   }else{
    mutationIntent.current??=crypto.randomUUID();
    const res=await responseJSON<{intentId:string}>(await fetch(quoteURL(q)+"/"+kind,{method:"POST",credentials:"same-origin",cache:"no-store",
     headers:{"content-type":"application/json"},body:JSON.stringify({intentId:mutationIntent.current,expectedRevision:versionOf(q)})}));
    if(scopeRef.current!==ownScope)return;
    if(res.intentId!==mutationIntent.current)throw Error("Operação não confirmada.");
    await load();
   }
   if(scopeRef.current!==ownScope)return;
   if(editing?.id===q.id)cancelEdit();
   setModal(null);setMessage(kind==="delete"?"Cotação excluída da lista ativa.":"Cotação restaurada.");
  }catch(e){if(scopeRef.current===ownScope)setModalError(e instanceof Error?e.message:"Não foi possível concluir a operação.");}
  finally{if(scopeRef.current===ownScope)setModalBusy(false);}
 }
 const load=async(after:string|null=null)=>{
  if(!verified)return;
  const ownScope=scope,seq=++listSeq.current;
  setListBusy(true);setError(null);
  try{
   const query=new URLSearchParams({limit:"20",archived:archived?"1":"0"});if(after)query.set("after",after);
   const result=await responseJSON<unknown>(await fetch(root+"/quotes?"+query,{
    credentials:"same-origin",cache:"no-store"}));
   if(scopeRef.current!==ownScope||seq!==listSeq.current)return;
   if(!validatedQuoteList(result))throw new Error("A lista de cotações está incompleta.");
   setQuotes(old=>after?[...old,...result.items]:result.items);
   setCursor(result.nextCursor);
  }catch(e){if(scopeRef.current===ownScope&&seq===listSeq.current)setError(e instanceof Error?e.message:"Não foi possível ler as cotações.")}
  finally{if(scopeRef.current===ownScope&&seq===listSeq.current)setListBusy(false);}
 };
 useEffect(()=>{if(verified){setQuotes([]);setCursor(null);void load();}},[verified,company?.id,archived]);
 const change=<K extends keyof Fields>(key:K,value:Fields[K])=>{
  setFields(old=>({...old,[key]:value}));setCalc(null);setEntry(null);setLines(null);
  saveIntent.current=null;setMessage(null);setError(null);setInvalid(null);
 };
 async function calculate(event:FormEvent){
  event.preventDefault();if(busy||editWarning&&!reviewed)return;setError(null);setMessage(null);
  const ownScope=scope;
  const checked=priceInputs(fields);
  if(isPriceProblem(checked)){setError(checked.message);setInvalid(checked.field);return;}
  const parsed=checked.input;
  setBusy(true);
  try{
   const calculated=preview?simulatePricing(parsed):
    (await responseJSON<{calculation:Pricing}>(await fetch(root+"/pricing",{
     method:"POST",credentials:"same-origin",cache:"no-store",
     headers:{"content-type":"application/json"},
     body:JSON.stringify(parsed)}))).calculation;
   if(scopeRef.current!==ownScope)return;
   if(calculated.isEstimate!==true||calculated.realSaleConfirmed!==false)
    throw new Error("O servidor não confirmou que é apenas uma estimativa.");
   setCalc(calculated);setEntry(parsed);setLines(checked.lines);saveIntent.current=null;
   setMessage("Estimativa calculada. Confira os custos antes de usar numa proposta.");
  }catch(e){if(scopeRef.current===ownScope){setCalc(null);setEntry(null);setLines(null);
   setError(e instanceof Error?e.message:"Cálculo não disponível.");}}
  finally{if(scopeRef.current===ownScope)setBusy(false);}
 }
 async function save(){
  if(!calc||!entry||!lines||!canSave||busy||editWarning&&!reviewed||linkBusy||(!editing&&tenderId&&!itemId))return;
  const ownScope=scope,wasEditing=editing;
  if(desc.trim().length<3||desc.length>150){setError("Descreva a cotação em pelo menos 3 letras.");return;}
  setBusy(true);setError(null);setMessage(null);
  if(preview){
   const id=editing?.id??"demo-"+crypto.randomUUID();
   const q:Quote={id,descricao:desc.trim(),fornecedor_texto:vendor.trim()||null,
    referencia_texto:reference.trim()||null,quantidade_mil:entry.quantityMil,
    custo_unit_cent:entry.costUnitCent,custo_efetivo_total_cent:calc.totalCostCent,
    preco_minimo_unit_cent:calc.minimumUnitCent,preco_venda_unit_cent:calc.saleUnitCent,
    receita_total_cent:calc.revenueCent,custos_venda_total_cent:calc.saleFeesCent,
    lucro_total_cent:calc.profitCent,margem_percentual_escala:calc.actualMarginBps,
    lucro_sobre_custo_escala:calc.markupOverCostBps,
    entrada_json:JSON.stringify({...entry,linhas:lines}),resultado_json:JSON.stringify(calc),versao_calculo:calc.formulaVersion,
    origem_dado:"NATIVO",conferencia:"VALIDADO",criado_em:new Date().toISOString(),licitacao_id:null,
    revision:editing?editing.revision+1:1,archived:false,editable:true};
   setQuotes(old=>editing?old.map(x=>x.id===id?q:x):[q,...old]);demoRecord(q,editing?"REVISAR":"ORIGINAL");
   setMessage(editing?"Alterações salvas nesta demonstração.":"Cotação registrada apenas nesta demonstração. Não há dados salvos.");
   cancelEdit();
   setBusy(false);return;
  }
  try{
   if(!saveIntent.current)saveIntent.current=crypto.randomUUID();
   const result=await responseJSON<{intentId:string}>(await fetch(root+"/quotes"+(editing?"/"+encodeURIComponent(editing.id)+"/revise":""),{
    method:"POST",credentials:"same-origin",cache:"no-store",
    headers:{"content-type":"application/json"},body:JSON.stringify({
     intentId:saveIntent.current,descricao:desc.trim(),
     fornecedorTexto:vendor.trim()||null,referenciaTexto:reference.trim()||null,...entry,linhas:lines,
     ...(editing?{expectedRevision:editing.revision}:tenderId&&itemId?{tenderId,itemId}:{})})
   }));
   if(scopeRef.current!==ownScope)return;
   if(result.intentId!==saveIntent.current)throw new Error("Registro não confirmado.");
   cancelEdit();await load();if(scopeRef.current===ownScope)setMessage(wasEditing?"Alterações salvas.":"Cotação guardada, com histórico auditável.");
  }catch(e){if(scopeRef.current===ownScope)setError(e instanceof Error?e.message:"Não foi possível salvar.");}
  finally{if(scopeRef.current===ownScope)setBusy(false);}
 }
 if(!company||(!verified&&!preview))return <Card><SectionHeading title="Selecione uma empresa para calcular"/>
  <p>As cotações ficam separadas por empresa.</p>
  <Button onClick={onIdentity}>Escolher empresa</Button></Card>;
 return <div className="f9-page">
  <div className="page-intro"><div><p className="eyebrow">Comercial</p>
   <h1>Calcule preços com confiança.</h1>
   <p>Saiba por quanto vender, o lucro previsto e se sua margem está adequada.</p></div>
   <Calculator size={34} aria-hidden="true"/></div>
  <Notice title={preview?"Exemplos sem dados reais":"Estimativa calculada no servidor"}>
   {preview?"Você pode experimentar à vontade. Nenhuma cotação é enviada ao banco.":
    "O cálculo é conferido pelo servidor. Cotação salva não é venda, nota fiscal, crédito recebido ou dinheiro disponível."}
  </Notice>
  {error&&<div className="f4-error" role="alert">{error}</div>}
  {message&&<div className="f4-success" role="status">{message}</div>}
  {initialQuote&&initialQuote.companyId===company.id&&onBackToTender&&<p className="f4-note f4-hint">
   Cotação aberta a partir de um item da licitação.{" "}
   <button type="button" className="f4-link-button" onClick={()=>onBackToTender(initialQuote.tenderId)}>Voltar à licitação</button></p>}
  <div ref={formRef} tabIndex={-1}><Card className="f9-card"><SectionHeading eyebrow="Passo 1" title={editing?"Editar cotação":"Informe os custos e sua meta"}/>
   {editing?<Notice title={"Editando "+desc+" · versão "+editing.revision}>Os dados anteriores permanecem no histórico. <Button type="button" variant="secondary" disabled={busy} onClick={cancelEdit}>Cancelar edição</Button></Notice>:<p className="f9-muted">Começamos com valores de exemplo. Altere os números conforme seu caso.</p>}
   {editWarning&&<Notice title="Conferência da fórmula anterior">{editWarning}<label><input type="checkbox" checked={reviewed} disabled={busy} onChange={e=>{setReviewed(e.target.checked);clearCalc();}}/> Conferi os valores e aceito recalcular na fórmula vigente.</label></Notice>}
   <form className="f9-form" onSubmit={e=>void calculate(e)}><fieldset disabled={busy} className="f9-edit-fields">
    <div className="f9-fields">{purchaseSpecs.map(f=><ScalarField key={f.key} spec={f}
     value={fields[f.key]} invalid={invalid===f.key} onChange={v=>change(f.key,v)}/>)}</div>
    <RateLines title="Impostos sobre a compra" kind="purchase" decimals={4} invalid={invalid}
     hint="Percentual sobre quantidade × custo; aumenta o custo. Ex.: DIFAL de 6% numa compra de outro estado."
     lines={fields.purchaseLines} onChange={l=>change("purchaseLines",l)}/>
    <RateLines title="Impostos e taxas sobre a venda" kind="sale" decimals={2} invalid={invalid}
     hint="Percentual sobre o valor vendido; sai do preço. Ex.: Simples Nacional, comissão."
     lines={fields.saleLines} onChange={l=>change("saleLines",l)}/>
    <div className="f9-fields">{goalSpecs.map(f=><ScalarField key={f.key} spec={f}
     value={fields[f.key]} invalid={invalid===f.key} onChange={v=>change(f.key,v)}/>)}</div>
    <Button type="submit" disabled={busy||!!editWarning&&!reviewed}><Calculator size={17}/>
     {busy?"Calculando…":editing?"Recalcular":"Calcular meu preço"}</Button>
   </fieldset></form>
  </Card></div>
  {calc&&<Card className="f9-card"><SectionHeading eyebrow="Passo 2" title="Entenda o resultado">
    <Badge tone={calc.belowTargetMargin?"warning":"success"}>
     {calc.belowTargetMargin?"Abaixo da margem desejada":"Meta de margem atendida"}
    </Badge></SectionHeading>
   <div className="f9-price-result">
    <div><span>Custo total previsto</span><strong>{formatMoney(calc.totalCostCent)}</strong>
     <small>Compra de {formatMoney(calc.baseCostCent)}{calc.purchaseTaxCent>0?
      " + "+formatMoney(calc.purchaseTaxCent)+" de impostos na compra":""}{calc.extraCostCent>0?
      " + "+formatMoney(calc.extraCostCent)+" de frete e outros":""}, para {formatQuantity(calc.quantityMil)} unidade(s).</small></div>
    {calc.breakEvenUnitCent!==undefined&&<div><span>Preço para empatar, sem lucro</span>
     <strong>{formatMoney(calc.breakEvenUnitCent)}</strong>
     <small>Abaixo disso a venda dá prejuízo, já descontados os impostos da venda.</small></div>}
    <div className="f9-highlight"><span>Preço mínimo por unidade</span>
     <strong>{formatMoney(calc.minimumUnitCent)}</strong>
     <small>Para alcançar a margem que você pediu, considerando os impostos.</small></div>
    <div><span>Preço usado na simulação</span><strong>{formatMoney(calc.saleUnitCent)}</strong>
     <small>Receita de {formatMoney(calc.revenueCent)}; você pode testar outro preço acima.</small></div>
    <div><span>Impostos e taxas da venda</span><strong>{formatMoney(calc.saleFeesCent)}</strong>
     <small>{formatPercent(calc.saleFeeBps)} sobre a receita.</small></div>
    <div><span>Lucro líquido estimado</span><strong>{formatMoney(calc.profitCent)}</strong>
     <small>Receita − impostos da venda − custo total.</small></div>
   </div>
   <div className="f9-margins">
    <div><TrendingUp size={20}/><span>Margem sobre a venda:
     <strong>{formatPercent(calc.actualMarginBps)}</strong></span></div>
    <div><WalletCards size={20}/><span>Lucro sobre o custo (markup):
     <strong>{formatPercent(calc.markupOverCostBps)}</strong></span></div></div>
   {lines&&<Memory calc={calc} lines={lines}/>}
   {calc.belowTargetMargin&&<Notice title="Atenção: sua meta não foi atingida">
    O preço digitado não cobre a margem escolhida. Verifique se precisa elevar
    o preço, diminuir custos ou rever sua meta antes de apresentar uma proposta.</Notice>}
   <Notice title="Simulação, não resultado bancário">
    Esta conta não registra recebimento, não cria boleto e não considera tributos não informados.
    As alíquotas são as que você digitou; não é um cálculo fiscal oficial.
    O custo real pode ser diferente; confira documentação e regras do edital.</Notice>
   {canSave&&<div className="f9-save">
    <h3>{editing?"Salvar revisão da cotação":"Guarde esta cotação (opcional)"}</h3>
    <div className="f9-fields">
     <label className="f9-field"><span>Descrição da cotação</span>
      <input aria-label="Descrição da cotação" maxLength={150} value={desc} disabled={busy}
       onChange={e=>{setDesc(e.target.value);saveIntent.current=null;}}
       placeholder="Ex.: computadores do pregão 001"/></label>
     <label className="f9-field"><span>Fornecedor (opcional)</span>
      <input aria-label="Fornecedor da cotação" maxLength={120} value={vendor} disabled={busy}
       onChange={e=>{setVendor(e.target.value);saveIntent.current=null;}}
       placeholder="Nome do fornecedor"/></label>
     <label className="f9-field"><span>Referência (opcional)</span>
      <input aria-label="Referência da cotação" maxLength={120} value={reference} disabled={busy}
       onChange={e=>{setReference(e.target.value);saveIntent.current=null;}}
       placeholder="Cotação ou orçamento"/></label></div>
    {verified&&!editing&&linkPicker()}
    <Button type="button" disabled={busy||desc.trim().length<3||linkBusy||(!editing&&!!tenderId&&!itemId)} onClick={()=>void save()}>
     <Save size={17}/>{busy?"Conferindo…":editing?"Salvar alterações":"Salvar cotação"}</Button>
   </div>}
  </Card>}
  <Card className="f9-card"><SectionHeading eyebrow="Histórico" title="Cotações já guardadas"><Button variant="secondary" disabled={busy||modalBusy} onClick={()=>setArchived(v=>!v)}>{archived?"Ver cotações ativas":"Ver excluídas"}</Button></SectionHeading>
   {listBusy&&<Skeleton lines={2}/>}
   {!listBusy&&activeQuotes.length===0&&<EmptyState title={archived?"Nenhuma cotação excluída":"Ainda não há cotações"}
    message={archived?"As cotações excluídas poderão ser restauradas aqui.":"Faça um cálculo e salve uma simulação para comparar depois."}/>}
   <div className="f9-quote-list">{activeQuotes.map(q=><article className="f9-quote" key={q.id}>
    <div><strong>{q.descricao}</strong><small>{q.fornecedor_texto||"Sem fornecedor informado"}
     {preview?" · Exemplo temporário":""}{q.licitacao_id?" · Vinculada à licitação":""}</small></div>
    <div><span>Preço mínimo</span><strong>{formatMoney(q.preco_minimo_unit_cent)}</strong></div>
    <div><span>Lucro previsto</span><strong>{formatMoney(q.lucro_total_cent)}</strong></div>
    <div><Badge tone="neutral">Fórmula v{q.versao_calculo} · revisão {versionOf(q)}</Badge></div>
    <div className="f9-quote-actions">
     <Button variant="secondary" disabled={busy} onClick={()=>openModal("view",q)}><Eye size={16}/> Visualizar</Button>
     {!q.archived&&canEdit(q)&&<Button variant="secondary" disabled={busy} onClick={()=>beginEdit(q)}><Pencil size={16}/> Editar</Button>}
     {canDelete(q)&&<Button variant="secondary" className={q.archived?"":"f9-quote-delete"} disabled={busy} onClick={()=>openModal(q.archived?"restore":"delete",q)}>{q.archived?<History size={16}/>:<Trash2 size={16}/>} {q.archived?"Restaurar":"Excluir"}</Button>}
     <Button variant="ghost" disabled={busy} onClick={()=>openModal("history",q)}><History size={16}/> Histórico</Button>
     {q.deletable===false&&q.editable&&<small>Origem de compra · histórico preservado</small>}
     {verified&&!q.archived&&q.licitacao_id&&q.item_licitacao_id&&q.versao_calculo===3&&q.origem_dado==="NATIVO"&&q.conferencia==="VALIDADO"&&<Button className="f9-quote-primary" disabled={busy} onClick={()=>void openCommercial(q)}><ShoppingCart size={16}/> {q.deletable===false&&q.editable?"Ver compras / gerar nova":"Gerar compra"}</Button>}
     {verified&&!q.archived&&!q.licitacao_id&&canEdit(q)&&<Button className="f9-quote-primary" variant="secondary" disabled={busy} onClick={()=>{resetModalLink();setModalError(null);setModal({kind:"link",quote:q});void loadTenders();}}><Link2 size={16}/> Vincular à licitação</Button>}
     {!q.editable&&<small>Registro protegido: consulta disponível.</small>}
    </div>
   </article>)}</div>
   {cursor&&<Button variant="secondary" disabled={listBusy} onClick={()=>void load(cursor)}>
     Carregar mais cotações</Button>}
  </Card>
  <dialog ref={dialogRef} className="f9-quote-dialog" aria-labelledby="f9-quote-dialog-title"
   onCancel={e=>{e.preventDefault();if(!modalBusy)closeModal();}}>
   {modal&&<><div className="f9-quote-dialog-head"><h2 id="f9-quote-dialog-title">{({view:"Visualizar cotação",history:"Histórico da cotação",delete:"Excluir cotação",restore:"Restaurar cotação",link:"Vincular à licitação",commercial:"Gerar compra"})[modal.kind]}</h2>
    <Button variant="ghost" disabled={modalBusy} onClick={closeModal}>Fechar</Button></div>
    <p><strong>{modal.quote.descricao}</strong></p>
    {modalError&&<p role="alert" className="f4-error">{modalError}</p>}
    {modal.kind==="view"&&<QuoteDetails q={modal.quote}/>}
    {modal.kind==="link"&&<><p>Escolha a licitação e o item. O vínculo preserva o cálculo original e suas revisões. Confira antes de confirmar; não pode ser trocado nesta versão.</p>{linkPicker(true)}<Button disabled={modalBusy||modalLinkBusy||tenderListBusy||!modalTenderId||!modalItemId} onClick={()=>void confirmLink()}>Confirmar vínculo</Button></>}
    {modal.kind==="commercial"&&<>{modalBusy&&<Skeleton lines={2}/>} {commercial&&<><p>Somente empenhos confirmados e saldo disponível permitem registrar compra.</p>{commercial.commitments.filter(e=>e.remaining_mil>0).length===0&&<p>Nenhum empenho com saldo disponível sob suas permissões. Aguarde o empenho ou confira compras anteriores.</p>}{commercial.commitments.filter(e=>e.remaining_mil>0).map(e=><div key={e.empenho_item_id} className="f9-memory"><strong>{e.numero}</strong><p>Saldo: {formatQuantity(e.remaining_mil)} · Venda formalizada: {formatMoney(e.valor_unit_cent)}/un.</p>{canSave&&onGeneratePurchase&&<Button onClick={()=>onGeneratePurchase({companyId:company!.id,quoteId:commercial.quote.id,commitmentId:e.id})}>Preencher compra</Button>}</div>)}{commercial.purchases.length>0&&<><h3>Compras vinculadas</h3>{commercial.purchases.map((p,i)=><p key={p.id+":"+i}>{p.numero||"Sem número"} · {formatQuantity(p.quantidade_mil)} un. · Revisão {p.revisao} · {p.situacao}</p>)}</>}</>}</>}

    {modal.kind==="history"&&<>{versions.map(v=><details key={v.revision} className="f9-memory"><summary>Revisão {v.revision} — {({ORIGINAL:"Original",REVISAR:"Editada",EXCLUIR:"Excluída",RESTAURAR:"Restaurada"} as Record<string,string>)[v.action]||v.action} · {formatMoney(v.item.preco_minimo_unit_cent)}</summary>
      <p>{v.date||"Data não informada"}{v.actor?" · Responsável: "+v.actor:""}</p><QuoteDetails q={v.item}/>
      {!modal.quote.archived&&canEdit(modal.quote)&&!v.item.archived&&v.revision!==versionOf(modal.quote)&&<Button variant="secondary" onClick={()=>beginEdit(v.item,modal.quote)}>Recuperar nesta calculadora</Button>}
     </details>)}
     {modalBusy&&<Skeleton lines={2}/>}
     {nextBefore!==null&&<Button variant="secondary" disabled={modalBusy} onClick={()=>void loadHistory(modal.quote,nextBefore)}>Carregar versões anteriores</Button>}</>}
    {(modal.kind==="delete"||modal.kind==="restore")&&<><p>{modal.kind==="delete"?"A cotação sairá da lista ativa. Seu histórico será preservado e poderá ser restaurado.":"A cotação voltará à lista ativa, sem alterar seus cálculos."}</p>
     <Button variant="secondary" disabled={modalBusy} onClick={()=>setModal(null)}>Cancelar</Button>{" "}
     <Button disabled={modalBusy} onClick={()=>void confirmMutation()}>{modalBusy?"Processando…":modal.kind==="delete"?"Confirmar exclusão":"Confirmar restauração"}</Button></>}
   </>}
  </dialog>
  <Card className="f9-card"><SectionHeading eyebrow="Dica rápida" title="Por que margem não é markup?"/>
   <p className="f9-muted"><Info size={16} aria-hidden="true"/> Se algo custa R$ 80 e é vendido por R$ 100,
    o lucro é R$ 20. Isso representa <strong>20% do preço de venda (margem)</strong>,
    mas <strong>25% do custo (markup)</strong>. Não use um pelo outro.</p>
   <p className="f9-muted"><ShieldCheck size={16} aria-hidden="true"/>
    A calculadora arredonda custos e taxas de forma conservadora para evitar
    sugerir um preço mínimo artificialmente baixo.</p>
  </Card>
 </div>;
}

function QuoteDetails({q}:{q:Quote}){
 let e:Record<string,unknown>={};
 try{const p=JSON.parse(q.entrada_json);if(p&&typeof p==="object"&&!Array.isArray(p))e=p;}catch{/* legado incompleto */}
 const money=(v:unknown)=>formatMoney(typeof v==="number"?v:null);
 const rate=(v:unknown)=>formatPercent(typeof v==="number"?v:null);
 let recovered:ReturnType<typeof quoteToFields>|null=null;
 try{recovered=quoteToFields(q);}catch{/* resultado histórico ainda é visível */}
 return <dl className="f9-quote-detail">
  <dt>Fornecedor</dt><dd>{q.fornecedor_texto||"Não informado"}</dd><dt>Referência</dt><dd>{q.referencia_texto||"Não informada"}</dd>
  <dt>Fórmula</dt><dd>v{q.versao_calculo}</dd><dt>Quantidade</dt><dd>{Number.isSafeInteger(q.quantidade_mil)?formatQuantity(q.quantidade_mil):"Não informada"}</dd>
  <dt>Custo unitário</dt><dd>{money(q.custo_unit_cent)}</dd><dt>Frete e outros custos</dt><dd>{money(e.extraCostCent)}</dd>
  {e.purchaseTaxCent!==undefined&&<><dt>Imposto da compra (valor histórico)</dt><dd>{money(e.purchaseTaxCent)}</dd></>}
  {recovered?.fields.purchaseLines.map((l,i)=><div key={"c"+i}><dt>{l.name}</dt><dd>{l.rate}%</dd></div>)}
  {recovered?.fields.saleLines.map((l,i)=><div key={"v"+i}><dt>{l.name}</dt><dd>{l.rate}%</dd></div>)}
  {recovered?.warning&&<><dt>Observação</dt><dd>{recovered.warning}</dd></>}
  <dt>Margem desejada</dt><dd>{rate(e.targetMarginBps)}</dd><dt>Preço informado</dt><dd>{e.saleUnitCent===null?"Automático":money(e.saleUnitCent)}</dd>
  <dt>Custo total</dt><dd>{money(q.custo_efetivo_total_cent)}</dd><dt>Preço mínimo</dt><dd>{money(q.preco_minimo_unit_cent)}</dd>
  <dt>Preço de venda</dt><dd>{money(q.preco_venda_unit_cent)}</dd><dt>Receita</dt><dd>{money(q.receita_total_cent)}</dd>
  <dt>Taxas da venda</dt><dd>{money(q.custos_venda_total_cent)}</dd><dt>Lucro previsto</dt><dd>{money(q.lucro_total_cent)}</dd>
  <dt>Margem</dt><dd>{rate(q.margem_percentual_escala)}</dd><dt>Markup</dt><dd>{rate(q.lucro_sobre_custo_escala)}</dd>
 </dl>;
}
