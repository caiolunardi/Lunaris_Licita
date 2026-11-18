import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import IdentityPage from "./IdentityPage";
import type {IdentityState} from "./session";

const noop=async()=>{};
const callbacks={
 onLoad:vi.fn(noop),onPreview:vi.fn(),onSelect:vi.fn(noop),
 onLogout:vi.fn(noop),onRegister:vi.fn(noop),onCreateCompany:vi.fn(noop),
 onRenameCompany:vi.fn(noop),onUpdateProfile:vi.fn(noop)
};
const base:IdentityState={
 stage:"registration",source:"server",pending:false,message:null,signupEmail:"lunaris.licitacoes@gmail.com",
 profile:null,companies:[],active:null
};
afterEach(()=>{cleanup();vi.clearAllMocks();});

describe("F1 onboarding por identidade Google sem email ou role editaveis",()=>{
 it("permite primeiro acesso apenas no estado autorizado do backend",async()=>{
  render(<IdentityPage state={base} {...callbacks}/>);
  expect(screen.getByText(/lunaris.licitacoes@gmail.com/)).toBeTruthy();
  expect(screen.getByText(/Nenhum dado fictício de outros usuários/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Nome de exibição"),{target:{value:"Operadora"}});
  fireEvent.change(screen.getByLabelText("Nome da sua empresa"),{target:{value:"Empresa Real"}});
  fireEvent.click(screen.getByRole("button",{name:/Cadastrar minha empresa/}));
  await waitFor(()=>expect(callbacks.onRegister).toHaveBeenCalledWith("Operadora","Empresa Real"));
  expect(callbacks.onCreateCompany).not.toHaveBeenCalled();
 });
 it("nao mostra formulario de cadastro a conta bloqueada",()=>{
  render(<IdentityPage state={{...base,stage:"denied",signupEmail:null}} {...callbacks}/>);
  expect(screen.queryByRole("button",{name:/Cadastrar minha empresa/})).toBeNull();
 });
 it("usuarios registrados veem perfil mas so ADMIN pode criar nova empresa",()=>{
  const user:IdentityState={...base,stage:"verified",
   profile:{id:"u1",name:"Operadora",email:"lunaris.licitacoes@gmail.com"},
   companies:[{id:"real-1",name:"Empresa Real",role:"ADMIN"}],
   active:{id:"real-1",name:"Empresa Real",role:"ADMIN",
    permissions:{canRead:true,canWrite:true,canApprove:true}}};
  const {rerender}=render(<IdentityPage state={user} {...callbacks}/>);
  expect(screen.getByRole("button",{name:"Criar empresa separada"})).toBeTruthy();
  expect(screen.getByRole("button",{name:"Salvar nome da empresa"}).hasAttribute("disabled")).toBe(true);
  fireEvent.change(screen.getByLabelText("Renomear empresa selecionada"),{
   target:{value:"Empresa Operacional"}
  });
  fireEvent.click(screen.getByRole("button",{name:"Salvar nome da empresa"}));
  expect(callbacks.onRenameCompany).toHaveBeenCalledWith("real-1","Empresa Operacional");
  fireEvent.change(screen.getByLabelText("Nome de uma nova empresa independente"),{
   target:{value:"Outra Empresa"}
  });
  fireEvent.click(screen.getByRole("button",{name:"Criar empresa separada"}));
  expect(callbacks.onCreateCompany).toHaveBeenCalledWith("Outra Empresa");
  expect(screen.getByText("lunaris.licitacoes@gmail.com")).toBeTruthy();
  rerender(<IdentityPage state={{...user,
   companies:[{id:"real-1",name:"Empresa Real",role:"OPERADOR"}],
   active:{...user.active!,role:"OPERADOR",
    permissions:{canRead:true,canWrite:true,canApprove:false}}
  }} {...callbacks}/>);
  expect(screen.queryByRole("button",{name:"Criar empresa separada"})).toBeNull();
  expect(screen.queryByRole("button",{name:"Salvar nome da empresa"})).toBeNull();
 });
});
