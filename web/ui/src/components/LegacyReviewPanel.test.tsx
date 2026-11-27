import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import LegacyReviewPanel from "./LegacyReviewPanel";

afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it("R159C: conferência de registro migrado envia motivo e versão; recusa vira mensagem funcional",async()=>{
 const request=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(
  {error:"legacy_record_review_not_allowed",detail:"orgao_nao_conferido"}),{status:409}))
  .mockResolvedValueOnce(new Response(JSON.stringify({replayed:false}),{status:201}));
 vi.stubGlobal("fetch",request);
 const done=vi.fn();
 render(<LegacyReviewPanel what="Licitação" fem url="/api/v1/companies/e1/licitacoes/l1/confirm-legacy" version={3} onDone={done}/>);
 fireEvent.click(screen.getByRole("button",{name:"Conferir licitação migrada"}));
 fireEvent.change(screen.getByRole("textbox"),{target:{value:"Conferido com o edital"}});
 fireEvent.click(screen.getByRole("button",{name:"Confirmar conferência"}));
 expect(await screen.findByRole("alert")).toHaveProperty("textContent","Confira primeiro o órgão desta licitação (em Cadastros → Órgãos).");
 const body=JSON.parse(request.mock.calls[0][1].body);
 expect(body).toMatchObject({expectedVersion:3,motivo:"Conferido com o edital"});
 fireEvent.click(screen.getByRole("button",{name:"Confirmar conferência"}));
 await vi.waitFor(()=>expect(done).toHaveBeenCalled());
 expect(JSON.parse(request.mock.calls[1][1].body).intentId).toBe(body.intentId);
});
