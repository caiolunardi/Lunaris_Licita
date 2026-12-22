// Run against the extracted 0.9.0 Manual ZIP. No network or Chrome profile.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {storeClient as id} from "../../../web/ui/worker/pilot-client.mjs";
const path=resolve(process.argv[2]);
const manifest=JSON.parse(readFileSync(join(path,"manifest.json"),"utf8"));
assert.equal(manifest.version,"0.9.0");
assert.deepEqual(manifest.permissions,["identity","storage","sidePanel","alarms"]);
assert.deepEqual(manifest.host_permissions,["https://licita.lunaris.dev.br/*"]);
assert.equal(manifest.side_panel.default_path,"panel.html");
assert.equal(manifest.web_accessible_resources,undefined);
assert.equal(createHash("sha256").update(Buffer.from(manifest.key,"base64")).digest("hex").slice(0,32)
 .replace(/./g,c=>String.fromCharCode(97+parseInt(c,16))),id);
const calls=[];
let receive,queue,remove,unsupported=false,open=[{id:4}];
globalThis.chrome={
 action:{onClicked:{addListener(){}}},
 runtime:{id,onInstalled:{addListener(){}},onStartup:{addListener(){}},getURL:file=>"chrome-extension://"+id+"/"+file,onMessage:{addListener:fn=>{if(!receive)receive=fn;else queue=fn;}}},
 windows:{onRemoved:{addListener:fn=>{remove=fn;}},getAll:async()=>open},
 sidePanel:{open:async args=>{calls.push(args);if(unsupported)throw Error();}},
 alarms:{onAlarm:{addListener(){}}},storage:{local:{setAccessLevel(){}},session:{set:data=>calls.push(data),remove:data=>calls.push(data)}},
 tabs:{create:async args=>calls.push(args)}
};
await import(pathToFileURL(join(path,manifest.background.service_worker)));
const sender={id,frameId:0,tab:{id:7,windowId:3},url:"https://pncp.gov.br/app/editais/04071106000137/2026/73"};
const message={type:"pncp-review",pncpId:"04071106000137-1-000073/2026"};
for(const invalid of [{...sender,frameId:1},{...sender,url:sender.url+"1"},{...sender,id:"foreign"}])receive(message,invalid);
receive({...message,selection:[1]},sender);
assert.equal(calls.length,0);
assert.equal(receive(message,sender),undefined);
assert.deepEqual(calls.shift(),{windowId:3});
assert.deepEqual(calls.shift()["target:3"].ref,{pncpId:message.pncpId});
unsupported=true;
const compraId="15404405000722026";
receive({type:"compras-review",compraId},{...sender,url:"https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-web/public/compras/acompanhamento-compra?compra="+compraId});
await new Promise(resolve=>setImmediate(resolve));
assert.deepEqual(calls.shift(),{windowId:3});
assert.deepEqual(calls.shift()["target:3"].ref,{compraId});
assert.deepEqual(calls.shift(),{windowId:3,url:"chrome-extension://"+id+"/panel.html"});
// Closing one window keeps the connection of the others. The last one ends it.
await remove(3);
assert.deepEqual(calls,["target:3"]);calls.length=0;
open=[];
await remove(4);
assert.deepEqual(calls,["target:4","account:0"]);calls.length=0;
// Only the packaged top-level panel may enqueue. A portal has the same runtime ID.
const panel={id,frameId:0,url:chrome.runtime.getURL("panel.html")};
const request={type:"queue",pncpId:message.pncpId,scope:"a".repeat(64),box:{iv:"x"},selection:[1],sessionKey:"account:0"};
let reads=0;
chrome.storage.session.get=async key=>{reads++;return {[key]:{iv:"i",ciphertext:"c"}};};
for(const invalid of [sender,{...panel,frameId:1},{...panel,id:"other"},{...panel,url:panel.url+"?foreign"}]){
 assert.equal(queue(request,invalid,()=>assert.fail("foreign queue request")),undefined);
}
assert.equal(reads,0);
const reply=await new Promise(resolve=>assert.equal(queue({...request,selection:[1,1]},panel,resolve),true));
assert.deepEqual(reply,{error:"invalid"});
assert.equal(reads,1);
assert.deepEqual(calls,[]);
console.log("R165_PACKAGE_OK");
