import {test,expect} from "@playwright/test";
for(const width of [390,768,1280]){
 test("F4 licitações: dois itens, ganho parcial, isolamento e responsabilidade "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:850});
  await page.goto("/identidade");
  await page.getByRole("button",{name:"Duas empresas fictícias"}).click();
  await page.getByRole("button",{name:/Empresa Aurora \(fictícia\)/}).click();
  const nav=async(name:string)=>{
   if(width<=850)await page.getByRole("button",{name:"Abrir navegação"}).click();
   await page.getByRole("link",{name,exact:true}).click();
  };
  await nav("1. Licitações");
  await expect(page.getByRole("heading",{name:"Licitações",exact:true})).toBeVisible();
  // Regressão: o selo de empresa não pode herdar a largura de 40px do ícone.
  const badge=page.locator(".f4-company > .badge");
  const changeCompany=page.locator(".f4-company > .button");
  await expect(badge).toBeVisible();
  await expect(changeCompany).toBeVisible();
  const badgeSize=await badge.evaluate(el=>({width:el.clientWidth,content:el.scrollWidth}));
  expect(badgeSize.content).toBeLessThanOrEqual(badgeSize.width);
  const bb=await badge.boundingBox(),cb=await changeCompany.boundingBox();
  expect(bb).not.toBeNull();
  expect(cb).not.toBeNull();
  const overlaps=bb!.x<cb!.x+cb!.width&&bb!.x+bb!.width>cb!.x&&
    bb!.y<cb!.y+cb!.height&&bb!.y+bb!.height>cb!.y;
  expect(overlaps).toBe(false);
  await expect(page.getByText(/Dados fictícios — somente nesta sessão/)).toBeVisible();
  const seedRow=page.getByRole("row",{name:/Pregão 042\/2027/});
  await seedRow.getByRole("button",{name:"Abrir ficha"}).click();
  await expect(page.getByText("Computadores fictícios")).toBeVisible();
  await expect(page.getByText("Monitores fictícios")).toBeVisible();
  await expect(page.getByText("Nenhum empenho ainda")).toBeVisible();
  await page.getByRole("button",{name:"Voltar à lista"}).click();
  await page.getByRole("button",{name:"Nova licitação"}).click();
  await page.getByRole("combobox",{name:"Órgão comprador *"}).selectOption("f4-demo-a-org1");
  await page.getByRole("textbox",{name:"Número do edital ou processo *"}).fill("Pregão F4 "+width);
  await page.getByRole("spinbutton",{name:"Ano *"}).fill("2027");
  await page.getByRole("combobox",{name:"Modalidade"}).selectOption("Dispensa");
  await page.getByRole("textbox",{name:"O que o órgão quer comprar?"}).fill("Equipamentos fictícios de teste");
  await page.getByRole("button",{name:"Salvar licitação"}).click();
  await expect(page.getByRole("heading",{name:"Pregão F4 "+width})).toBeVisible();
  await expect(page.getByText("Dispensa",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Adicionar item"}).first().click();
  await page.getByRole("textbox",{name:"Número do item *"}).fill("1");
  await page.getByRole("textbox",{name:"Produto pedido no edital *"}).fill("Computador sintético");
  await page.getByRole("textbox",{name:"Quantidade pedida no edital *"}).fill("5");
  await page.getByRole("textbox",{name:"Preço que vamos oferecer por unidade (R$)"}).fill("120,00");
  await page.getByRole("button",{name:"Salvar item"}).click();
  let row=page.getByRole("row",{name:/Computador sintético/});
  await row.getByRole("button",{name:"Precificar"}).click();
  await expect(page.getByRole("heading",{name:"Precificação do item"})).toBeVisible();
  await page.getByRole("textbox",{name:"Custo de aquisição por unidade (R$) *"}).fill("800,00");
  await page.getByRole("textbox",{name:"Frete, seguro, embalagem e outros custos (total R$) *"}).fill("100,00");
  await page.getByRole("textbox",{name:"Tributos não recuperáveis na compra (%) *"}).fill("0,1250");
  await page.getByRole("textbox",{name:"Tributos estimados sobre a venda (%) *"}).fill("6,00");
  await page.getByRole("textbox",{name:"Comissões e outras taxas sobre a venda (%) *"}).fill("2,00");
  await page.getByRole("textbox",{name:"Margem de lucro desejada (%) *"}).fill("20,00");
  await page.getByRole("textbox",{name:"Preço de proposta / venda unitário (R$)"}).fill("1200,00");
  await page.getByRole("button",{name:"Calcular preço"}).click();
  await expect(page.getByText(/Base de incidência:.*4\.000,00.*Tributo estimado:.*5,00/)).toBeVisible();
  await expect(page.getByText(/Resultado da fórmula v3/i)).toBeVisible();
  await expect(page.getByText("Preço mínimo por unidade")).toBeVisible();
  await expect(page.getByText(/1\.140,28/)).toBeVisible();
  await page.getByRole("button",{name:"Salvar análise no histórico"}).click();
  await expect(page.getByText("Análise guardada somente nesta demonstração")).toBeVisible();
  await expect(page.getByText("Análises de preço deste item")).toBeVisible();
  await page.getByRole("button",{name:"Voltar à ficha"}).click();
  row=page.getByRole("row",{name:/Computador sintético/});
  await row.getByRole("button",{name:"Resultado"}).click();
  await page.getByRole("combobox",{name:"Resultado"}).selectOption("GANHO");
  await page.getByRole("textbox",{name:"Quantidade que ganhamos *"}).fill("2");
  await page.getByRole("textbox",{name:"Preço final por unidade (R$) *"}).fill("110,00");
  await page.getByRole("button",{name:"Confirmar resultado"}).click();
  row=page.getByRole("row",{name:/Computador sintético/});
  await expect(row.getByText("Ganho",{exact:true})).toBeVisible();
  await expect(row.getByText("2",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Adicionar item"}).first().click();
  await page.getByRole("textbox",{name:"Número do item *"}).fill("2");
  await page.getByRole("textbox",{name:"Produto pedido no edital *"}).fill("Monitor sintético");
  await page.getByRole("textbox",{name:"Quantidade pedida no edital *"}).fill("3");
  await page.getByRole("button",{name:"Salvar item"}).click();
  await page.getByRole("row",{name:/Monitor sintético/}).getByRole("button",{name:"Resultado"}).click();
  await page.getByRole("combobox",{name:"Resultado"}).selectOption("PERDIDO");
  await page.getByRole("button",{name:"Confirmar resultado"}).click();
  await expect(page.getByRole("row",{name:/Monitor sintético/}).getByText("Perdido")).toBeVisible();
  await expect(page.getByText("Nenhum empenho ainda")).toBeVisible();
  await page.getByRole("button",{name:"Encerrar",exact:true}).click();
  await page.getByRole("textbox",{name:"Motivo *"}).fill("Resultado final homologado apenas para demonstração");
  await page.getByRole("button",{name:"Encerrar processo"}).click();
  await expect(page.getByText("Comercial encerrado")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth)).toBe(false);
  expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>/licitac|empresa|tenant|company|jwt|session|award/i.test(k)))).toEqual([]);
  await page.screenshot({path:"test-results/f4-"+width+"px.png",fullPage:true});
  await nav("Identidade e acesso");
  await page.getByRole("button",{name:/Empresa Horizonte \(fictícia\)/}).click();
  await nav("1. Licitações");
  await expect(page.getByText("Pregão F4 "+width)).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Nova licitação"})).toBeDisabled();
  await page.reload();
  await expect(page.getByText("Selecione uma empresa autorizada")).toBeVisible();
 });
}
test("F4 Worker do preview não libera licitações nem documentos",async({request})=>{
 for(const path of [
  "/api/v1/companies/e1/licitacoes",
  "/api/v1/companies/e1/licitacoes/example",
  "/api/v1/companies/e1/licitacoes/example/documents",
  "/api/v1/companies/e1/licitacoes/example/items"
 ]){
  const r=await request.get(path);
  if(path.endsWith("documents")||path.endsWith("items"))
   expect(r.status()).toBe(405);
  else{
   expect(r.status()).toBe(503);
   expect(await r.json()).toEqual({error:"f4_not_enabled"});
  }
 }
});
