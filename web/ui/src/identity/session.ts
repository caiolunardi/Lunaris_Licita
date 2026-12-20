import {useCallback,useRef,useState} from "react";

export type Role = "ADMIN"|"OPERADOR"|"CONSULTA";
export type Company = {id:string;name:string;role:Role};
export type Permissions = {canRead:boolean;canWrite:boolean;canApprove:boolean};
export type ActiveCompany = Company & {permissions:Permissions};
export type UserProfile = {id:string;name:string;email:string};
export type SessionStage = "idle"|"loading"|"registration"|"verified"|"preview"|"denied"|"unavailable"|"signed-out";
export type IdentityState = {
  stage:SessionStage; profile:UserProfile|null;companies:Company[];active:ActiveCompany|null;
  pending:boolean; message:string|null; source:"server"|"fixture";signupEmail?:string|null;
};

const blank=(stage:SessionStage,source:"server"|"fixture"="server",message:string|null=null):IdentityState=>
  ({stage,source,message,profile:null,companies:[],active:null,pending:false,signupEmail:null});
const ROLES=new Set(["ADMIN","OPERADOR","CONSULTA"]);
const demoProfile:UserProfile={id:"f1-preview-person",name:"Pessoa de demonstração",email:"preview@invalid.test"};
const demoCompanies:Company[]=[
  {id:"f1-demo-aurora",name:"Empresa Aurora (fictícia)",role:"OPERADOR"},
  {id:"f1-demo-horizonte",name:"Empresa Horizonte (fictícia)",role:"CONSULTA"}
];
const perms=(role:Role):Permissions=>({
  canRead:true,canWrite:role!=="CONSULTA",canApprove:role==="ADMIN"
});
const validProfile=(p:unknown):p is UserProfile=>{
  if(!p||typeof p!=="object")return false;
  const u=p as Partial<UserProfile>;
  return typeof u.id==="string"&&u.id.length>0&&typeof u.name==="string"&&
    typeof u.email==="string"&&u.email.length<=320;
};
const validCompany=(c:unknown):c is Company=>{
  if(!c||typeof c!=="object")return false;
  const x=c as Partial<Company>;
  return typeof x.id==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x.id) &&
    typeof x.name==="string"&&x.name.length>0&&x.name.length<=500 &&
    typeof x.role==="string"&&ROLES.has(x.role);
};
class HttpError extends Error {
  constructor(readonly status:number){super("http_"+status);}
}
const readJSON=async<T>(url:string,signal:AbortSignal):Promise<T>=>{
  const response=await fetch(url,{credentials:"same-origin",cache:"no-store",signal,
    headers:{accept:"application/json"}});
  if(!response.ok)throw new HttpError(response.status);
  return await response.json() as T;
};
const sendJSON=async<T>(url:string,method:"POST"|"PATCH",payload:unknown):Promise<T>=>{
 const response=await fetch(url,{method,credentials:"same-origin",cache:"no-store",
  headers:{"content-type":"application/json",accept:"application/json"},
  body:JSON.stringify(payload)});
 if(!response.ok)throw new HttpError(response.status);
 return await response.json() as T;
};
function errorStage(error:unknown):SessionStage {
  return error instanceof HttpError && (error.status===401||error.status===403)?"denied":"unavailable";
}
export function useIdentity(){
  const [state,setState]=useState<IdentityState>(()=>blank("idle"));
  const generation=useRef(0);
  const controller=useRef<AbortController|null>(null);
  const invalidate=useCallback(()=>{
    generation.current++;controller.current?.abort();controller.current=null;
    return generation.current;
  },[]);
  const load=useCallback(async()=>{
    const current=invalidate();
    const abort=new AbortController();controller.current=abort;
    setState(blank("loading"));
    try {
      const who=await readJSON<{user:unknown}>("/api/v1/me",abort.signal);
      if(!validProfile(who.user))throw new Error("identity_contract_invalid");
      const response=await readJSON<{companies:unknown}>("/api/v1/companies",abort.signal);
      if(!Array.isArray(response.companies)||response.companies.length>100||
        !response.companies.every(validCompany))throw new Error("companies_contract_invalid");
      const companies=response.companies as Company[];
      let active:ActiveCompany|null=null;
      if(companies.length===1){
        const c=companies[0];
        const ctx=await readJSON<{company:unknown;permissions:unknown}>(
          "/api/v1/companies/"+encodeURIComponent(c.id)+"/context",abort.signal);
        if(!validCompany(ctx.company)||(ctx.company as Company).id!==c.id||
          typeof ctx.permissions!=="object"||ctx.permissions===null)
          throw new Error("company_context_invalid");
        const rights=ctx.permissions as Partial<Permissions>;
        if(typeof rights.canRead!=="boolean"||typeof rights.canWrite!=="boolean"||
          typeof rights.canApprove!=="boolean")throw new Error("permissions_invalid");
        active={...(ctx.company as Company),permissions:rights as Permissions};
      }
      if(generation.current===current)
        setState({stage:"verified",source:"server",profile:who.user,companies,active,pending:false,message:null,signupEmail:null});
    }catch(error){
      if(error instanceof HttpError&&error.status===403&&!abort.signal.aborted){
        try{
          const candidate=await readJSON<{eligible:boolean;email:string}>(
            "/api/v1/account/enrollment",abort.signal);
          if(candidate.eligible===true&&typeof candidate.email==="string"&&
            candidate.email.includes("@")&&candidate.email.length<=254){
            if(generation.current===current)
              setState({...blank("registration"),signupEmail:candidate.email});
            return;
          }
        }catch{/* Usuário não autorizado não recebe autorregistro por padrão. */}
      }
      if(generation.current===current&&!abort.signal.aborted)
        setState(blank(errorStage(error),"server",
          errorStage(error)==="denied"?"Sessão expirada ou acesso não autorizado.":"Não foi possível obter sua identidade e suas empresas. Confirme o acesso e o cadastro no sistema."));
    }
  },[invalidate]);

  const preview=useCallback((mode:"multi"|"empty"|"denied"="multi")=>{
    invalidate();
    if(mode==="denied") {
      setState(blank("denied","fixture","Simulação: esta conta não tem autorização."));
    } else {
      setState({stage:"preview",source:"fixture",profile:demoProfile,
        companies:mode==="multi"?demoCompanies:[],active:null,pending:false,message:null,signupEmail:null});
    }
  },[invalidate]);

  const selectCompany=useCallback(async(id:string)=>{
    const selected=state.companies.find(c=>c.id===id);
    if(!selected||!["verified","preview"].includes(state.stage))return;
    const current=invalidate();
    // Remove imediatamente dados da empresa anterior, antes da verificação do destino.
    setState(previous=>({...previous,active:null,pending:true,message:null}));
    if(state.stage==="preview"){
      setState(previous=>({...previous,active:{...selected,permissions:perms(selected.role)},pending:false}));
      return;
    }
    const abort=new AbortController();controller.current=abort;
    try {
      const ctx=await readJSON<{company:unknown;permissions:unknown}>(
        "/api/v1/companies/"+encodeURIComponent(id)+"/context",abort.signal);
      if(!validCompany(ctx.company)||(ctx.company as Company).id!==id||
        typeof ctx.permissions!=="object"||ctx.permissions===null)throw new Error("invalid_company_context");
      const rights=ctx.permissions as Partial<Permissions>;
      if(typeof rights.canRead!=="boolean"||typeof rights.canWrite!=="boolean"||
        typeof rights.canApprove!=="boolean")throw new Error("permissions_invalid");
      if(generation.current===current){
        setState(previous=>({...previous,active:{...(ctx.company as Company),
          permissions:rights as Permissions},pending:false}));
      }
    }catch(error){
      if(generation.current===current&&!abort.signal.aborted){
        const denied=error instanceof HttpError&&(error.status===401||error.status===403);
        setState(previous=>denied&&error.status===401?
          blank("denied","server","A sessão foi encerrada ou expirou."):
          ({...previous,active:null,pending:false,
            message:denied?"Acesso à empresa negado ou revogado.":"Não foi possível conferir as permissões desta empresa."}));
      }
    }
  },[state,invalidate]);

  const register=useCallback(async(name:string,companyName:string)=>{
    if(state.stage!=="registration"||state.pending)return;
    setState(previous=>({...previous,pending:true,message:null}));
    try{
      const result=await sendJSON<{created:boolean}>(
        "/api/v1/account/enrollment","POST",{name,companyName});
      if(result.created!==true)throw Error("registration_confirmation_missing");
      await load();
    }catch(error){setState(previous=>({...previous,pending:false,
      message:error instanceof HttpError&&error.status===403?
        "Esta conta não está autorizada para cadastro.":
        "Não foi possível criar sua empresa. Confira os dados e tente novamente."}));}
  },[state,load]);
  const createCompany=useCallback(async(companyName:string)=>{
    if(state.stage!=="verified"||state.pending)return;
    setState(previous=>({...previous,pending:true,message:null}));
    try{
      const result=await sendJSON<{created:boolean}>(
        "/api/v1/companies","POST",{companyName,intentId:crypto.randomUUID()});
      if(result.created!==true)throw Error("company_confirmation_missing");
      await load();
    }catch{setState(previous=>({...previous,pending:false,
      message:"A empresa não foi criada. Verifique suas permissões ou o limite de empresas."}));}
  },[state,load]);
  const renameCompany=useCallback(async(companyId:string,name:string)=>{
    if(state.stage!=="verified"||state.pending||state.active?.id!==companyId||
      !state.active.permissions.canApprove||
      !state.companies.some(c=>c.id===companyId&&c.role==="ADMIN"))return;
    const previousName=state.active.name;
    setState(previous=>({...previous,pending:true,message:null}));
    try{
      const result=await sendJSON<{updated:boolean;companyId:string;name:string}>(
        "/api/v1/companies/"+encodeURIComponent(companyId)+"/name","PATCH",
        {name,expectedName:previousName,intentId:crypto.randomUUID()});
      if(result.updated!==true||result.companyId!==companyId||result.name!==name)
        throw Error("company_rename_confirmation_missing");
      // Mantém a empresa selecionada, inclusive para contas com múltiplas empresas.
      setState(previous=>({...previous,pending:false,message:null,
        companies:previous.companies.map(c=>c.id===companyId?{...c,name}:c),
        active:previous.active?.id===companyId?{...previous.active,name}:previous.active}));
    }catch(error){
      setState(previous=>({...previous,pending:false,
        message:error instanceof HttpError&&error.status===403?
          "Você não tem permissão para renomear esta empresa.":
          error instanceof HttpError&&error.status===409?
          "O nome da empresa mudou em outra sessão. Valide a sessão novamente.":
          "Não foi possível renomear a empresa. Tente novamente."}));
    }
  },[state]);
  const updateProfile=useCallback(async(name:string)=>{
    if(state.stage!=="verified"||state.pending)return;
    setState(previous=>({...previous,pending:true,message:null}));
    try{
      const result=await sendJSON<{updated:boolean}>(
        "/api/v1/me/profile","PATCH",{name});
      if(result.updated!==true)throw Error("profile_confirmation_missing");
      await load();
    }catch{setState(previous=>({...previous,pending:false,
      message:"Não foi possível atualizar o nome do perfil."}));}
  },[state,load]);
  const logout=useCallback(async()=>{
    if(state.stage==="preview"){
      invalidate();setState(blank("idle"));return;
    }
    if(state.stage!=="verified"||!state.active||state.pending)return;
    const companyId=state.active.id, current=invalidate();
    const abort=new AbortController();controller.current=abort;
    setState(previous=>({...previous,active:null,pending:true,message:null}));
    try{
      const response=await fetch("/api/v1/session/logout",{
        method:"POST",credentials:"same-origin",cache:"no-store",signal:abort.signal,
        headers:{"content-type":"application/json","accept":"application/json"},
        body:JSON.stringify({companyId,intentId:crypto.randomUUID()})
      });
      if(!response.ok)throw new HttpError(response.status);
      const body=await response.json() as {revoked?:boolean};
      if(body.revoked!==true)throw new Error("logout_confirmation_missing");
      if(generation.current===current)
        setState(blank("signed-out","server","Sessão encerrada no Licita. Para sair também do login Google, saia da conta Google ou feche o navegador."));
    }catch(error){
      if(generation.current===current&&!abort.signal.aborted)
        setState(blank(errorStage(error)==="denied"?"denied":"unavailable","server",
          "Não foi possível confirmar o encerramento. Nenhuma operação foi liberada; confirme a sessão antes de continuar."));
    }
  },[state,invalidate]);

  return {state,load,preview,selectCompany,register,createCompany,renameCompany,updateProfile,logout};
}
