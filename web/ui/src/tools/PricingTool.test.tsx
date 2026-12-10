import {cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import PricingTool from "./PricingTool";
import {simulatePricing,type Quote} from "./types";
import type {IdentityState} from "../identity/session";
const identity:IdentityState={stage:"verified",source:"server",pending:false,message:null,profile:{id:"u",name:"Operador",email:"u@invalid.test"},companies:[],active:{id:"e1",name:"Empresa",role:"OPERADOR",permissions:{canRead:true,canWrite:true,canApprove:false}}};
const q={id:"q",descricao:"Cotação avulsa",fornecedor_texto:null,referencia_texto:null,licitacao_id:null,item_licitacao_id:null,origem_dado:"NATIVO",conferencia:"VALIDADO",versao_calculo:3,revision:1,editable:true,deletable:true,quantidade_mil:1000,custo_unit_cent:8000,preco_minimo_unit_cent:10000,lucro_total_cent:2000,entrada_json:"{}",resultado_json:"{}"} as Quote;
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{"content-type":"application/json"}});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it.each([false,true])("R161D separar seleção da cotação nova da janela de vínculo (confirmar=%s)",async(confirm)=>{
 const show=Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype,"showModal"),close=Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype,"close");
 Object.defineProperty(HTMLDialogElement.prototype,"showModal",{configurable:true,value:function(this:HTMLDialogElement){this.setAttribute("open","");}});
 Object.defineProperty(HTMLDialogElement.prototype,"close",{configurable:true,value:function(this:HTMLDialogElement){this.removeAttribute("open");}});
 const sent:Record<string,unknown>[]=[];
 try{
  vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
   if(url.endsWith("/tools/pricing"))return json({calculation:simulatePricing(JSON.parse(String(init?.body)))});
   if(url.endsWith("/tools/quotes/q/link")){const p=JSON.parse(String(init?.body));sent.push(p);return json({intentId:p.intentId,cotacaoId:"q"},201);}
   if(url.includes("/tools/quotes?"))return json({items:[q],nextCursor:null});
   if(url.includes("/licitacoes?"))return json({items:[{id:"l1",numero:"Licitação A"},{id:"l2",numero:"Licitação B"}],nextCursor:null});
   if(url.endsWith("/licitacoes/l1"))return json({items:[{id:"i1",numero_item:"1",descricao_exigida:"Item A"}]});
   if(url.endsWith("/licitacoes/l2"))return json({items:[{id:"i2",numero_item:"2",descricao_exigida:"Item B"}]});
   throw Error("Unexpected "+url);
  }));
  render(<PricingTool mode="pricing" identity={identity} onIdentity={vi.fn()}/>);
  fireEvent.click(screen.getByRole("button",{name:"Calcular meu preço"}));
  const tender=await screen.findByRole("combobox",{name:"Licitação da cotação"});
  await waitFor(()=>expect(tender.querySelector('option[value="l1"]')).toBeTruthy());
  fireEvent.change(tender,{target:{value:"l1"}});
  const item=await screen.findByRole("combobox",{name:"Item da cotação"});
  await waitFor(()=>expect(item.querySelector('option[value="i1"]')).toBeTruthy());
  fireEvent.change(item,{target:{value:"i1"}});
  fireEvent.click(screen.getByRole("button",{name:"Vincular à licitação"}));
  const dialog=await screen.findByRole("dialog");
  const modalTender=within(dialog).getByRole("combobox",{name:"Licitação da cotação"});
  expect((modalTender as HTMLSelectElement).value).toBe("");
  await waitFor(()=>expect((modalTender as HTMLSelectElement).disabled).toBe(false));
  fireEvent.change(modalTender,{target:{value:"l2"}});
  const modalItem=await within(dialog).findByRole("combobox",{name:"Item da cotação"});
  await waitFor(()=>expect(modalItem.querySelector('option[value="i2"]')).toBeTruthy());
  fireEvent.change(modalItem,{target:{value:"i2"}});
  fireEvent.click(within(dialog).getByRole("button",{name:confirm?"Confirmar vínculo":"Fechar"}));
  await waitFor(()=>expect(screen.queryByRole("dialog")).toBeNull());
  expect((tender as HTMLSelectElement).value).toBe("l1");
  expect((item as HTMLSelectElement).value).toBe("i1");
  expect(sent).toHaveLength(confirm?1:0);
  if(confirm)expect(sent[0]).toMatchObject({tenderId:"l2",itemId:"i2",expectedRevision:1});
 }finally{
  if(show)Object.defineProperty(HTMLDialogElement.prototype,"showModal",show);else Reflect.deleteProperty(HTMLDialogElement.prototype,"showModal");
  if(close)Object.defineProperty(HTMLDialogElement.prototype,"close",close);else Reflect.deleteProperty(HTMLDialogElement.prototype,"close");
 }
});
