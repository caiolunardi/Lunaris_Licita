import type {Page} from "@playwright/test";

/**
 * Clica num link do menu lateral como uma pessoa faria.
 * Em telas estreitas abre o menu antes. Os itens de apoio ficam em grupos
 * recolhíveis (decisão de 18/11, docs/frontend/SIDEBAR_GRUPOS_GRADIP_V1.md):
 * quando o link está num grupo fechado, abre o grupo antes de clicar.
 */
export async function menuLink(page:Page,width:number,label:string){
 if(width<=850)await page.getByRole("button",{name:"Abrir navegação"}).click();
 const menu=page.getByRole("navigation",{name:"Navegação"});
 const group=menu.locator(".nav-section").filter({
  has:page.getByRole("link",{name:label,exact:true,includeHidden:true})
 });
 if(await group.count()){
  const trigger=group.locator(".nav-section-trigger");
  if(await trigger.getAttribute("aria-expanded")!=="true")await trigger.click();
 }
 await menu.getByRole("link",{name:label,exact:true}).click();
}
