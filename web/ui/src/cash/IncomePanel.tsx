import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import {CalendarDays,CheckCircle2,Plus,RefreshCcw,Undo2} from "lucide-react";
import {Badge,Button,Card,Notice,SectionHeading,Skeleton} from "../components/UI";
import type {IdentityState} from "../identity/session";
import {localDate,localMonth,dayLabel,money,parseBRL} from "./types";
import FinancialEvidence from "./FinancialEvidence";

type Rule={id:string;descricao:string;fonte:string;categoria:string;valor_cent:number;
 dia_credito:number;primeira_competencia:string;ultima_competencia:string|null;
 ativa:0|1;versao:number};
type Entry={id:string;regra_id:string|null;competencia:string;descricao:string;fonte:string;
 categoria:string;valor_cent:number;prevista_em:string;
 estado:"PENDENTE"|"RECEBIDO"|"CANCELADO"|"PREVISTO";
 recebido_em?:string|null;versao:number};
type Data={month:string;rules:Rule[];entries:Entry[];projected:Entry[]};
const empty=()=>({descricao:"",fonte:"",categoria:"Salário e rendimentos",
 valor:"",dia:"5",previstaEm:localDate(),primeiroMes:localMonth()});
function explanation(status:number){
 if(status===403)return "Esta conta não possui permissão para editar receitas desta empresa.";
 if(status===409)return "O registro mudou ou já foi confirmado. Confira os dados e atualize.";
 if(status===503)return "Receitas independentes ainda não estão habilitadas neste ambiente.";
 if(status===400||status===415)return "Confira os campos. Valores em reais usam vírgula para centavos.";
 return "Não foi possível concluir. Confira o resultado antes de repetir.";
}
const confirmedToday=()=>localDate();
export default function IncomePanel({identity}:{identity:IdentityState}){
 const company=identity.active?.id||"",verified=!!company&&identity.stage==="verified"&&
  identity.source==="server",canWrite=!!identity.active?.permissions.canWrite;
 const path="/api/v1/companies/"+encodeURIComponent(company)+"/income";
 const [month,setMonth]=useState(localMonth);
 const [data,setData]=useState<Data|null>(null);
 const [loading,setLoading]=useState(false),[busy,setBusy]=useState(false);
 const [error,setError]=useState<string|null>(null),[message,setMessage]=useState<string|null>(null);
 const [form,setForm]=useState<ReturnType<typeof empty>>(empty);
 const [kind,setKind]=useState<"one-off"|"recurrence">("recurrence");
 const [showForm,setShowForm]=useState(false);
 const [selected,setSelected]=useState<string|null>(null);
 const [creditDate,setCreditDate]=useState(confirmedToday);
 const [verifiedBank,setVerifiedBank]=useState(false);
 const [reason,setReason]=useState("");
 const [action,setAction]=useState<"confirm"|"reverse"|"cancel"|null>(null);
 const [finishRule,setFinishRule]=useState<string|null>(null),[lastMonth,setLastMonth]=useState(localMonth);
 const pending=useRef(new Map<string,string>());
 const intentFor=(key:string)=>{
  if(!pending.current.has(key))pending.current.set(key,crypto.randomUUID());
  return pending.current.get(key)!;
 };
 const load=useCallback(async()=>{
  if(!verified)return;
  setLoading(true);setError(null);
  try{
   const res=await fetch(path+"?month="+encodeURIComponent(month),
    {credentials:"same-origin",cache:"no-store"});
   if(!res.ok)throw Object.assign(Error("income"),{status:res.status});
   const payload=await res.json() as Data;
   if(!Array.isArray(payload.rules)||!Array.isArray(payload.entries)||
    !Array.isArray(payload.projected))throw Error("invalid_income_contract");
   setData(payload);
  }catch(e){setData(null);setError(explanation((e as {status?:number}).status||503));}
  finally{setLoading(false);}
 },[verified,path,month]);
 useEffect(()=>{void load();},[load]);
 async function send(endpoint:string,body:Record<string,unknown>){
  const key=endpoint+":"+JSON.stringify(body);
  const response=await fetch(endpoint,{method:"POST",credentials:"same-origin",
   cache:"no-store",headers:{"content-type":"application/json","accept":"application/json"},
   body:JSON.stringify({...body,intentId:intentFor(key)})});
  if(!response.ok)throw Object.assign(Error("income"),{status:response.status});
  pending.current.delete(key);
  return response.json();
 }
 function resetAction(){
  setSelected(null);setAction(null);setVerifiedBank(false);setReason("");setFinishRule(null);
 }
 async function create(e:FormEvent){
  e.preventDefault();if(!canWrite||busy)return;
  const value=parseBRL(form.valor);
  if(value===null||!form.descricao.trim()||!form.fonte.trim()||!form.categoria.trim()){
   setError("Informe descrição, origem, categoria e valor positivo.");return;
  }
  setBusy(true);setError(null);setMessage(null);
  try{
   const common={descricao:form.descricao.trim(),fonte:form.fonte.trim(),
    categoria:form.categoria.trim(),valorCent:value};
   if(kind==="recurrence"){
    await send(path+"/rules",{...common,
     diaCredito:Number(form.dia),primeiraCompetencia:form.primeiroMes});
   }else await send(path+"/entries",{...common,previstaEm:form.previstaEm});
   setShowForm(false);setForm(empty());
   setMessage(kind==="recurrence"?"Regra mensal cadastrada. Gere a competência para associar o holerite.":"Receita avulsa cadastrada.");
   await load();
  }catch(e){setError(explanation((e as {status?:number}).status||503));}
  finally{setBusy(false);}
 }
 async function materialize(rule:Rule){
  if(!canWrite||busy)return;setBusy(true);setError(null);setMessage(null);
  try{
   await send(path+"/rules/"+encodeURIComponent(rule.id)+"/materialize",{month});
   await load();setMessage("Competência criada. Agora é possível anexar um comprovante específico deste mês.");
  }catch(e){setError(explanation((e as {status?:number}).status||503));}
  finally{setBusy(false);}
 }
 async function submitAction(e:FormEvent){
  e.preventDefault();if(!canWrite||busy||!selected||!action)return;
  const entry=data?.entries.find(x=>x.id===selected);if(!entry)return;
  if(action==="confirm"&&!verifiedBank){setError("Confirme que o crédito realmente entrou no banco.");return;}
  if(action!=="confirm"&&reason.trim().length<6){setError("Informe um motivo com pelo menos 6 caracteres.");return;}
  setBusy(true);setError(null);setMessage(null);
  try{
   await send(path+"/entries/"+encodeURIComponent(entry.id)+"/"+action,
    action==="confirm"?{dataCredito:creditDate,expectedVersion:entry.versao}:
    {motivo:reason.trim(),expectedVersion:entry.versao});
   resetAction();await load();
   setMessage(action==="confirm"?"Crédito confirmado no histórico.":"Correção registrada com auditoria.");
  }catch(e){setError(explanation((e as {status?:number}).status||503));}
  finally{setBusy(false);}
 }
 async function endRule(rule:Rule){
  if(!canWrite||busy)return;setBusy(true);setError(null);
  try{
   await send(path+"/rules/"+encodeURIComponent(rule.id)+"/end",
    {ultimaCompetencia:lastMonth,expectedVersion:rule.versao});
   setFinishRule(null);await load();setMessage("Última competência registrada; os meses anteriores foram preservados.");
  }catch(e){setError(explanation((e as {status?:number}).status||503));}
  finally{setBusy(false);}
 }
 if(!verified)return <Card className="f7-section"><SectionHeading title="Receitas independentes e recorrentes"
  eyebrow="Salários, aluguéis e outros rendimentos"/>
  <Notice title="Demonstração">Entre com uma conta real para cadastrar receitas ou comprovantes.</Notice>
 </Card>;
 const entries=[...(data?.entries||[]),...(data?.projected||[])].sort((a,b)=>
  a.prevista_em.localeCompare(b.prevista_em)||a.descricao.localeCompare(b.descricao));
 return <Card className="f7-section">
  <SectionHeading title="Salários, aluguéis e outras receitas" eyebrow="Receitas avulsas e recorrentes">
   <Button disabled={!canWrite||busy} onClick={()=>setShowForm(v=>!v)}>
    <Plus size={16}/> Nova receita</Button>
  </SectionHeading>
  <p className="f7-sub">Não é necessário cadastrar nota fiscal. Um salário mensal gera uma
   previsão por competência; o comprovante de dezembro fica vinculado ao lançamento de dezembro.
   Previsões não são somadas ao saldo bancário.</p>
  <div className="f7-filters">
   <label><span>Competência</span><input type="month" aria-label="Mês das receitas"
    min="2000-01" value={month} onChange={e=>setMonth(e.target.value)}/></label>
   <Button variant="secondary" disabled={busy||loading} onClick={()=>void load()}>
    <RefreshCcw size={16}/> Atualizar</Button>
  </div>
  {error&&<div className="f4-error" role="alert">{error}</div>}
  {message&&<div className="f4-success" role="status">{message}</div>}
  {showForm&&<form className="f7-form finance-income-form" onSubmit={e=>void create(e)}>
   <label><span>Tipo</span><select value={kind}
    onChange={e=>setKind(e.target.value as typeof kind)}>
    <option value="recurrence">Recebimento recorrente</option>
    <option value="one-off">Recebimento eventual</option></select></label>
   <label><span>Descrição</span><input required minLength={3} maxLength={180}
    value={form.descricao} onChange={e=>setForm(x=>({...x,descricao:e.target.value}))}
    placeholder="Salário, aluguel, rendimento…"/></label>
   <label><span>De quem ou de onde?</span><input required minLength={2} maxLength={140}
    value={form.fonte} onChange={e=>setForm(x=>({...x,fonte:e.target.value}))}
    placeholder="Empregador, inquilino, instituição…"/></label>
   <label><span>Categoria</span><input required minLength={2} maxLength={80}
    value={form.categoria} onChange={e=>setForm(x=>({...x,categoria:e.target.value}))}/></label>
   <label><span>Valor (R$)</span><input required inputMode="decimal"
    value={form.valor} onChange={e=>setForm(x=>({...x,valor:e.target.value}))}
    placeholder="3.500,00"/></label>
   {kind==="recurrence"?<>
    <label><span>Dia previsto a cada mês</span><select value={form.dia}
     onChange={e=>setForm(x=>({...x,dia:e.target.value}))}>
     {Array.from({length:31},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}
    </select></label>
    <label><span>Primeiro mês</span><input type="month" min="2000-01" required
     value={form.primeiroMes} onChange={e=>setForm(x=>({...x,primeiroMes:e.target.value}))}/></label>
   </>:<label><span>Data prevista</span><input type="date" required
    value={form.previstaEm} onChange={e=>setForm(x=>({...x,previstaEm:e.target.value}))}/></label>}
   <div className="f9-inline-form">
    <Button type="submit" disabled={busy||!canWrite}>{busy?"Gravando…":"Salvar receita"}</Button>
    <Button type="button" variant="ghost" onClick={()=>setShowForm(false)}>Cancelar</Button>
   </div>
  </form>}
  {loading&&<Skeleton lines={3}/>}
  {!loading&&data&&<>
   <h3 className="finance-income-subtitle">Regras recorrentes ({data.rules.length})</h3>
   {data.rules.length===0?<p className="f9-muted">Nenhum salário ou aluguel recorrente cadastrado.</p>:
    <div className="finance-income-list">{data.rules.map(rule=><div key={rule.id}
     className="finance-income-item">
     <div><strong>{rule.descricao}</strong><small>{rule.fonte} · Dia {rule.dia_credito} ·
      {money(rule.valor_cent)} por mês</small>
      {rule.ultima_competencia&&<small>Até {rule.ultima_competencia}</small>}</div>
     <div className="f9-inline-form">
      <Button variant="secondary" disabled={busy||!canWrite||!!data.entries.find(x=>
       x.regra_id===rule.id)||rule.ativa!==1||month<rule.primeira_competencia||
       !!rule.ultima_competencia&&month>rule.ultima_competencia}
       onClick={()=>void materialize(rule)}>Gerar {month}</Button>
      {canWrite&&!rule.ultima_competencia&&<Button variant="ghost"
       onClick={()=>{setFinishRule(rule.id);setLastMonth(month);}}>Definir último mês</Button>}
     </div>
     {finishRule===rule.id&&<div className="f7-form">
      <label><span>Último mês de recebimento</span><input type="month"
       value={lastMonth} onChange={e=>setLastMonth(e.target.value)}/></label>
      <Button disabled={busy} onClick={()=>void endRule(rule)}>Encerrar após este mês</Button>
     </div>}
     <FinancialEvidence identity={identity} type="receita-regra" id={rule.id}/>
    </div>)}</div>}
   <h3 className="finance-income-subtitle">Receitas de {month}</h3>
   {entries.length===0?<p className="f9-muted">Nenhuma previsão ou lançamento neste mês.</p>:
    <div className="finance-income-list">{entries.map(entry=><div className="finance-income-item"
     key={entry.id}>
      <div className="finance-income-entry">
       <div><strong>{entry.descricao}</strong>
        <small>{entry.fonte} · {dayLabel(entry.prevista_em)} · {entry.categoria}</small></div>
       <strong>{money(entry.valor_cent)}</strong>
       <Badge tone={entry.estado==="RECEBIDO"?"success":entry.estado==="CANCELADO"?"neutral":"warning"}>
        {entry.estado==="PREVISTO"?"Previsão":entry.estado==="RECEBIDO"?"Recebido":
         entry.estado==="CANCELADO"?"Cancelado":"Pendente"}
       </Badge>
      </div>
      {entry.estado==="PREVISTO"?<p className="f9-muted">Gere a competência pela regra acima
       para registrar o crédito ou anexar o holerite.</p>:<>
       {entry.estado==="RECEBIDO"&&<p className="f9-muted">
        Entrada confirmada: {entry.recebido_em?dayLabel(entry.recebido_em):"sem data"}.</p>}
       {canWrite&&entry.estado!=="CANCELADO"&&<div className="f9-inline-form">
        {entry.estado==="PENDENTE"?<>
         <Button variant="secondary" disabled={busy}
          onClick={()=>{resetAction();setSelected(entry.id);setAction("confirm");setCreditDate(localDate());}}>
          <CheckCircle2 size={16}/> Confirmar crédito</Button>
         <Button variant="ghost" disabled={busy}
          onClick={()=>{resetAction();setSelected(entry.id);setAction("cancel");}}>
          Cancelar lançamento</Button>
        </>:<Button variant="ghost" disabled={busy}
         onClick={()=>{resetAction();setSelected(entry.id);setAction("reverse");}}>
         <Undo2 size={16}/> Corrigir crédito</Button>}
       </div>}
       {selected===entry.id&&action&&<form className="f7-form finance-income-action"
        onSubmit={e=>void submitAction(e)}>
        {action==="confirm"?<>
         <label><span>Data em que entrou no banco</span><input type="date"
          value={creditDate} max={localDate()} required
          onChange={e=>setCreditDate(e.target.value)}/></label>
         <label className="f7-confirm"><input type="checkbox" checked={verifiedBank}
          onChange={e=>setVerifiedBank(e.target.checked)}/>
          <span>Conferi no extrato: este dinheiro realmente entrou na conta.</span></label>
        </>:<label><span>Motivo da correção</span><input required minLength={6}
         maxLength={500} value={reason}
         onChange={e=>setReason(e.target.value)}/></label>}
        <div className="f9-inline-form">
         <Button type="submit" disabled={busy||(action==="confirm"&&!verifiedBank)}>
          Confirmar operação</Button>
         <Button type="button" variant="ghost" onClick={resetAction}>Voltar</Button>
        </div>
       </form>}
       <FinancialEvidence identity={identity} type="receita-lancamento" id={entry.id}/>
      </>}
     </div>)}</div>}
  </>}
 </Card>;
}
