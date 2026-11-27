import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import FinancePage from "./FinancePage";
import type {IdentityState} from "../identity/session";
import {todayLocal} from "./types";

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
it("R159C: migrado conferido abre pagamento em janela visível, com hoje e saldo devido (demonstração)",async()=>{
 const identity:IdentityState={stage:"preview",source:"fixture",pending:false,message:null,
  profile:null,companies:[],active:{id:"f1-demo-aurora",name:"Empresa Aurora",role:"OPERADOR",
   permissions:{canRead:true,canWrite:true,canApprove:false}}};
 const request=vi.fn();vi.stubGlobal("fetch",request);
 render(<FinancePage mode="titles" identity={identity} onIdentity={vi.fn()} onNavigate={vi.fn()}/>);
 let rows=screen.getAllByRole("button",{name:"Abrir ficha"});
 fireEvent.click(rows[rows.length-1]);
 fireEvent.click(await screen.findByRole("button",{name:"Conferir título migrado"}));
 const dialog=await screen.findByRole("dialog",{name:"Conferir título migrado"});
 fireEvent.change(dialog.querySelector("textarea")!,{target:{value:"Conferido com o boleto original"}});
 fireEvent.click(screen.getByRole("button",{name:"Confirmar conferência"}));
 rows=await screen.findAllByRole("button",{name:"Abrir ficha"});
 fireEvent.click(rows[rows.length-1]);
 fireEvent.click(await screen.findByRole("button",{name:/Registrar pagamento/}));
 const pay=await screen.findByRole("dialog",{name:"Registrar pagamento"});
 expect(pay.textContent).toContain("Saldo pendente");
 expect(pay.textContent).toContain("R$ 200,00");
 const date=pay.querySelector("input[type=date]") as HTMLInputElement;
 expect(date.value).toBe(todayLocal());
 expect(pay.querySelector("input[type=file]")).toBeTruthy();
 expect(screen.getByRole("button",{name:"Confirmar pagamento"})).toBeTruthy();
 fireEvent.keyDown(window,{key:"Escape"});
 expect(screen.queryByRole("dialog")).toBeNull();
 expect(request).not.toHaveBeenCalled();
});
