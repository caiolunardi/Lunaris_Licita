import {test,expect} from "@playwright/test";
import {menuLink} from "./nav";
// A Gabi está congelada: a interface não mostra botão nem diálogo dela,
// em nenhuma empresa, tela ou largura, e o Worker não expõe as rotas dela.
for(const width of [390,768,1280]){
 test("F10 Gabi congelada: sem botão ou diálogo, nas duas empresas e após recarregar "+width+"px",
 async({page})=>{
  const gabiAusente=async()=>{
   await expect(page.getByRole("button",{name:"Abrir apresentação da Gabi"})).toHaveCount(0);
   await expect(page.getByRole("dialog",{name:"Gabi"})).toHaveCount(0);
   await expect(page.getByRole("textbox",{name:"Sua pergunta para a Gabi"})).toHaveCount(0);
  };
  await page.setViewportSize({width,height:850});
  await page.goto("/identidade");
  await expect(page.getByRole("heading",{name:"Seu acesso, sob controle."})).toBeVisible();
  await gabiAusente();
  await page.getByRole("button",{name:"Duas empresas fictícias"}).click();
  await page.getByRole("button",{name:/Empresa Aurora \(fictícia\)/}).click();
  await expect(page.getByText("Alterações: permitidas")).toBeVisible();
  await gabiAusente();
  await menuLink(page,width,"6. Boletos e contas");
  await expect(page.getByRole("heading",{name:"Contas a pagar",exact:true})).toBeVisible();
  await gabiAusente();
  await page.screenshot({path:"test-results/f10-"+width+"px.png",fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  await menuLink(page,width,"Identidade e acesso");
  await page.getByRole("button",{name:/Empresa Horizonte \(fictícia\)/}).click();
  await expect(page.getByText("Alterações: negadas")).toBeVisible();
  await gabiAusente();
  await page.reload();
  await expect(page.getByRole("heading",{name:"Seu acesso, sob controle."})).toBeVisible();
  await gabiAusente();
 });
}
test("F10 Gabi congelada: o Worker não expõe as rotas da Gabi",async({request})=>{
 for(const [path,method] of [
  ["/api/v1/companies/e1/gabi/capabilities","GET"],
  ["/api/v1/companies/e1/gabi/ask","POST"]
 ]){
  const r=await request.fetch(path,{method,
   headers:method==="POST"?{"content-type":"application/json"}:{},
   data:method==="POST"?{question:"Como funciona?"}:undefined});
  expect(r.status()).toBe(404);
  expect(await r.json()).toEqual({error:"not_found"});
 }
});
