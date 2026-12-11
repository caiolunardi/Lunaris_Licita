import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {authorization,callback,randomSecret,tokenResponse,allowedMessage} from "../../extension/chrome/protocol.mjs";
import {createController} from "../../extension/chrome/session.mjs";
const id="a".repeat(32),redirect="https://"+id+".chromiumapp.org/",sender={id,url:"chrome-extension://"+id+"/popup.html"};
function harness(){
 let stored={},flow,requests=[],mode="ok",clock=1000;
 const token=randomSecret();
 const chrome={runtime:{id},storage:{session:{setAccessLevel:async o=>assert.equal(o.accessLevel,"TRUSTED_CONTEXTS"),get:async()=>({...stored}),set:async v=>Object.assign(stored,v),remove:async k=>delete stored[k]}},identity:{getRedirectURL:()=>redirect,launchWebAuthFlow:async({url})=>{flow=new URL(url);return redirect+"?"+new URLSearchParams({code:randomSecret(),state:flow.searchParams.get("state")});}}};
 const fetchFn=async(url,o)=>{requests.push({url,o});assert.ok(url.startsWith("https://licita.local.test/api/v1/extension/"));assert.equal(o.credentials,"omit");assert.equal(o.redirect,"error");
 if(url.endsWith("/exchange"))return Response.json({access_token:token,token_type:"Bearer",expires_in:28800,scopes:["extension:identify"]});
 if(url.endsWith("/revoke"))return mode==="offline"?new Response("",{status:503}):Response.json({revoked:true});
 assert.equal(o.headers.authorization,"Bearer "+token);
 return mode==="revoked"?new Response("",{status:401}):Response.json({companyId:mode==="wrong"?"other":"e1",userId:"u1",role:"OPERADOR"});};
 return {chrome,token,requests,stored,setMode:v=>mode=v,setClock:v=>clock=v,controller:()=>createController({chrome,fetchFn,now:()=>clock})};
}
test("manifest mínimo, sem content scripts ou acesso a produção",()=>{const m=JSON.parse(readFileSync("extension/chrome/manifest.json","utf8"));assert.equal(m.manifest_version,3);assert.deepEqual(m.permissions,["identity","storage"]);assert.deepEqual(m.host_permissions,["https://licita.local.test/*"]);assert.ok(m.content_scripts.every(s=>s.matches.every(x=>["https://pncp.gov.br/app/*","https://cnetmobile.estaleiro.serpro.gov.br/comprasnet-web/public/compras*"].includes(x))));assert.equal(m.externally_connectable,undefined);});
test("PKCE e callback estrito",async()=>{const f=await authorization("e1",redirect),u=new URL(f.url);assert.equal(u.origin,"https://licita.local.test");assert.equal(u.searchParams.get("method"),"S256");const code=randomSecret(),valid=redirect+"?code="+code+"&state="+f.state;assert.equal(callback(valid,f).code,code);for(const bad of [valid+"&state="+f.state,valid+"#x",valid.replace("chromiumapp.org","evil.invalid"),valid.replace(f.state,randomSecret()),valid+"&extra=x"])assert.throws(()=>callback(bad,f));assert.throws(()=>tokenResponse({access_token:code,token_type:"Bearer",expires_in:28801,scopes:["extension:identify"]},0));});
test("mensagens externas, content script, extra fields e import rejeitados",()=>{for(const s of [{...sender,tab:{id:1}},{...sender,id:"b".repeat(32)},{...sender,url:"chrome-extension://"+id+"/other.html"}])assert.equal(allowedMessage({type:"state"},s,id),false);assert.equal(allowedMessage({type:"state",token:"x"},sender,id),false);assert.equal(allowedMessage({type:"import"},sender,id),false);});
test("conectar, reiniciar worker, revogar sem expor token",async()=>{const h=harness(),d=h.controller();const r=await d({type:"connect",companyId:"e1"},sender);assert.equal(r.connected,true,JSON.stringify(r));assert.ok(!JSON.stringify(r).includes(h.token));assert.equal((await h.controller()({type:"state"},sender)).connected,true);assert.equal((await d({type:"connect",companyId:"e1"},sender)).error,"disconnect_first");assert.deepEqual(await d({type:"disconnect"},sender),{ok:true,connected:false,revoked:true});assert.deepEqual(h.stored,{});});
test("expiração, revogação remota e falha de logout",async()=>{for(const mode of ["expired","revoked","offline"]){const h=harness(),d=h.controller();assert.equal((await d({type:"connect",companyId:"e1"},sender)).connected,true);if(mode==="expired")h.setClock(28801001);else h.setMode(mode);const r=await d({type:mode==="offline"?"disconnect":"state"},sender);assert.equal(r.connected,false);if(mode==="offline")assert.equal(r.revoked,false);assert.deepEqual(h.stored,{});}});
test("empresa divergente não persiste credencial",async()=>{const h=harness();h.setMode("wrong");const r=await h.controller()({type:"connect",companyId:"e1"},sender);assert.equal(r.ok,false);assert.deepEqual(h.stored,{});assert.ok(h.requests.some(x=>x.url.endsWith("/revoke")));});
