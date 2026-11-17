import {cleanup,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import CashPage from "./CashPage";
import type {IdentityState} from "../identity/session";

afterEach(()=>{cleanup();vi.unstubAllGlobals();});
const base=(stage:"preview"|"verified",source:"fixture"|"server"):IdentityState=>({
 stage,source,pending:false,message:null,profile:null,companies:[],
 active:{id:"empresa-teste",name:"Empresa de teste",role:"OPERADOR",
  permissions:{canRead:true,canWrite:true,canApprove:false}}
});
it("F7 identifica a demonstração sem apresentar dados como produção",()=>{
 const fetchSpy=vi.fn();
 vi.stubGlobal("fetch",fetchSpy);
 render(<CashPage mode="dashboard" identity={base("preview","fixture")}
  onIdentity={vi.fn()} onNavigate={vi.fn()}/>);
 expect(screen.getByText("Seu financeiro · F7 demonstração")).toBeTruthy();
 expect(screen.getByText(/Todos os valores são exemplos/)).toBeTruthy();
 expect(fetchSpy).not.toHaveBeenCalled();
});
it("F7 autenticado não anuncia falsamente um laboratório",()=>{
 const fetchSpy=vi.fn(async()=>new Response(JSON.stringify({error:"f7_not_enabled"}),{
  status:503,headers:{"content-type":"application/json"}}));
 vi.stubGlobal("fetch",fetchSpy);
 render(<CashPage mode="dashboard" identity={base("verified","server")}
  onIdentity={vi.fn()} onNavigate={vi.fn()}/>);
 expect(screen.getByText("Seu financeiro · F7 acesso autenticado")).toBeTruthy();
 expect(screen.queryByText(/F7 em laboratório/)).toBeNull();
});
