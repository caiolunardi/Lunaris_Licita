import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import DocumentsPage from "./DocumentsPage";
import type {IdentityState} from "../identity/session";

const identity:IdentityState={
 stage:"verified",source:"server",pending:false,message:null,profile:null,
 companies:[],active:{id:"e1",name:"Empresa de teste",role:"ADMIN",
  permissions:{canRead:true,canWrite:true,canApprove:true}}
};
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{
 status,headers:{"content-type":"application/json"}
});
const caps=(write:boolean)=>({
 mode:write?"prod_write":"prod_read",writeEnabled:write,maxFileBytes:8388608,
 r2Private:true,driveEnabled:false,externalBackupVerified:false,
 archiveCopyEnabled:false,r2DeletionAuthorized:false
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("F8 - backend decides whether upload is allowed",()=>{
 it("does not offer upload when F8 lacks D1/R2 capabilities",async()=>{
  const request=vi.fn(async(url:string)=>{
   if(url.includes("/capabilities"))return json({error:"f8_not_enabled"},503);
   return json({error:"f8_not_enabled"},503);
  });
  vi.stubGlobal("fetch",request);
  render(<DocumentsPage identity={identity} onIdentity={vi.fn()}/>);
  expect(screen.getByRole("button",{name:/Anexar documento/}).hasAttribute("disabled")).toBe(true);
  expect(await screen.findByText(/Os documentos ainda não têm onde ser guardados/)).toBeTruthy();
  await waitFor(()=>expect(request).toHaveBeenCalled());
  expect(request.mock.calls.some(([url])=>url.endsWith("/capabilities"))).toBe(true);
 });
 it("read-only mode preserves download/listing while blocking upload",async()=>{
  const request=vi.fn(async(url:string)=>{
   if(url.endsWith("/capabilities"))return json(caps(false));
   return json({items:[],nextCursor:null,limit:25,countVisible:0});
  });
  vi.stubGlobal("fetch",request);
  render(<DocumentsPage identity={identity} onIdentity={vi.fn()}/>);
  await screen.findByText(/Acervo privado somente leitura/);
  expect(screen.getByRole("button",{name:/Anexar documento/}).hasAttribute("disabled")).toBe(true);
 });
 it("allows upload entry only after authenticated production write capability",async()=>{
  const request=vi.fn(async(url:string)=>{
   if(url.endsWith("/capabilities"))return json(caps(true));
   if(url.includes("/owners?"))return json({items:[{id:"l1",label:"NE fictícia"}]});
   return json({items:[],nextCursor:null,limit:25,countVisible:0});
  });
  vi.stubGlobal("fetch",request);
  render(<DocumentsPage identity={identity} onIdentity={vi.fn()}/>);
  await waitFor(()=>expect(screen.getByRole("button",{name:/Anexar documento/}).hasAttribute("disabled")).toBe(false));
  expect(screen.getByText(/Acervo privado com escrita habilitada/)).toBeTruthy();
  expect(request.mock.calls.every(([url])=>!url.includes("/upload"))).toBe(true);
 });
 it("HML refuses a real-looking filename before attempting any upload",async()=>{
  const request=vi.fn(async(url:string,init?:RequestInit)=>{
   if(url.endsWith("/capabilities"))return json({...caps(true),mode:"hml"});
   if(url.includes("/owners?"))return json({items:[{id:"l1",label:"TESTE - Licitação"}]});
   if(init?.method==="POST")throw Error("Unexpected POST in HML with unsafe filename");
   return json({items:[],nextCursor:null,limit:25,countVisible:0});
  });
  vi.stubGlobal("fetch",request);
  render(<DocumentsPage identity={identity} onIdentity={vi.fn()}/>);
  await waitFor(()=>expect(screen.getByRole("button",{name:/Anexar documento/}).hasAttribute("disabled")).toBe(false));
  fireEvent.click(screen.getByRole("button",{name:/Anexar documento/}));
  await waitFor(()=>expect(screen.getByRole("option",{name:"TESTE - Licitação"})).toBeTruthy());
  const file=new File(["%PDF-1.7"],"Edital verdadeiro.pdf",{type:"application/pdf"});
  fireEvent.change(screen.getByLabelText("Arquivo para anexar"),{target:{files:[file]}});
  fireEvent.click(screen.getByRole("button",{name:/Guardar documento/}));
  await screen.findByRole("alert");
  expect(screen.getByRole("alert").textContent).toMatch(/TESTE -/);
  expect(request.mock.calls.some(([,init])=>init?.method==="POST")).toBe(false);
 });

});
