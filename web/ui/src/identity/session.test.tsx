import {act,renderHook} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import {useIdentity} from "./session";

const fakeUser={user:{id:"u1",name:"Pessoa da sessão",email:"person@invalid.test"}};
const companies={companies:[{id:"company-one",name:"Empresa Um",role:"OPERADOR"},{id:"company-two",name:"Empresa Dois",role:"CONSULTA"}]};
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json"}});
afterEach(()=>vi.unstubAllGlobals());
describe("F1 cliente sem dados persistidos",()=>{
  it("não tenta buscar dados na abertura F0 e carrega empresas somente quando solicitado",async()=>{
    const request=vi.fn(async(url:string)=>{
      if(url==="/api/v1/me")return json(fakeUser);
      if(url==="/api/v1/companies")return json(companies);
      return json({error:"not_found"},404);
    });
    vi.stubGlobal("fetch",request);
    const {result}=renderHook(()=>useIdentity());
    expect(request).not.toHaveBeenCalled();
    await act(async()=>{await result.current.load();});
    expect(result.current.state.stage).toBe("verified");
    expect(result.current.state.companies).toHaveLength(2);
    expect(result.current.state.active).toBeNull();
  });
  it("limpa contexto anterior ANTES de receber a nova empresa",async()=>{
    let finish:(value:Response)=>void=()=>{};
    const request=vi.fn(async(url:string)=>{
      if(url==="/api/v1/me")return json(fakeUser);
      if(url==="/api/v1/companies")return json(companies);
      if(url.includes("company-one"))return json({company:companies.companies[0],permissions:{canRead:true,canWrite:true,canApprove:false}});
      if(url.includes("company-two"))return new Promise<Response>(resolve=>{finish=resolve;});
      return json({error:"not_found"},404);
    });
    vi.stubGlobal("fetch",request);
    const {result}=renderHook(()=>useIdentity());
    await act(async()=>{await result.current.load();});
    await act(async()=>{await result.current.selectCompany("company-one");});
    expect(result.current.state.active?.name).toBe("Empresa Um");
    let promise:Promise<void>=Promise.resolve();
    act(()=>{promise=result.current.selectCompany("company-two");});
    expect(result.current.state.active).toBeNull();
    expect(result.current.state.pending).toBe(true);
    await act(async()=>{
      finish(json({company:companies.companies[1],permissions:{canRead:true,canWrite:false,canApprove:false}}));
      await promise;
    });
    expect(result.current.state.active?.name).toBe("Empresa Dois");
    expect(result.current.state.active?.permissions.canWrite).toBe(false);
  });
  it("não promove fixture a sessão validada nem salva empresa no navegador",async()=>{
    const request=vi.fn();
    vi.stubGlobal("fetch",request);
    const {result}=renderHook(()=>useIdentity());
    act(()=>result.current.preview("multi"));
    expect(result.current.state.stage).toBe("preview");
    await act(async()=>{await result.current.selectCompany("f1-demo-horizonte");});
    expect(result.current.state.active?.role).toBe("CONSULTA");
    expect(result.current.state.source).toBe("fixture");
    expect(request).not.toHaveBeenCalled();
    expect(localStorage.getItem("companyId")).toBeNull();
    await act(async()=>{await result.current.logout();});
    expect(result.current.state.active).toBeNull();
  });
  it("403 ou 401 não revela perfil e empresa",async()=>{
    vi.stubGlobal("fetch",vi.fn(async()=>json({error:"invalid_token"},401)));
    const {result}=renderHook(()=>useIdentity());
    await act(async()=>{await result.current.load();});
    expect(result.current.state.stage).toBe("denied");
    expect(result.current.state.profile).toBeNull();
    expect(result.current.state.active).toBeNull();
  });
  it("falha na troca da empresa não restaura dados do tenant anterior",async()=>{
    vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
      if(url==="/api/v1/me")return json(fakeUser);
      if(url==="/api/v1/companies")return json(companies);
      if(url.includes("company-one"))return json({company:companies.companies[0],permissions:{canRead:true,canWrite:true,canApprove:false}});
      return json({error:"forbidden"},403);
    }));
    const {result}=renderHook(()=>useIdentity());
    await act(async()=>{await result.current.load();});
    await act(async()=>{await result.current.selectCompany("company-one");});
    await act(async()=>{await result.current.selectCompany("company-two");});
    expect(result.current.state.active).toBeNull();
    expect(result.current.state.message).toMatch(/Acesso à empresa negado/);
  });
});

describe("F1 primeiro cadastro real sem identidade de outro usuario",()=>{
 it("403 de usuario nao cadastrado oferece cadastro somente apos autorizacao pelo Worker",async()=>{
  let registered=false;
  const request=vi.fn(async(url:string,init?:RequestInit)=>{
   if(url==="/api/v1/me")return registered?json({user:{id:"wife-1",name:"Operadora",email:"lunaris.licitacoes@gmail.com"}}):json({error:"forbidden"},403);
   if(url==="/api/v1/account/enrollment"&&init?.method!=="POST")
    return json({eligible:true,email:"lunaris.licitacoes@gmail.com"});
   if(url==="/api/v1/account/enrollment"&&init?.method==="POST"){
    expect(JSON.parse(String(init.body))).toEqual({name:"Operadora",companyName:"Empresa Real"});
    registered=true;
    return json({created:true,companyId:"real-1"},201);
   }
   if(url==="/api/v1/companies")return json({companies:[{id:"real-1",name:"Empresa Real",role:"ADMIN"}]});
   if(url==="/api/v1/companies/real-1/context")
    return json({company:{id:"real-1",name:"Empresa Real",role:"ADMIN"},
      permissions:{canRead:true,canWrite:true,canApprove:true}});
   return json({error:"not_found"},404);
  });
  vi.stubGlobal("fetch",request);
  const {result}=renderHook(()=>useIdentity());
  await act(async()=>{await result.current.load();});
  expect(result.current.state.stage).toBe("registration");
  expect(result.current.state.signupEmail).toBe("lunaris.licitacoes@gmail.com");
  expect(result.current.state.profile).toBeNull();
  await act(async()=>{await result.current.register("Operadora","Empresa Real");});
  expect(result.current.state.stage).toBe("verified");
  expect(result.current.state.active?.name).toBe("Empresa Real");
  expect(result.current.state.active?.role).toBe("ADMIN");
 });
 it("403 nao autoriza cadastro quando Worker proibe email",async()=>{
  const request=vi.fn(async(url:string)=>url==="/api/v1/me"?
   json({error:"forbidden"},403):json({error:"account_not_eligible"},403));
  vi.stubGlobal("fetch",request);
  const {result}=renderHook(()=>useIdentity());
  await act(async()=>{await result.current.load();});
  expect(result.current.state.stage).toBe("denied");
  expect(result.current.state.signupEmail).toBeNull();
 });
 it("nome do perfil alterado nao muda email ou permissao no cliente",async()=>{
  let name="Pessoa da sessão";
  const request=vi.fn(async(url:string,init?:RequestInit)=>{
   if(url==="/api/v1/me")return json({user:{id:"u1",name,email:"person@invalid.test"}});
   if(url==="/api/v1/companies")return json(companies);
   if(url==="/api/v1/me/profile"&&init?.method==="PATCH"){
    expect(JSON.parse(String(init.body))).toEqual({name:"Novo Nome"});
    name="Novo Nome";return json({updated:true,name});
   }
   return json({error:"not_found"},404);
  });
  vi.stubGlobal("fetch",request);
  const {result}=renderHook(()=>useIdentity());
  await act(async()=>{await result.current.load();});
  await act(async()=>{await result.current.updateProfile("Novo Nome");});
  expect(result.current.state.profile?.name).toBe("Novo Nome");
  expect(result.current.state.profile?.email).toBe("person@invalid.test");
 });
});

describe("F1 renomeacao de empresa — manter isolamento e contexto",()=>{
 it("ADMIN renomeia mantendo empresa ativa e todas as outras inalteradas",async()=>{
  const request=vi.fn(async(url:string,init?:RequestInit)=>{
   if(url==="/api/v1/me")return json(fakeUser);
   if(url==="/api/v1/companies")return json({
    companies:[{id:"dev",name:"Lunaris DEV",role:"ADMIN"},
     {id:"wife",name:"Empresa de outra pessoa",role:"CONSULTA"}]
   });
   if(url==="/api/v1/companies/dev/context")
    return json({company:{id:"dev",name:"Lunaris DEV",role:"ADMIN"},
      permissions:{canRead:true,canWrite:true,canApprove:true}});
   if(url==="/api/v1/companies/dev/name"&&init?.method==="PATCH"){
    const data=JSON.parse(String(init.body));
    expect(data.name).toBe("Laboratório Lunaris");
    expect(data.expectedName).toBe("Lunaris DEV");
    expect(data.intentId).toMatch(/^[a-f0-9-]{36}$/);
    return json({updated:true,companyId:"dev",name:data.name});
   }
   return json({error:"not_found"},404);
  });
  vi.stubGlobal("fetch",request);
  const {result}=renderHook(()=>useIdentity());
  await act(async()=>{await result.current.load();});
  await act(async()=>{await result.current.selectCompany("dev");});
  await act(async()=>{await result.current.renameCompany("dev","Laboratório Lunaris");});
  expect(result.current.state.active?.id).toBe("dev");
  expect(result.current.state.active?.name).toBe("Laboratório Lunaris");
  expect(result.current.state.active?.permissions.canApprove).toBe(true);
  expect(result.current.state.companies[1].name).toBe("Empresa de outra pessoa");
  expect(request.mock.calls.filter(([url])=>url==="/api/v1/companies/dev/name")).toHaveLength(1);
 });
 it("OPERADOR nao envia PATCH, mesmo se tentar usar a callback diretamente",async()=>{
  const request=vi.fn(async(url:string)=>{
   if(url==="/api/v1/me")return json(fakeUser);
   if(url==="/api/v1/companies")return json({companies:[{id:"dev",name:"Lunaris DEV",role:"OPERADOR"}]});
   if(url==="/api/v1/companies/dev/context")
    return json({company:{id:"dev",name:"Lunaris DEV",role:"OPERADOR"},
      permissions:{canRead:true,canWrite:true,canApprove:false}});
   return json({error:"not_found"},404);
  });
  vi.stubGlobal("fetch",request);
  const {result}=renderHook(()=>useIdentity());
  await act(async()=>{await result.current.load();});
  await act(async()=>{await result.current.renameCompany("dev","Nome indevido");});
  expect(result.current.state.active?.name).toBe("Lunaris DEV");
  expect(request.mock.calls.some(([url])=>url.endsWith("/name"))).toBe(false);
 });
});
