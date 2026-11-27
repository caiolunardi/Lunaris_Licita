import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import FinancePage from "./FinancePage";
import type {IdentityState} from "../identity/session";

afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it("F3/F7 prevê e navega sem rede em demonstração (somente fixture)",()=>{
 const identity:IdentityState={stage:"preview",source:"fixture",pending:false,message:null,
  profile:null,companies:[],active:{id:"f1-demo-aurora",name:"Empresa Aurora",role:"OPERADOR",
   permissions:{canRead:true,canWrite:true,canApprove:false}}};
 const navigation=vi.fn();
 const request=vi.fn();
 vi.stubGlobal("fetch",request);
 render(<FinancePage mode="overview" identity={identity} onIdentity={vi.fn()} onNavigate={navigation}/>);
 expect(screen.getByText("Quanto entra, quanto sai e quanto sobra")).toBeTruthy();
 expect(screen.getByRole("button",{name:"Projetado"}).getAttribute("aria-pressed")).toBe("true");
 expect(screen.queryByText("Em construção na F7")).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:/Receitas e parcelas a receber/}));
 expect(navigation).toHaveBeenCalledWith("receivables");
 expect(request).not.toHaveBeenCalled();
});
it("R158: migrado em aberto aparece em 'Em aberto', mostra saldo e pode ser conferido (demonstração)",async()=>{
 const identity:IdentityState={stage:"preview",source:"fixture",pending:false,message:null,
  profile:null,companies:[],active:{id:"f1-demo-aurora",name:"Empresa Aurora",role:"OPERADOR",
   permissions:{canRead:true,canWrite:true,canApprove:false}}};
 const request=vi.fn();vi.stubGlobal("fetch",request);
 render(<FinancePage mode="titles" identity={identity} onIdentity={vi.fn()} onNavigate={vi.fn()}/>);
 expect(screen.getByText("Migrado · em aberto, a conferir")).toBeTruthy();
 expect(screen.getByText(/saldo de/)).toBeTruthy();
 const rows=screen.getAllByRole("button",{name:"Abrir ficha"});
 fireEvent.click(rows[rows.length-1]);
 fireEvent.click(await screen.findByRole("button",{name:"Conferir título migrado"}));
 expect(screen.getAllByText("Conferir título migrado").length).toBeGreaterThan(0);
 expect(request).not.toHaveBeenCalled();
});
