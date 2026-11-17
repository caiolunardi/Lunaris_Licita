import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import FinancePage from "./FinancePage";
import type {IdentityState} from "../identity/session";

afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it("F3 direciona parcelas ao módulo F7 sem inventar recebimentos no resumo",()=>{
 const identity:IdentityState={stage:"preview",source:"fixture",pending:false,message:null,
  profile:null,companies:[],active:{id:"f1-demo-aurora",name:"Empresa Aurora",role:"OPERADOR",
   permissions:{canRead:true,canWrite:true,canApprove:false}}};
 const navigation=vi.fn();
 const request=vi.fn();
 vi.stubGlobal("fetch",request);
 render(<FinancePage mode="overview" identity={identity} onIdentity={vi.fn()} onNavigate={navigation}/>);
 expect(screen.getByText("Consulte as parcelas na F7")).toBeTruthy();
 expect(screen.queryByText("Em construção na F7")).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"Ver parcelas a receber (F7)"}));
 expect(navigation).toHaveBeenCalledWith("receivables");
 expect(request).not.toHaveBeenCalled();
});
