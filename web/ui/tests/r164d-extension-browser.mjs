// Actual bundled MV3 client, local TLS fixture origins, real extension HTTP handler/D1, fake external APIs.
// No real credentials, no public portal requests. PKCE exchange executed by harness, token seeded in worker.
import assert from "node:assert/strict";
import {chromium} from "@playwright/test";
import {createServer} from "node:https";
import {createHash,X509Certificate} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {createBrowserLab} from "../../integration/helpers/r164d-browser-lab.mjs";
const root=resolve("."),dir=mkdtempSync(join(tmpdir(),"licita-r164d-"));
const hosts=["licita.local.test","pncp.gov.br","cnetmobile.estaleiro.serpro.gov.br"];
let ctx,lab,server,loseNextImport=false;
const html=(h,rest="")=>"<!doctype html><html lang='pt-BR'><head><meta charset='utf-8'><title>Fixture</title></head><body><main><h1>"+h+"</h1>"+rest+"</main></body></html>";
const events=[];
try{
 const key=join(dir,"key.pem"),cert=join(dir,"cert.pem");
 execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-keyout",key,"-out",cert,"-days","1","-subj","/CN=licita.local.test","-addext","subjectAltName="+hosts.map(h=>"DNS:"+h).join(",")],{stdio:"ignore"});
 const spki=createHash("sha256").update(new X509Certificate(readFileSync(cert)).publicKey.export({type:"spki",format:"der"})).digest("base64");
 server=createServer({key:readFileSync(key),cert:readFileSync(cert)},async(req,res)=>{
  try{
   const host=req.headers.host;if(!hosts.includes(host)){res.writeHead(403).end();return;}
   const url=new URL(req.url,"https://"+host);
   if(host==="pncp.gov.br"||host===hosts[2]){
    res.writeHead(200,{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}).end(html("Contratação sintética"));return;
   }
   if(!lab){res.writeHead(503).end();return;}
   const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>16384){res.writeHead(413).end();return;}chunks.push(chunk);}
   const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(typeof v==="string")headers.set(k,v);
   // Only the lab's Access-protected web navigation is given a synthetic Access assertion.
   if(url.pathname.startsWith("/extensao/"))headers.set("cf-access-jwt-assertion",lab.jwt());
   if(url.pathname.startsWith("/api/v1/extension/"))events.push(url.pathname);
   const r=await lab.dispatch(new Request(url,{method:req.method,headers,...(req.method==="POST"?{body:Buffer.concat(chunks)}:{})}));
   // Simulate a lost response only after the actual Worker has committed.
   if(loseNextImport&&url.pathname.endsWith("/documents-import")&&r?.status===200){
    loseNextImport=false;await r.arrayBuffer();res.writeHead(503).end();return;
   }
   res.writeHead(r?.status||404,Object.fromEntries(r?.headers||[]));res.end(r?Buffer.from(await r.arrayBuffer()):"");
  }catch{res.writeHead(500).end("Lab failure");}
 });
 await new Promise((r,j)=>{server.once("error",j);server.listen(0,"127.0.0.1",r);});
 const port=server.address().port,ext=join(root,"extension/chrome");
 ctx=await chromium.launchPersistentContext(join(dir,"profile"),{channel:"chromium",headless:true,args:["--disable-extensions-except="+ext,"--load-extension="+ext,"--no-proxy-server","--disable-background-networking","--disable-sync","--disable-component-update","--host-resolver-rules="+hosts.map(h=>"MAP "+h+" 127.0.0.1:"+port).join(",")+", MAP * ~NOTFOUND","--ignore-certificate-errors-spki-list="+spki]});
 const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker",{timeout:15000});
 const id=new URL(worker.url()).hostname;assert.match(id,/^[a-p]{32}$/);
 lab=await createBrowserLab(id);
 // Test-only bridge: actual backend-issued PKCE token, no bypass of backend checks.
 await worker.evaluate(async s=>{await chrome.storage.session.set({"licita.session":s});},{token:lab.token,expires:lab.expires,companyId:"e1"});
 const page=ctx.pages()[0]||await ctx.newPage();
 await page.goto("https://pncp.gov.br/app/editais");
 await page.evaluate(()=>{for(let i=1;i<=50;i++){const a=document.createElement("a");a.href="/app/editais/11222333000144/2026/"+i;a.textContent="Fixture "+i;document.body.append(a);}});
 await page.waitForTimeout(3500);
 assert.equal(events.filter(x=>x.endsWith("/pncp/status")).length,0);
 assert.equal(await page.locator("[data-lunaris-licita]").count(),0);
 await page.goto("https://pncp.gov.br/app/editais/11222333000144/2026/1");
 const marker=page.locator("[data-lunaris-licita]");
 const neutral=marker.getByRole("button",{name:"Consultar no Licita"});
 await neutral.waitFor({timeout:15000});
 // Arbitrary page-authored anchors never trigger background status calls or private DOM.
 await page.evaluate(()=>{for(let i=1;i<=50;i++){const a=document.createElement("a");a.href="/app/editais/11222333000144/2026/"+(i+100);a.textContent="Fixture "+i;document.body.append(a);}});
 await page.waitForTimeout(3500);
 assert.equal(events.filter(x=>x.endsWith("/pncp/status")).length,0);
 assert.equal(await marker.count(),1);
 assert.equal(await page.evaluate(()=>document.body.innerText.includes("Vínculo")),false);
 const count=ctx.pages().length;await neutral.evaluate(b=>b.click());assert.equal(ctx.pages().length,count);
 async function review(marker){
  const [r]=await Promise.all([ctx.waitForEvent("page"),marker.getByRole("button",{name:"Consultar no Licita"}).click()]);
  await r.waitForURL("chrome-extension://"+id+"/review.html?*");
  return r;
 }
 async function action(r,name){const [tab]=await Promise.all([ctx.waitForEvent("page"),r.getByRole("button",{name,exact:true}).click()]);return tab;}
 const privatePncp=await review(marker);
 assert.equal(events.filter(x=>x.endsWith("/pncp/status")).length,0);
 await privatePncp.getByRole("button",{name:"Verificar vínculo"}).click();
 await privatePncp.getByText("Vínculo confirmado",{exact:true}).waitFor({timeout:15000});
 assert.equal(await page.evaluate(()=>document.body.innerText.includes("Vínculo")),false);
 const docs=await action(privatePncp,"Anexos");
 await docs.waitForURL("chrome-extension://"+id+"/documents.html?*");
 await docs.getByText("5 documento(s) retornado(s) pelo PNCP.",{exact:true}).waitFor({timeout:15000});
 assert.equal(await docs.locator("#list input:checked").count(),0);assert.equal(await docs.locator("#import").isDisabled(),true);
 await docs.getByLabel("Anexo 1",{exact:true}).check();await docs.getByLabel("Anexo 3",{exact:true}).check();
 docs.once("dialog",d=>d.dismiss());await docs.locator("#import").click();assert.equal(lab.state().uploads,0);
 docs.once("dialog",d=>d.accept());await docs.locator("#import").click();
 await docs.getByText("Anexo 3: Importado",{exact:true}).waitFor({timeout:30000});
 assert.deepEqual(lab.state(),{downloaded:[1,3],uploads:2,folderCreates:1,files:2});
 assert.equal((await lab.db.prepare("SELECT count(*) AS n FROM documento_vinculos WHERE papel='ANEXO_PNCP'").first()).n,2);
 assert.equal((await lab.db.prepare("SELECT count(*) AS n FROM documento_localizacoes WHERE status='VERIFICADO' AND provedor='DRIVE'").first()).n,2);
 await docs.close();await privatePncp.close();
 await page.goto("https://"+hosts[2]+"/comprasnet-web/public/compras/acompanhamento-compra?compra="+lab.buy);
 const cm=page.locator("[data-lunaris-compras]");
 const privateCompra=await review(cm);
 await privateCompra.getByRole("button",{name:"Verificar vínculo"}).click();await privateCompra.getByText("Vínculo confirmado",{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.body.innerText.includes("Vínculo")),false);
 const other=await action(privateCompra,"Anexos");
 await other.getByLabel("Anexo 1",{exact:true}).check();
 other.once("dialog",d=>d.accept());await other.locator("#import").click();await other.getByText("Anexo 1: Já importado",{exact:true}).waitFor({timeout:30000});
 assert.equal(lab.state().uploads,2);
 lab.changeVersion();await other.getByLabel("Anexo 1",{exact:true}).check();other.once("dialog",d=>d.accept());await other.locator("#import").click();
 await other.getByText("Anexo 1: Nova versão",{exact:true}).waitFor({timeout:30000});
 assert.equal(lab.state().uploads,3);assert.equal((await lab.db.prepare("SELECT count(*) AS n FROM documento_versoes").first()).n,3);
 // Historical source hash reappears, not a replay of the current version.
 lab.changeVersion(-1);loseNextImport=true;
 await other.getByLabel("Anexo 1",{exact:true}).check();other.once("dialog",d=>d.accept());await other.locator("#import").click();
 await other.getByText(/Anexo 1.*resultado não confirmado/).waitFor({timeout:30000});
 assert.equal(loseNextImport,false);
 assert.equal(await other.locator("#pending-seq").inputValue(),"1");
 const beforeStatus=lab.state(), priorEvents=events.length;
 await other.getByRole("button",{name:"Consultar resultado"}).click();
 await other.getByText("Anexo 1 — Importação confirmada e verificada.",{exact:true}).waitFor();
 assert.deepEqual(events.slice(priorEvents),["/api/v1/extension/pncp/documents-status"]);
 assert.deepEqual(lab.state(),beforeStatus);
 assert.equal(await other.locator("#list input:checked").count(),0);
 assert.equal(lab.state().uploads,4);
 assert.equal((await lab.db.prepare("SELECT count(*) AS n FROM documento_versoes").first()).n,4);
 await other.close();await privateCompra.close();
 await page.goto("https://"+hosts[2]+"/comprasnet-web/public/landing?destino=acompanhamento-compra&compra="+lab.buy);
 const landing=await review(cm);await landing.getByRole("button",{name:"Verificar vínculo"}).click();await landing.getByText("Vínculo confirmado",{exact:true}).waitFor();
 const app=await action(landing,"Conferir no Licita");
 await app.getByText(lab.ctl,{exact:true}).waitFor();assert.equal(new URL(app.url()).origin,"https://licita.local.test");assert.ok(!app.url().includes(lab.token));await app.close();
 await lab.dispatch(new Request("https://licita.local.test/api/v1/extension/auth/revoke",{method:"POST",headers:{authorization:"Bearer "+lab.token}}));
 await landing.getByRole("button",{name:"Verificar vínculo"}).click();await landing.getByText("Conecte a extensão",{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.body.innerText.includes("Conecte a extensão")),false);
 assert.equal(await worker.evaluate(async()=>Boolean((await chrome.storage.session.get("licita.session"))["licita.session"])),false);
 await landing.close();
 assert.ok(events.includes("/api/v1/extension/compras/resolve"));assert.ok(events.includes("/api/v1/extension/pncp/documents-import"));
 assert.equal(lab.unexpectedOutbound(),0);
 console.log(JSON.stringify({result:"R164D_BROWSER_LOCAL_PASS",browser:"Chromium MV3",runtime:"workerd/index.mjs",unexpectedOutbound:0,externalServices:"synthetic",selected:[1,3],uploads:4,documents:2,versions:4,revocation:true,privateStatus:true,automaticStatusRequests:0,confirmedAfterLostResponse:true}));
}finally{await ctx?.close();await lab?.dispose();if(server)await new Promise(r=>server.close(r));rmSync(dir,{recursive:true,force:true});}
