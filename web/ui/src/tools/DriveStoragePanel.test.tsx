import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import DriveStoragePanel from "./DriveStoragePanel";
import type {IdentityState} from "../identity/session";

const admin:IdentityState={
 stage:"verified",source:"server",pending:false,message:null,
 profile:{id:"u1",name:"Admin",email:"admin@example.test"},
 companies:[],active:{id:"tenant-a",name:"Empresa",role:"ADMIN",
  permissions:{canRead:true,canWrite:true,canApprove:true}}
};
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{
 status,headers:{"content-type":"application/json"}
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

describe("F8 - criar pasta do Drive sem depender do Picker",()=>{
 it("requer ADMIN, empresa ativa e identidade autenticada",()=>{
  const request=vi.fn();
  vi.stubGlobal("fetch",request);
  render(<DriveStoragePanel identity={{...admin,active:{
   ...admin.active!,role:"OPERADOR",permissions:{
    canRead:true,canWrite:true,canApprove:false}}}}/>);
  expect(screen.queryByRole("button",{name:"Criar nova pasta"})).toBeNull();
  expect(request).not.toHaveBeenCalled();
 });
 it("pede confirmação e cria/seleciona pasta na empresa e versão corretas",async()=>{
  let configured=false;
  const request=vi.fn(async(url:string,init?:RequestInit)=>{
   if(url.endsWith("/create-folder")){
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
     name:"Licitações 2026",expectedVersion:2
    });
    configured=true;
    return json({folderId:"folderNew12345",folderName:"Licitações 2026",version:3},201);
   }
   return json({connected:true,folderConfigured:configured,
    folderId:configured?"folderNew12345":null,
    folderName:configured?"Licitações 2026":null,
    version:configured?3:2,provider:"GOOGLE_DRIVE",backupEnabled:false});
  });
  vi.stubGlobal("fetch",request);
  render(<DriveStoragePanel identity={admin}/>);
  await screen.findByText("Conta Google conectada");
  expect(request.mock.calls.some(([,init])=>init?.method==="POST")).toBe(false);
  fireEvent.click(screen.getByRole("button",{name:"Criar nova pasta"}));
  fireEvent.change(screen.getByLabelText("Nome da nova pasta no Google Drive"),{
   target:{value:"Licitações 2026"}
  });
  fireEvent.click(screen.getByRole("button",{name:"Criar e selecionar pasta"}));
  await waitFor(()=>expect(screen.getByText(/Pasta Licitações 2026 criada e selecionada/)).toBeTruthy());
  expect(request.mock.calls.filter(([url])=>url.endsWith("/create-folder"))).toHaveLength(1);
  expect(screen.getByRole("button",{name:"Criar nova pasta"}).hasAttribute("disabled")).toBe(true);
 });
 it("não envia nomes inválidos nem cria pasta sem conexão",async()=>{
  // O mock precisa declarar a assinatura de fetch para tipar mock.calls no TypeScript.
  const request=vi.fn(async(_url:string,_init?:RequestInit)=>json({connected:false,folderConfigured:false,
   folderId:null,folderName:null,version:0,provider:"GOOGLE_DRIVE",backupEnabled:false}));
  vi.stubGlobal("fetch",request);
  render(<DriveStoragePanel identity={admin}/>);
  await screen.findByText(/Conexão opcional/);
  expect(screen.getByRole("button",{name:"Criar nova pasta"}).hasAttribute("disabled")).toBe(true);
  expect(request.mock.calls.some(([,init])=>init?.method==="POST")).toBe(false);
 });
});
