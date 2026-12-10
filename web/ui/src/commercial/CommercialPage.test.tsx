import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import CommercialPage from "./CommercialPage";
import type {IdentityState} from "../identity/session";
import type {Quote} from "../tools/types";
const identity:IdentityState={stage:"verified",source:"server",pending:false,message:null,profile:{id:"u",name:"Operador",email:"operador@invalid.test"},companies:[],active:{id:"e1",name:"Empresa",role:"OPERADOR",permissions:{canRead:true,canWrite:true,canApprove:false}}};
const q={id:"q",descricao:"Cotação D",fornecedor_texto:"Fornecedor Válido",licitacao_id:"l",item_licitacao_id:"li",origem_dado:"NATIVO",conferencia:"VALIDADO",versao_calculo:3,revision:2,quantidade_mil:10000,custo_unit_cent:8000,preco_venda_unit_cent:15000,entrada_json:JSON.stringify({extraCostCent:1000,purchaseTaxPpm:50000,taxBps:0,otherFeeBps:500,targetMarginBps:1500})} as Quote;
const commitment={id:"ep",numero:"NE D",versao:1,origem_dado:"NATIVO",conferencia:"VALIDADO",situacao:"CONFIRMADO",licitacao_id:"l",empenho_item_id:"ei",remaining_mil:3000,valor_unit_cent:12000};
const available={parent:commitment,items:[{id:"ei",licitacao_item_id:"li",numero_item:"1",descricao_exigida:"Item D",unidade:"UN",quantidade_mil:3000,allocated_mil:0,remaining_mil:3000,valor_unit_cent:12000}]};
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{"content-type":"application/json"}});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it.each([false,true])("R161D formulário único de compra (atalho da cotação=%s)",async(fromQuote)=>{
 const sent:Record<string,unknown>[]=[];
 vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
  if(url.includes("/commercial/purchases")&&init?.method==="POST"){const p=JSON.parse(String(init.body));sent.push(p);return json({intentId:p.intentId,compraId:"c",replayed:false},201);}
  if(url.endsWith("/tools/quotes/q/commercial"))return json({quote:q,commitments:[commitment],purchases:[]});
  if(url.endsWith("/commercial/commitments/ep/available"))return json(available);
  if(url.includes("/commercial/commitments?"))return json({items:[commitment],nextCursor:null});
  if(url.includes("/fornecedores?"))return json({items:[{id:"s",nome:"Fornecedor Válido",ativo:1}],nextCursor:null});
  if(url.includes("/tools/quotes?"))return json({items:[q],nextCursor:null});
  if(url.includes("/commercial/purchases?"))return json({items:[],nextCursor:null});
  throw Error("Unexpected "+url);
 }));
 render(<CommercialPage kind="purchases" identity={identity} onIdentity={vi.fn()} onNavigate={vi.fn()} purchasePrefill={fromQuote?{companyId:"e1",quoteId:"q",commitmentId:"ep"}:null}/>);
 if(!fromQuote){
  fireEvent.click(await screen.findByRole("button",{name:"Registrar compra"}));
  const select=await screen.findByLabelText("Empenho de origem *");
  await waitFor(()=>expect(select.querySelector('option[value="ep"]')).toBeTruthy());
  fireEvent.change(select,{target:{value:"ep"}});
  const quotes=await screen.findByRole("combobox",{name:"Importar cotação"});
  await waitFor(()=>expect(quotes.querySelector('option[value="q"]')).toBeTruthy());
  fireEvent.change(quotes,{target:{value:"q"}});
 }
 await waitFor(()=>expect((screen.getByLabelText("Nova quantidade item 1") as HTMLInputElement).value).toBe("3"));
 expect((screen.getByLabelText("Custo unitário item 1") as HTMLInputElement).value).toBe("80,00");
 expect((screen.getByLabelText("Fornecedor ativo *") as HTMLSelectElement).value).toBe("s");
 expect((screen.getByLabelText("Custos adicionais da cotação importada") as HTMLInputElement).value).toBe("");
 fireEvent.change(screen.getByLabelText("Número da compra *"),{target:{value:"PED D"}});
 fireEvent.change(screen.getByLabelText("Custos adicionais da cotação importada"),{target:{value:"5,00"}});
 fireEvent.click(screen.getByRole("button",{name:"Registrar compra"}));
 await waitFor(()=>expect(sent).toHaveLength(1));
 expect(sent[0]).toMatchObject({parentId:"ep",expectedParentVersion:1,fornecedorId:"s",numero:"PED D",items:[{parentItemId:"ei",quantidadeMil:3000,valorUnitCent:8000}],quoteImport:{quoteId:"q",expectedRevision:2,extraCostCent:500,confirmLoss:false}});
});
