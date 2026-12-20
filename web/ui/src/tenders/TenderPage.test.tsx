import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import TenderPage from "./TenderPage";
import type {IdentityState} from "../identity/session";
import type {TenderItem} from "./types";

const identity:IdentityState={stage:"verified",source:"server",pending:false,message:null,
 profile:{id:"u",name:"Operadora",email:"operadora@invalid.test"},companies:[],
 active:{id:"e1",name:"Empresa",role:"OPERADOR",permissions:{canRead:true,canWrite:true,canApprove:false}}};
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{"content-type":"application/json"}});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

function server(){
 const writes:{url:string;body:Record<string,unknown>}[]=[];
 const items:TenderItem[]=[];
 let tender:Record<string,unknown>|null=null;
 vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
  const method=init?.method||"GET";
  if(method!=="GET"){
   const body=JSON.parse(String(init?.body)) as Record<string,unknown>;
   writes.push({url,body});
   if(url.endsWith("/orgaos"))return json({intentId:body.intentId,id:"o-novo",newVersion:1,replayed:false},201);
   if(url.endsWith("/licitacoes")){
    tender={id:"t1",orgao_id:body.orgaoId,orgao_nome:"Prefeitura Nova",numero:body.numero,ano:body.ano,
     modalidade:body.modalidade,objeto:body.objeto,portal:null,url_processo:null,limite_proposta_em:null,
     inicio_disputa_em:null,decisao_participacao:body.decisaoParticipacao,situacao_participacao:body.situacaoParticipacao,
     responsavel_texto:null,observacoes:null,encerrada_em:null,motivo_encerramento:null,origem_dado:"NATIVO",
     conferencia:"VALIDADO",versao:1};
    return json({intentId:body.intentId,id:"t1",newVersion:1,replayed:false},201);
   }
   if(url.endsWith("/licitacoes/t1/items")){
    items.push({id:"i"+(items.length+1),licitacao_id:"t1",numero_item:String(body.numeroItem),lote:null,
     descricao_exigida:String(body.descricaoExigida),unidade:String(body.unidade),
     quantidade_prevista_mil:Number(body.quantidadePrevistaMil),valor_proposta_unit_cent:null,
     produto_ofertado:null,marca_ofertada:null,modelo_ofertado:null,resultado:"PENDENTE",
     quantidade_ganha_mil:null,valor_final_unit_cent:null,observacoes:null,origem_dado:"NATIVO",
     conferencia:"VALIDADO",versao:1});
    return json({intentId:body.intentId,id:"i"+items.length,newVersion:1,replayed:false},201);
   }
   throw Error("Unexpected write "+url);
  }
  if(url.includes("/orgaos?"))return json({items:[{id:"o1",nome:"Prefeitura de Exemplo"}],nextCursor:null});
  if(url.includes("/licitacoes?"))return json({items:tender?[tender]:[],nextCursor:null});
  if(url.endsWith("/licitacoes/t1"))return json({item:tender,items:[...items],cycles:[],documents:[],commitments:[]});
  throw Error("Unexpected "+url);
 }));
 return writes;
}

it("UX-01 etapa 1: cadastra licitação com órgão novo e dois itens, com os mesmos dados enviados de antes",async()=>{
 const writes=server();
 const {container}=render(<TenderPage identity={identity} onIdentity={vi.fn()}/>);
 expect(await screen.findByText("Nenhuma licitação cadastrada ainda")).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:/Nova licitação/}));
 expect(screen.getByText("Escolha o órgão e identifique o edital. Depois de salvar, adicione os itens.")).toBeTruthy();

 fireEvent.change(screen.getByLabelText("Buscar órgão"),{target:{value:"Prefeitura Nova"}});
 fireEvent.click(screen.getByRole("button",{name:"Cadastrar novo órgão"}));
 expect((screen.getByLabelText("Nome do novo órgão *") as HTMLInputElement).value).toBe("Prefeitura Nova");
 fireEvent.click(screen.getByRole("button",{name:"Salvar órgão"}));
 await waitFor(()=>expect((screen.getByLabelText("Órgão comprador *") as HTMLSelectElement).value).toBe("o-novo"));
 expect(writes[0].url).toBe("/api/v1/companies/e1/orgaos");
 expect(Object.keys(writes[0].body).sort()).toEqual(["intentId","nome"]);
 expect(writes[0].body.nome).toBe("Prefeitura Nova");

 fireEvent.change(screen.getByLabelText("Número do edital ou processo *"),{target:{value:"Pregão 90012/2027"}});
 fireEvent.change(screen.getByLabelText("Ano *"),{target:{value:"2027"}});
 fireEvent.click(screen.getByRole("button",{name:/Salvar licitação/}));
 await waitFor(()=>expect(writes).toHaveLength(2));
 // Mesmo contrato de antes: nomes de campos e valores não mudaram, só os rótulos da tela.
 const {intentId,...tender}=writes[1].body;
 expect(typeof intentId).toBe("string");
 expect(tender).toEqual({modalidade:"Pregão eletrônico",objeto:null,portal:null,urlProcesso:null,
  limitePropostaEm:null,inicioDisputaEm:null,decisaoParticipacao:"PENDENTE",situacaoParticipacao:"EM_ANALISE",
  responsavelTexto:null,observacoes:null,orgaoId:"o-novo",numero:"Pregão 90012/2027",ano:2027});

 expect(await screen.findByText("Licitação salva. Agora adicione os itens do edital.")).toBeTruthy();
 expect(await screen.findByRole("heading",{name:"Pregão 90012/2027 · Prefeitura Nova"})).toBeTruthy();
 expect(screen.getByText("Próximo passo: agora adicione os itens do edital.")).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:/Adicionar item/}));

 fireEvent.change(screen.getByLabelText("Número do item *"),{target:{value:"1"}});
 fireEvent.change(screen.getByLabelText(/^Unidade \*/),{target:{value:"CX"}});
 fireEvent.change(screen.getByLabelText("Produto pedido no edital *"),{target:{value:"Caneta azul"}});
 fireEvent.change(screen.getByLabelText(/^Quantidade pedida no edital \*/),{target:{value:"10"}});
 fireEvent.click(screen.getByRole("button",{name:"Salvar e adicionar outro"}));
 expect(await screen.findByText("Item 1 salvo. Preencha o próximo item.")).toBeTruthy();
 const {intentId:firstIntent,...first}=writes[2].body;
 expect(typeof firstIntent).toBe("string");
 expect(first).toEqual({numeroItem:"1",lote:null,descricaoExigida:"Caneta azul",unidade:"CX",
  quantidadePrevistaMil:10000,valorPropostaUnitCent:null,produtoOfertado:null,marcaOfertada:null,
  modeloOfertado:null,observacoes:null});
 expect((screen.getByLabelText("Número do item *") as HTMLInputElement).value).toBe("2");
 expect((screen.getByLabelText(/^Unidade \*/) as HTMLInputElement).value).toBe("CX");

 fireEvent.change(screen.getByLabelText("Produto pedido no edital *"),{target:{value:"Lápis preto"}});
 fireEvent.change(screen.getByLabelText(/^Quantidade pedida no edital \*/),{target:{value:"1,5"}});
 fireEvent.change(screen.getByLabelText("Preço que vamos oferecer por unidade (R$)"),{target:{value:"2,50"}});
 fireEvent.click(screen.getByRole("button",{name:"Salvar item"}));
 expect(await screen.findByText("Item 2 salvo.")).toBeTruthy();
 expect(writes[3].body).toMatchObject({numeroItem:"2",quantidadePrevistaMil:1500,valorPropostaUnitCent:250});
 expect(writes[3].body.intentId).not.toBe(firstIntent);
 expect(await screen.findByText("Lápis preto")).toBeTruthy();
 expect(screen.getByText("Caneta azul")).toBeTruthy();
 expect(writes).toHaveLength(4);
 // Nenhum código interno ou valor cru na tela percorrida.
 expect(container.textContent).not.toMatch(/\bF\d\b|R7|\bD1\b|Worker|PARTICIPAR|PENDENTE|EM_ANALISE|\bACL\b/);
});

it("UX-01 etapa 1: busca de órgão que chega depois não tira o órgão recém-cadastrado",async()=>{
 let searches=0,release:()=>void=()=>{};
 const held=new Promise<void>(r=>{release=r;});
 vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
  if(init?.method==="POST"){
   const body=JSON.parse(String(init.body)) as Record<string,unknown>;
   return json({intentId:body.intentId,id:"o-novo",newVersion:1,replayed:false},201);
  }
  if(url.includes("/orgaos?")&&url.includes("q=")){searches++;await held;}
  if(url.includes("/orgaos?"))return json({items:[{id:"o1",nome:"Prefeitura de Exemplo"}],nextCursor:null});
  return json({items:[],nextCursor:null});
 }));
 render(<TenderPage identity={identity} onIdentity={vi.fn()}/>);
 fireEvent.click(await screen.findByRole("button",{name:/Nova licitação/}));
 fireEvent.change(screen.getByLabelText("Buscar órgão"),{target:{value:"Prefeitura Nova"}});
 fireEvent.click(screen.getByRole("button",{name:"Cadastrar novo órgão"}));
 fireEvent.click(screen.getByRole("button",{name:"Salvar órgão"}));
 const agency=screen.getByLabelText("Órgão comprador *") as HTMLSelectElement;
 await waitFor(()=>expect(agency.value).toBe("o-novo"));
 // A busca digitada antes do cadastro só responde agora, sem o órgão novo.
 await waitFor(()=>expect(searches).toBe(1));
 await act(async()=>{release();await held;await new Promise(r=>setTimeout(r,0));});
 expect(agency.value).toBe("o-novo");
 expect(agency.querySelector('option[value="o-novo"]')?.textContent).toBe("Prefeitura Nova");
});

it("UX-01 etapa 1: incerteza ao salvar pede para repetir com o mesmo pedido",async()=>{
 const intents:string[]=[];
 vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
  if(init?.method==="POST"){intents.push(String(JSON.parse(String(init.body)).intentId));return json({error:"x"},503);}
  if(url.includes("/orgaos?"))return json({items:[{id:"o1",nome:"Prefeitura de Exemplo"}],nextCursor:null});
  return json({items:[],nextCursor:null});
 }));
 render(<TenderPage identity={identity} onIdentity={vi.fn()}/>);
 fireEvent.click(await screen.findByRole("button",{name:/Nova licitação/}));
 const agency=screen.getByLabelText("Órgão comprador *") as HTMLSelectElement;
 await waitFor(()=>expect(agency.querySelector('option[value="o1"]')).toBeTruthy());
 fireEvent.change(agency,{target:{value:"o1"}});
 fireEvent.change(screen.getByLabelText("Número do edital ou processo *"),{target:{value:"PE 1/2027"}});
 fireEvent.click(screen.getByRole("button",{name:/Salvar licitação/}));
 expect(await screen.findByText(/Não foi possível confirmar se foi salvo/)).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:/Salvar licitação/}));
 await waitFor(()=>expect(intents).toHaveLength(2));
 expect(intents[1]).toBe(intents[0]);
});

it("UX-01 etapa 1: Oportunidades indica onde cadastrar uma licitação à mão",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>json({items:[],nextCursor:null})));
 const go=vi.fn();
 render(<TenderPage identity={identity} onIdentity={vi.fn()} opportunities onGoToTenders={go}/>);
 fireEvent.click(await screen.findByRole("button",{name:"1. Licitações → Nova licitação"}));
 expect(go).toHaveBeenCalledOnce();
});
