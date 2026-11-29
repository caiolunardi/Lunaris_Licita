import {useEffect,useRef,useState,type FormEvent} from "react";
import {AlertTriangle,CalendarClock,ExternalLink,FileText,Radar,Search,ShieldCheck} from "lucide-react";
import {Badge,Button,Card,EmptyState,Notice,SectionHeading,Skeleton} from "../components/UI";
import ActionDialog from "../components/ActionDialog";
import {formatMoney,parseMoneyBRL} from "../finance/types";
import type {IdentityState} from "../identity/session";
import {coverageText,deadlineLabel,deadlineTone,defaultPeriod,errorText,UFS,type RadarContract,type RadarSession} from "./types";

// R161 — radar de licitações: somente consulta ao PNCP; nada é cadastrado no sistema.
type Mod={id:number;nome:string};
const KEY="lunaris.licita.radar.sessao";
export default function RadarPage({identity,onIdentity}:{identity:IdentityState;onIdentity:()=>void}){
 const company=identity.active;
 const verified=identity.source==="server"&&identity.stage==="verified"&&!!company;
 const base=company?"/api/v1/companies/"+encodeURIComponent(company.id)+"/radar":"";
 const period=defaultPeriod();
 const [termos,setTermos]=useState(""),[negativos,setNegativos]=useState("");
 const [mods,setMods]=useState<Mod[]>([]),[chosen,setChosen]=useState<number[]>([]);
 const [uf,setUf]=useState(""),[di,setDi]=useState(period.inicio),[df,setDf]=useState(period.fim);
 const [vmin,setVmin]=useState(""),[vmax,setVmax]=useState(""),[ordem,setOrdem]=useState<"relevancia"|"prazo">("relevancia");
 const [session,setSession]=useState<RadarSession|null>(null);
 const [busy,setBusy]=useState<"search"|"more"|null>(null),[error,setError]=useState<string|null>(null);
 const [fieldErrors,setFieldErrors]=useState<Record<string,string>>({});
 const [page,setPage]=useState(1);
 const [ficha,setFicha]=useState<{controle:string;data:RadarContract|null;error:string|null}|null>(null);
 const restored=useRef(false);
 const PAGE=10;
 useEffect(()=>{
  if(!verified)return;
  void fetch(base+"/modalidades",{credentials:"same-origin",cache:"no-store"}).then(r=>r.ok?r.json():null)
   .then(j=>{if(j&&Array.isArray(j.modalidades))setMods(j.modalidades);}).catch(()=>{});
  if(restored.current)return;restored.current=true;
  const id=sessionStorage.getItem(KEY+":"+company!.id);
  if(id)void fetch(base+"/buscas/"+encodeURIComponent(id),{credentials:"same-origin",cache:"no-store"})
   .then(r=>r.ok?r.json():null).then(j=>{if(j?.sessaoId)setSession(j);}).catch(()=>{});
 },[verified,base,company]);
 async function post(path:string,body:unknown){
  const r=await fetch(base+path,{method:"POST",credentials:"same-origin",cache:"no-store",
   headers:{"content-type":"application/json","accept":"application/json"},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>null);
  if(!r.ok)throw Object.assign(Error("radar"),{status:r.status,body:j});
  return j as RadarSession;
 }
 async function submit(e:FormEvent){
  e.preventDefault();if(!verified||busy)return;
  setError(null);setFieldErrors({});
  const min=vmin.trim()?parseMoneyBRL(vmin):null,max=vmax.trim()?parseMoneyBRL(vmax):null;
  if(vmin.trim()&&min===null){setFieldErrors({valorMinCent:"Valor inválido."});return;}
  if(vmax.trim()&&max===null){setFieldErrors({valorMaxCent:"Valor inválido."});return;}
  setBusy("search");
  try{
   const s=await post("/buscas",{termos,negativos,modalidades:chosen,uf:uf||null,dataInicial:di,dataFinal:df,
    valorMinCent:min,valorMaxCent:max,ordem});
   setSession(s);setPage(1);sessionStorage.setItem(KEY+":"+company!.id,s.sessaoId);
  }catch(err){
   const x=err as {status?:number;body?:{campos?:{campo:string;mensagem:string}[];error?:string}};
   if(x.body?.campos){const f:Record<string,string>={};for(const c of x.body.campos)f[c.campo]=c.mensagem;setFieldErrors(f);
    setError("Confira os campos destacados.");}
   else setError(errorText(x.status||503,x.body?.error));
  }finally{setBusy(null);}
 }
 async function more(){
  if(!session||busy)return;setBusy("more");setError(null);
  try{const s=await post("/buscas/"+encodeURIComponent(session.sessaoId)+"/ampliar",{expectedVersion:session.versao});setSession(s);}
  catch(err){const x=err as {status?:number;body?:{error?:string}};setError(errorText(x.status||503,x.body?.error));}
  finally{setBusy(null);}
 }
 async function open(controle:string){
  const m=/^(\d{14})-\d+-(\d+)\/(\d{4})$/.exec(controle);if(!m)return;
  setFicha({controle,data:null,error:null});
  try{const r=await fetch(base+"/contratacoes/"+m[1]+"/"+m[3]+"/"+Number(m[2]),{credentials:"same-origin",cache:"no-store"});
   const j=await r.json().catch(()=>null);
   if(!r.ok)throw Object.assign(Error("ficha"),{status:r.status,body:j});
   setFicha({controle,data:j as RadarContract,error:null});}
  catch(err){const x=err as {status?:number;body?:{error?:string}};setFicha({controle,data:null,error:errorText(x.status||503,x.body?.error)});}
 }
 if(!verified)return <div className="radar-page"><Intro/>
  <Card><EmptyState title="Empresa não verificada" message="O radar consulta o PNCP em nome da empresa ativa. Valide sua identidade e escolha a empresa para usar."/>
   <Button onClick={onIdentity}>Abrir identidade e acesso</Button></Card></div>;
 const shown=session?session.resultados.slice((page-1)*PAGE,page*PAGE):[];
 const pages=session?Math.max(1,Math.ceil(session.resultados.length/PAGE)):1;
 return <div className="radar-page"><Intro/>
  <Notice title="Somente consulta">O radar procura licitações abertas no Portal Nacional de Contratações Públicas (PNCP). Nada é cadastrado
   no sistema; trazer uma licitação para dentro do app é uma etapa futura.</Notice>
  <Card className="radar-form-card">
   <form className="radar-form" onSubmit={e=>void submit(e)}>
    <label className="radar-field radar-wide"><span>O que você procura? *</span>
     <input value={termos} onChange={e=>setTermos(e.target.value)} placeholder="ex.: ar condicionado, condicionador de ar" maxLength={700}/>
     <small>{fieldErrors.termos||"Separe expressões por vírgula. Expressões completas, sem acento obrigatório."}</small></label>
    <label className="radar-field radar-wide"><span>Excluir resultados com</span>
     <input value={negativos} onChange={e=>setNegativos(e.target.value)} placeholder="ex.: instalação, manutenção" maxLength={700}/>
     {fieldErrors.negativos&&<small className="radar-error">{fieldErrors.negativos}</small>}</label>
    <label className="radar-field"><span>Prazo de propostas a partir de</span>
     <input type="date" value={di} onChange={e=>setDi(e.target.value)}/>{fieldErrors.dataInicial&&<small className="radar-error">{fieldErrors.dataInicial}</small>}</label>
    <label className="radar-field"><span>até *</span>
     <input type="date" value={df} onChange={e=>setDf(e.target.value)} required/>{fieldErrors.dataFinal&&<small className="radar-error">{fieldErrors.dataFinal}</small>}</label>
    <label className="radar-field"><span>Estado (UF)</span>
     <select value={uf} onChange={e=>setUf(e.target.value)}><option value="">Todos</option>{UFS.map(u=><option key={u}>{u}</option>)}</select></label>
    <label className="radar-field"><span>Valor estimado mínimo (R$)</span>
     <input value={vmin} onChange={e=>setVmin(e.target.value)} inputMode="decimal"/>{fieldErrors.valorMinCent&&<small className="radar-error">{fieldErrors.valorMinCent}</small>}</label>
    <label className="radar-field"><span>Valor estimado máximo (R$)</span>
     <input value={vmax} onChange={e=>setVmax(e.target.value)} inputMode="decimal"/>{fieldErrors.valorMaxCent&&<small className="radar-error">{fieldErrors.valorMaxCent}</small>}</label>
    <label className="radar-field"><span>Ordenar por</span>
     <select value={ordem} onChange={e=>setOrdem(e.target.value as "relevancia"|"prazo")}>
      <option value="relevancia">Mais relevantes</option><option value="prazo">Prazo mais próximo</option></select></label>
    <fieldset className="radar-mods radar-wide"><legend>Modalidades (nenhuma marcada = todas)</legend>
     {mods.length===0?<small>Carregando modalidades…</small>:mods.map(m=><label key={m.id}>
      <input type="checkbox" checked={chosen.includes(m.id)} onChange={e=>setChosen(v=>e.target.checked?[...v,m.id]:v.filter(x=>x!==m.id))}/> {m.nome}</label>)}
    </fieldset>
    <div className="radar-actions radar-wide">
     {error&&<p role="alert" className="radar-error">{error}</p>}
     <Button type="submit" disabled={!!busy}><Search size={16}/> {busy==="search"?"Consultando o PNCP…":"Buscar licitações"}</Button></div>
   </form>
  </Card>
  {busy==="search"&&<Card role="status"><Skeleton lines={4}/><p className="radar-caption">Consultando o PNCP. Pode levar alguns segundos.</p></Card>}
  {session&&busy!=="search"&&<Card className="radar-results">
   <SectionHeading eyebrow={session.total+" resultado(s) nesta busca"} title="Licitações encontradas"/>
   <div className={"radar-coverage radar-coverage--"+session.cobertura.estado} role="note">
    {session.cobertura.estado==="completa_no_recorte"?<ShieldCheck size={16}/>:<AlertTriangle size={16}/>}
    <span>{coverageText(session)}</span></div>
   {session.total===0?<EmptyState title={session.cobertura.estado==="completa_no_recorte"?"Nenhuma licitação encontrada":"Nada encontrado até agora"}
     message={session.cobertura.estado==="completa_no_recorte"?"Não há licitações abertas no PNCP com esses filtros no período escolhido.":
      "A busca não foi completa; isso não significa que não existam oportunidades. Tente ampliar ou buscar novamente."}/>:
    <ul className="radar-list">{shown.map(r=><li key={r.controle} className="radar-card">
     <div className="radar-card-head">
      <Badge tone={deadlineTone(r.prazo.classificacao)}>{deadlineLabel(r.prazo)}</Badge>
      {r.modalidade&&<span className="radar-chip">{r.modalidade}</span>}
      {r.uf&&<span className="radar-chip">{[r.municipio,r.uf].filter(Boolean).join(" / ")}</span>}
     </div>
     <h3>{r.objeto||"Objeto não informado pela fonte"}</h3>
     <p className="radar-org">{r.orgao||"Órgão não informado"}{r.unidade?" · "+r.unidade:""}</p>
     <div className="radar-meta">
      <span>Valor estimado: <strong>{r.valorEstimadoCent!=null?formatMoney(r.valorEstimadoCent):"não informado"}</strong></span>
      {r.quantidadeItens!=null&&<span>{r.quantidadeItens} item(ns)</span>}
      <span className="radar-id">{r.controle}</span>
     </div>
     {r.explicacoes.length>0&&<ul className="radar-why">{r.explicacoes.map((x,i)=><li key={i}>{x}</li>)}</ul>}
     {r.itensCorrespondentes.length>0&&<p className="radar-items">Itens: {r.itensCorrespondentes.map(i=>i.numeroItem+" — "+(i.descricao||"")).join("; ")}</p>}
     {r.itensCobertura==="falhou"||r.itensCobertura==="parcial"?<p className="radar-warn">Os itens desta licitação não puderam ser lidos por completo.</p>:null}
     <Button variant="secondary" onClick={()=>void open(r.controle)}>Ver itens e documentos</Button>
    </li>)}</ul>}
   {pages>1&&<div className="radar-pager">{Array.from({length:pages},(_,i)=><button key={i} type="button"
     className={page===i+1?"radar-page-active":""} aria-current={page===i+1?"page":undefined} onClick={()=>setPage(i+1)}>{i+1}</button>)}</div>}
   <div className="radar-more">
    {session.podeAmpliar?<Button variant="secondary" disabled={!!busy} onClick={()=>void more()}>
     {busy==="more"?"Buscando mais…":"Buscar mais resultados"}</Button>:
     <small>{session.total>=session.limites.maximo?"Limite de "+session.limites.maximo+" resultados por busca. Refine os filtros para ver outras.":
      session.cobertura.fonteEsgotada?"Não há mais resultados para esses filtros.":"Limite de ampliações desta busca atingido."}</small>}
   </div>
  </Card>}
  {ficha&&<ActionDialog title="Licitação no PNCP" eyebrow={ficha.controle} onClose={()=>setFicha(null)}>
   {!ficha.data&&!ficha.error&&<Skeleton lines={4}/>}
   {ficha.error&&<p role="alert" className="radar-error">{ficha.error}</p>}
   {ficha.data&&<RadarFicha data={ficha.data}/>}
  </ActionDialog>}
 </div>;
}
function Intro(){
 return <div className="page-intro"><div><p className="eyebrow">Comercial · PNCP</p><h1>Radar de licitações</h1>
  <p>Encontre licitações abertas pelo que você vende, com o motivo de cada resultado e o prazo de propostas.</p></div>
  <span className="intro-decoration" aria-hidden="true"><Radar size={34}/></span></div>;
}
function RadarFicha({data}:{data:RadarContract}){
 const k=data.contratacao;
 return <div className="radar-ficha">
  <h3>{k.objeto||"Objeto não informado"}</h3>
  <dl className="f3-action-summary">
   <div><dt>Órgão</dt><dd>{k.orgao.razaoSocial||"—"}</dd></div>
   <div><dt>Unidade</dt><dd>{[k.unidadeCompradora.nomeUnidade,k.unidadeCompradora.municipioNome,k.unidadeCompradora.ufSigla].filter(Boolean).join(" · ")||"—"}</dd></div>
   <div><dt>Modalidade</dt><dd>{k.modalidadeNome||"—"}</dd></div>
   <div><dt>Prazo de propostas</dt><dd><CalendarClock size={14}/> {deadlineLabel(k.prazoPropostas)}</dd></div>
   <div><dt>Data da disputa</dt><dd>Não informada pela fonte</dd></div>
   <div><dt>Valor estimado</dt><dd>{k.valorTotalEstimadoCent!=null?formatMoney(k.valorTotalEstimadoCent):"não informado"}</dd></div>
  </dl>
  {data.cobertura.itens!=="completa"&&<p className="radar-warn">A lista de itens pode estar incompleta ({data.cobertura.itens}).</p>}
  <h4>Itens ({k.itens.length})</h4>
  <div className="table-scroll"><table className="radar-table"><thead><tr><th>Item</th><th>Descrição</th><th>Qtd.</th><th>Unid.</th><th>Valor unit. estimado</th></tr></thead>
   <tbody>{k.itens.map(i=><tr key={i.numeroItem}><td>{i.numeroItem}</td><td>{i.descricao||"—"}</td>
    <td>{i.quantidade.decimal??"—"}</td><td>{i.unidadeMedida||"—"}</td>
    <td>{i.orcamentoSigiloso?"sigiloso":i.valorUnitarioEstimadoCent!=null?formatMoney(i.valorUnitarioEstimadoCent):"—"}</td></tr>)}</tbody></table></div>
  {k.regraParticipacao==="nao_confirmada"&&k.itens.length>1&&<p className="radar-caption">A fonte não informa se os itens são disputados em lote
   ou separadamente. Confira no edital.</p>}
  <h4>Documentos ({k.documentos.length})</h4>
  {k.documentos.length===0?<p className="radar-caption">Nenhum documento listado pela fonte.</p>:
   <ul className="radar-docs">{k.documentos.map(d=><li key={d.idExterno}><FileText size={15}/>
    <span>{d.titulo||d.tipo||"Documento"}{d.tipo&&d.titulo?" · "+d.tipo:""}</span>
    {d.urlOficial?<a href={d.urlOficial} target="_blank" rel="noopener noreferrer">Abrir no PNCP <ExternalLink size={13}/></a>:<small>sem link oficial</small>}
   </li>)}</ul>}
  {k.linkSistemaOrigem&&<p className="radar-caption">Sistema de origem informado pela fonte: {k.linkSistemaOrigem}</p>}
 </div>;
}
