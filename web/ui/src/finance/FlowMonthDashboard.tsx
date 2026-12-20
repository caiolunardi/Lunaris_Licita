import {useState} from "react";
import {ArrowDownLeft,ArrowRight,ArrowUpRight,CheckCircle2,Info,TrendingDown,Wallet} from "lucide-react";
import {Badge,Button} from "../components/UI";
import {formatMoney,type FinanceProps,type MonthlySummary} from "./types";
import type {Summary,CashLine} from "../cash/types";
import {unifyMonthFlow} from "./month-flow";

type Perspective="projected"|"realized";
type Props={monthly:MonthlySummary;cash:Summary;onNavigate:FinanceProps["onNavigate"]};
const pct=(value:number,maximum:number)=>
 value===0?0:Math.max(3,Math.round(100*value/Math.max(maximum,1)));
function DueItems({title,items,empty}:{title:string;items:CashLine[];empty:string}){
 return <div className="f3-flow-mini">
  <h3>{title}</h3>
  {items.length?<ul>{items.map(item=><li key={item.id}>
   <span><strong>{item.name}</strong><small>{item.due.slice(8,10)}/{item.due.slice(5,7)}</small></span>
   <strong className="f3-flow-mini-money">{formatMoney(item.amountCent)}</strong>
  </li>)}</ul>:<p className="f3-flow-empty">{empty}</p>}
 </div>;
}
export default function FlowMonthDashboard({monthly,cash,onNavigate}:Props){
 const [perspective,setPerspective]=useState<Perspective>("projected");
 const flow=unifyMonthFlow(monthly,cash);
 if(!flow)return <div className="f3-error" role="alert">
  O balanço não pôde ser conferido entre as contas a pagar e os recebimentos. Nenhum saldo foi presumido.
  Atualize a consulta e confira os dados antes de utilizar o resultado.
 </div>;
 const realized=perspective==="realized";
 const amounts=realized?flow.realized:flow.projected;
 const suffix=realized?"realizado":"projetado";
 const deficit=amounts.netCent<0;
 const items=[
  {name:"Entradas",value:amounts.incomingCent,color:"income",icon:ArrowDownLeft,
   hint:realized?"Créditos efetivamente confirmados":
    "Créditos confirmados + receitas ainda previstas"},
  {name:"Saídas",value:amounts.outgoingCent,color:"expense",icon:ArrowUpRight,
   hint:realized?"Pagamentos confirmados no mês":
    "Contas lançadas + recorrências não geradas"},
  {name:deficit?"Déficit":"Sobra",value:Math.abs(amounts.netCent),
   color:deficit?"deficit":"balance",icon:deficit?TrendingDown:Wallet,
   hint:realized?"Entradas recebidas menos pagamentos realizados":
    "Entradas previstas menos compromissos previstos"}
 ] as const;
 const max=Math.max(...items.map(x=>x.value),1);
 return <div className="f3-flow" aria-label="Balanço unificado da competência">
  <div className="f3-flow-header">
   <div><p className="eyebrow">Entradas · Saídas · Resultado</p>
    <h3>Quanto entra, quanto sai e quanto sobra</h3>
    <p>Visão do mês escolhido, combinando recebimentos, contas e recorrências da empresa.</p>
   </div>
   <div className="f3-flow-switch" role="group" aria-label="Visão do balanço">
    <button type="button" aria-pressed={!realized} className={!realized?"is-active":""}
     onClick={()=>setPerspective("projected")}>Projetado</button>
    <button type="button" aria-pressed={realized} className={realized?"is-active":""}
     onClick={()=>setPerspective("realized")}>Realizado</button>
   </div>
  </div>
  {flow.migratedToReview>0&&<div className="f3-flow-warning" role="status">
   <Badge tone="info">Inclui contas migradas</Badge>
   <span>{flow.migratedToReview} conta(s) migrada(s) do sistema anterior entram pelo que o legado
    registrou (em aberto ou pago). Confira-as em Contas a pagar → "Migrados a conferir".</span>
  </div>}
  {flow.partial&&<div className="f3-flow-warning" role="status">
   <Badge tone="warning">Estimativa parcial</Badge>
   <span>{flow.notices.join(" ")} Os valores exibidos são apenas os registros conferidos.</span>
  </div>}
  <div className="f3-flow-metrics" aria-live="polite">
   {items.map(item=><div className={"f3-flow-metric f3-flow-metric--"+item.color} key={item.name}>
    <div className="f3-flow-metric-top"><span>{item.name} {suffix==="realizado"?"do período":suffix==="projetado"?"do mês":""}</span>
     <item.icon size={18} aria-hidden="true"/></div>
    <strong>{item.color==="deficit"?"−":""}{formatMoney(item.value)}</strong>
    <small>{item.hint}</small>
   </div>)}
  </div>
  <div className="f3-flow-body">
   <div className="f3-flow-chart">
    <div className="f3-flow-subhead"><h3>Comparação visual</h3>
     <Badge tone={realized?"success":"info"}>{realized?"Valores confirmados":"Valores estimados"}</Badge></div>
    <div className="f3-flow-bars" role="group" aria-label={"Barras de entradas, saídas e resultado "+suffix}>
     {items.map(item=><div key={item.name} className="f3-flow-bar-row">
      <div className="f3-flow-bar-label"><span>{item.name}</span><strong>
       {item.color==="deficit"?"−":""}{formatMoney(item.value)}</strong></div>
      <div className="f3-flow-track" aria-hidden="true"><div
       className={"f3-flow-fill f3-flow-fill--"+item.color}
       style={{width:pct(item.value,max)+"%"}}/></div>
     </div>)}
    </div>
    <p className="f3-flow-caption"><Info size={14} aria-hidden="true"/>
     {realized?"Mostra somente entradas creditadas e despesas efetivamente pagas no mês.":
      "A projeção inclui salário e aluguel previstos, mesmo sem confirmação no banco."}
    </p>
   </div>
   <div className="f3-flow-confirmation">
    <h3><CheckCircle2 size={16} aria-hidden="true"/> O que já foi confirmado</h3>
    <div><span>Recebido no mês</span><strong>{formatMoney(flow.incomeConfirmedCent)}</strong></div>
    <div><span>Pago no mês</span><strong>{formatMoney(flow.billsPaidCent)}</strong></div>
    <p>Esta diferença é fluxo realizado, <strong>não o saldo atual da conta bancária</strong>.</p>
   </div>
  </div>
  <div className="f3-flow-upcoming">
   <DueItems title="Ainda pode entrar" items={flow.incomingUpcoming}
    empty="Sem recebimentos pendentes com data neste mês."/>
   <DueItems title="Ainda precisa sair" items={flow.outgoingUpcoming}
    empty="Sem contas pendentes com data neste mês."/>
  </div>
  <p className="f3-flow-disclaimer"><Info size={15} aria-hidden="true"/>
   Não somamos salário previsto ao saldo bancário. Valores atrasados de outros meses e
   lançamentos sem conferência podem exigir ajustes. O resultado do período não inclui
   um saldo inicial do banco.
  </p>
  <div className="f3-flow-links">
   <Button type="button" onClick={()=>onNavigate("receivables")}>
    Receitas e parcelas a receber <ArrowRight size={16}/></Button>
   <Button type="button" variant="secondary" onClick={()=>onNavigate("titles")}>
    Contas a pagar</Button>
   <Button type="button" variant="secondary" onClick={()=>onNavigate("recurrences")}>
    Recorrências</Button>
  </div>
 </div>;
}
