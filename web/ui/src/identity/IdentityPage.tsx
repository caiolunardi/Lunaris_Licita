import {useEffect,useState,type FormEvent} from "react";
import {Building2,CheckCircle2,LockKeyhole,LogOut,RefreshCcw,ShieldAlert,ShieldCheck,UserRound,WifiOff} from "lucide-react";
import {Badge,Button,Card,Notice,SectionHeading,Skeleton} from "../components/UI";
import type {Company,IdentityState,Role} from "./session";
import {isIdentityDemoHost} from "./preview-mode";

type Props = {
  state:IdentityState;
  onLoad:()=>Promise<void>;
  onPreview:(mode:"multi"|"empty"|"denied")=>void;
  onSelect:(id:string)=>Promise<void>;
  onLogout:()=>Promise<void>;
  onRegister:(name:string,companyName:string)=>Promise<void>;
  onCreateCompany:(companyName:string)=>Promise<void>;
  onRenameCompany:(companyId:string,name:string)=>Promise<void>;
  onUpdateProfile:(name:string)=>Promise<void>;
};
const roleName=(role:Role)=>({ADMIN:"Administrador",OPERADOR:"Operador",CONSULTA:"Consulta"}[role]);
function PreviewControls({onPreview}:Pick<Props,"onPreview">){
  return <div className="preview-controls" aria-label="Cenários de identidade fictícios">
    <Button variant="secondary" onClick={()=>onPreview("multi")}>Duas empresas fictícias</Button>
    <Button variant="ghost" onClick={()=>onPreview("empty")}>Sem empresa</Button>
    <Button variant="ghost" onClick={()=>onPreview("denied")}>Acesso negado</Button>
  </div>;
}
export default function IdentityPage({state,onLoad,onPreview,onSelect,onLogout,onRegister,onCreateCompany,onRenameCompany,onUpdateProfile}:Props){
  const [newUserName,setNewUserName]=useState("");
  const [firstCompany,setFirstCompany]=useState("");
  const [companyName,setCompanyName]=useState("");
  const [renameName,setRenameName]=useState("");
  const [profileName,setProfileName]=useState("");
  useEffect(()=>{if(state.stage==="idle")void onLoad();},[state.stage,onLoad]);
  useEffect(()=>{setProfileName(state.profile?.name||"");},[state.profile?.id,state.profile?.name]);
  useEffect(()=>{setRenameName(state.active?.name||"");},[state.active?.id,state.active?.name]);
  function valid(value:string,min:number,max:number){
   return value.length>=min&&value.length<=max&&value.trim()===value&&
    !Array.from(value).some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127);
  }
  function submitRegister(e:FormEvent){e.preventDefault();
   if(valid(newUserName,2,140)&&valid(firstCompany,3,180))void onRegister(newUserName,firstCompany);
  }
  function submitCompany(e:FormEvent){e.preventDefault();
   if(valid(companyName,3,180))void onCreateCompany(companyName);
  }
  function submitRename(e:FormEvent){e.preventDefault();
   if(verified&&state.active?.role==="ADMIN"&&state.active.permissions.canApprove&&
     valid(renameName,3,180)&&renameName!==state.active.name)
    void onRenameCompany(state.active.id,renameName);
  }
  function submitProfile(e:FormEvent){e.preventDefault();
   if(valid(profileName,2,140))void onUpdateProfile(profileName);
  }
  const hml=window.location.origin==="https://licita-hml.lunaris.dev.br";
  const canPreviewDemo=isIdentityDemoHost(window.location.hostname);
  const verified=state.stage==="verified";
  const preview=state.stage==="preview"||state.source==="fixture";
  const canShow=verified||state.stage==="preview";
  return <div className="identity-page">
    <div className="page-intro">
      <div><p className="eyebrow">F1 · Identidade e empresas</p><h1>Seu acesso, sob controle.</h1>
      <p>As permissões são verificadas pelo Worker em cada empresa; a interface nunca determina direitos por conta própria.</p></div>
      <span className="intro-decoration"><LockKeyhole size={34} aria-hidden="true"/></span>
    </div>
    <Notice title={preview?"Simulação explícita":verified?(hml?"Identidade validada no HML":"Identidade validada no Worker"):"Backend de identidade indisponível"}>
      {preview?"Perfis e empresas nesta página são totalmente fictícios; nenhuma permissão simulada autoriza operações.":verified?(hml?"Identidade e vínculos retornados pelo Worker/D1 da homologação A1. Somente empresas e dados de teste; produção não habilitada.":"Perfil, empresas e permissões obtidos do Worker e do banco D1 da produção."):(hml?"Cloudflare Access protege a entrada. O usuário também precisa de cadastro sintético e vínculo autorizado no D1 HML para acessar a F1.":"Ainda não foi possível carregar os dados de acesso. A conexão com o banco e o cadastro do usuário precisam estar disponíveis.")}
    </Notice>
    <div className="identity-actions">
      <Badge tone={verified?"success":preview?"warning":"info"}>{verified?(hml?"Sessão HML validada":"Sessão de produção validada"):preview?"Cenário fictício":"Aguardando identidade"}</Badge>
      <Button variant="secondary" onClick={()=>void onLoad()}><RefreshCcw size={16}/> Validar sessão novamente</Button>
    </div>
    {state.stage==="loading"&&<Card role="status"><SectionHeading title="Verificando sessão e empresas"/><Skeleton lines={3}/></Card>}
    {state.stage==="registration"&&<Card className="identity-profile">
      <SectionHeading eyebrow="Primeiro acesso" title="Cadastre sua conta e sua empresa"/>
      <Notice title="Identidade Google já validada">
        A conta {state.signupEmail} foi reconhecida pelo Cloudflare Access. Os dados desta
        empresa serão separados dos de qualquer outra. Seu email e suas permissões não podem
        ser digitados ou alterados aqui.</Notice>
      <form className="f9-form" onSubmit={submitRegister}>
        <label className="f9-field"><span>Nome de exibição</span>
          <input autoComplete="name" required maxLength={140} value={newUserName}
            onChange={e=>setNewUserName(e.target.value)} placeholder="Como deseja ser identificada no sistema"/></label>
        <label className="f9-field"><span>Nome da sua empresa</span>
          <input autoComplete="organization" required maxLength={180} value={firstCompany}
            onChange={e=>setFirstCompany(e.target.value)} placeholder="Nome da empresa operacional"/></label>
        <p className="identity-note">Você será a primeira administradora apenas da empresa que criar.
          Nenhum dado fictício de outros usuários será copiado.</p>
        {state.message&&<p className="identity-warning" role="alert">{state.message}</p>}
        <Button type="submit" disabled={state.pending||!valid(newUserName,2,140)||
          !valid(firstCompany,3,180)}><Building2 size={16}/>Cadastrar minha empresa</Button>
      </form>
    </Card>}
    {["unavailable","denied","signed-out"].includes(state.stage)&&
      <Card className="identity-state" role="status">
        {state.stage==="unavailable"?<WifiOff size={27} aria-hidden="true"/>:
          <ShieldAlert size={27} aria-hidden="true"/>}
        <h2>{state.stage==="unavailable"?"Serviço de identidade indisponível":
          state.stage==="signed-out"?"Sessão revogada":"Acesso não autorizado"}</h2>
        <p>{state.message||"Nenhuma informação de empresa foi disponibilizada."}</p>
        <p>O login Google é administrado pelo Cloudflare Access; esta interface não solicita senha nem recebe tokens diretamente.</p>
        {canPreviewDemo&&<PreviewControls onPreview={onPreview}/>}
      </Card>}
    {canShow&&state.profile&&<>
      <div className="identity-grid">
        <Card className="identity-profile">
          <SectionHeading eyebrow="Perfil" title="Identificação de usuário"><Badge tone={preview?"warning":"success"}>{preview?"Fictício":hml?"HML verificado":"Produção verificada"}</Badge></SectionHeading>
          <div className="identity-user"><span className="identity-user__avatar"><UserRound size={24}/></span><div><strong>{state.profile.name}</strong><p>{state.profile.email}</p></div></div>
          <p className="identity-note"><ShieldCheck size={16}/> {preview?"Dados inventados para demonstração.":hml?"Dados fornecidos pelo cadastro sintético autorizado do D1 HML.":"Dados fornecidos pelo cadastro autorizado do D1 da empresa."}</p>
          {verified&&<form className="f9-form" onSubmit={submitProfile}>
            <label className="f9-field"><span>Alterar nome de exibição</span>
              <input maxLength={140} autoComplete="name" required value={profileName}
                onChange={e=>setProfileName(e.target.value)}/></label>
            <p className="identity-note">O email e o vínculo Google são protegidos pelo Cloudflare Access;
              editar o nome não altera identidade ou permissões.</p>
            <Button type="submit" variant="secondary" disabled={state.pending||
              !valid(profileName,2,140)||profileName===state.profile.name}>Salvar meu perfil</Button>
          </form>}
          {state.active&&<div className="identity-active" role="status"><CheckCircle2 size={17}/><div><small>Empresa ativa em memória</small><strong>{state.active.name}</strong><span>{roleName(state.active.role)}</span></div></div>}
          {!state.active&&<p className="identity-warning">Nenhuma empresa ativa. Nenhuma consulta de negócio está autorizada nesta sessão.</p>}
        </Card>
        <Card className="identity-companies">
          <SectionHeading eyebrow="Segregação por empresa" title="Escolha o contexto"/>
          {state.companies.length===0?<div className="empty-state"><Building2 size={26} aria-hidden="true"/><strong>Nenhuma empresa autorizada</strong><p>Sem vínculo ativo, não há empresa para abrir.</p></div>:
          <div className="company-list">{state.companies.map((company:Company)=>
            <button type="button" key={company.id} onClick={()=>void onSelect(company.id)}
              disabled={state.pending} className={`company-choice ${state.active?.id===company.id?"company-choice--active":""}`}
              aria-pressed={state.active?.id===company.id}>
              <span className="company-choice__icon"><Building2 size={20}/></span>
              <span className="company-choice__text"><strong>{company.name}</strong><small>{roleName(company.role)} · contexto individual</small></span>
              {state.active?.id===company.id&&<CheckCircle2 size={19} color="currentColor" aria-label="Empresa ativa"/>}
            </button>)}</div>}
          {verified&&state.companies.some(c=>c.role==="ADMIN")&&
            <form className="f9-form" onSubmit={submitCompany}>
              <label className="f9-field"><span>Nome de uma nova empresa independente</span>
                <input maxLength={180} required value={companyName}
                  onChange={e=>setCompanyName(e.target.value)} placeholder="Nova empresa"/></label>
              <Button type="submit" variant="secondary" disabled={state.pending||
                !valid(companyName,3,180)}>Criar empresa separada</Button>
              <p className="identity-note">A nova empresa começa vazia e não recebe dados
                das demais empresas. Você será administrador apenas da empresa criada.</p>
            </form>}
          {verified&&state.active?.role==="ADMIN"&&state.active.permissions.canApprove&&
            <form className="f9-form" onSubmit={submitRename}>
              <label className="f9-field"><span>Renomear empresa selecionada</span>
                <input maxLength={180} required value={renameName}
                  onChange={e=>setRenameName(e.target.value)}/></label>
              <Button type="submit" variant="secondary" disabled={state.pending||
                !valid(renameName,3,180)||renameName===state.active.name}>
                Salvar nome da empresa
              </Button>
              <p className="identity-note">
                Só altera o nome de exibição desta empresa. Cadastro, documentos,
                vínculos de acesso e Google Drive permanecem inalterados.
              </p>
            </form>}
          {state.pending&&<p className="identity-note" role="status">Conferindo permissões: dados do contexto anterior ocultados.</p>}
          {state.message&&<p className="identity-warning" role="alert">{state.message}</p>}
        </Card>
      </div>
      {state.active&&<Card className="permissions-card"><SectionHeading eyebrow="Papel na empresa selecionada" title="Acesso efetivo"/>
        <div className="permission-list"><Badge tone={state.active.permissions.canRead?"success":"danger"}>Consulta: {state.active.permissions.canRead?"permitida":"negada"}</Badge>
        <Badge tone={state.active.permissions.canWrite?"success":"warning"}>Alterações: {state.active.permissions.canWrite?"permitidas":"negadas"}</Badge>
        <Badge tone={state.active.permissions.canApprove?"success":"warning"}>Aprovação: {state.active.permissions.canApprove?"permitida":"negada"}</Badge></div>
        <p>Estas permissões são informativas. O Worker revalida JWT, papel e ACL em cada operação, sem confiar nesta tela.</p>
        <Button variant="secondary" onClick={()=>void onLogout()}><LogOut size={16}/>{preview?"Sair da simulação":hml?"Revogar sessão A1":"Revogar minha sessão"}</Button>
      </Card>}
      {preview&&canPreviewDemo&&<Card className="identity-previews"><SectionHeading title="Outros cenários de demonstração"/><PreviewControls onPreview={onPreview}/></Card>}
    </>}
  </div>;
}
