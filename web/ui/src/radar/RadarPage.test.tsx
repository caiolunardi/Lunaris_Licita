import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import RadarPage from "./RadarPage";
import type {IdentityState} from "../identity/session";
import {coverageText,deadlineLabel} from "./types";

afterEach(()=>{cleanup();vi.unstubAllGlobals();sessionStorage.clear();});
const identity:IdentityState={stage:"verified",source:"server",pending:false,message:null,profile:null,companies:[],
 active:{id:"e1",name:"Empresa",role:"OPERADOR",permissions:{canRead:true,canWrite:true,canApprove:false}}};
const result=(n:number)=>({controle:"11222333000144-1-00000"+n+"/2026",origem:"listagem",confirmadoOficial:true,objeto:"Ar condicionado "+n,
 orgao:"Prefeitura",unidade:null,uf:"SP",municipio:"Cidade",modalidade:"Pregão - Eletrônico",situacao:null,valorEstimadoCent:150000,
 prazo:{bruto:"2026-12-10T10:00:00",iso:"2026-12-10T10:00:00-03:00",classificacao:"propostas_abertas",msRestantes:5*86400000},
 explicacoes:["Expressão encontrada no objeto: ar condicionado"],itensCorrespondentes:[],quantidadeItens:null,itensCobertura:"nao_consultados"});
const session=(n:number,extra={})=>({sessaoId:"s".repeat(32),versao:1,expiraEm:"x",resultados:Array.from({length:n},(_,i)=>result(i+1)),total:n,
 cobertura:{modo:"listagem",estado:"limite_atingido",motivoParada:"alvo_atingido",fonteEsgotada:false,candidatosVistos:60,candidatosAnalisados:22,
  pendentes:38,descartes:{},itensFalharam:0,fontesComFalha:0,buscaTextual:"desligada",termosGenericosIgnorados:[]},
 podeAmpliar:true,expansoes:0,limites:{inicial:20,passo:10,maximo:50,ampliacoes:3},...extra});
it("R161: busca envia filtros, mostra cobertura, pagina e amplia sem perder os já mostrados",async()=>{
 const calls:{url:string;body?:unknown}[]=[];
 vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
  calls.push({url,body:init?.body?JSON.parse(String(init.body)):undefined});
  if(url.endsWith("/modalidades"))return new Response(JSON.stringify({modalidades:[{id:6,nome:"Pregão - Eletrônico"}]}));
  if(url.endsWith("/ampliar"))return new Response(JSON.stringify(session(30,{versao:2,expansoes:1})));
  return new Response(JSON.stringify(session(20)),{status:201});
 }));
 render(<RadarPage identity={identity} onIdentity={vi.fn()}/>);
 fireEvent.change(screen.getByPlaceholderText(/ar condicionado, condicionador/),{target:{value:"ar condicionado"}});
 fireEvent.click(await screen.findByLabelText("Pregão - Eletrônico"));
 fireEvent.click(screen.getByRole("button",{name:/Buscar licitações/}));
 expect(await screen.findByText("Ar condicionado 1")).toBeTruthy();
 const sent=calls.find(c=>c.url.endsWith("/buscas"))!.body as Record<string,unknown>;
 expect(sent).toMatchObject({termos:"ar condicionado",modalidades:[6],ordem:"relevancia"});
 expect(screen.getByText(/ainda há o que analisar/)).toBeTruthy();
 expect(screen.queryByText("Ar condicionado 11")).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"2"}));
 expect(screen.getByText("Ar condicionado 11")).toBeTruthy();
 fireEvent.click(screen.getByRole("button",{name:/Buscar mais resultados/}));
 await waitFor(()=>expect(calls.some(c=>c.url.endsWith("/ampliar"))).toBe(true));
 expect((calls.find(c=>c.url.endsWith("/ampliar"))!.body as {expectedVersion:number}).expectedVersion).toBe(1);
 expect(await screen.findByRole("button",{name:"3"})).toBeTruthy();
});
it("R161: campos inválidos destacados; sem identidade verificada não consulta nada",async()=>{
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>url.endsWith("/modalidades")?new Response(JSON.stringify({modalidades:[]})):
  new Response(JSON.stringify({error:"invalid_radar_params",campos:[{campo:"dataFinal",mensagem:"O período máximo é de 90 dias."}]}),{status:400})));
 render(<RadarPage identity={identity} onIdentity={vi.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:/Buscar licitações/}));
 expect(await screen.findByText("O período máximo é de 90 dias.")).toBeTruthy();
 cleanup();const f=vi.fn();vi.stubGlobal("fetch",f);
 render(<RadarPage identity={{...identity,stage:"preview",source:"fixture"}} onIdentity={vi.fn()}/>);
 expect(screen.getByText("Empresa não verificada")).toBeTruthy();expect(f).not.toHaveBeenCalled();
});
it("R161: cobertura parcial ou indisponível nunca diz que não há licitações",()=>{
 const s=session(0,{cobertura:{...session(0).cobertura,estado:"fonte_indisponivel"}});
 expect(coverageText(s as never)).toMatch(/não significa ausência/);
 expect(deadlineLabel({bruto:null,iso:null,classificacao:"prazo_nao_informado"})).toBe("Prazo não informado");
});
