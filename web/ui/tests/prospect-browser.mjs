// Synthetic Chromium run. Chrome API boundary and external services are mocked.
// Real built app, packaged panel, background queue and Worker handlers.
import {chromium} from "@playwright/test";
import {readFileSync} from "node:fs";
import {resolve,join} from "node:path";
import assert from "node:assert/strict";
import {createQueue,jobsOf} from "../../../extension/prospect/queue.mjs";
import {createF9Handler} from "../worker/f9-tools.mjs";

export async function exercise(t,f,login,device){
 const ext=resolve(process.env.LICITA_PANEL_DIR);
 const dir=resolve("web/ui/dist/client");
 const instance=await chromium.launch({headless:true,executablePath:process.env.LICITA_CHROMIUM});
 t.after(()=>instance.close());
 const ctx=await instance.newContext({viewport:{width:1360,height:920}});
 const company={id:"a",name:"Empresa a",role:"OPERADOR"};
 f.env.LICITA_PROD_F9_ENABLED="f9_tools_live";
 const f9=createF9Handler({fetchKeys:f.keys});
 const panel="https://panel.invalid",pncp="https://pncp.gov.br";
 const app=f.origin;
 const errors=[];
 ctx.on("page",p=>p.on("pageerror",e=>errors.push(e.message)));
 ctx.setDefaultTimeout(6000);
 await ctx.route("**/*",async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname;
  if(url.origin===pncp)return route.fulfill({contentType:"text/html",body:"<main><h1>Edital 72/2026</h1></main>"});
  if(url.origin===panel&&/^\/[a-z0-9.-]+$/i.test(path))return route.fulfill({path:join(ext,path)});
  if(url.origin!==app)return route.abort();
  if(path.startsWith("/assets/")&&/^\/assets\/[\w.-]+$/.test(path))return route.fulfill({path:join(dir,path)});
  if(!path.startsWith("/api/"))return route.fulfill({path:join(dir,"index.html")});
  if(path==="/api/v1/me")return route.fulfill({json:{user:{id:"ua",name:"Teste",email:"one@invalid.test"}}});
  if(path==="/api/v1/companies")return route.fulfill({json:{companies:[company]}});
  if(path.endsWith("/context"))return route.fulfill({json:{company,permissions:{canRead:true,canWrite:true,canApprove:false}}});
  if(path.endsWith("/orgaos"))return route.fulfill({json:{items:[]}});
  const request=new Request(req.url(),{method:req.method(),headers:{...req.headers(),"cf-access-jwt-assertion":f.tokens.a},body:req.postData()});
  const r=await f.f4(request,f.env)??await f.f8(request,f.env)??await f9(request,f.env);
  if(!r)return route.fulfill({status:404,json:{}});
  return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())});
 });
 const portal=await ctx.newPage();
 await portal.goto(pncp+"/app/editais/04071106000137/2026/73");
 await portal.evaluate(()=>{(window.chrome??={}).runtime={sendMessage:async m=>{window.picked=m;}};});
 await portal.addScriptTag({content:readFileSync(join(ext,"pncp-content.js"),"utf8")});
 await portal.getByRole("button",{name:"Importar no Licita"}).click();
 const message=await portal.evaluate(()=>window.picked);
 assert.equal(message.pncpId,"04071106000137-1-000073/2026");
 const page=await ctx.newPage();

 await page.setViewportSize({width:390,height:830});
 await page.exposeFunction("auth",options=>login.browser.identity.launchWebAuthFlow(options));
 await page.exposeFunction("post",async (url,options)=>{
  const response=await login.send(url,options);
  return {status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()};
 });
 const q=createQueue(device,login.api);
 await page.exposeFunction("enqueue",job=>q.enqueue(job));
 await page.exposeFunction("remember",values=>device.storage.session.set(values));
 await page.addInitScript(({id,pncpId})=>{
  const values={"target:3":{nonce:"fixture",ref:{pncpId}}};
  Object.assign(window.chrome??={},{
   windows:{getCurrent:async()=>({id:3})},runtime:{id,sendMessage:window.enqueue},
   identity:{launchWebAuthFlow:window.auth,getRedirectURL:()=>"https://"+id+".chromiumapp.org/"},
   storage:{session:{get:async()=>values,set:window.remember},local:{get:async()=>({})},onChanged:{addListener(){}}}
  });
  window.fetch=async (url,options)=>{
   const {signal,...rest}=options;
   const reply=await window.post(url,rest);
   return new Response(reply.body,{status:reply.status,headers:reply.headers});
  };
 },{id:login.browser.runtime.id,pncpId:message.pncpId});
 await page.goto(panel+"/panel.html");
 await page.locator("#login").click();
 await page.locator("#list input").first().check();
 await page.locator("#list input").last().check();
 assert.equal(await page.locator("#list input").count(),8);
 await page.locator("#save").click();
 await page.locator("#controls").waitFor({state:"hidden"});
 await page.close();
 await q.wake();
 const [job]=jobsOf(await device.storage.local.get(null));
 assert.equal(job.stage,"done");
 assert.deepEqual(job.selection,[1,8]);
 const site=await ctx.newPage();
 site.on("dialog",dlg=>dlg.accept());
 await site.goto(app+"/oportunidades");
 const click=name=>site.getByRole("button",{name,exact:true}).first().click();
 await click("Arquivar");
 await click("Arquivadas");
 await click("Restaurar");
 await click("Para analisar");
 await click("Abrir ficha");
 await site.getByText("Cadeiras",{exact:true}).first().waitFor();
 // Anexos abrem dentro do portal, com os bytes conferidos, sem passar pelo Drive.
 assert.equal(await site.getByRole("button",{name:/^Baixar /}).count(),2);
 assert.equal(await site.getByRole("button",{name:/^Visualizar /}).count(),2);
 const originalFetch=globalThis.fetch;
 try{
  globalThis.fetch=f.driveFetch;
  await site.getByRole("button",{name:/^Visualizar /}).first().click();
  await site.getByRole("dialog").locator("iframe").waitFor();
 }finally{globalThis.fetch=originalFetch;}
 await site.getByRole("button",{name:"Fechar visualização"}).click();
 assert.equal(await site.getByRole("dialog").count(),0);
 await click("Precificar");
 await site.getByText(/Margem/i).first().waitFor();
 await site.goto(app+"/oportunidades");
 await click("Abrir ficha");
 await click("Nova cotação");
 const cost=site.getByLabel("Quanto custa cada unidade?");
 await cost.waitFor();
 assert.equal(await site.getByLabel("Quantas unidades pretende vender?").inputValue(),"15");
 await cost.fill("50,00");
 await click("Calcular meu preço");
 const desc=site.getByLabel("Descrição da cotação");
 await desc.waitFor();
 assert.equal(await desc.inputValue(),"Cadeiras");
 const item=f.sql.prepare("SELECT id,licitacao_id FROM licitacao_itens").get();
 assert.equal(await site.getByLabel("Licitação da cotação").inputValue(),item.licitacao_id);
 assert.equal(await site.getByLabel("Item da cotação").inputValue(),item.id);
 await click("Salvar cotação");
 await site.getByText("Cotação guardada, com histórico auditável.").waitFor();
 await site.getByText(/Vinculada à licitação/).first().waitFor();
 assert.equal(new URL(site.url()).pathname,"/cotacoes");
 assert.deepEqual(errors,[]);
}
