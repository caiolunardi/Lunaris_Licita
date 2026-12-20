import {test,expect} from "@playwright/test";
for(const width of [390,768,1280]){
 test("F6 fluxo visual isolado: remessas, aceite, notas e parcelas "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:850});
  await page.goto("/identidade");
  await page.getByRole("button",{name:"Duas empresas fictícias"}).click();
  await page.getByRole("button",{name:/Empresa Aurora \(fictícia\)/}).click();
  const nav=async(label:string)=>{
   if(width<=850)await page.getByRole("button",{name:"Abrir navegação"}).click();
   await page.getByRole("link",{name:label,exact:true}).click();
  };
  await nav("4. Envios");
  await expect(page.getByRole("heading",{name:"Envios",level:1})).toBeVisible();
  await expect(page.getByText(/Demonstração sintética; sem persistência/)).toBeVisible();
  await page.getByRole("button",{name:"Abrir ficha"}).first().click();
  await expect(page.getByText(/Transportadora fictícia/)).toBeVisible();
  await expect(page.getByRole("columnheader",{name:"Compra / fornecedor"})).toBeVisible();
  await expect(page.getByText(/PED 010\/2027.*Fornecedor Sul/)).toBeVisible();
  await expect(page.getByText(/Conferência de itens: 0 de 1/)).toBeVisible();
  await page.getByRole("button",{name:"Editar dados"}).click();
  await expect(page.getByRole("option",{name:/Entregue \(todos os itens conferidos\)/})).toBeDisabled();
  await page.getByRole("button",{name:"Voltar à lista"}).click();
  await page.getByRole("button",{name:"Abrir ficha"}).first().click();
  await page.getByRole("textbox",{name:/^Aceita item 1 · PED 010\/2027/}).fill("0,3");
  await page.getByRole("textbox",{name:/^Recusada item 1 · PED 010\/2027/}).fill("0,2");
  await page.getByRole("textbox",{name:/^Motivo de recusa item 1 · PED 010\/2027/}).fill("Produto danificado");
  await page.getByRole("button",{name:/^Salvar aceite de item 1 · PED 010\/2027/}).click();
  await expect(page.getByText(/Aceite salvo somente na demonstração/)).toBeVisible();
  await expect(page.getByText(/Conferência de itens: 1 de 1/)).toBeVisible();
  await page.getByRole("button",{name:"Editar dados"}).click();
  await page.getByRole("combobox",{name:"Situação"}).selectOption("ENTREGUE");
  await page.getByLabel("Data da entrega").fill("2027-01-16");
  await page.getByRole("button",{name:"Salvar dados do envio"}).click();
  await expect(page.getByText(/Dados alterados somente na demonstração/)).toBeVisible();
  await page.getByRole("button",{name:"Voltar à lista"}).click();
  await page.getByRole("button",{name:"Registrar envio"}).click();
  await page.getByRole("combobox",{name:"Empenho de origem"}).selectOption("f5-demo-a-empenho-1");
  await expect(page.getByRole("columnheader",{name:"Compra / fornecedor"})).toBeVisible();
  await expect(page.getByText(/PED 010\/2027.*Fornecedor Sul/)).toBeVisible();
  await page.getByRole("textbox",{name:/^Nova quantidade item 1 · PED 010\/2027/}).fill("0,5");
  await page.getByRole("button",{name:"Registrar envio"}).click();
  await expect(page.getByText(/Registro criado apenas na demonstração sintética/)).toBeVisible();
  await page.getByRole("button",{name:"Voltar à lista"}).click();
  await nav("5. Notas fiscais");
  await expect(page.getByRole("heading",{name:"Notas fiscais",level:1})).toBeVisible();
  await page.getByRole("button",{name:"Abrir ficha"}).first().click();
  await expect(page.getByText(/NF DEMO 001/)).toBeVisible();
  await expect(page.getByText(/não comprova a emissão na SEFAZ/)).toBeVisible();
  await expect(page.getByRole("cell",{name:"A receber"})).toBeVisible();
  await page.getByRole("button",{name:"Confirmar valores da nota"}).click();
  await expect(page.getByText(/Valores confirmados apenas na demonstração/)).toBeVisible();
  await page.getByRole("button",{name:"Voltar à lista"}).click();
  await page.getByRole("button",{name:"Registrar nota fiscal"}).click();
  await expect(page.getByText("Nota fiscal emitida fora do Licita")).toBeVisible();
  await page.getByRole("combobox",{name:"Empenho de origem"}).selectOption("f5-demo-a-empenho-1");
  await expect(page.getByRole("columnheader",{name:"Preço de venda ao órgão (R$)"})).toBeVisible();
  await page.getByRole("textbox",{name:"Nova quantidade item 1"}).fill("1");
  await page.getByRole("button",{name:"Registrar nota fiscal"}).click();
  await expect(page.getByText(/Registro criado apenas na demonstração sintética/)).toBeVisible();
  await page.getByRole("button",{name:"Voltar à lista"}).click();
  await page.getByRole("button",{name:"Ver parcelas a receber"}).click();
  await expect(page.getByRole("heading",{name:"Dinheiro que falta receber"})).toBeVisible();
  await nav("5. Notas fiscais");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth)).toBe(false);
  expect(await page.evaluate(()=>Object.keys(localStorage).filter(x=>/remessa|envio|invoice|nota|company|empresa|tenant|jwt/i.test(x)))).toEqual([]);
  await page.screenshot({path:"test-results/f6-"+width+"px.png",fullPage:true});
  await nav("Identidade e acesso");
  await page.getByRole("button",{name:/Empresa Horizonte \(fictícia\)/}).click();
  await nav("5. Notas fiscais");
  await expect(page.getByText(/NF DEMO 001/)).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Registrar nota fiscal"})).toBeDisabled();
  await page.reload();
  await expect(page.getByRole("heading",{name:"Selecione uma empresa autorizada"})).toBeVisible();
 });
}
test("F6 endpoints sempre fechados no Worker sem flag local",async({request})=>{
 for(const url of ["/api/v1/companies/e1/fulfillment/shipments",
  "/api/v1/companies/e1/fulfillment/invoices",
  "/api/v1/companies/e1/fulfillment/commitments/ep1/available-to-ship",
  "/api/v1/companies/e1/fulfillment/commitments/ep1/available-to-invoice"]){
  const r=await request.get(url);expect(r.status()).toBe(503);
  expect(await r.json()).toEqual({error:"f6_not_enabled"});
 }
});
