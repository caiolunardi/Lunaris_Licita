import {createHash} from "node:crypto";
import {test,expect,type Page} from "@playwright/test";

// Dados reais do PNCP têm objetos e descrições longos. Com os textos curtos da demonstração,
// a sobreposição entre colunas não aparecia; aqui a sessão é simulada com textos longos.
const objeto="Prestação de serviços contínuos de carregador e capatazia, a serem executados sem dedicação exclusiva de mão de obra, sob demanda e no sistema de diárias, para as unidades do órgão fictício na capital e no interior do estado.";
const descricao="Estiva - Carregador / Operador Carga Estiva/Carregador sob demanda, sem dedicação exclusiva de mão de obra, para a unidade fictícia da capital, em dias úteis, com fornecimento de uniforme, equipamentos de proteção e transporte por conta da contratada.";
const comum={origem_dado:"NATIVO",conferencia:"VALIDADO",versao:1};
const tender=(id:string,numero:string,orgao:string)=>({id,orgao_id:"o1",orgao_nome:orgao,numero,ano:2027,modalidade:"Dispensa",
 objeto,portal:null,url_processo:null,limite_proposta_em:"2027-01-05T11:10:00.000Z",inicio_disputa_em:null,decisao_participacao:"PENDENTE",
 situacao_participacao:"EM_ANALISE",responsavel_texto:null,observacoes:null,encerrada_em:null,motivo_encerramento:null,...comum});
const list=[tender("t1","76/2027","MINISTERIO DA FAZENDA FICTICIA"),
 tender("t2","224/2027","INSTITUTO FEDERAL DE EDUCACAO, CIENCIA E TECNOLOGIA FICTICIO DO INTERIOR DO ESTADO")];
const items=[1,2,3].map(n=>({id:"i"+n,licitacao_id:"t1",numero_item:String(n),lote:null,descricao_exigida:descricao,unidade:"UNIDADE",
 quantidade_prevista_mil:110000,valor_proposta_unit_cent:null,produto_ofertado:null,marca_ofertada:null,modelo_ofertado:null,
 resultado:"PENDENTE",quantidade_ganha_mil:null,valor_final_unit_cent:null,observacoes:null,...comum}));
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==","base64");
const sha=createHash("sha256").update(png).digest("hex");
const doc=(n:number,nome:string,mime:string,hash=sha)=>({vinculo_id:"v"+n,papel:"ANEXO_PNCP",documento_id:"d"+n,titulo:nome,nome_original:nome,
 numero_versao:1,estado_integridade:"VERIFICADO",origem_dado:"NATIVO",mime_type:mime,sha256:hash});
const documents=[doc(1,"05 - Termo de Referencia com um nome de arquivo bem comprido publicado pelo orgao ficticio.png","image/png"),
 doc(2,"01 - Aviso de Contratacao.zip","application/zip"),doc(3,"02 - Alterado.png","image/png","0".repeat(64))];
async function server(page:Page){
 const company={id:"e1",name:"Empresa fictícia",role:"ADMIN"};
 await page.route("**/api/v1/**",route=>{
  const path=new URL(route.request().url()).pathname,json=(body:unknown)=>route.fulfill({json:body});
  if(path==="/api/v1/me")return json({user:{id:"u1",name:"Operadora",email:"operadora@invalid.test"}});
  if(path==="/api/v1/companies")return json({companies:[company]});
  if(path.endsWith("/context"))return json({company,permissions:{canRead:true,canWrite:true,canApprove:true}});
  if(path.endsWith("/licitacoes"))return json({items:list,nextCursor:null});
  if(path.endsWith("/licitacoes/t1"))return json({item:list[0],items,cycles:[],documents,commitments:[]});
  if(path.endsWith("/orgaos"))return json({items:[],nextCursor:null});
  if(/\/files\/d\d\/content$/.test(path))return route.fulfill({body:png,contentType:"application/octet-stream",headers:{"x-content-sha256":sha}});
  return route.fulfill({status:404,json:{error:"not_found"}});
 });
}
// O texto de uma célula não pode ser desenhado sobre a célula ao lado.
const invasoes=(page:Page)=>page.locator("table tbody td").evaluateAll(cells=>cells.flatMap(cell=>{
 const limit=cell.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(cell);
 return [...range.getClientRects()].some(r=>r.width>0&&(r.right>limit.right+1||r.left<limit.left-1))?[cell.textContent?.slice(0,60)]:[];
}));
for(const width of [390,768,1280,1470]){
 test("Licitações com textos longos: nada sobreposto e anexo aberto no portal "+width+"px",async({page})=>{
  await server(page);
  await page.setViewportSize({width,height:950});
  await page.goto("/licitacoes");
  const row=page.getByRole("row",{name:/76\/2027/});
  await expect(row).toBeVisible();
  expect(await invasoes(page)).toEqual([]);
  if(process.env.LICITA_SHOTS)await page.screenshot({path:process.env.LICITA_SHOTS+"/lista-"+width+".png",fullPage:true});
  await row.getByRole("button",{name:"Abrir ficha"}).click();
  await expect(page.getByRole("heading",{name:"Itens da licitação"})).toBeVisible();
  expect(await invasoes(page)).toEqual([]);
  if(process.env.LICITA_SHOTS)await page.screenshot({path:process.env.LICITA_SHOTS+"/ficha-"+width+".png",fullPage:true});
  await page.getByRole("button",{name:"Ver descrição completa"}).first().click();
  await expect(page.getByRole("button",{name:"Mostrar menos"})).toBeVisible();
  expect(await invasoes(page)).toEqual([]);

  await expect(page.getByRole("button",{name:/^Visualizar 01 - Aviso/})).toHaveCount(0);
  await expect(page.getByRole("button",{name:/^Baixar 01 - Aviso/})).toBeVisible();
  await page.getByRole("button",{name:/^Visualizar 05 - Termo/}).click();
  const viewer=page.getByRole("dialog",{name:/^Visualizar 05 - Termo/});
  await expect(viewer.getByAltText(/^05 - Termo/)).toBeVisible();
  if(process.env.LICITA_SHOTS)await page.screenshot({path:process.env.LICITA_SHOTS+"/anexo-"+width+".png"});
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  const saved=page.waitForEvent("download");
  await page.getByRole("button",{name:/^Baixar 01 - Aviso/}).click();
  expect((await saved).suggestedFilename()).toBe("01 - Aviso de Contratacao.zip");
  await page.getByRole("button",{name:/^Visualizar 02 - Alterado/}).click();
  await expect(page.getByRole("alert")).toContainText("não conferem");
  await expect(page.getByRole("dialog")).toHaveCount(0);
 });
}
