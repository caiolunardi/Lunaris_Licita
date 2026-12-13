// Smoke test of the actual ZIP. No login, remote navigation or token in Chromium.
import assert from "node:assert/strict";
import {chromium} from "@playwright/test";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {HML_API,EXTENSION_ID as id,callbacks} from "../../hml/shared.mjs";

const dir=resolve(process.argv[2]),temp=mkdtempSync(join(tmpdir(),"licita-hml-browser-"));
const ext=join(temp,"extension");
let context;
try{
 const inventory=JSON.parse(readFileSync(join(dir,"inventory.json")));
 execFileSync("python3",["-m","zipfile","-e",join(dir,inventory.archive),ext]);
 context=await chromium.launchPersistentContext(join(temp,"profile"),{channel:"chromium",headless:true,
  args:["--disable-extensions-except="+ext,"--load-extension="+ext,"--no-proxy-server",
   "--disable-background-networking","--disable-sync","--disable-component-update","--host-resolver-rules=MAP * ~NOTFOUND"]});
 const worker=context.serviceWorkers()[0]||await context.waitForEvent("serviceworker",{timeout:15000});
 const base="chrome-extension://"+id;
 assert.equal(worker.url(),base+"/worker.mjs");
 const info=await worker.evaluate(()=>({
  id:chrome.runtime.id,callback:chrome.identity.getRedirectURL(),manifest:chrome.runtime.getManifest()
 }));
 assert.equal(info.id,id);
 assert.equal(info.callback,callbacks[0]);
 assert.deepEqual(info.manifest.host_permissions,[HML_API+"/*"]);
 assert.deepEqual(info.manifest.permissions.slice().sort(),["identity","storage"]);
 assert.ok(info.manifest.content_security_policy.extension_pages.includes("connect-src "+HML_API+";"));
 const page=await context.newPage(),errors=[];
 page.on("pageerror",e=>errors.push(e.name));
 await page.goto(base+"/popup.html");
 assert.match(await page.locator("header").textContent(),/Homologação · Somente consulta/);
 await page.goto(base+"/documents.html?pncpId=04071106000137-1-000073%2F2026");
 await page.getByText(/fora da homologação/).waitFor({timeout:8000});
 assert.deepEqual(await page.locator("li a").evaluateAll(links=>links.map(a=>a.href)),[
  "https://pncp.gov.br/app/editais/00396895000125/2026/49",
  "https://pncp.gov.br/app/editais/00394494000136/2025/1468"
 ]);
 await page.goto(base+"/review.html?pncpId=04071106000137-1-000073%2F2026");
 await page.getByText(/fora da homologação/).waitFor({timeout:8000});
 assert.equal(await page.locator("button:visible").count(),0);
 await page.goto(base+"/documents.html?pncpId=00396895000125-1-000049%2F2026");
 await page.getByText(/Conecte a extensão à empresa de teste/).waitFor({timeout:8000});
 assert.equal(await page.locator("button,form").count(),0);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({result:"HML_MV3_OFFLINE_PASS",id,callback:info.callback,sha256:inventory.sha256}));
}finally{
 await context?.close();
 rmSync(temp,{recursive:true,force:true});
}
