import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import CommercialPage from "./CommercialPage";
import TenderPage from "../tenders/TenderPage";
import type {IdentityState} from "../identity/session";

// UX-01 etapa 2: da ficha da licitação ao empenho e à compra, sem caçar menu nem escolher a origem de novo.
const identity:IdentityState={stage:"verified",source:"server",pending:false,message:null,
 profile:{id:"u",name:"Operadora",email:"operadora@invalid.test"},companies:[],
 active:{id:"e1",name:"Empresa",role:"OPERADOR",permissions:{canRead:true,canWrite:true,canApprove:false}}};
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{"content-type":"application/json"}});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

const tender={id:"t1",orgao_id:"o1",orgao_nome:"Prefeitura de Exemplo",numero:"PE 90012/2027",ano:2027,
 modalidade:"Pregão eletrônico",objeto:null,portal:null,url_processo:null,limite_proposta_em:null,inicio_disputa_em:null,
 decisao_participacao:"PARTICIPAR",situacao_participacao:"RESULTADO_PENDENTE",responsavel_texto:null,observacoes:null,
 encerrada_em:null,motivo_encerramento:null,origem_dado:"NATIVO",conferencia:"VALIDADO",versao:1};
const wonItem={id:"li1",licitacao_id:"t1",numero_item:"1",lote:null,descricao_exigida:"Caneta azul",unidade:"CX",
 quantidade_prevista_mil:8000,valor_proposta_unit_cent:1000,produto_ofertado:null,marca_ofertada:null,modelo_ofertado:null,
 resultado:"GANHO",quantidade_ganha_mil:8000,valor_final_unit_cent:900,observacoes:null,origem_dado:"NATIVO",conferencia:"VALIDADO",versao:2};
const commitment={id:"ep1",numero:"NE 2027/041",situacao:"CONFIRMADO",licitacao_id:"t1",licitacao_numero:"PE 90012/2027",
 orgao_nome:"Prefeitura de Exemplo",versao:1,origem_dado:"NATIVO",conferencia:"VALIDADO"};
const commitmentLine={id:"ei1",empenho_id:"ep1",licitacao_item_id:"li1",quantidade_mil:5000,valor_unit_cent:900,versao:1,
 origem_dado:"NATIVO",numero_item:"1",descricao_exigida:"Caneta azul",unidade:"CX",quantidade_ganha_mil:8000,resultado:"GANHO"};

it("ficha da licitação abre o empenho e oferece registrar empenho com a licitação fixa",async()=>{
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
  if(url.includes("/licitacoes?"))return json({items:[tender],nextCursor:null});
  if(url.includes("/orgaos?"))return json({items:[],nextCursor:null});
  if(url.endsWith("/licitacoes/t1"))return json({item:tender,items:[wonItem],cycles:[],documents:[],
   commitments:[{id:"ep1",numero:"NE 2027/041",situacao:"CONFIRMADO",versao:1}]});
  if(url.endsWith("/commercial/tenders/t1/available"))return json({parent:{id:"t1",numero:"PE 90012/2027",versao:1,origem_dado:"NATIVO"},
   items:[{...wonItem,allocated_mil:5000,remaining_mil:3000}]});
  throw Error("Unexpected "+url);
 }));
 const onOpenRecord=vi.fn(),onStartFrom=vi.fn(),onRecord=vi.fn();
 render(<TenderPage identity={identity} onIdentity={vi.fn()} recordId="t1" onRecord={onRecord}
  onOpenRecord={onOpenRecord} onStartFrom={onStartFrom}/>);
 expect(await screen.findByRole("heading",{name:"PE 90012/2027 · Prefeitura de Exemplo"})).toBeTruthy();
 expect(onRecord).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Abrir empenho NE 2027/041"}));
 expect(onOpenRecord).toHaveBeenCalledWith("commitments","ep1");
 expect(await screen.findByText("1 item ganho ainda sem empenho.")).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:/Registrar empenho desta licitação/}));
 expect(onStartFrom).toHaveBeenCalledWith({page:"commitments",parentId:"t1",label:"PE 90012/2027 · Prefeitura de Exemplo"});
 fireEvent.click(screen.getByRole("button",{name:/Voltar à lista/}));
 expect(onRecord).toHaveBeenCalledWith(null);
});

it("empenho com a licitação fixa envia o mesmo pedido do caminho pelo menu e abre a ficha criada",async()=>{
 const sent:Record<string,unknown>[]=[],urls:string[]=[];
 vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
  urls.push(url);
  if(init?.method==="POST"){const p=JSON.parse(String(init.body));sent.push(p);return json({intentId:p.intentId,empenhoId:"ep9",replayed:false},201);}
  if(url.endsWith("/commercial/tenders/t1/available"))return json({parent:{id:"t1",numero:"PE 90012/2027",versao:3,origem_dado:"NATIVO",
   encerrada_em:null,situacao_participacao:"RESULTADO_PENDENTE"},items:[{...wonItem,allocated_mil:0,remaining_mil:8000}]});
  if(url.includes("/commercial/commitments?"))return json({items:[],nextCursor:null});
  if(url.endsWith("/commercial/commitments/ep9"))return json({item:{...commitment,id:"ep9"},items:[{...commitmentLine,empenho_id:"ep9"}]});
  if(url.endsWith("/commercial/commitments/ep9/available"))return json({parent:{...commitment,id:"ep9"},items:[{...commitmentLine,allocated_mil:0,remaining_mil:5000}]});
  throw Error("Unexpected "+url);
 }));
 const onRecord=vi.fn();
 render(<CommercialPage kind="commitments" identity={identity} onIdentity={vi.fn()} onNavigate={vi.fn()} onRecord={onRecord}
  onStartFrom={vi.fn()} startFrom={{page:"commitments",companyId:"e1",parentId:"t1",label:"PE 90012/2027 · Prefeitura de Exemplo"}}/>);
 expect(await screen.findByText("PE 90012/2027 · Prefeitura de Exemplo")).toBeTruthy();
 expect(screen.queryByLabelText("Licitação de origem *")).toBeNull();
 const quantity=await screen.findByLabelText("Nova quantidade item 1");
 // A origem fixa não depende da lista das 50 primeiras licitações.
 expect(urls.some(u=>u.includes("/licitacoes?"))).toBe(false);
 fireEvent.change(screen.getByLabelText("Número do empenho *"),{target:{value:"NE 2027/099"}});
 fireEvent.change(quantity,{target:{value:"5"}});
 fireEvent.click(screen.getByRole("button",{name:/Registrar empenho/}));
 await waitFor(()=>expect(sent).toHaveLength(1));
 expect(Object.keys(sent[0]).sort()).toEqual(["expectedParentVersion","intentId","items","numero","parentId"]);
 expect(sent[0]).toMatchObject({parentId:"t1",expectedParentVersion:3,numero:"NE 2027/099",
  items:[{parentItemId:"li1",quantidadeMil:5000,valorUnitCent:900}]});
 expect(await screen.findByText("Empenho registrado. Quando for comprar, use Registrar compra deste empenho.")).toBeTruthy();
 expect(onRecord).toHaveBeenCalledWith("ep9");
});

it("ficha do empenho mostra a origem, o que falta comprar e abre a compra com o empenho fixo",async()=>{
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
  if(url.endsWith("/commercial/commitments/ep1"))return json({item:commitment,items:[commitmentLine]});
  if(url.endsWith("/commercial/commitments/ep1/available"))return json({parent:commitment,items:[{...commitmentLine,allocated_mil:2000,remaining_mil:3000}]});
  if(url.includes("/commercial/commitments?"))return json({items:[commitment],nextCursor:null});
  throw Error("Unexpected "+url);
 }));
 const onOpenRecord=vi.fn(),onStartFrom=vi.fn();
 render(<CommercialPage kind="commitments" identity={identity} onIdentity={vi.fn()} onNavigate={vi.fn()} recordId="ep1"
  onRecord={vi.fn()} onOpenRecord={onOpenRecord} onStartFrom={onStartFrom}/>);
 expect(await screen.findByRole("heading",{name:"NE 2027/041"})).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:"Abrir licitação"}));
 expect(onOpenRecord).toHaveBeenCalledWith("tenders","t1");
 // Etapa 3: o que falta comprar aparece no andamento dos produtos.
 expect(await screen.findByText("Item 1: comprar 3 CX.")).toBeTruthy();
 expect(screen.getByText("Confirmado")).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:/Registrar compra deste empenho/}));
 expect(onStartFrom).toHaveBeenCalledWith({page:"purchases",parentId:"ep1",label:"NE 2027/041 · Prefeitura de Exemplo"});
});

it("compra com o empenho fixo mantém a importação da cotação e não pede o empenho de novo",async()=>{
 const urls:string[]=[];
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>{
  urls.push(url);
  if(url.endsWith("/commercial/commitments/ep1/available"))return json({parent:commitment,items:[{...commitmentLine,allocated_mil:0,remaining_mil:5000}]});
  if(url.includes("/fornecedores?"))return json({items:[{id:"s",nome:"Fornecedor Válido",ativo:1}],nextCursor:null});
  if(url.includes("/tools/quotes?"))return json({items:[],nextCursor:null});
  if(url.includes("/commercial/purchases?"))return json({items:[],nextCursor:null});
  throw Error("Unexpected "+url);
 }));
 render(<CommercialPage kind="purchases" identity={identity} onIdentity={vi.fn()} onNavigate={vi.fn()} onRecord={vi.fn()}
  startFrom={{page:"purchases",companyId:"e1",parentId:"ep1",label:"NE 2027/041 · Prefeitura de Exemplo"}}/>);
 expect(await screen.findByText("NE 2027/041 · Prefeitura de Exemplo")).toBeTruthy();
 expect(screen.queryByLabelText("Empenho de origem *")).toBeNull();
 expect(await screen.findByRole("combobox",{name:"Importar cotação"})).toBeTruthy();
 expect(screen.getByText(/Escolher uma cotação só preenche este formulário/)).toBeTruthy();
 expect(urls.some(u=>u.includes("/commercial/commitments?"))).toBe(false);
});
