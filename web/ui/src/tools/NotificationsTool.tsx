import {useCallback,useEffect,useState,type FormEvent} from "react";
import {Bell,CalendarClock,Mail,RefreshCcw} from "lucide-react";
import {Badge,Button,Card,EmptyState,Notice,SectionHeading,Skeleton} from "../components/UI";
import {apiGet,apiSend,baseUrl,newIntent,localDateLabel} from "./api";
import {formatMoney,validatedNotifications,validatedPreview,type Notifications,
 type NotificationPreview,type SummaryItem,type ToolsProps} from "./types";
const weekdays=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
// R158: estados do diário com significado operacional explícito.
const STATE_HELP:Record<string,string>={
 RESERVADO:"Preparado; ainda não entregue ao provedor.",
 INCERTO:"Resultado desconhecido: confira manualmente. Nunca é reenviado automaticamente.",
 ENVIADO:"Aceito pelo provedor. Não confirma chegada à caixa de entrada.",
 FALHA:"Recusado pelo provedor antes do envio; nada foi entregue.",
 SEM_COTA:"Limite do provedor atingido; nova tentativa somente dentro da janela do horário.",
 BLOQUEADO_DADOS:"Resumo bloqueado por inconsistência de dados; nada foi enviado."
};
const OP_TONE:Record<string,"success"|"warning"|"danger"|"info"|"neutral">={
 envio_habilitado:"success",pausado_pela_operadora:"info",configuracao_incompleta:"warning",
 agendador_desativado:"warning",provedor_nao_configurado:"warning"};
function deadline(d:number){return d<0?(-d)+" dia(s) de atraso":d===0?"vence hoje":"vence em "+d+" dia(s)";}
function Group({title,items,subtotal,tone,extra}:{title:string;items:SummaryItem[];
 subtotal:number|null;tone:"danger"|"warning"|"neutral";extra?:string}){
 return <div className="f9-preview-group">
  <div className="f9-list-line"><div><strong>{title}</strong>{extra&&<small>{extra}</small>}</div>
   <div><Badge tone={tone}>{items.length}</Badge><strong>{formatMoney(subtotal)}</strong></div></div>
  {items.length===0?<p className="f9-muted">Nenhum título neste grupo.</p>:
   items.map(x=><div className="f9-list-line" key={x.id}>
    <div><strong>{x.beneficiario}</strong><small>
     {[x.descricao,x.categoria,x.prevista?"prevista pela regra mensal":null,
      x.origem==="LEGADO"?"migrado do sistema anterior":null,
      x.parcial?"parcial · nominal "+formatMoney(x.nominalCent):null].filter(Boolean).join(" · ")}
    </small></div>
    <div><small>{localDateLabel(x.vencimento)} · {deadline(x.dias)}</small>
     <strong>{formatMoney(x.pendenteCent)}</strong></div></div>)}
 </div>;
}
export default function NotificationsTool({identity}:Pick<ToolsProps,"identity">){
 const id=identity.active?.id||"",admin=!!identity.active?.permissions.canApprove;
 const verified=identity.stage==="verified"&&identity.source==="server";
 const root=baseUrl(id)+"/notifications";
 const [data,setData]=useState<Notifications|null>(null),[loading,setLoading]=useState(false),
  [working,setWorking]=useState(false),[error,setError]=useState<string|null>(null),
  [message,setMessage]=useState<string|null>(null),[preview,setPreview]=useState<NotificationPreview|null>(null),
  [showHtml,setShowHtml]=useState(false);
 const [days,setDays]=useState<number[]>([1,2,3,4,5]),[times,setTimes]=useState(["08:00"]),
  [quantity,setQuantity]=useState(5),[email,setEmail]=useState(""),
  [enabled,setEnabled]=useState(false);
 const [disableId,setDisableId]=useState(""),[disableReason,setDisableReason]=useState("");
 const load=useCallback(async()=>{
  if(!admin||!verified)return;
  setLoading(true);setError(null);
  try{const r=await apiGet<unknown>(root);
   if(!validatedNotifications(r))throw Error("A configuração de avisos não passou na conferência.");
   setData(r);
   const p=r.preference;
   if(p){
    const d=JSON.parse(p.dias_semana_json||"[]") as unknown,
     t=JSON.parse(p.horarios_json||"[]") as unknown;
    if(Array.isArray(d)&&d.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=6))
     setDays(d as number[]);
    if(Array.isArray(t)&&t.every(x=>typeof x==="string"))setTimes(t as string[]);
    setQuantity(p.quantidade_proximos);
    setEnabled(p.ativo===1);
   }
  }catch(e){setError(e instanceof Error?e.message:"Avisos indisponíveis.");}
  finally{setLoading(false);}
 },[admin,verified,root]);
 useEffect(()=>{void load();},[load]);
 const cleanTimes=()=>times.filter(Boolean);
 const formValid=days.length>0&&cleanTimes().length>0&&cleanTimes().length<=3&&
  new Set(cleanTimes()).size===cleanTimes().length&&Number.isInteger(quantity)&&quantity>=1&&quantity<=50;
 async function saveSchedule(e:FormEvent){
  e.preventDefault();if(working||!admin||!verified)return;
  setWorking(true);setError(null);setMessage(null);
  try{
   if(!formValid)throw Error("Escolha ao menos um dia e de 1 a 3 horários distintos; próximos vencimentos entre 1 e 50.");
   const r=await apiSend<{dispatchEnabled:boolean;sent:boolean}>(root+"/schedule","PATCH",{
    intentId:newIntent(),expectedVersion:data?.preference?.versao||0,
    days,times:cleanTimes(),quantityProximos:quantity,enabled});
   if(r.dispatchEnabled!==enabled||r.sent!==false)throw Error("O servidor não confirmou o estado do envio.");
   setMessage(enabled?"Preferências salvas. Nenhum e-mail foi enviado agora; o próximo horário programado seguirá o histórico.":
     "Preferências salvas; envio de e-mails pausado. Nenhum e-mail foi enviado.");
   await load();
  }catch(e){setError(e instanceof Error?e.message:"Não foi possível gravar os horários.");}
  finally{setWorking(false);}
 }
 async function addRecipient(e:FormEvent){
  e.preventDefault();if(working||!admin||!verified)return;
  setWorking(true);setError(null);setMessage(null);
  try{if(!data?.preference)throw Error("Salve primeiro a programação.");
   const r=await apiSend<{dispatchEnabled:false}>(root+"/recipients","POST",{
    intentId:newIntent(),email:email.trim().toLowerCase()});
   if(r.dispatchEnabled!==false)throw Error("Envio não confirmado como desativado.");
   setEmail("");setMessage("Destinatário cadastrado; nenhum e-mail foi enviado.");
   await load();
  }catch(e){setError(e instanceof Error?e.message:"Não foi possível cadastrar destinatário.");}
  finally{setWorking(false);}
 }
 async function disable(){
  const target=data?.recipients.find(x=>x.id===disableId);
  if(!target||disableReason.trim().length<8||working)return;
  setWorking(true);setError(null);setMessage(null);
  try{await apiSend(root+"/recipients/"+encodeURIComponent(target.id),"POST",{
   intentId:newIntent(),expectedVersion:target.versao,motivo:disableReason.trim()});
   setDisableId("");setDisableReason("");setMessage("Destinatário desativado. A mudança fica no histórico.");
   await load();
  }catch(e){setError(e instanceof Error?e.message:"Não foi possível desativar.");}
  finally{setWorking(false);}
 }
 async function showPreview(){
  setWorking(true);setError(null);setPreview(null);setShowHtml(false);
  try{
   if(!formValid)throw Error("Corrija dias, horários e quantidade antes da prévia.");
   // Usa os valores do formulário, inclusive não salvos; nada é persistido ou enviado.
   const r=await apiSend<unknown>(root+"/preview","POST",{days,times:cleanTimes(),quantityProximos:quantity});
   if(!validatedPreview(r))throw Error("Prévia rejeitada: o serviço não confirmou bloqueio de envio.");
   setPreview(r);
  }catch(e){setError(e instanceof Error?e.message:"Prévia indisponível.");}
  finally{setWorking(false);}
 }
 const op=data?.operational;
 const s=preview?.summary;
 return <div className="f9-page"><div className="page-intro"><div>
  <p className="eyebrow">Avisos por e-mail</p><h1>Avisos sem surpresas.</h1>
  <p>Escolha quando quer receber o resumo de boletos e confira exatamente o que seria informado.</p>
  </div><Bell size={35} aria-hidden="true"/></div>
  <Notice title={op?op.label:data?.dispatchEnabled?"Avisos automáticos configurados":
    "Envio automático ainda não está ativo"}>
   Horários no fuso de Brasília (America/Sao_Paulo). Um registro INCERTO exige conferência
   humana: não há reenvio automático. ENVIADO significa aceito pelo provedor, não recebido.</Notice>
  {!admin||!verified?<Card><SectionHeading title="Administração necessária"/>
   <p>Somente um administrador autorizado pode editar horários,
    destinatários e consultar registros de comunicação desta empresa.</p></Card>:
  <>
   {error&&<div className="f4-error" role="alert">{error}</div>}
   {message&&<div className="f4-success" role="status">{message}</div>}
   {loading&&<Card><Skeleton lines={3}/></Card>}
   {op&&<Card className="f9-card"><SectionHeading eyebrow="Estado operacional" title="Integração de e-mail">
     <Badge tone={OP_TONE[op.code]||"neutral"}>{op.code.replace(/_/g," ")}</Badge></SectionHeading>
    <div className="f9-list">
     <div className="f9-list-line"><span>Provedor de e-mail</span>
      <Badge tone={op.providerConfigured?"success":"warning"}>{op.providerConfigured?"Configurado":"Não configurado"}</Badge></div>
     <div className="f9-list-line"><span>Agendador do servidor</span>
      <Badge tone={op.cronEnabled?"success":"warning"}>{op.cronEnabled?"Ativo":"Desativado"}</Badge></div>
     <div className="f9-list-line"><span>Avisos desta empresa</span>
      <Badge tone={op.paused?"info":"success"}>{op.paused?"Pausados":"Ativos"}</Badge></div>
     <div className="f9-list-line"><span>Destinatários ativos</span><strong>{op.activeRecipients}</strong></div>
    </div></Card>}
   <Card className="f9-card"><SectionHeading eyebrow="1. Preferências" title="Quando gostaria de receber avisos?">
    <Badge tone={data?.dispatchEnabled?"success":"warning"}>
      {data?.dispatchEnabled?"Ativado":"Desligado"}</Badge></SectionHeading>
    <form className="f9-form" onSubmit={e=>void saveSchedule(e)}>
     <fieldset className="f9-days"><legend>Dias da semana</legend>
      {weekdays.map((day,index)=><label key={day} className="f9-day">
       <input aria-label={day} type="checkbox" checked={days.includes(index)}
        onChange={e=>setDays(old=>e.target.checked?[...old,index].sort():
         old.filter(x=>x!==index))}/><span>{day}</span></label>)}</fieldset>
     <div className="f9-fields"><label className="f9-field"><span>Horário 1</span>
      <input aria-label="Primeiro horário" type="time" value={times[0]||"08:00"}
       onChange={e=>setTimes(old=>[e.target.value,...old.slice(1)])}/></label>
      <label className="f9-field"><span>Horário 2 (opcional)</span>
       <input aria-label="Segundo horário" type="time" value={times[1]||""}
        onChange={e=>setTimes(old=>[old[0]||"08:00",e.target.value,old[2]||""])}/></label>
      <label className="f9-field"><span>Horário 3 (opcional)</span>
       <input aria-label="Terceiro horário" type="time" value={times[2]||""}
        onChange={e=>setTimes(old=>[old[0]||"08:00",old[1]||"",e.target.value])}/></label>
      <label className="f9-field"><span>Quantos próximos vencimentos mostrar (1 a 50)</span>
       <input aria-label="Quantidade de próximos vencimentos no aviso" type="number" min={1} max={50}
        value={quantity} onChange={e=>setQuantity(Number(e.target.value))}/></label></div>
     <p className="f9-muted">Vencidos e vencimentos do dia aparecem sempre por completo; somente
      os próximos vencimentos são limitados por esta quantidade, sem limite de data.</p>
     <label className="f9-field"><span>Envio automático</span>
       <input type="checkbox" aria-label="Ativar envio automático de e-mails"
         checked={enabled} onChange={e=>setEnabled(e.target.checked)}
         disabled={!enabled&&(!data?.providerConfigured||!data?.cronEnabled)}/>
       {data?.providerConfigured&&data.cronEnabled?
         " Disponível":" Aguardando provedor de e-mail e agendador do servidor"}
     </label>
     <div className="f9-actions">
      <Button type="submit" disabled={working||loading||!formValid||
        (enabled&&(!data?.providerConfigured||!data?.cronEnabled))}>
       <CalendarClock size={16}/>Guardar preferências</Button>
      <Button type="button" variant="secondary" disabled={working||!formValid}
       onClick={()=>void showPreview()}><RefreshCcw size={16}/>Ver prévia com estes valores</Button>
     </div>
     <p className="f9-muted">Salvar não envia e-mail. A prévia usa os valores acima, mesmo sem salvar,
      e não grava nada.</p>
    </form>
   </Card>
   <Card className="f9-card"><SectionHeading eyebrow="2. Destinatários" title="Quem receberia esse resumo?"/>
    <form className="f9-inline-form" onSubmit={e=>void addRecipient(e)}>
     <label className="f9-field"><span>E-mail da pessoa</span>
      <input type="email" aria-label="E-mail de novo destinatário"
       maxLength={320} placeholder="exemplo@empresa.com.br" value={email}
       onChange={e=>setEmail(e.target.value)}/></label>
     <Button type="submit" disabled={working||!email.includes("@")||!data?.preference}>
      <Mail size={16}/>Cadastrar sem enviar</Button>
    </form>
    <div className="f9-list">{data?.recipients.map(r=><div className="f9-list-line" key={r.id}>
     <div><strong>{r.email_normalizado}</strong><small>
      {r.ativo===1?"Cadastro ativo":"Destinatário desativado"}</small></div>
     <div><Badge tone={r.ativo===1?"neutral":"warning"}>{r.ativo===1?"Cadastrado":"Desativado"}</Badge>
     {r.ativo===1&&<Button variant="secondary" disabled={working}
      onClick={()=>{setDisableId(r.id);setDisableReason("");}}>Desativar</Button>}</div>
    </div>)}</div>
    {data?.recipients.length===0&&<p className="f9-muted">Nenhum destinatário cadastrado.</p>}
    {disableId&&<div className="f9-danger-panel">
     <h3>Desativar este destinatário</h3>
     <p>O registro e histórico permanecem. Escreva o motivo antes de confirmar.</p>
     <label className="f9-field"><span>Motivo da desativação (mínimo 8 caracteres)</span>
      <input aria-label="Motivo para desativar destinatário" value={disableReason}
       onChange={e=>setDisableReason(e.target.value)} maxLength={200}/></label>
     <Button variant="secondary" onClick={()=>setDisableId("")}>Cancelar</Button>
     <Button disabled={working||disableReason.trim().length<8} onClick={()=>void disable()}>
      Confirmar desativação</Button>
    </div>}
   </Card>
   <Card className="f9-card"><SectionHeading eyebrow="3. Conferência" title="Veja o resumo antes de mandar"/>
    <p className="f9-muted">Vencidos e vencimentos de hoje completos; próximos vencimentos limitados
     pela quantidade escolhida. Pagos e cancelados ficam fora; anexar comprovante não quita.</p>
    {!preview&&<Button variant="secondary" disabled={working||!formValid} onClick={()=>void showPreview()}>
     <RefreshCcw size={16}/>Ver prévia sem enviar</Button>}
    {preview&&s&&<div className="f9-preview" aria-label="Prévia do resumo">
     <div className="f9-list-line"><div><strong>Referência {localDateLabel(s.refDate)}</strong>
      <small>{s.state==="BLOQUEADO"?"Resumo bloqueado":s.state==="VAZIO"?"Sem boletos em aberto":
       s.count+" título(s) exibido(s)"}</small></div>
      <div><Badge tone={s.state==="BLOQUEADO"?"danger":"info"}>Nada enviado</Badge></div></div>
     {s.state==="BLOQUEADO"&&<div className="f4-error" role="alert"><strong>O resumo não pode ser enviado.</strong>
      <ul>{s.blockers.map(b=><li key={b.code}>{b.message}{b.affected?" ("+b.affected+" registro(s))":""}</li>)}</ul>
      Corrija os registros no financeiro. O agendador registra BLOQUEADO_DADOS e não envia
      resumo incompleto.</div>}
     {s.state==="VAZIO"&&<p><strong>Não há boletos em aberto cadastrados no sistema.</strong> Esta
      mensagem informativa é enviada nos horários programados.</p>}
     {s.state==="COMPLETO"&&<>
      <Group title="Vencidos" tone="danger" items={s.groups.vencidos} subtotal={s.subtotals.vencidos}/>
      <Group title="Vencem hoje" tone="warning" items={s.groups.hoje} subtotal={s.subtotals.hoje}/>
      <Group title="Próximos vencimentos" tone="neutral" items={s.groups.proximos} subtotal={s.subtotals.proximos}
       extra={"Mostrando "+s.futureShown+" de "+s.futureTotal+" futuro(s), sem limite de data."}/>
      <div className="f9-list-line"><strong>Total dos títulos exibidos</strong>
       <strong>{formatMoney(s.totalShownCent)}</strong></div>
      <p className="f9-muted">Não é o total de todas as obrigações futuras quando há títulos além do limite.</p>
     </>}
     {s.notices.length>0&&<Notice title="Observações">
      <ul>{s.notices.map(n=><li key={n.code}>{n.message}</li>)}</ul></Notice>}
     {preview.email&&<div className="f9-actions">
      <Button variant="secondary" onClick={()=>setShowHtml(v=>!v)}>
       {showHtml?"Ocultar e-mail":"Ver e-mail como será recebido"}</Button>
      <Button variant="secondary" disabled={working} onClick={()=>void showPreview()}>
       <RefreshCcw size={16}/>Atualizar prévia</Button></div>}
     {showHtml&&preview.email&&<iframe title="Prévia do e-mail" sandbox=""
      className="f9-email-frame" srcDoc={preview.email.html}/>}
    </div>}
   </Card>
   <Card className="f9-card"><SectionHeading eyebrow="Registro de comunicações" title="Histórico de envios"/>
    <Notice title="Nunca repetir às cegas">
     Uma mensagem por empresa, data, horário e destinatário. INCERTO exige conciliação humana;
     ENVIADO significa aceito pelo provedor, não recebido na caixa de entrada.</Notice>
    {!data?.history.length?<EmptyState title="Sem envios registrados"
     message="Salvar a configuração não gera envios."/>:
     <div className="f9-list">{data.history.map(x=><div key={x.id} className="f9-list-line">
      <div><strong>{localDateLabel(x.data_referencia)} · {x.horario}</strong>
       <small>{x.quantidade_boletos??0} título(s) · {formatMoney(x.total_centavos)}
        {" · "+(STATE_HELP[x.estado]||x.estado)}{x.erro?" · "+x.erro:""}</small></div>
      <Badge tone={x.estado==="ENVIADO"?"success":x.estado==="FALHA"||x.estado==="BLOQUEADO_DADOS"?"danger":"warning"}>
       {x.estado}</Badge>
     </div>)}</div>}
   </Card>
  </>}
 </div>;
}
