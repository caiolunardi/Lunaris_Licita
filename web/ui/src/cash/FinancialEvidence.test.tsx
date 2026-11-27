import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import FinancialEvidence from "./FinancialEvidence";
import type {IdentityState} from "../identity/session";

const identity:IdentityState={stage:"verified",source:"server",pending:false,message:null,
 profile:{id:"u1",name:"Admin",email:"admin@example.test"},companies:[],
 active:{id:"e1",name:"Empresa",role:"ADMIN",permissions:{canRead:true,canWrite:true,canApprove:true}}};
const pdf=new TextEncoder().encode("%PDF-1.4 boleto sintetico");
const sha="dd21011d5a14b6a96c3e78c0c9ecc13975919e2cc5335cb946c90e53e923902b"; // SHA-256 de "%PDF-1.4 boleto sintetico"
const doc={documento_id:"d1",papel:"BOLETO",titulo:"Boleto",versao_id:"v1",nome_original:"boleto.pdf",
 mime_type:"application/pdf",tamanho_bytes:pdf.byteLength,sha256:sha,estado_integridade:"VERIFICADO",
 href:"/api/v1/companies/e1/files/d1/versions/v1/content"};
beforeEach(()=>{
 Object.assign(URL,{createObjectURL:vi.fn(()=>"blob:visualizacao"),revokeObjectURL:vi.fn()});
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("Visualizar anexo sem baixar",()=>{
 it("confere o hash e abre o PDF do acervo numa janela dentro do app",async()=>{
  const request=vi.fn(async(url:string)=>url.endsWith("/content")?
   new Response(pdf,{status:200}):
   new Response(JSON.stringify({items:[],documents:[doc]}),{status:200,headers:{"content-type":"application/json"}}));
  vi.stubGlobal("fetch",request);
  render(<FinancialEvidence identity={identity} type="titulo" id="t1"/>);
  fireEvent.click(screen.getByRole("button",{name:/Anexos e comprovantes/}));
  fireEvent.click(await screen.findByRole("button",{name:/Visualizar/}));
  const dialog=await screen.findByRole("dialog",{name:/Visualizar boleto.pdf/});
  expect(dialog.querySelector("iframe")?.getAttribute("src")).toBe("blob:visualizacao");
  expect(request).toHaveBeenCalledWith(doc.href,expect.anything());
  fireEvent.click(screen.getByRole("button",{name:"Fechar visualização"}));
  await waitFor(()=>expect(screen.queryByRole("dialog")).toBeNull());
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:visualizacao");
 });
 it("bloqueia a visualização quando os bytes não conferem com o hash",async()=>{
  vi.stubGlobal("fetch",vi.fn(async(url:string)=>url.endsWith("/content")?
   new Response(new TextEncoder().encode("adulterado"),{status:200}):
   new Response(JSON.stringify({items:[],documents:[doc]}),{status:200})));
  render(<FinancialEvidence identity={identity} type="titulo" id="t1"/>);
  fireEvent.click(screen.getByRole("button",{name:/Anexos e comprovantes/}));
  fireEvent.click(await screen.findByRole("button",{name:/Visualizar/}));
  expect(await screen.findByText(/não conferem com o hash/)).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
 });
 it("Drive com autorização expirada mostra como resolver (reconectar), não erro genérico",async()=>{
  vi.stubGlobal("fetch",vi.fn(async(url:string)=>url.endsWith("/content")?
   new Response(JSON.stringify({error:"drive_reconnect_required"}),{status:409}):
   new Response(JSON.stringify({items:[],documents:[doc]}),{status:200})));
  render(<FinancialEvidence identity={identity} type="titulo" id="t1"/>);
  fireEvent.click(screen.getByRole("button",{name:/Anexos e comprovantes/}));
  fireEvent.click(await screen.findByRole("button",{name:/Visualizar/}));
  expect(await screen.findByText(/reconectar o Drive em Configurações/)).toBeTruthy();
 });
});
